const mongoose = require("mongoose");

const likeSchema = new mongoose.Schema(
  {
    blog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Blog",
      required: [true, "Blog reference is required"],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Prevent duplicate likes from the same user on the same blog
likeSchema.index({ blog: 1, user: 1 }, { unique: true });
likeSchema.index({ user: 1, createdAt: -1 });

const Like = mongoose.model("Like", likeSchema);

module.exports = Like;
