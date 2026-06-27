const express = require("express");
const router = express.Router();
const {
  addSuggestion,
  getAllSuggestions,
  getSuggestion,
  updateSuggestion,
  deleteSuggestion,
} = require("../controllers/suggestion.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

// Public Routes
router.get("/", getAllSuggestions);
router.get("/:id", getSuggestion);

// Admin Routes
router.post("/", protect, adminOnly, addSuggestion);
router.put("/:id", protect, adminOnly, updateSuggestion);
router.delete("/:id", protect, adminOnly, deleteSuggestion);

module.exports = router;
