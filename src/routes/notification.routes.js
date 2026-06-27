const express = require("express");
const router = express.Router();
const {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  sendToAll,
  sendToUser,
} = require("../controllers/notification.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

// Protected Routes (Login লাগবে)
router.get("/", protect, getMyNotifications);
router.patch("/:id/read", protect, markAsRead);
router.patch("/read-all", protect, markAllAsRead);
router.delete("/:id", protect, deleteNotification);

// Admin Routes
router.post("/send-all", protect, adminOnly, sendToAll);
router.post("/send-user", protect, adminOnly, sendToUser);

module.exports = router;
