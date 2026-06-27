const express = require("express");
const router = express.Router();
const {
  addBook,
  getAllBooks,
  getBook,
  readBook,
  updateBook,
  deleteBook,
  addDiscount,
  removeDiscount,
  saveBook,
  getSavedBooks,
  uploadMiddleware,
} = require("../controllers/book.controller");
const { protect, adminOnly } = require("../middleware/auth.middleware");

// Public Routes
router.get("/", getAllBooks);
router.get("/:id", getBook);

// Protected Routes (Login লাগবে)
router.get("/:id/read", protect, readBook);
router.post("/save", protect, saveBook);
router.get("/saved/list", protect, getSavedBooks);

// Admin Routes
router.post("/", protect, adminOnly, uploadMiddleware, addBook);
router.put("/:id", protect, adminOnly, uploadMiddleware, updateBook);
router.delete("/:id", protect, adminOnly, deleteBook);
router.post("/:id/discount", protect, adminOnly, addDiscount);
router.delete("/:id/discount", protect, adminOnly, removeDiscount);

module.exports = router;
