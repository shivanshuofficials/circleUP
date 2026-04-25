const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
    },
    email: {
      type: String,
    },
    password: {
      type: String,
    },
    anonymousName: {
      type: String,
    },
    goals: [
      {
        type: String,
      },
    ],
    picture: {
      type: String,
    },
    // In userSchema
    friends: [
      {
        friend: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        showName: {
          type: Boolean,
          default: false,
        },
        showButton: {
          type: Boolean,
          default: true,
        },
        wantsToShowName: {
          // New field
          type: Boolean,
          default: false,
        },
        accepted: {
          type: Boolean,
          default: false,
        },
      },
    ],
    friendRequests: [
      {
        from: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        status: {
          type: String,
          enum: ["pending", "accepted", "rejected"],
          default: "pending",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    location: {
      type: String,
    },
  },

  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);
module.exports = User;
