import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Post from "../models/Post.js";
import User from "../models/User.js";
import Company from "../models/Company.js";
import CompanyPost from "../models/CompanyPost.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, "..", "uploads");
const commentPopulate = [
  { path: "comments.user", select: "fname lname profilePhoto roleText" },
  { path: "comments.replies.user", select: "fname lname profilePhoto roleText" }
];
const postUserPopulate = {
  path: "user",
  select: "fname mname lname profilePhoto roleText"
};
const companyPopulate = {
  path: "company",
  select: "name type customType profileImage"
};

/* ================= CREATE POST ================= */
export const createPost = async (req, res) => {
  try {
    if (req.fileValidationError) {
      return res.status(400).json({ message: req.fileValidationError });
    }

    const caption = req.body.caption ? req.body.caption.trim() : "";

    if (!caption && !req.file) {
      return res.status(400).json({ message: "Post must include text or media." });
    }

    const post = await Post.create({
      user: req.user.id,
      caption,
      mediaUrl: req.file ? `uploads/${req.file.filename}` : "",
      mediaType: req.file ? req.file.mimetype : ""
    });

    res.status(201).json(post);
  } catch (err) {
    console.error("CREATE POST ERROR:", err);
    res.status(500).json({ message: "Failed to create post" });
  }
};

/* ================= GET USER POSTS ================= */
export const getUserPosts = async (req, res) => {
  try {
    const posts = await Post.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .populate(commentPopulate);
    res.json(posts);
  } catch (err) {
    console.error("GET USER POSTS ERROR:", err);
    res.status(500).json({ message: "Failed to load posts" });
  }
};

export const getUserPostsById = async (req, res) => {
  try {
    const posts = await Post.find({ user: req.params.id })
      .sort({ createdAt: -1 })
      .populate(commentPopulate);
    res.json(posts);
  } catch (err) {
    console.error("GET USER POSTS BY ID ERROR:", err);
    res.status(500).json({ message: "Failed to load posts" });
  }
};

/* ================= LIKE POST ================= */
export const toggleLike = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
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
    console.error("LIKE POST ERROR:", err);
    res.status(500).json({ message: "Failed to like post" });
  }
};

/* ================= ADD COMMENT ================= */
export const addComment = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: "Comment cannot be empty" });
    }

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    post.comments.push({ user: req.user.id, text: text.trim() });
    await post.save();

    await post.populate(commentPopulate);
    const newComment = post.comments[post.comments.length - 1];
    res.status(201).json(newComment);
  } catch (err) {
    console.error("ADD COMMENT ERROR:", err);
    res.status(500).json({ message: "Failed to add comment" });
  }
};

/* ================= LIKE COMMENT ================= */
export const toggleCommentLike = async (req, res) => {
  try {
    const { id: postId, commentId } = req.params;
    const post = await Post.findById(postId);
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
    console.error("LIKE COMMENT ERROR:", err);
    res.status(500).json({ message: "Failed to like comment" });
  }
};

/* ================= ADD REPLY ================= */
export const addReply = async (req, res) => {
  try {
    const { id: postId, commentId } = req.params;
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: "Reply cannot be empty" });
    }

    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    comment.replies.push({ user: req.user.id, text: text.trim() });
    await post.save();
    await post.populate(commentPopulate);

    const updatedComment = post.comments.id(commentId);
    res.status(201).json(updatedComment);
  } catch (err) {
    console.error("ADD REPLY ERROR:", err);
    res.status(500).json({ message: "Failed to add reply" });
  }
};

/* ================= LIKE REPLY ================= */
export const toggleReplyLike = async (req, res) => {
  try {
    const { id: postId, commentId, replyId } = req.params;
    const post = await Post.findById(postId);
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
    console.error("LIKE REPLY ERROR:", err);
    res.status(500).json({ message: "Failed to like reply" });
  }
};

/* ================= DELETE COMMENT ================= */
export const deleteComment = async (req, res) => {
  try {
    const { id: postId, commentId } = req.params;
    const post = await Post.findById(postId);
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
    console.error("DELETE COMMENT ERROR:", err);
    res.status(500).json({ message: "Failed to delete comment" });
  }
};

/* ================= DELETE REPLY ================= */
export const deleteReply = async (req, res) => {
  try {
    const { id: postId, commentId, replyId } = req.params;
    const post = await Post.findById(postId);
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
    console.error("DELETE REPLY ERROR:", err);
    res.status(500).json({ message: "Failed to delete reply" });
  }
};

/* ================= DELETE POST ================= */
export const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    if (post.user.toString() !== req.user.id) {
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
    console.error("DELETE POST ERROR:", err);
    res.status(500).json({ message: "Failed to delete post" });
  }
};

/* ================= CONNECTION FEED ================= */
export const getConnectionFeed = async (req, res) => {
  try {
    const userId = req.user.id;
    const currentUser = await User.findById(userId).select("connections");

    if (!currentUser)
      return res.status(404).json({ message: "User not found" });

    const connectionIds = currentUser.connections || [];
    const followedCompanies = await Company.find({ followers: userId }).select(
      "_id"
    );
    const followedCompanyIds = followedCompanies.map((company) => company._id);

    if (connectionIds.length === 0 && followedCompanyIds.length === 0) {
      return res.json({ items: [], hasMore: false });
    }

    const limit = Math.max(
      1,
      Math.min(parseInt(req.query.limit, 10) || 20, 50)
    );
    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);

    const [userPosts, companyPosts] = await Promise.all([
      connectionIds.length > 0
        ? Post.find({ user: { $in: connectionIds } })
            .sort({ createdAt: -1 })
            .populate(postUserPopulate)
            .populate(commentPopulate)
        : [],
      followedCompanyIds.length > 0
        ? CompanyPost.find({ company: { $in: followedCompanyIds } })
            .sort({ createdAt: -1 })
            .populate(companyPopulate)
            .populate(commentPopulate)
        : []
    ]);

    const normalizedUserPosts = userPosts.map((post) => ({
      ...post.toObject(),
      postType: "user"
    }));
    const normalizedCompanyPosts = companyPosts.map((post) => ({
      ...post.toObject(),
      postType: "company"
    }));

    const combined = [...normalizedUserPosts, ...normalizedCompanyPosts].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    const items = combined.slice(skip, skip + limit);
    const hasMore = combined.length > skip + limit;

    res.json({ items, hasMore });
  } catch (err) {
    console.error("GET CONNECTION FEED ERROR:", err);
    res.status(500).json({ message: "Failed to load feed" });
  }
};
