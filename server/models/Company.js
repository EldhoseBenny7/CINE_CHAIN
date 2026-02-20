import mongoose from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["main", "sub"], default: "sub" }
  },
  { _id: false }
);

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    customType: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    location: { type: String, trim: true, default: "" },
    profileImage: { type: String, default: "" },
    admins: { type: [adminSchema], default: [] },
    followers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: []
    },
    followersCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export default mongoose.model("Company", companySchema);
