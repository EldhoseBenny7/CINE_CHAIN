import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageCircle,
  MoreHorizontal,
  Reply,
  Share2,
  ThumbsUp,
  Trash2
} from "lucide-react";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";

const MAX_CAPTION_LENGTH = 100;
const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const formatTimeAgo = (date) => {
  if (!date) return "";
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + "y";
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + "mo";
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + "d";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + "h";
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + "m";
  return Math.floor(seconds) + "s";
};

export default function PostCard({
  post,
  user,
  company,
  postType = "user",
  onDelete,
  onExpand,
  canExpand = false,
  isExpandedCard = false,
  variant = "carousel",
  canDelete
}) {
  const { user: currentUser } = useContext(AuthContext);
  const initialLikes = Array.isArray(post?.likes) ? post.likes.length : 0;
  const initialComments = Array.isArray(post?.comments) ? post.comments : [];
  const isCompanyPost =
    postType === "company" ||
    post?.postType === "company" ||
    Boolean(post?.company) ||
    Boolean(company);
  const basePath = isCompanyPost ? "/companies/posts" : "/user/posts";

  const [likes, setLikes] = useState(initialLikes);
  const [comments, setComments] = useState(initialComments);
  const [isLiked, setIsLiked] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyTextById, setReplyTextById] = useState({});
  const [commentActionError, setCommentActionError] = useState("");
  const [expandedReplies, setExpandedReplies] = useState({});
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const menuRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const decodedToken = JSON.parse(atob(token.split(".")[1]));
      setCurrentUserId(decodedToken.id);
      if (Array.isArray(post?.likes)) {
        setIsLiked(post.likes.includes(decodedToken.id));
      }
    } catch (err) {
      console.error("Failed to decode token", err);
    }
  }, [post?.likes]);

  useEffect(() => {
    setComments(Array.isArray(post?.comments) ? post.comments : []);
  }, [post?.comments]);

  useEffect(() => {
    setLikes(Array.isArray(post?.likes) ? post.likes.length : 0);
  }, [post?.likes]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isMenuOpen]);

  const handleLike = async () => {
    try {
      const token = localStorage.getItem("token");
      await api.post(
        `${basePath}/${post._id}/like`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      setLikes(isLiked ? likes - 1 : likes + 1);
      setIsLiked(!isLiked);
    } catch (err) {
      console.error("Failed to like post", err);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      setCommentActionError("");
      const token = localStorage.getItem("token");
      const res = await api.post(
        `${basePath}/${post._id}/comment`,
        { text: newComment },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      setComments((currentComments) => [...currentComments, res.data]);
      setNewComment("");
    } catch (err) {
      console.error("Failed to add comment", err);
      setCommentActionError("Failed to add comment. Please try again.");
    }
  };

  const updateComment = (updatedComment) => {
    if (!updatedComment) return;
    setComments((currentComments) =>
      currentComments.map((comment) =>
        comment._id === updatedComment._id ? updatedComment : comment
      )
    );
  };

  const handleCommentLike = async (commentId) => {
    try {
      setCommentActionError("");
      const token = localStorage.getItem("token");
      const res = await api.post(
        `${basePath}/${post._id}/comments/${commentId}/like`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      updateComment(res.data);
    } catch (err) {
      console.error("Failed to like comment", err);
      setCommentActionError("Failed to like comment. Please try again.");
    }
  };

  const handleReplyLike = async (commentId, replyId) => {
    try {
      setCommentActionError("");
      const token = localStorage.getItem("token");
      const res = await api.post(
        `${basePath}/${post._id}/comments/${commentId}/replies/${replyId}/like`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      updateComment(res.data);
    } catch (err) {
      console.error("Failed to like reply", err);
      setCommentActionError("Failed to like reply. Please try again.");
    }
  };

  const handleAddReply = async (e, commentId) => {
    e.preventDefault();
    const replyText = replyTextById[commentId];
    if (!replyText || !replyText.trim()) return;

    try {
      setCommentActionError("");
      const token = localStorage.getItem("token");
      const res = await api.post(
        `${basePath}/${post._id}/comments/${commentId}/reply`,
        { text: replyText },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      updateComment(res.data);
      setReplyTextById((current) => ({ ...current, [commentId]: "" }));
      setReplyingToId(null);
    } catch (err) {
      console.error("Failed to add reply", err);
      setCommentActionError("Failed to add reply. Please try again.");
    }
  };

  const handleDeleteComment = async (commentId) => {
    const confirmed = window.confirm("Delete this comment?");
    if (!confirmed) return;

    try {
      setCommentActionError("");
      const token = localStorage.getItem("token");
      await api.delete(`${basePath}/${post._id}/comments/${commentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setComments((currentComments) =>
        currentComments.filter((comment) => comment._id !== commentId)
      );
    } catch (err) {
      console.error("Failed to delete comment", err);
      setCommentActionError("Failed to delete comment. Please try again.");
    }
  };

  const handleDeleteReply = async (commentId, replyId) => {
    const confirmed = window.confirm("Delete this reply?");
    if (!confirmed) return;

    try {
      setCommentActionError("");
      const token = localStorage.getItem("token");
      const res = await api.delete(
        `${basePath}/${post._id}/comments/${commentId}/replies/${replyId}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      updateComment(res.data);
    } catch (err) {
      console.error("Failed to delete reply", err);
      setCommentActionError("Failed to delete reply. Please try again.");
    }
  };

  const toggleReplies = (commentId) => {
    setExpandedReplies((current) => ({
      ...current,
      [commentId]: !(current[commentId] ?? true)
    }));
  };

  const handleShare = () => {
    const postUrl = isCompanyPost && (post?.company?._id || company?._id)
      ? `${window.location.origin}/companies/${post?.company?._id || company?._id}`
      : `${window.location.origin}/post/${post._id}`;
    navigator.clipboard
      .writeText(postUrl)
      .then(() => alert("Post link copied to clipboard!"))
      .catch((err) => console.error("Failed to copy text: ", err));
  };

  const handleDelete = async () => {
    if (isDeleting) return;
    const confirmed = window.confirm("Delete this post?");
    if (!confirmed) return;

    try {
      setIsDeleting(true);
      setDeleteError("");
      const token = localStorage.getItem("token");
      await api.delete(`${basePath}/${post._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (onDelete) {
        onDelete(post._id);
      }
    } catch (err) {
      console.error("Failed to delete post", err);
      setDeleteError("Failed to delete post. Please try again.");
    } finally {
      setIsDeleting(false);
      setIsMenuOpen(false);
    }
  };

  if (!post || (!user && !company && !post?.company && !post?.user)) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 h-full flex items-center justify-center text-sm text-slate-500">
        Post data unavailable.
      </div>
    );
  }

  const getId = (value) => {
    if (!value) return null;
    const id = value._id ?? value;
    return id?.toString?.() ?? id;
  };
  const postAuthor = isCompanyPost
    ? post?.company && typeof post.company === "object"
      ? post.company
      : company
    : post?.user && typeof post.user === "object"
    ? post.user
    : user;
  const commentAuthor = currentUser || postAuthor || user;
  const caption = post.caption || "";
  const shouldTruncate = caption.length > MAX_CAPTION_LENGTH;
  const postOwnerId = isCompanyPost
    ? null
    : getId(post.user) || getId(postAuthor?._id);
  const isOwner = postOwnerId && currentUserId && postOwnerId === currentUserId;
  const isPostOwner = isCompanyPost ? Boolean(canDelete) : isOwner;

  const authorName = isCompanyPost
    ? postAuthor?.name || "Company"
    : `${postAuthor?.fname || ""} ${postAuthor?.lname || ""}`.trim() || "User";
  const authorSubtext = isCompanyPost
    ? postAuthor?.type === "Other"
      ? postAuthor?.customType || "Other"
      : postAuthor?.type || ""
    : postAuthor?.roleText || "";
  const authorLink = isCompanyPost
    ? postAuthor?._id
      ? `/companies/${postAuthor._id}`
      : "/business"
    : postAuthor?._id
    ? `/profile/${postAuthor._id}`
    : "/profile";
  const authorImage = isCompanyPost
    ? postAuthor?.profileImage
    : postAuthor?.profilePhoto;

  const mediaHeightClass =
    variant === "list" ? "h-72 md:h-80" : isExpandedCard ? "h-56" : "h-40";
  const mediaFitClass = variant === "list" ? "object-contain" : "object-cover";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 h-full flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-2">
        <Link
          to={authorLink}
          className="flex items-center gap-3 group"
          aria-label={`View ${authorName} profile`}
        >
          <div className="w-10 h-10 rounded-full bg-slate-300 overflow-hidden">
            {authorImage && (
              <img
                src={resolveMediaUrl(authorImage)}
                alt={authorName}
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-slate-900 group-hover:underline">
                {authorName}
              </h4>
              {isPostOwner && !isCompanyPost && (
                <span className="text-xs text-slate-500 border border-slate-300 rounded-full px-2 py-0.5">
                  You
                </span>
              )}
            </div>
            {authorSubtext && (
              <p className="text-xs text-slate-500">{authorSubtext}</p>
            )}
            <p className="text-xs text-slate-400">
              {formatTimeAgo(post.createdAt)} ago
            </p>
          </div>
        </Link>

        {isPostOwner && (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((current) => !current)}
              className="p-2 rounded-full text-slate-500 hover:bg-slate-100"
              aria-label="Post options"
            >
              <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
            </button>
            {isMenuOpen && (
              <div className="absolute right-0 mt-2 w-40 rounded-lg border border-slate-200 bg-white shadow-lg z-10">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  {isDeleting ? "Deleting..." : "Delete post"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="text-slate-800 text-sm mb-3">
        {isExpanded
          ? caption
          : shouldTruncate
          ? `${caption.substring(0, MAX_CAPTION_LENGTH)}...`
          : caption}
        {shouldTruncate && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-amber-500 text-sm ml-2"
          >
            {isExpanded ? "Show less" : "More"}
          </button>
        )}
      </p>

      {post.mediaUrl && (
        <div
          className={`rounded mb-3 overflow-hidden ${mediaHeightClass} bg-slate-50 flex items-center justify-center ${
            canExpand ? "cursor-pointer" : ""
          }`}
          onClick={() => {
            if (canExpand && onExpand) onExpand();
          }}
          role={canExpand ? "button" : undefined}
          tabIndex={canExpand ? 0 : undefined}
          onKeyDown={(event) => {
            if (!canExpand || !onExpand) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onExpand();
            }
          }}
        >
          {post.mediaType?.startsWith("image/") ? (
            <img
              src={resolveMediaUrl(post.mediaUrl)}
              alt="Post media"
              className={`w-full h-full ${mediaFitClass}`}
            />
          ) : (
            <video
              src={resolveMediaUrl(post.mediaUrl)}
              controls
              className={`w-full h-full ${mediaFitClass} bg-black`}
            />
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-500 mt-auto">
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-1">
            <ThumbsUp className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
            {likes}
          </span>
        </div>
        <span>{comments.length} comments</span>
      </div>

      <div className="mt-3 border-t border-slate-200" />

      <div className="flex items-center justify-around text-sm text-slate-600 mt-2">
        <button
          onClick={handleLike}
          className={`flex items-center gap-2 py-2 px-3 rounded-lg ${
            isLiked ? "text-amber-500" : "hover:bg-slate-50"
          }`}
        >
          <ThumbsUp
            className="w-4 h-4"
            fill={isLiked ? "currentColor" : "none"}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Like</span>
        </button>
        <button
          onClick={() => setShowComments(!showComments)}
          className="flex items-center gap-2 py-2 px-3 rounded-lg hover:bg-slate-50"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Comment</span>
        </button>
        <button
          onClick={handleShare}
          className="flex items-center gap-2 py-2 px-3 rounded-lg hover:bg-slate-50"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Share</span>
        </button>
      </div>

      {deleteError && (
        <p className="text-sm text-red-600 mt-3">{deleteError}</p>
      )}

      {showComments && (
        <div className="mt-5">
          <form onSubmit={handleAddComment} className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-300 overflow-hidden">
              {commentAuthor?.profilePhoto && (
                <img
                  src={resolveMediaUrl(commentAuthor.profilePhoto)}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="flex-1">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write a comment..."
                className="w-full px-4 py-2 border border-slate-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
              <div className="flex justify-end mt-2">
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 text-white rounded-full text-sm"
                >
                  Comment
                </button>
              </div>
            </div>
          </form>

          {commentActionError && (
            <p className="text-sm text-red-600 mt-3">{commentActionError}</p>
          )}

          <div className="mt-4 space-y-4">
            {comments.map((comment) => {
              const commentUser = comment.user || {};
              const commentUserId = getId(commentUser);
              const commentLikes = Array.isArray(comment.likes) ? comment.likes : [];
              const isCommentLiked =
                currentUserId && commentLikes.some((id) => getId(id) === currentUserId);
              const isCommentOwner = commentUserId && commentUserId === currentUserId;
              const isAuthor = commentUserId && commentUserId === postOwnerId;
              const replies = Array.isArray(comment.replies) ? comment.replies : [];
              const isRepliesOpen = expandedReplies[comment._id] ?? true;

              return (
                <div key={comment._id} className="flex gap-3">
                  <div className="w-9 h-9 rounded-full bg-slate-300 overflow-hidden">
                    {commentUser.profilePhoto && (
                      <img
                        src={resolveMediaUrl(commentUser.profilePhoto)}
                        alt="Comment user"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="bg-slate-50 rounded-2xl px-4 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {commentUser.fname
                              ? `${commentUser.fname} ${commentUser.lname || ""}`.trim()
                              : "User"}
                            {isAuthor && (
                              <span className="ml-2 text-xs text-slate-500 border border-slate-300 rounded-full px-2 py-0.5">
                                Author
                              </span>
                            )}
                          </p>
                          {commentUser.roleText && (
                            <p className="text-xs text-slate-500">{commentUser.roleText}</p>
                          )}
                        </div>
                        <span className="text-xs text-slate-400">
                          {formatTimeAgo(comment.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800 mt-1">{comment.text}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1 ml-2">
                      <button
                        type="button"
                        onClick={() => handleCommentLike(comment._id)}
                        className={`inline-flex items-center gap-1 ${
                          isCommentLiked ? "text-amber-500" : "hover:text-slate-700"
                        }`}
                      >
                        <ThumbsUp
                          className="w-3.5 h-3.5"
                          fill={isCommentLiked ? "currentColor" : "none"}
                          aria-hidden="true"
                        />
                        <span>Like</span>
                        {commentLikes.length > 0 && <span>{commentLikes.length}</span>}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReplyingToId((current) =>
                            current === comment._id ? null : comment._id
                          )
                        }
                        className="inline-flex items-center gap-1 hover:text-slate-700"
                      >
                        <Reply className="w-3.5 h-3.5" aria-hidden="true" />
                        Reply
                      </button>
                      {isCommentOwner && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(comment._id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Delete
                        </button>
                      )}
                      {replies.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleReplies(comment._id)}
                          className="text-slate-500 hover:text-slate-700"
                        >
                          {isRepliesOpen
                            ? "Hide replies"
                            : `View ${replies.length} ${
                                replies.length === 1 ? "reply" : "replies"
                              }`}
                        </button>
                      )}
                    </div>

                    {replyingToId === comment._id && (
                      <form
                        onSubmit={(e) => handleAddReply(e, comment._id)}
                        className="mt-3 ml-2 flex items-start gap-2"
                      >
                        <input
                          type="text"
                          value={replyTextById[comment._id] || ""}
                          onChange={(e) =>
                            setReplyTextById((current) => ({
                              ...current,
                              [comment._id]: e.target.value
                            }))
                          }
                          placeholder="Write a reply..."
                          className="flex-1 px-3 py-2 border border-slate-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                        />
                        <button
                          type="submit"
                          className="px-3 py-2 text-sm bg-amber-500 text-white rounded-full"
                        >
                          Reply
                        </button>
                      </form>
                    )}

                    {isRepliesOpen && replies.length > 0 && (
                      <div className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                        {replies.map((reply) => {
                          const replyUser = reply.user || {};
                          const replyUserId = getId(replyUser);
                          const replyLikes = Array.isArray(reply.likes) ? reply.likes : [];
                          const isReplyLiked =
                            currentUserId &&
                            replyLikes.some((id) => getId(id) === currentUserId);
                          const isReplyOwner = replyUserId && replyUserId === currentUserId;
                          const isReplyAuthor =
                            replyUserId && postOwnerId && replyUserId === postOwnerId;

                          return (
                            <div key={reply._id} className="flex gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-300 overflow-hidden">
                                {replyUser.profilePhoto && (
                                  <img
                                    src={resolveMediaUrl(replyUser.profilePhoto)}
                                    alt="Reply user"
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="flex-1">
                                <div className="bg-slate-50 rounded-2xl px-4 py-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <p className="text-sm font-semibold text-slate-900">
                                        {replyUser.fname
                                          ? `${replyUser.fname} ${
                                              replyUser.lname || ""
                                            }`.trim()
                                          : "User"}
                                        {isReplyAuthor && (
                                          <span className="ml-2 text-xs text-slate-500 border border-slate-300 rounded-full px-2 py-0.5">
                                            Author
                                          </span>
                                        )}
                                      </p>
                                      {replyUser.roleText && (
                                        <p className="text-xs text-slate-500">
                                          {replyUser.roleText}
                                        </p>
                                      )}
                                    </div>
                                    <span className="text-xs text-slate-400">
                                      {formatTimeAgo(reply.createdAt)}
                                    </span>
                                  </div>
                                  <p className="text-sm text-slate-800 mt-1">
                                    {reply.text}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1 ml-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleReplyLike(comment._id, reply._id)
                                    }
                                    className={`inline-flex items-center gap-1 ${
                                      isReplyLiked
                                        ? "text-amber-500"
                                        : "hover:text-slate-700"
                                    }`}
                                  >
                                    <ThumbsUp
                                      className="w-3.5 h-3.5"
                                      fill={isReplyLiked ? "currentColor" : "none"}
                                      aria-hidden="true"
                                    />
                                    <span>Like</span>
                                    {replyLikes.length > 0 && (
                                      <span>{replyLikes.length}</span>
                                    )}
                                  </button>
                                  {isReplyOwner && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteReply(comment._id, reply._id)
                                      }
                                      className="text-red-600 hover:text-red-700"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
