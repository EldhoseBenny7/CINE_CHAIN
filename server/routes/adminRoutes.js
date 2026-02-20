import express from "express";
import {
  deleteUser,
  getUserByIdAdmin,
  getUserCount,
  getUsers
} from "../controllers/adminController.js";
import {
  acceptRecruiterRequest,
  getRecruiterRequests,
  getRecruiters,
  rejectRecruiterRequest,
  removeRecruiter
} from "../controllers/recruiterController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/users", protect, adminOnly, getUsers);
router.get("/users/search", protect, adminOnly, getUsers);
router.get("/users/count", protect, adminOnly, getUserCount);
router.get("/users/:id", protect, adminOnly, getUserByIdAdmin);
router.delete("/users/:id", protect, adminOnly, deleteUser);
router.get("/recruiter-requests", protect, adminOnly, getRecruiterRequests);
router.patch(
  "/recruiter-requests/:id/accept",
  protect,
  adminOnly,
  acceptRecruiterRequest
);
router.patch(
  "/recruiter-requests/:id/reject",
  protect,
  adminOnly,
  rejectRecruiterRequest
);
router.get("/recruiters", protect, adminOnly, getRecruiters);
router.patch("/recruiters/:id/remove", protect, adminOnly, removeRecruiter);

export default router;
