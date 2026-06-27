const supabase = require("../config/supabase");
const { sendOrderConfirmationEmail } = require("../utils/email.utils");

// ── Get Payment Info ─────────────────────
exports.getPaymentInfo = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      payment_methods: [
        {
          name: "bKash",
          number: process.env.BKASH_NUMBER,
          instruction: "bKash App থেকে Send Money করুন",
        },
        {
          name: "Nagad",
          number: process.env.NAGAD_NUMBER,
          instruction: "Nagad App থেকে Send Money করুন",
        },
      ],
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Create Order ─────────────────────────
exports.createOrder = async (req, res) => {
  try {
    const {
      books,
      payment_method,
      transaction_id,
      delivery_name,
      delivery_phone,
      delivery_address,
      delivery_city,
      notes,
    } = req.body;

    if (!books || books.length === 0) {
      return res.status(400).json({
        success: false,
        message: "অন্তত একটা বই Select করুন!",
      });
    }

    if (!payment_method || !["bKash", "Nagad"].includes(payment_method)) {
      return res.status(400).json({
        success: false,
        message: "bKash বা Nagad Select করুন!",
      });
    }

    if (!transaction_id) {
      return res.status(400).json({
        success: false,
        message: "Transaction ID দিন!",
      });
    }

    if (!delivery_name || !delivery_phone || !delivery_address) {
      return res.status(400).json({
        success: false,
        message: "Delivery তথ্য সম্পূর্ণ দিন!",
      });
    }

    // Books এর দাম Calculate
    let total_amount = 0;
    const bookDetails = [];

    for (const item of books) {
      const { data: book, error } = await supabase
        .from("books")
        .select("id, title, price, discount_price, discount_end, is_active")
        .eq("id", item.book_id)
        .single();

      if (error || !book) {
        return res.status(404).json({
          success: false,
          message: `বই পাওয়া যায়নি!`,
        });
      }

      if (!book.is_active) {
        return res.status(400).json({
          success: false,
          message: `${book.title} এখন Available নেই!`,
        });
      }

      // Discount Check
      let finalPrice = book.price;
      if (book.discount_price && book.discount_end) {
        if (new Date() < new Date(book.discount_end)) {
          finalPrice = book.discount_price;
        }
      }

      total_amount += finalPrice * (item.quantity || 1);
      bookDetails.push({
        book_id: book.id,
        title: book.title,
        price: finalPrice,
        quantity: item.quantity || 1,
      });
    }

    // Order তৈরি
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          user_id: req.user.id,
          total_amount,
          status: "pending",
          payment_method,
          payment_status: "paid",
          transaction_id,
          delivery_name,
          delivery_phone,
          delivery_address,
          delivery_city: delivery_city || "ঢাকা",
          notes,
        },
      ])
      .select()
      .single();

    if (orderError) {
      return res.status(500).json({
        success: false,
        message: "Order তৈরি করতে সমস্যা হয়েছে!",
      });
    }

    // Order Items তৈরি
    const orderItems = bookDetails.map((book) => ({
      order_id: order.id,
      book_id: book.book_id,
      quantity: book.quantity,
      price: book.price,
    }));

    await supabase.from("order_items").insert(orderItems);

    // User কে Website এ Message
    res.status(201).json({
      success: true,
      message: "✅ আপনার Order পেয়েছি! কিছুক্ষণের মধ্যে Confirm হবে।",
      order: {
        id: order.id,
        total_amount: order.total_amount,
        status: order.status,
        payment_method: order.payment_method,
        transaction_id: order.transaction_id,
        created_at: order.created_at,
      },
    });
  } catch (error) {
    console.error("Create Order Error:", error);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get My Orders ────────────────────────
exports.getMyOrders = async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from("orders")
      .select(
        `
        id, total_amount, status, payment_method,
        transaction_id, delivery_name, delivery_phone,
        delivery_address, delivery_city, created_at,
        order_items (
          id, quantity, price,
          books ( id, title, cover_image )
        )
      `,
      )
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Orders লোড করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get Single Order ─────────────────────
exports.getOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: order, error } = await supabase
      .from("orders")
      .select(
        `
        *,
        order_items (
          id, quantity, price,
          books ( id, title, cover_image, author )
        )
      `,
      )
      .eq("id", id)
      .eq("user_id", req.user.id)
      .single();

    if (error || !order) {
      return res.status(404).json({
        success: false,
        message: "Order পাওয়া যায়নি!",
      });
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Confirm Order (Admin) ────────────────
exports.confirmOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: order, error } = await supabase
      .from("orders")
      .select("*, users(name, email)")
      .eq("id", id)
      .single();

    if (error || !order) {
      return res.status(404).json({
        success: false,
        message: "Order পাওয়া যায়নি!",
      });
    }

    if (order.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "এই Order আগেই Confirm হয়েছে!",
      });
    }

    // Order Confirm করুন
    await supabase
      .from("orders")
      .update({
        status: "confirmed",
        updated_at: new Date(),
      })
      .eq("id", id);

    // User এর Gmail এ Email পাঠান
    await sendOrderConfirmationEmail(
      order.users.email,
      order.users.name,
      order.id,
    );

    // Notification তৈরি
    await supabase.from("notifications").insert([
      {
        user_id: order.user_id,
        title: "🎉 Order Confirm হয়েছে!",
        message: `আপনার Order #${order.id.slice(0, 8)} Confirm হয়েছে! ৩০ মিনিট - ১ ঘণ্টার মধ্যে ডেলিভারি প্রক্রিয়া শুরু হবে।`,
        type: "order",
        email_sent: true,
      },
    ]);

    res.status(200).json({
      success: true,
      message: "Order Confirm হয়েছে! User কে Email পাঠানো হয়েছে।",
    });
  } catch (error) {
    console.error("Confirm Order Error:", error);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Update Order Status (Admin) ──────────
exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = [
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Status!",
      });
    }

    const { data: order, error } = await supabase
      .from("orders")
      .update({ status, updated_at: new Date() })
      .eq("id", id)
      .select("*, users(name, email)")
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Status Update করতে সমস্যা হয়েছে!",
      });
    }

    // Notification পাঠান
    const statusMessages = {
      confirmed: "আপনার Order Confirm হয়েছে!",
      processing: "আপনার Order প্রক্রিয়া শুরু হয়েছে!",
      shipped: "আপনার Order ডেলিভারিতে দেওয়া হয়েছে!",
      delivered: "আপনার Order ডেলিভারি হয়েছে!",
      cancelled: "আপনার Order বাতিল হয়েছে!",
    };

    if (statusMessages[status]) {
      await supabase.from("notifications").insert([
        {
          user_id: order.user_id,
          title: statusMessages[status],
          message: `Order #${order.id.slice(0, 8)} - ${statusMessages[status]}`,
          type: "order",
        },
      ]);
    }

    res.status(200).json({
      success: true,
      message: `Order Status "${status}" করা হয়েছে!`,
      order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get All Orders (Admin) ───────────────
exports.getAllOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;

    let query = supabase
      .from("orders")
      .select(
        `
        id, total_amount, status, payment_method,
        transaction_id, delivery_name, delivery_phone,
        delivery_city, created_at,
        users ( name, email ),
        order_items ( id, quantity, price, books ( title ) )
      `,
      )
      .order("created_at", { ascending: false });

    if (status) query = query.eq("status", status);

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data: orders, error } = await query;

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Orders লোড করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};
