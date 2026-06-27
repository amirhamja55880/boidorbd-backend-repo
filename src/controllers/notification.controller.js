// notification Controller
const supabase = require("../config/supabase");
const { sendVerificationEmail } = require("../utils/email.utils");
const nodemailer = require("nodemailer");
require("dotenv").config();

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ── Get My Notifications ─────────────────
exports.getMyNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data: notifications, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Notifications লোড করতে সমস্যা হয়েছে!",
      });
    }

    // Unread Count
    const { count: unreadCount } = await supabase
      .from("notifications")
      .select("id", { count: "exact" })
      .eq("user_id", req.user.id)
      .eq("is_read", false);

    res.status(200).json({
      success: true,
      unread_count: unreadCount || 0,
      count: notifications.length,
      notifications,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Mark As Read ─────────────────────────
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", req.user.id);

    res.status(200).json({
      success: true,
      message: "Notification Read করা হয়েছে!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Mark All As Read ─────────────────────
exports.markAllAsRead = async (req, res) => {
  try {
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", req.user.id)
      .eq("is_read", false);

    res.status(200).json({
      success: true,
      message: "সব Notification Read করা হয়েছে!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Delete Notification ──────────────────
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    await supabase
      .from("notifications")
      .delete()
      .eq("id", id)
      .eq("user_id", req.user.id);

    res.status(200).json({
      success: true,
      message: "Notification Delete হয়েছে!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Send Notification To All (Admin) ─────
exports.sendToAll = async (req, res) => {
  try {
    const { title, message, type, send_email } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: "শিরোনাম এবং বার্তা দিন!",
      });
    }

    // সব User এর ID নিন
    const { data: users, error } = await supabase
      .from("users")
      .select("id, name, email")
      .eq("is_blocked", false);

    if (error || !users) {
      return res.status(500).json({
        success: false,
        message: "Users লোড করতে সমস্যা হয়েছে!",
      });
    }

    // সবার জন্য Notification তৈরি
    const notifications = users.map((user) => ({
      user_id: user.id,
      title,
      message,
      type: type || "general",
      is_read: false,
      email_sent: send_email || false,
    }));

    await supabase.from("notifications").insert(notifications);

    // Email পাঠান (যদি চান)
    if (send_email) {
      for (const user of users) {
        try {
          await transporter.sendMail({
            from: `"BoidorBD" <${process.env.EMAIL_USER}>`,
            to: user.email,
            subject: `📢 BoidorBD - ${title}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: #1a56db; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
                  <h1 style="color: white; margin: 0;">📚 BoidorBD</h1>
                </div>
                <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
                  <h2 style="color: #1e293b;">${title}</h2>
                  <p style="color: #475569;">${message}</p>
                  <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
                  <p style="color: #94a3b8; font-size: 12px; text-align: center;">
                    BoidorBD — বাংলাদেশের সেরা শিক্ষামূলক প্ল্যাটফর্ম
                  </p>
                </div>
              </div>
            `,
          });
        } catch (emailError) {
          console.error(`Email Error for ${user.email}:`, emailError.message);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `${users.length} জন User কে Notification পাঠানো হয়েছে!`,
      total_users: users.length,
      email_sent: send_email || false,
    });
  } catch (error) {
    console.error("Send To All Error:", error);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Send Notification To One User (Admin)─
exports.sendToUser = async (req, res) => {
  try {
    const { user_id, title, message, type, send_email } = req.body;

    if (!user_id || !title || !message) {
      return res.status(400).json({
        success: false,
        message: "User ID, শিরোনাম এবং বার্তা দিন!",
      });
    }

    // User খুঁজুন
    const { data: user, error } = await supabase
      .from("users")
      .select("id, name, email")
      .eq("id", user_id)
      .single();

    if (error || !user) {
      return res.status(404).json({
        success: false,
        message: "User পাওয়া যায়নি!",
      });
    }

    // Notification তৈরি
    await supabase.from("notifications").insert([
      {
        user_id,
        title,
        message,
        type: type || "general",
        is_read: false,
        email_sent: send_email || false,
      },
    ]);

    // Email পাঠান
    if (send_email) {
      await transporter.sendMail({
        from: `"BoidorBD" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: `📢 BoidorBD - ${title}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #1a56db; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
              <h1 style="color: white; margin: 0;">📚 BoidorBD</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
              <h2 style="color: #1e293b;">আসসালামু আলাইকুম, ${user.name}!</h2>
              <h3 style="color: #1a56db;">${title}</h3>
              <p style="color: #475569;">${message}</p>
              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
              <p style="color: #94a3b8; font-size: 12px; text-align: center;">
                BoidorBD — বাংলাদেশের সেরা শিক্ষামূলক প্ল্যাটফর্ম
              </p>
            </div>
          </div>
        `,
      });
    }

    res.status(200).json({
      success: true,
      message: `${user.name} কে Notification পাঠানো হয়েছে!`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};
