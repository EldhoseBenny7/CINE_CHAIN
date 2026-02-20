import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    jobId: {
      type: String,
      unique: true,
      default: () => new mongoose.Types.ObjectId().toString()
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true
    },
    recruiterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    skills: { type: [String], default: [] },
    experience: { type: String, required: true, trim: true },
    salary: { type: String, required: true, trim: true },
    benefits: { type: String, default: "", trim: true },
    mode: {
      type: String,
      enum: ["Online", "On-site", "Hybrid", "Other"],
      default: "Online"
    },
    location: { type: String, default: "", trim: true },
    applicationLimit: { type: Number, required: true, min: 1 },
    applicationCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["Open", "Closed"],
      default: "Open"
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    clientRequestId: { type: String, default: null }
  },
  { timestamps: true }
);

jobSchema.index({ recruiterId: 1, clientRequestId: 1 }, { unique: true, sparse: true });
jobSchema.index({ status: 1, isDeleted: 1, createdAt: -1 });

export default mongoose.model("Job", jobSchema);
