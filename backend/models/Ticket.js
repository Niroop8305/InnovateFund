import mongoose from "mongoose";

const ticketSchema = new mongoose.Schema(
  {
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      required: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      enum: ["bug", "billing", "account", "feature_request", "other"],
      default: "other",
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "closed"],
      default: "open",
    },
    adminReply: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    adminNotes: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    resolvedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

ticketSchema.index({ creator: 1, createdAt: -1 });
ticketSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("Ticket", ticketSchema);
