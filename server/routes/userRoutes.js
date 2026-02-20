import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import {
  acceptConnectionRequest,
  cancelConnectionRequest,
  getConnectionRequests,
  getConnections,
  getCurrentUser,
  getSuggestions,
  getUserById,
  searchUsers,
  rejectConnectionRequest,
  removeConnection,
  requestConnection,
  updateProfile
} from "../controllers/userController.js";
import {
  createRecruiterRequest,
  getMyRecruiterRequest
} from "../controllers/recruiterController.js";
import {
  addComment,
  addReply,
  createPost,
  deletePost,
  deleteComment,
  deleteReply,
  getConnectionFeed,
  getUserPosts,
  getUserPostsById,
  toggleReplyLike,
  toggleCommentLike,
  toggleLike
} from "../controllers/postController.js";
import { protect } from "../middleware/authMiddleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, "..", "uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) {
    return cb(null, true);
  }

  req.fileValidationError = "Only image or video files are allowed.";
  return cb(null, false);
};

const upload = multer({ storage, fileFilter });

const router = express.Router();

router.get("/me", protect, getCurrentUser);
router.put("/profile", protect, updateProfile);
router.get("/search", protect, searchUsers);
router.get("/suggestions", protect, getSuggestions);
router.get("/connections", protect, getConnections);
router.get("/connections/requests", protect, getConnectionRequests);
router.get("/recruiter-requests/me", protect, getMyRecruiterRequest);
router.post("/recruiter-requests", protect, createRecruiterRequest);
router.post("/connections/request/:id", protect, requestConnection);
router.post("/connections/requests/:id/accept", protect, acceptConnectionRequest);
router.post("/connections/requests/:id/reject", protect, rejectConnectionRequest);
router.post("/connections/requests/:id/cancel", protect, cancelConnectionRequest);
router.delete("/connections/:id", protect, removeConnection);
router.get("/profile/:id", protect, getUserById);
router.get("/profile/:id/posts", protect, getUserPostsById);
router.get("/feed", protect, getConnectionFeed);
router.get("/posts", protect, getUserPosts);
router.post("/posts", protect, upload.single("media"), createPost);
router.delete("/posts/:id", protect, deletePost);
router.post("/posts/:id/like", protect, toggleLike);
router.post("/posts/:id/comment", protect, addComment);
router.post("/posts/:id/comments/:commentId/like", protect, toggleCommentLike);
router.post("/posts/:id/comments/:commentId/reply", protect, addReply);
router.post(
  "/posts/:id/comments/:commentId/replies/:replyId/like",
  protect,
  toggleReplyLike
);
router.delete("/posts/:id/comments/:commentId", protect, deleteComment);
router.delete("/posts/:id/comments/:commentId/replies/:replyId", protect, deleteReply);

export default router;
