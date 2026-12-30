const express = require("express");
const {
  getPublicAuthors,
  getPublicAuthorById,
} = require("../controllers/authorController");

const router = express.Router();

router.get("/", getPublicAuthors);
router.get("/:id", getPublicAuthorById);

module.exports = router;
