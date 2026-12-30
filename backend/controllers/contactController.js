const ContactMessage = require("../models/ContactMessage");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * POST /api/contact
 * Public: validates and stores a contact inquiry with server-enforced status 'new'.
 */
async function submitContactMessage(req, res, next) {
  try {
    const body = req.body || {};
    const { name, email, subject, message } = body;

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return next(
        createHttpError("Name must be between 2 and 100 characters.", 400)
      );
    }

    if (
      typeof email !== "string" ||
      email.trim().length > 254 ||
      !EMAIL_REGEX.test(email.trim())
    ) {
      return next(createHttpError("Please provide a valid email address.", 400));
    }

    if (
      typeof subject !== "string" ||
      subject.trim().length < 3 ||
      subject.trim().length > 180
    ) {
      return next(
        createHttpError("Subject must be between 3 and 180 characters.", 400)
      );
    }

    if (
      typeof message !== "string" ||
      message.trim().length < 10 ||
      message.trim().length > 3000
    ) {
      return next(
        createHttpError(
          "Message must be between 10 and 3000 characters.",
          400
        )
      );
    }

    let created;
    try {
      created = await ContactMessage.create({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        subject: subject.trim(),
        message: message.trim(),
        // Always enforce 'new' on the server regardless of client payload
        status: "new",
      });
    } catch (dbError) {
      if (dbError.name === "ValidationError") {
        return next(dbError);
      }
      console.error("Contact message persistence failed:", dbError.message);
      return next(
        createHttpError(
          "Unable to submit contact message right now. Please try again later.",
          500
        )
      );
    }

    return res.status(201).json({
      success: true,
      message: "Your message has been received. Thank you for reaching out.",
      data: {
        contactMessage: {
          id: String(created._id),
          name: created.name,
          email: created.email,
          subject: created.subject,
          status: created.status,
          createdAt: created.createdAt,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  submitContactMessage,
};
