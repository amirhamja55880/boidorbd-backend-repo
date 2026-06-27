const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const app = express();

// ── Security ─────────────────────────────
app.use(helmet());
app.use(cookieParser());

// ── Rate Limit ───────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    success: false,
    message: "অনেক বেশি Request! কিছুক্ষণ পর আবার চেষ্টা করুন।",
  },
});
app.use("/api/", limiter);

// ── CORS ─────────────────────────────────
app.use(
  cors({
    origin: [
      process.env.FRONTEND_URL || "http://localhost:3000",
      process.env.ADMIN_URL || "http://localhost:3001",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  }),
);

// ── Body Parser ──────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ── Logger ───────────────────────────────
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// ── Routes ───────────────────────────────
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/books", require("./routes/book.routes"));
app.use("/api/orders", require("./routes/order.routes"));
app.use("/api/suggestions", require("./routes/suggestion.routes"));
app.use("/api/scholarships", require("./routes/scholarship.routes"));
app.use("/api/users", require("./routes/user.routes"));
app.use("/api/admin", require("./routes/admin.routes"));
app.use("/api/notifications", require("./routes/notification.routes"));
app.use("/api/ai", require("./routes/ai.routes"));
app.use("/api/contact", require("./routes/contact.routes"));

// ── Health Check ─────────────────────────
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "🎓 EduBD API চলছে!",
    version: "1.0.0",
    time: new Date().toISOString(),
  });
});

// ── 404 ──────────────────────────────────
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route পাওয়া যায়নি!",
  });
});

// ── Error Handler ────────────────────────
app.use((err, req, res, next) => {
  console.error("❌ Error:", err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Server Error হয়েছে!",
  });
});

// ── Start ────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════╗
║  🎓 EduBD Server চালু হয়েছে!    ║
║  Port: ${PORT}                       ║
║  Mode: ${process.env.NODE_ENV || "development"}              ║
╚══════════════════════════════════╝
  `);
});
