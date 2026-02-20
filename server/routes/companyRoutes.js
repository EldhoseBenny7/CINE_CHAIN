import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import {
  addCompanyAdmin,
  createCompany,
  getCompanyAdmins,
  getCompanyById,
  getManagedCompanies,
  promoteCompanyAdmin,
  removeCompanyAdmin,
  searchCompanies,
  toggleFollowCompany,
  updateCompany
} from "../controllers/companyController.js";
import {
  addCompanyPostComment,
  addCompanyPostReply,
  createCompanyPost,
  deleteCompanyPost,
  deleteCompanyPostComment,
  deleteCompanyPostReply,
  getCompanyPosts,
  toggleCompanyPostCommentLike,
  toggleCompanyPostLike,
  toggleCompanyPostReplyLike
} from "../controllers/companyPostController.js";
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

router.get("/managed", protect, getManagedCompanies);
router.get("/search", protect, searchCompanies);
router.post("/", protect, createCompany);
router.get("/:id", protect, getCompanyById);
router.put("/:id", protect, updateCompany);
router.post("/:id/follow", protect, toggleFollowCompany);

router.get("/:id/admins", protect, getCompanyAdmins);
router.post("/:id/admins", protect, addCompanyAdmin);
router.delete("/:id/admins/:adminId", protect, removeCompanyAdmin);
router.patch("/:id/admins/:adminId/role", protect, promoteCompanyAdmin);

router.get("/:id/posts", protect, getCompanyPosts);
router.post("/:id/posts", protect, upload.single("media"), createCompanyPost);

router.delete("/posts/:id", protect, deleteCompanyPost);
router.post("/posts/:id/like", protect, toggleCompanyPostLike);
router.post("/posts/:id/comment", protect, addCompanyPostComment);
router.post("/posts/:id/comments/:commentId/like", protect, toggleCompanyPostCommentLike);
router.post("/posts/:id/comments/:commentId/reply", protect, addCompanyPostReply);
router.post(
  "/posts/:id/comments/:commentId/replies/:replyId/like",
  protect,
  toggleCompanyPostReplyLike
);
router.delete("/posts/:id/comments/:commentId", protect, deleteCompanyPostComment);
router.delete(
  "/posts/:id/comments/:commentId/replies/:replyId",
  protect,
  deleteCompanyPostReply
);

export default router;
