import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  getMyApplications,
  updateApplicationStatus
} from "../controllers/jobController.js";

const router = express.Router();

router.get("/me", protect, getMyApplications);
router.patch("/:id/status", protect, updateApplicationStatus);

export default router;
