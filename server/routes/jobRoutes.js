import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  applyToJob,
  createJob,
  deleteJob,
  getJobApplicants,
  getJobById,
  getJobs,
  getRecruiterJobs,
  updateJobStatus
} from "../controllers/jobController.js";

const router = express.Router();

router.get("/", protect, getJobs);
router.post("/", protect, createJob);
router.get("/posted", protect, getRecruiterJobs);
router.get("/:id", protect, getJobById);
router.patch("/:id/status", protect, updateJobStatus);
router.patch("/:id/delete", protect, deleteJob);
router.post("/:id/apply", protect, applyToJob);
router.get("/:id/applicants", protect, getJobApplicants);

export default router;
