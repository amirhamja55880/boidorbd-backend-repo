const supabase = require("../config/supabase");

// ── Get All Users (Admin) ─────────────────
exports.getAllUsers = async (req, res) => {
  try {
    const { data: users, error } = await supabase
      .from("users")
      .select(
        "id, name, email, avatar, phone, role, subscription_type, is_verified, is_blocked, created_at",
      )
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Users লোড করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Block/Unblock User (Admin) ────────────
exports.blockUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_blocked } = req.body;

    // Admin কে Block করা যাবে না
    const { data: user } = await supabase
      .from("users")
      .select("role")
      .eq("id", id)
      .single();

    if (user?.role === "admin") {
      return res.status(400).json({
        success: false,
        message: "Admin কে Block করা যাবে না!",
      });
    }

    const { error } = await supabase
      .from("users")
      .update({ is_blocked, updated_at: new Date() })
      .eq("id", id);

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Update করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      message: is_blocked ? "User Block হয়েছে!" : "User Unblock হয়েছে!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Update Role (Admin) ───────────────────
exports.updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!["student", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Role!",
      });
    }

    // নিজের Role পরিবর্তন করা যাবে না
    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "নিজের Role পরিবর্তন করা যাবে না!",
      });
    }

    const { error } = await supabase
      .from("users")
      .update({ role, updated_at: new Date() })
      .eq("id", id);

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Role Update করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      message: `Role "${role}" করা হয়েছে!`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};

// ── Get Single User (Admin) ───────────────
exports.getUser = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: user, error } = await supabase
      .from("users")
      .select(
        "id, name, email, avatar, phone, role, subscription_type, is_verified, is_blocked, created_at",
      )
      .eq("id", id)
      .single();

    if (error || !user) {
      return res.status(404).json({
        success: false,
        message: "User পাওয়া যায়নি!",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};
