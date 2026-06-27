const bcrypt = require("bcryptjs");
const supabase = require("../config/supabase");
const { sendTokenResponse } = require("../utils/jwt.utils");
const {
  sendVerificationEmail,
  sendPasswordResetEmail,
} = require("../utils/email.utils");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const multer = require("multer");

// Memory তে Temp Data রাখব
const tempUsers = new Map();

// B2 Client (Avatar Upload এর জন্য)
const b2Client = new S3Client({
  endpoint: `https://${process.env.B2_ENDPOINT}`,
  region: process.env.B2_REGION || "us-west-004",
  credentials: {
    accessKeyId: process.env.B2_ACCOUNT_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
  },
});

// Multer — Avatar Upload
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("শুধু Image File Upload করুন!"), false);
    }
  },
}).single("avatar");

exports.avatarUploadMiddleware = avatarUpload;

// ── Register ─────────────────────────────
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "নাম, Email এবং Password দিন!",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password কমপক্ষে ৬ অক্ষরের হতে হবে!",
      });
    }

    const { data: existingUser } = await supabase
      .from("users")
      .select("id")
      .eq("email", email)
      .single();

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "এই Email দিয়ে আগেই Account আছে!",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000,
    ).toString();
    const verificationExpiry = new Date(Date.now() + 10 * 60 * 1000);

    tempUsers.set(email, {
      name,
      email,
      password: hashedPassword,
      verificationCode,
      verificationExpiry,
    });

    setTimeout(
      () => {
        tempUsers.delete(email);
      },
      10 * 60 * 1000,
    );

    await sendVerificationEmail(email, name, verificationCode);

    res.status(201).json({
      success: true,
      message: `${email} এ Verification Code পাঠানো হয়েছে!`,
    });
  } catch (error) {
    console.error("Register Error:", error);
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Verify Email ─────────────────────────
exports.verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res
        .status(400)
        .json({ success: false, message: "Email এবং Code দিন!" });
    }

    const tempUser = tempUsers.get(email);

    if (!tempUser) {
      return res.status(400).json({
        success: false,
        message: "Code এর সময় শেষ! আবার Register করুন।",
      });
    }

    if (tempUser.verificationCode !== code) {
      return res
        .status(400)
        .json({ success: false, message: "Code সঠিক নয়!" });
    }

    if (new Date() > new Date(tempUser.verificationExpiry)) {
      tempUsers.delete(email);
      return res.status(400).json({
        success: false,
        message: "Code এর সময় শেষ! আবার Register করুন।",
      });
    }

    const { data: user, error } = await supabase
      .from("users")
      .insert([
        {
          name: tempUser.name,
          email: tempUser.email,
          password: tempUser.password,
          role: "student",
          subscription_type: "free",
          is_verified: true,
        },
      ])
      .select()
      .single();

    if (error) {
      return res
        .status(500)
        .json({ success: false, message: "Account তৈরি করতে সমস্যা হয়েছে!" });
    }

    tempUsers.delete(email);
    sendTokenResponse(user, 200, res);
  } catch (error) {
    console.error("Verify Error:", error);
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Resend Code ──────────────────────────
exports.resendCode = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email দিন!" });
    }

    const tempUser = tempUsers.get(email);

    if (!tempUser) {
      return res
        .status(400)
        .json({ success: false, message: "আগে Register করুন!" });
    }

    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    const newExpiry = new Date(Date.now() + 10 * 60 * 1000);

    tempUsers.set(email, {
      ...tempUser,
      verificationCode: newCode,
      verificationExpiry: newExpiry,
    });

    await sendVerificationEmail(email, tempUser.name, newCode);

    res
      .status(200)
      .json({ success: true, message: "নতুন Code পাঠানো হয়েছে!" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Login ────────────────────────────────
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Email এবং Password দিন!" });
    }

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .single();

    if (error || !user) {
      return res
        .status(401)
        .json({ success: false, message: "Email বা Password সঠিক নয়!" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Email বা Password সঠিক নয়!" });
    }

    if (user.is_blocked) {
      return res
        .status(403)
        .json({ success: false, message: "আপনার Account Block করা হয়েছে!" });
    }

    sendTokenResponse(user, 200, res);
  } catch (error) {
    console.error("Login Error:", error);
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Logout ───────────────────────────────
exports.logout = async (req, res) => {
  res.cookie("token", "none", {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
  res.status(200).json({ success: true, message: "Logout সফল হয়েছে!" });
};

// ── Get Profile ──────────────────────────
exports.getProfile = async (req, res) => {
  try {
    const { data: user, error } = await supabase
      .from("users")
      .select(
        "id, name, email, avatar, phone, address, city, role, subscription_type, is_verified, created_at",
      )
      .eq("id", req.user.id)
      .single();

    if (error) {
      return res
        .status(404)
        .json({ success: false, message: "User পাওয়া যায়নি!" });
    }

    res.status(200).json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Forgot Password ──────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .single();

    if (error || !user) {
      return res
        .status(404)
        .json({ success: false, message: "এই Email এ কোনো Account নেই!" });
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetExpiry = new Date(Date.now() + 60 * 60 * 1000);

    await supabase
      .from("users")
      .update({
        verification_code: resetCode,
        verification_expiry: resetExpiry,
      })
      .eq("id", user.id);

    await sendPasswordResetEmail(email, user.name, resetCode);

    res.status(200).json({
      success: true,
      message: `${email} এ Password Reset Code পাঠানো হয়েছে!`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Verify Reset Code ─────────────────────
exports.verifyResetCode = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res
        .status(400)
        .json({ success: false, message: "Email এবং Code দিন!" });
    }

    const { data: user, error } = await supabase
      .from("users")
      .select("verification_code, verification_expiry")
      .eq("email", email)
      .single();

    if (error || !user) {
      return res
        .status(404)
        .json({ success: false, message: "User পাওয়া যায়নি!" });
    }

    if (user.verification_code !== code) {
      return res
        .status(400)
        .json({ success: false, message: "Code সঠিক নয়!" });
    }

    if (new Date() > new Date(user.verification_expiry)) {
      return res.status(400).json({
        success: false,
        message: "Code এর সময় শেষ! আবার চেষ্টা করুন।",
      });
    }

    res.status(200).json({ success: true, message: "Code সঠিক হয়েছে!" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Reset Password ───────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    if (!email || !code || !newPassword) {
      return res.status(400).json({ success: false, message: "সব তথ্য দিন!" });
    }

    const { data: user, error } = await supabase
      .from("users")
      .select("id, verification_code")
      .eq("email", email)
      .single();

    if (error || !user) {
      return res
        .status(404)
        .json({ success: false, message: "User পাওয়া যায়নি!" });
    }

    if (user.verification_code !== code) {
      return res
        .status(400)
        .json({ success: false, message: "Code সঠিক নয়!" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await supabase
      .from("users")
      .update({
        password: hashedPassword,
        verification_code: null,
        verification_expiry: null,
      })
      .eq("id", user.id);

    res
      .status(200)
      .json({ success: true, message: "Password সফলভাবে পরিবর্তন হয়েছে!" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Update Profile ────────────────────────
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, address, city } = req.body;
    const updates = { updated_at: new Date() };

    if (name) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (address !== undefined) updates.address = address;
    if (city !== undefined) updates.city = city;

    // Avatar Upload → Supabase Storage
    if (req.file) {
      const ext = req.file.mimetype.split("/")[1];
      const fileName = `${req.user.id}_${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: true,
        });

      if (!uploadError) {
        const { data: urlData } = supabase.storage
          .from("avatars")
          .getPublicUrl(fileName);
        updates.avatar = urlData.publicUrl;
      }
    }

    const { data: user, error } = await supabase
      .from("users")
      .update(updates)
      .eq("id", req.user.id)
      .select(
        "id, name, email, phone, avatar, address, city, role, subscription_type, is_verified, created_at, updated_at",
      )
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        message: "Profile Update করতে সমস্যা হয়েছে!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Profile সফলভাবে Update হয়েছে!",
      user,
    });
  } catch (error) {
    console.error("Update Profile Error:", error);
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};

// ── Change Password ───────────────────────
exports.changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res
        .status(400)
        .json({ success: false, message: "বর্তমান এবং নতুন Password দিন!" });
    }

    if (new_password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "নতুন Password কমপক্ষে ৬ অক্ষর হতে হবে!",
      });
    }

    const { data: user, error: fetchError } = await supabase
      .from("users")
      .select("id, password")
      .eq("id", req.user.id)
      .single();

    if (fetchError || !user) {
      return res
        .status(404)
        .json({ success: false, message: "User পাওয়া যায়নি!" });
    }

    const isMatch = await bcrypt.compare(current_password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "বর্তমান Password ভুল!" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(new_password, salt);

    await supabase
      .from("users")
      .update({ password: hashedPassword, updated_at: new Date() })
      .eq("id", req.user.id);

    res
      .status(200)
      .json({ success: true, message: "Password সফলভাবে পরিবর্তন হয়েছে!" });
  } catch (error) {
    console.error("Change Password Error:", error);
    res.status(500).json({ success: false, message: "Server Error হয়েছে!" });
  }
};
