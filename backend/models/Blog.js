const mongoose = require("mongoose");
const { isValidHttpUrl } = require("../utils/urlValidation");

const blogSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Blog title is required"],
      trim: true,
      minlength: [5, "Title must be at least 5 characters"],
      maxlength: [180, "Title cannot exceed 180 characters"],
    },
    slug: {
      type: String,
      required: [true, "Blog slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    excerpt: {
      type: String,
      required: [true, "Blog excerpt is required"],
      trim: true,
      maxlength: [400, "Excerpt cannot exceed 400 characters"],
    },
    content: {
      type: String,
      required: [true, "Blog content is required"],
      trim: true,
    },
    coverImage: {
      type: String,
      trim: true,
      maxlength: [1000, "Cover image URL cannot exceed 1000 characters"],
      validate: {
        validator: (value) => !value || isValidHttpUrl(value),
        message: "Cover image URL must be a valid HTTP or HTTPS URL",
      },
      default: "",
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Blog author is required"],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Blog category is required"],
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    views: {
      type: Number,
      default: 0,
      min: [0, "Views cannot be negative"],
    },
    readingTime: {
      type: Number,
      default: 1,
      min: [1, "Reading time must be at least 1 minute"],
    },
    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

blogSchema.index({ author: 1, status: 1, createdAt: -1 });
blogSchema.index({ status: 1, author: 1, publishedAt: -1 });
blogSchema.index({ category: 1, status: 1, publishedAt: -1 });
blogSchema.index({ status: 1, publishedAt: -1, _id: -1 });
blogSchema.index({ status: 1, views: -1, publishedAt: -1, _id: -1 });
blogSchema.index({ status: 1, tags: 1, publishedAt: -1 });
blogSchema.index({ isFeatured: 1, status: 1 });

const Blog = mongoose.model("Blog", blogSchema);

module.exports = Blog;
