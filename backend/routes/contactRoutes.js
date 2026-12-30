const express = require("express");
const { submitContactMessage } = require("../controllers/contactController");
const { contactRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.post("/", contactRateLimiter, submitContactMessage);

module.exports = router;
