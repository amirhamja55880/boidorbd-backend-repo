// suggestion Controller
const supabase = require("../config/supabase");

// ── Add Suggestion (Admin) ───────────────
exports.addSuggestion = async (req, res) => {
  try {
    const {
      title,
      content,
      exam_type,
      subject,
      class_level,
      department,
      semester,
      year,
      is_important,
      is_premium,
    } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: "শিরোনাম এবং বিষয়বস্তু দিন!",
      });
    }

    const { data: suggestion, error } = await supabase
      .from("suggestions")
      .insert([
        {
          title,
          content,
          exam_type,
          subject,
          class_level,
          department,
          semester,
          year,
          is_important: is_important || false,
          is_premium: is_premium || false,
          is_active: true,
        },
      ])
      .select()
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Suggestion যোগ করতে সমস্যা হয়েছে!",
      });
    }

    res.status(201).json({
      success: true,
      message: "Suggestion সফলভাবে যোগ হয়েছে!",
      suggestion,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get All Suggestions ──────────────────
exports.getAllSuggestions = async (req, res) => {
  try {
    const {
      exam_type,
      subject,
      class_level,
      department,
      semester,
      year,
      is_important,
      search,
      page = 1,
      limit = 12,
    } = req.query;

    let query = supabase
      .from("suggestions")
      .select(
        "id, title, exam_type, subject, class_level, department, semester, year, is_important, is_premium, views, created_at",
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (exam_type) query = query.eq("exam_type", exam_type);
    if (subject) query = query.eq("subject", subject);
    if (class_level) query = query.eq("class_level", class_level);
    if (department) query = query.eq("department", department);
    if (semester) query = query.eq("semester", semester);
    if (year) query = query.eq("year", year);
    if (is_important === "true") query = query.eq("is_important", true);

    if (search) {
      query = query.or(
        `title.ilike.%${search}%,subject.ilike.%${search}%,exam_type.ilike.%${search}%`,
      );
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data: suggestions, error } = await query;

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Suggestions লোড করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      count: suggestions.length,
      suggestions,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get Single Suggestion ────────────────
exports.getSuggestion = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: suggestion, error } = await supabase
      .from("suggestions")
      .select("*")
      .eq("id", id)
      .eq("is_active", true)
      .single();

    if (error || !suggestion) {
      return res.status(404).json({
        success: false,
        message: "Suggestion পাওয়া যায়নি!",
      });
    }

    // Premium Check
    if (suggestion.is_premium && req.user?.subscription_type === "free") {
      return res.status(403).json({
        success: false,
        message: "এই Suggestion Premium Members এর জন্য!",
      });
    }

    // Views বাড়ান
    await supabase
      .from("suggestions")
      .update({ views: suggestion.views + 1 })
      .eq("id", id);

    res.status(200).json({
      success: true,
      suggestion,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Update Suggestion (Admin) ────────────
exports.updateSuggestion = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body, updated_at: new Date() };

    const { data: suggestion, error } = await supabase
      .from("suggestions")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Suggestion Update করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Suggestion সফলভাবে Update হয়েছে!",
      suggestion,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Delete Suggestion (Admin) ────────────
exports.deleteSuggestion = async (req, res) => {
  try {
    const { id } = req.params;

    await supabase.from("suggestions").delete().eq("id", id);

    res.status(200).json({
      success: true,
      message: "Suggestion সফলভাবে Delete হয়েছে!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};
