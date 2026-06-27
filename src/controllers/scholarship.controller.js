// scholarship Controller
const supabase = require("../config/supabase");

// ── Add Scholarship (Admin) ──────────────
exports.addScholarship = async (req, res) => {
  try {
    const {
      title,
      description,
      country,
      university,
      level,
      amount,
      scholarship_type,
      deadline,
      requirements,
      application_link,
    } = req.body;

    if (!title || !country) {
      return res.status(400).json({
        success: false,
        message: "শিরোনাম এবং দেশ দিন!",
      });
    }

    const { data: scholarship, error } = await supabase
      .from("scholarships")
      .insert([
        {
          title,
          description,
          country,
          university,
          level,
          amount,
          scholarship_type,
          deadline,
          requirements,
          application_link,
          is_active: true,
        },
      ])
      .select()
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Scholarship যোগ করতে সমস্যা হয়েছে!",
      });
    }

    res.status(201).json({
      success: true,
      message: "Scholarship সফলভাবে যোগ হয়েছে!",
      scholarship,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get All Scholarships ─────────────────
exports.getAllScholarships = async (req, res) => {
  try {
    const {
      country,
      level,
      scholarship_type,
      search,
      page = 1,
      limit = 12,
    } = req.query;

    let query = supabase
      .from("scholarships")
      .select(
        "id, title, country, university, level, amount, scholarship_type, deadline, application_link, views, created_at",
      )
      .eq("is_active", true)
      .order("deadline", { ascending: true });

    if (country) query = query.eq("country", country);
    if (level) query = query.eq("level", level);
    if (scholarship_type)
      query = query.eq("scholarship_type", scholarship_type);

    if (search) {
      query = query.or(
        `title.ilike.%${search}%,country.ilike.%${search}%,university.ilike.%${search}%`,
      );
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data: scholarships, error } = await query;

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Scholarships লোড করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      count: scholarships.length,
      scholarships,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get Single Scholarship ───────────────
exports.getScholarship = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: scholarship, error } = await supabase
      .from("scholarships")
      .select("*")
      .eq("id", id)
      .eq("is_active", true)
      .single();

    if (error || !scholarship) {
      return res.status(404).json({
        success: false,
        message: "Scholarship পাওয়া যায়নি!",
      });
    }

    // Views বাড়ান
    await supabase
      .from("scholarships")
      .update({ views: scholarship.views + 1 })
      .eq("id", id);

    res.status(200).json({
      success: true,
      scholarship,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Update Scholarship (Admin) ───────────
exports.updateScholarship = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body, updated_at: new Date() };

    const { data: scholarship, error } = await supabase
      .from("scholarships")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Scholarship Update করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Scholarship সফলভাবে Update হয়েছে!",
      scholarship,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Delete Scholarship (Admin) ───────────
exports.deleteScholarship = async (req, res) => {
  try {
    const { id } = req.params;

    await supabase.from("scholarships").delete().eq("id", id);

    res.status(200).json({
      success: true,
      message: "Scholarship সফলভাবে Delete হয়েছে!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};
