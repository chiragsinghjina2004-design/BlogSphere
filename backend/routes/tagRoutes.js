const express = require("express");
const { getPublicTags } = require("../controllers/tagController");

const router = express.Router();

router.get("/", getPublicTags);

module.exports = router;
