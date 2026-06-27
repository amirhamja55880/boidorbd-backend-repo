const express = require("express");
const router = express.Router();
const {
  getPaymentInfo,
  createOrder,
  getMyOrders,
  getOrder,
  confirmOrder,
  updateOrderStatus,
  getAllOrders,
} = require("../controllers/order.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

// Public Routes
router.get("/payment-info", getPaymentInfo);

// Protected Routes (Login লাগবে)
router.post("/", protect, createOrder);
router.get("/my", protect, getMyOrders);
router.get("/:id", protect, getOrder);

// Admin Routes
router.get("/", protect, adminOnly, getAllOrders);
router.patch("/:id/confirm", protect, adminOnly, confirmOrder);
router.patch("/:id/status", protect, adminOnly, updateOrderStatus);

module.exports = router;
