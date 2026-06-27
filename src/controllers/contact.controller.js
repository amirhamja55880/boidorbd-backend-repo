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

// ── Contact Form Submit ──────────────────
exports.sendContactMessage = async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "নাম, Email এবং বার্তা দিন!",
      });
    }

    // Admin কে Email পাঠান
    await transporter.sendMail({
      from: `"BoidorBD Contact" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      replyTo: email,
      subject: `📩 নতুন Contact Message: ${subject || "সাধারণ বার্তা"}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #1a56db; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0;">📚 BoidorBD - Contact Form</h1>
          </div>
          <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
            <p><strong>নাম:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Phone:</strong> ${phone || "দেওয়া হয়নি"}</p>
            <p><strong>বিষয়:</strong> ${subject || "সাধারণ বার্তা"}</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
            <p><strong>বার্তা:</strong></p>
            <p style="background: white; padding: 15px; border-radius: 8px; color: #475569;">${message}</p>
          </div>
        </div>
      `,
    });

    // User কে Confirmation Email পাঠান
    await transporter.sendMail({
      from: `"BoidorBD" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "✅ BoidorBD - আমরা আপনার বার্তা পেয়েছি",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #1a56db; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0;">📚 BoidorBD</h1>
          </div>
          <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
            <h2 style="color: #1e293b;">আসসালামু আলাইকুম, ${name}!</h2>
            <p style="color: #475569;">আপনার বার্তা আমরা পেয়েছি। দ্রুততম সময়ে আমরা আপনার সাথে যোগাযোগ করব।</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
            <p style="color: #94a3b8; font-size: 12px; text-align: center;">
              BoidorBD — বাংলাদেশের সেরা শিক্ষামূলক প্ল্যাটফর্ম
            </p>
          </div>
        </div>
      `,
    });

    res.status(200).json({
      success: true,
      message: "আপনার বার্তা পাঠানো হয়েছে! আমরা শীঘ্রই যোগাযোগ করব।",
    });
  } catch (error) {
    console.error("Contact Form Error:", error);
    res.status(500).json({
      success: false,
      message: "বার্তা পাঠাতে সমস্যা হয়েছে! আবার চেষ্টা করুন।",
    });
  }
};
