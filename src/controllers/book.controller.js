const supabase = require("../config/supabase");
const multer = require("multer");

// ── Multer Memory Storage ─────────────────
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    // ✅ PDF এবং Image দুটোই allow
    if (
      file.mimetype === "application/pdf" ||
      file.mimetype.startsWith("image/")
    ) {
      cb(null, true);
    } else {
      cb(new Error("শুধু PDF বা Image File Upload করুন!"), false);
    }
  },
});

exports.uploadMiddleware = upload.fields([
  { name: "pdf", maxCount: 1 },
  { name: "cover", maxCount: 1 },
]);

// ── Supabase Storage Upload ───────────────
const uploadToStorage = async (file, folder) => {
  const fileName = `${folder}/${Date.now()}_${file.originalname.replace(/\s/g, "_")}`;

  const { error: uploadError } = await supabase.storage
    .from("books") // ✅ একটাই "books" bucket
    .upload(fileName, file.buffer, {
      contentType: file.mimetype,
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage
    .from("books")
    .getPublicUrl(fileName);

  return urlData.publicUrl;
};

// ── Add Book (Admin) ──────────────────────
exports.addBook = async (req, res) => {
  try {
    const {
      title,
      author,
      description,
      category,
      class_level,
      subject,
      department,
      semester,
      price,
      is_free,
    } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: "বইয়ের নাম দিন!",
      });
    }

    let pdf_url = null;
    let cover_image = null;

    // ✅ PDF Upload
    if (req.files && req.files.pdf) {
      pdf_url = await uploadToStorage(req.files.pdf[0], "books");
    }

    // ✅ Cover Image Upload
    if (req.files && req.files.cover) {
      cover_image = await uploadToStorage(req.files.cover[0], "covers");
    }

    const { data: book, error } = await supabase
      .from("books")
      .insert([
        {
          title,
          author,
          description,
          category,
          class_level,
          subject,
          department,
          semester,
          price: parseFloat(price) || 0,
          is_free: is_free === "true" || is_free === true,
          pdf_url,
          cover_image,
          is_active: true,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Supabase Insert Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "বই যোগ করতে সমস্যা হয়েছে!",
        error: error.message,
      });
    }

    res.status(201).json({
      success: true,
      message: "বই সফলভাবে যোগ হয়েছে!",
      book,
    });
  } catch (error) {
    console.error("Add Book Error:", error.message);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ── Get All Books ─────────────────────────
exports.getAllBooks = async (req, res) => {
  try {
    const {
      category,
      class_level,
      subject,
      department,
      is_free,
      search,
      page = 1,
      limit = 12,
    } = req.query;

    let query = supabase
      .from("books")
      .select(
        "id, title, author, cover_image, category, class_level, subject, department, semester, price, discount_price, discount_end, is_free, total_reads, total_orders, created_at",
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (category) query = query.eq("category", category);
    if (class_level) query = query.eq("class_level", class_level);
    if (subject) query = query.eq("subject", subject);
    if (department) query = query.eq("department", department);
    if (is_free === "true") query = query.eq("is_free", true);

    if (search) {
      query = query.or(
        `title.ilike.%${search}%,author.ilike.%${search}%,subject.ilike.%${search}%`,
      );
    }

    const from = (parseInt(page) - 1) * parseInt(limit);
    const to = from + parseInt(limit) - 1;
    query = query.range(from, to);

    const { data: books, error } = await query;

    if (error) {
      console.error("Get All Books Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "বই লোড করতে সমস্যা হয়েছে!",
        error: error.message,
      });
    }

    // ✅ Discount Price Calculate
    const booksWithDiscount = books.map((book) => {
      let finalPrice = book.price;
      if (book.discount_price && book.discount_end) {
        if (new Date() < new Date(book.discount_end)) {
          finalPrice = book.discount_price;
        }
      }
      return { ...book, final_price: finalPrice };
    });

    res.status(200).json({
      success: true,
      count: books.length,
      books: booksWithDiscount,
    });
  } catch (error) {
    console.error("Get All Books Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get Single Book ───────────────────────
exports.getBook = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: book, error } = await supabase
      .from("books")
      .select("*")
      .eq("id", id)
      .eq("is_active", true)
      .single();

    if (error || !book) {
      return res.status(404).json({
        success: false,
        message: "বই পাওয়া যায়নি!",
      });
    }

    // ✅ total_reads null হলে crash করবে না
    await supabase
      .from("books")
      .update({ total_reads: (book.total_reads || 0) + 1 })
      .eq("id", id);

    // ✅ PDF URL hide করুন
    const { pdf_url, ...bookData } = book;

    res.status(200).json({
      success: true,
      book: bookData,
    });
  } catch (error) {
    console.error("Get Book Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Read Book (PDF URL) ───────────────────
exports.readBook = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: book, error } = await supabase
      .from("books")
      .select("id, title, pdf_url, is_free, price")
      .eq("id", id)
      .eq("is_active", true)
      .single();

    if (error || !book) {
      return res.status(404).json({
        success: false,
        message: "বই পাওয়া যায়নি!",
      });
    }

    if (!book.pdf_url) {
      return res.status(404).json({
        success: false,
        message: "এই বইয়ের PDF নেই!",
      });
    }

    // ✅ Free না হলে Order চেক — fixed query
    if (!book.is_free) {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Login করুন!",
        });
      }

      const { data: orderItem } = await supabase
        .from("order_items")
        .select("id, orders!inner(user_id)")
        .eq("book_id", id)
        .eq("orders.user_id", req.user.id)
        .maybeSingle();

      if (!orderItem) {
        return res.status(403).json({
          success: false,
          message: "এই বই পড়তে আগে কিনুন!",
        });
      }
    }

    res.status(200).json({
      success: true,
      title: book.title,
      url: book.pdf_url,
    });
  } catch (error) {
    console.error("Read Book Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Update Book (Admin) ───────────────────
exports.updateBook = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body, updated_at: new Date() };

    // ✅ নতুন PDF Upload
    if (req.files && req.files.pdf) {
      updates.pdf_url = await uploadToStorage(req.files.pdf[0], "books");
    }

    // ✅ নতুন Cover Upload
    if (req.files && req.files.cover) {
      updates.cover_image = await uploadToStorage(req.files.cover[0], "covers");
    }

    const { data: book, error } = await supabase
      .from("books")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Update Book Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "বই Update করতে সমস্যা হয়েছে!",
        error: error.message,
      });
    }

    res.status(200).json({
      success: true,
      message: "বই সফলভাবে Update হয়েছে!",
      book,
    });
  } catch (error) {
    console.error("Update Book Error:", error.message);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ── Delete Book (Admin) ───────────────────
exports.deleteBook = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: book } = await supabase
      .from("books")
      .select("pdf_url, cover_image")
      .eq("id", id)
      .single();

    // ✅ Supabase Storage থেকে PDF Delete
    if (book?.pdf_url && book.pdf_url.includes("/object/public/books/")) {
      const filePath = book.pdf_url.split("/object/public/books/")[1];
      if (filePath) {
        await supabase.storage.from("books").remove([filePath]);
      }
    }

    // ✅ Supabase Storage থেকে Cover Delete
    if (
      book?.cover_image &&
      book.cover_image.includes("/object/public/books/")
    ) {
      const filePath = book.cover_image.split("/object/public/books/")[1];
      if (filePath) {
        await supabase.storage.from("books").remove([filePath]);
      }
    }

    await supabase.from("books").delete().eq("id", id);

    res.status(200).json({
      success: true,
      message: "বই সফলভাবে Delete হয়েছে!",
    });
  } catch (error) {
    console.error("Delete Book Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Add Discount (Admin) ──────────────────
exports.addDiscount = async (req, res) => {
  try {
    const { id } = req.params;
    const { discount_price, discount_start, discount_end } = req.body;

    if (!discount_price || !discount_end) {
      return res.status(400).json({
        success: false,
        message: "Discount Price এবং End Date দিন!",
      });
    }

    const { data: book, error } = await supabase
      .from("books")
      .update({
        discount_price: parseFloat(discount_price),
        discount_start: discount_start || new Date(),
        discount_end,
        updated_at: new Date(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Add Discount Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Discount দিতে সমস্যা হয়েছে!",
        error: error.message,
      });
    }

    res.status(200).json({
      success: true,
      message: "Discount সফলভাবে যোগ হয়েছে!",
      book,
    });
  } catch (error) {
    console.error("Add Discount Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Remove Discount (Admin) ───────────────
exports.removeDiscount = async (req, res) => {
  try {
    const { id } = req.params;

    await supabase
      .from("books")
      .update({
        discount_price: null,
        discount_start: null,
        discount_end: null,
        updated_at: new Date(),
      })
      .eq("id", id);

    res.status(200).json({
      success: true,
      message: "Discount সরানো হয়েছে!",
    });
  } catch (error) {
    console.error("Remove Discount Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Save / Unsave Book ────────────────────
exports.saveBook = async (req, res) => {
  try {
    const { bookId } = req.body;

    const { data: existing } = await supabase
      .from("saved_books")
      .select("id")
      .eq("user_id", req.user.id)
      .eq("book_id", bookId)
      .maybeSingle(); // ✅ single() এর বদলে maybeSingle() — error হবে না

    if (existing) {
      await supabase.from("saved_books").delete().eq("id", existing.id);
      return res.status(200).json({
        success: true,
        saved: false,
        message: "বই Saved থেকে সরানো হয়েছে!",
      });
    }

    await supabase.from("saved_books").insert([
      {
        user_id: req.user.id,
        book_id: bookId,
      },
    ]);

    res.status(200).json({
      success: true,
      saved: true,
      message: "বই Save হয়েছে!",
    });
  } catch (error) {
    console.error("Save Book Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get Saved Books ───────────────────────
exports.getSavedBooks = async (req, res) => {
  try {
    const { data: saved, error } = await supabase
      .from("saved_books")
      .select(
        "book_id, books(id, title, author, cover_image, price, discount_price, discount_end, is_free)",
      )
      .eq("user_id", req.user.id);

    if (error) {
      console.error("Get Saved Books Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Saved Books লোড করতে সমস্যা!",
        error: error.message,
      });
    }

    res.status(200).json({
      success: true,
      books: saved.map((s) => s.books),
    });
  } catch (error) {
    console.error("Get Saved Books Error:", error.message);
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};
