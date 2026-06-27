const express = require("express");
const router = express.Router();
const {
  getAllUsers,
  blockUser,
  updateRole,
  getUser,
} = require("../controllers/user.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

// Admin Routes
router.get("/", protect, adminOnly, getAllUsers);
router.get("/:id", protect, adminOnly, getUser);
router.patch("/:id/block", protect, adminOnly, blockUser);
router.patch("/:id/role", protect, adminOnly, updateRole);

module.exports = router;
