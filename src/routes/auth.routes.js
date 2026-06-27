const express = require("express");
const router = express.Router();
const {
  register,
  verifyEmail,
  resendCode,
  login,
  logout,
  getProfile,
  forgotPassword,
  resetPassword,
  verifyResetCode,
  updateProfile, // ← নতুন
  changePassword, // ← নতুন
  avatarUploadMiddleware, // ← নতুন
} = require("../controllers/auth.controller");
const { protect } = require("../middleware/auth.middleware");

// Public Routes
router.post("/register", register);
router.post("/verify-email", verifyEmail);
router.post("/resend-code", resendCode);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/verify-reset-code", verifyResetCode);

// Protected Routes
router.get("/logout", protect, logout);
router.get("/profile", protect, getProfile);
router.put("/profile", protect, avatarUploadMiddleware, updateProfile); // ← নতুন
router.put("/change-password", protect, changePassword); // ← নতুন

module.exports = router;

// ── Verify Reset Code ─────────────────────
exports.verifyResetCode = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        message: "Email এবং Code দিন!",
      });
    }

    const { data: user, error } = await supabase
      .from("users")
      .select("verification_code, verification_expiry")
      .eq("email", email)
      .single();

    if (error || !user) {
      return res.status(404).json({
        success: false,
        message: "User পাওয়া যায়নি!",
      });
    }

    if (user.verification_code !== code) {
      return res.status(400).json({
        success: false,
        message: "Code সঠিক নয়!",
      });
    }

    if (new Date() > new Date(user.verification_expiry)) {
      return res.status(400).json({
        success: false,
        message: "Code এর সময় শেষ! আবার চেষ্টা করুন।",
      });
    }

    res.status(200).json({
      success: true,
      message: "Code সঠিক হয়েছে!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server Error হয়েছে!",
    });
  }
};
