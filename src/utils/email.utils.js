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

// ── Verification Email ───────────────────
const sendVerificationEmail = async (email, name, code) => {
  const mailOptions = {
    from: `"BoidorBD" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "✅ BoidorBD - Email Verification",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1a56db; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">📚 BoidorBD</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
          <h2 style="color: #1e293b;">আসসালামু আলাইকুম, ${name}!</h2>
          <p style="color: #475569;">আপনার Email Verify করতে নিচের Code টি ব্যবহার করুন:</p>
          <div style="background: #1a56db; color: white; font-size: 36px; 
                      font-weight: bold; text-align: center; padding: 20px; 
                      border-radius: 10px; letter-spacing: 8px; margin: 20px 0;">
            ${code}
          </div>
          <p style="color: #94a3b8; font-size: 14px;">
            এই Code টি <strong>10 মিনিট</strong> পর্যন্ত Valid থাকবে।
          </p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
          <p style="color: #94a3b8; font-size: 12px; text-align: center;">
            BoidorBD — বাংলাদেশের সেরা শিক্ষামূলক প্ল্যাটফর্ম
          </p>
        </div>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
};

// ── Password Reset Email ─────────────────
const sendPasswordResetEmail = async (email, name, code) => {
  const mailOptions = {
    from: `"BoidorBD" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "🔐 BoidorBD - Password Reset",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1a56db; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">📚 BoidorBD</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
          <h2 style="color: #1e293b;">Password Reset</h2>
          <p style="color: #475569;">আপনার Password Reset করতে নিচের Code টি ব্যবহার করুন:</p>
          <div style="background: #ef4444; color: white; font-size: 36px; 
                      font-weight: bold; text-align: center; padding: 20px; 
                      border-radius: 10px; letter-spacing: 8px; margin: 20px 0;">
            ${code}
          </div>
          <p style="color: #94a3b8; font-size: 14px;">
            এই Code টি <strong>1 ঘণ্টা</strong> পর্যন্ত Valid থাকবে।
          </p>
          <p style="color: #ef4444; font-size: 14px;">
            ⚠️ আপনি যদি Password Reset না চেয়ে থাকেন তাহলে এই Email টি Ignore করুন।
          </p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
          <p style="color: #94a3b8; font-size: 12px; text-align: center;">
            BoidorBD — বাংলাদেশের সেরা শিক্ষামূলক প্ল্যাটফর্ম
          </p>
        </div>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
};

// ── Order Confirmation Email ─────────────
const sendOrderConfirmationEmail = async (email, name, orderId) => {
  const mailOptions = {
    from: `"BoidorBD" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "🎉 BoidorBD - Order Confirm হয়েছে!",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1a56db; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">📚 BoidorBD</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
          <div style="text-align: center; margin-bottom: 20px;">
            <div style="font-size: 60px;">🎉</div>
            <h2 style="color: #10b981;">Order Confirm হয়েছে!</h2>
          </div>
          <p style="color: #475569;">আসসালামু আলাইকুম <strong>${name}</strong>,</p>
          <p style="color: #475569;">আপনার Order সফলভাবে Confirm হয়েছে!</p>
          
          <div style="background: #e8f0fe; border-radius: 10px; padding: 15px; margin: 20px 0;">
            <p style="margin: 0; color: #1a56db;">
              <strong>Order ID:</strong> #${orderId.slice(0, 8).toUpperCase()}
            </p>
          </div>

          <div style="background: #d1fae5; border-radius: 10px; padding: 15px; margin: 20px 0;">
            <p style="margin: 0; color: #065f46; font-size: 16px;">
              ⏰ <strong>৩০ মিনিট - ১ ঘণ্টার মধ্যে</strong> ডেলিভারি প্রক্রিয়া শুরু হবে।
            </p>
          </div>

          <p style="color: #475569;">
            যেকোনো সমস্যায় আমাদের সাথে যোগাযোগ করুন।
          </p>

          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
          <p style="color: #94a3b8; font-size: 12px; text-align: center;">
            BoidorBD — বাংলাদেশের সেরা শিক্ষামূলক প্ল্যাটফর্ম
          </p>
        </div>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendOrderConfirmationEmail,
};
