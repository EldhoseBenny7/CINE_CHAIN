import mongoose from "mongoose";

const recruiterRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      unique: true,
      default: () => new mongoose.Types.ObjectId().toString()
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    userName: { type: String, required: true, trim: true },
    userEmail: { type: String, required: true, trim: true, lowercase: true },
    reason: { type: String, required: true, trim: true },
    professionalLink: { type: String, required: true, trim: true },
    experience: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Pending", "Accepted", "Rejected", "Removed"],
      default: "Pending"
    },
    adminMessage: { type: String, default: "", trim: true }
  },
  { timestamps: true }
);

export default mongoose.model("RecruiterRequest", recruiterRequestSchema);
