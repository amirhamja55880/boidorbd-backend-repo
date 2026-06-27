const jwt = require("jsonwebtoken");
const supabase = require("../config/supabase");

// Token Verify
const protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization?.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    } else if (req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "প্রথমে Login করুন!",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", decoded.id)
      .single();

    if (error || !user) {
      return res.status(401).json({
        success: false,
        message: "User পাওয়া যায়নি!",
      });
    }

    if (user.is_blocked) {
      return res.status(403).json({
        success: false,
        message: "আপনার Account Block করা হয়েছে!",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Token Invalid!",
    });
  }
};

// Admin Only
const adminOnly = (req, res, next) => {
  if (!["admin", "super_admin"].includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Admin Permission নেই!",
    });
  }
  next();
};

// Premium Only
const premiumOnly = (req, res, next) => {
  if (req.user.subscription_type === "free") {
    return res.status(403).json({
      success: false,
      message: "এই Content Premium Members এর জন্য!",
    });
  }
  next();
};

module.exports = { protect, adminOnly, premiumOnly };
