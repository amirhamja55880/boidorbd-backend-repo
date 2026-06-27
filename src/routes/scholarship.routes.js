const express = require("express");
const router = express.Router();
const {
  addScholarship,
  getAllScholarships,
  getScholarship,
  updateScholarship,
  deleteScholarship,
} = require("../controllers/scholarship.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

// Public Routes
router.get("/", getAllScholarships);
router.get("/:id", getScholarship);

// Admin Routes
router.post("/", protect, adminOnly, addScholarship);
router.put("/:id", protect, adminOnly, updateScholarship);
router.delete("/:id", protect, adminOnly, deleteScholarship);

module.exports = router;
