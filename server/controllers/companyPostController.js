import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Company from "../models/Company.js";
import CompanyPost from "../models/CompanyPost.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, "..", "uploads");

const commentPopulate = [
  { path: "comments.user", select: "fname lname profilePhoto roleText" },
  { path: "comments.replies.user", select: "fname lname profilePhoto roleText" }
];

const companyPopulate = {
  path: "company",
  select: "name type customType profileImage"
};

const getAdminEntry = (company, userId) =>
  (company.admins || []).find((admin) => {
    const adminId = admin.user?._id ?? admin.user;
    return adminId?.toString?.() === userId;
  });

export const createCompanyPost = async (req, res) => {
  try {
    if (req.fileValidationError) {
      return res.status(400).json({ message: req.fileValidationError });
    }

    const companyId = req.params.id;
    const company = await Company.findById(companyId);
    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, req.user.id);
    if (!adminEntry) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const caption = req.body.caption ? req.body.caption.trim() : "";
    if (!caption && !req.file) {
      return res.status(400).json({ message: "Post must include text or media." });
    }

    const post = await CompanyPost.create({
      company: companyId,
      createdBy: req.user.id,
      caption,
      mediaUrl: req.file ? `uploads/${req.file.filename}` : "",
      mediaType: req.file ? req.file.mimetype : ""
    });

    await post.populate(companyPopulate);
    res.status(201).json(post);
  } catch (err) {
    console.error("CREATE COMPANY POST ERROR:", err);
    res.status(500).json({ message: "Failed to create post" });
  }
};

export const getCompanyPosts = async (req, res) => {
  try {
    const companyId = req.params.id;
    const posts = await CompanyPost.find({ company: companyId })
      .sort({ createdAt: -1 })
      .populate(companyPopulate)
      .populate(commentPopulate);
    res.json(posts);
  } catch (err) {
    console.error("GET COMPANY POSTS ERROR:", err);
    res.status(500).json({ message: "Failed to load posts" });
  }
};

export const toggleCompanyPostLike = async (req, res) => {
  try {
    const post = await CompanyPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const userId = req.user.id;
    const alreadyLiked = post.likes.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      post.likes = post.likes.filter((id) => id.toString() !== userId);
    } else {
      post.likes.push(userId);
    }

    await post.save();
    res.json({ likes: post.likes.length, liked: !alreadyLiked });
  } catch (err) {
    console.error("LIKE COMPANY POST ERROR:", err);
    res.status(500).json({ message: "Failed to like post" });
  }
};

export const addCompanyPostComment = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: "Comment cannot be empty" });
    }

    const post = await CompanyPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    post.comments.push({ user: req.user.id, text: text.trim() });
    await post.save();

    await post.populate(commentPopulate);
    const newComment = post.comments[post.comments.length - 1];
    res.status(201).json(newComment);
  } catch (err) {
    console.error("ADD COMPANY COMMENT ERROR:", err);
    res.status(500).json({ message: "Failed to add comment" });
  }
};

export const toggleCompanyPostCommentLike = async (req, res) => {
  try {
    const { id: postId, commentId } = req.params;
    const post = await CompanyPost.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    const userId = req.user.id;
    if (!Array.isArray(comment.likes)) {
      comment.likes = [];
    }
    const alreadyLiked = comment.likes.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      comment.likes = comment.likes.filter((id) => id.toString() !== userId);
    } else {
      comment.likes.push(userId);
    }

    await post.save();
    await post.populate(commentPopulate);

    const updatedComment = post.comments.id(commentId);
    res.json(updatedComment);
  } catch (err) {
    console.error("LIKE COMPANY COMMENT ERROR:", err);
    res.status(500).json({ message: "Failed to like comment" });
  }
};

export const addCompanyPostReply = async (req, res) => {
  try {
    const { id: postId, commentId } = req.params;
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: "Reply cannot be empty" });
    }

    const post = await CompanyPost.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    comment.replies.push({ user: req.user.id, text: text.trim() });
    await post.save();
    await post.populate(commentPopulate);

    const updatedComment = post.comments.id(commentId);
    res.status(201).json(updatedComment);
  } catch (err) {
    console.error("ADD COMPANY REPLY ERROR:", err);
    res.status(500).json({ message: "Failed to add reply" });
  }
};

export const toggleCompanyPostReplyLike = async (req, res) => {
  try {
    const { id: postId, commentId, replyId } = req.params;
    const post = await CompanyPost.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    const reply = comment.replies.id(replyId);
    if (!reply) return res.status(404).json({ message: "Reply not found" });

    const userId = req.user.id;
    if (!Array.isArray(reply.likes)) {
      reply.likes = [];
    }
    const alreadyLiked = reply.likes.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      reply.likes = reply.likes.filter((id) => id.toString() !== userId);
    } else {
      reply.likes.push(userId);
    }

    await post.save();
    await post.populate(commentPopulate);

    const updatedComment = post.comments.id(commentId);
    res.json(updatedComment);
  } catch (err) {
    console.error("LIKE COMPANY REPLY ERROR:", err);
    res.status(500).json({ message: "Failed to like reply" });
  }
};

export const deleteCompanyPostComment = async (req, res) => {
  try {
    const { id: postId, commentId } = req.params;
    const post = await CompanyPost.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    if (comment.user.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to delete this comment" });
    }

    comment.deleteOne();
    await post.save();
    res.json({ message: "Comment deleted" });
  } catch (err) {
    console.error("DELETE COMPANY COMMENT ERROR:", err);
    res.status(500).json({ message: "Failed to delete comment" });
  }
};

export const deleteCompanyPostReply = async (req, res) => {
  try {
    const { id: postId, commentId, replyId } = req.params;
    const post = await CompanyPost.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    const reply = comment.replies.id(replyId);
    if (!reply) return res.status(404).json({ message: "Reply not found" });

    if (reply.user.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to delete this reply" });
    }

    reply.deleteOne();
    await post.save();
    await post.populate(commentPopulate);

    const updatedComment = post.comments.id(commentId);
    res.json(updatedComment);
  } catch (err) {
    console.error("DELETE COMPANY REPLY ERROR:", err);
    res.status(500).json({ message: "Failed to delete reply" });
  }
};

export const deleteCompanyPost = async (req, res) => {
  try {
    const post = await CompanyPost.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const company = await Company.findById(post.company);
    if (!company) return res.status(404).json({ message: "Company not found" });

    const adminEntry = getAdminEntry(company, req.user.id);
    if (!adminEntry) {
      return res.status(403).json({ message: "Not authorized to delete this post" });
    }

    if (post.mediaUrl) {
      const filename = path.basename(post.mediaUrl);
      const filePath = path.join(uploadsDir, filename);
      fs.promises.unlink(filePath).catch(() => null);
    }

    await post.deleteOne();
    res.json({ message: "Post deleted" });
  } catch (err) {
    console.error("DELETE COMPANY POST ERROR:", err);
    res.status(500).json({ message: "Failed to delete post" });
  }
};
