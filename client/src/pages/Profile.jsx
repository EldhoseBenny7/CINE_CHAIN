import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Link2, Pencil, X } from "lucide-react";
import api from "../services/api";
import Navbar from "../components/Navbar";
import CreatePost from "../components/CreatePost";
import PostCard from "../components/PostCard";

const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

export default function Profile() {
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const navigate = useNavigate();
  const { id: profileId } = useParams();
  const isOwnProfile = !profileId;
  const createPostRef = useRef(null);
  const postsScrollRef = useRef(null);
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [showAllPosts, setShowAllPosts] = useState(false);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showMoreModal, setShowMoreModal] = useState(false);
  const [extraPhone, setExtraPhone] = useState("");
  const [extraWebsite, setExtraWebsite] = useState("");
  const [extraLocation, setExtraLocation] = useState("");
  const [extraError, setExtraError] = useState("");
  const [isSavingExtra, setIsSavingExtra] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    fname: "",
    mname: "",
    lname: "",
    email: "",
    phone: "",
    roleText: "",
    bio: ""
  });
  const [editErrors, setEditErrors] = useState({});
  const [editError, setEditError] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState("none");
  const [connectionError, setConnectionError] = useState("");
  const [isRequestingConnection, setIsRequestingConnection] = useState(false);

  const resolveWebsiteUrl = (value) => {
    if (!value) return "";
    return value.startsWith("http") ? value : `https://${value}`;
  };

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          navigate("/login");
          return;
        }

        let decodedId = null;
        try {
          decodedId = JSON.parse(atob(token.split(".")[1]))?.id || null;
        } catch (err) {
          console.error("Failed to decode token", err);
        }
        setCurrentUserId(decodedId);

        const userRes = await api.get(
          profileId ? `/user/profile/${profileId}` : "/user/me",
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        setUser(userRes.data);

        const postsRes = await api.get(
          profileId ? `/user/profile/${profileId}/posts` : "/user/posts",
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        const nextPosts = Array.isArray(postsRes.data)
          ? postsRes.data
          : postsRes.data?.posts || [];
        setPosts(nextPosts);
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/login");
        } else {
          console.error("Failed to load profile", err);
        }
      }
    };

    fetchProfile();
  }, [navigate, profileId]);

  const refreshConnectionStatus = async () => {
    if (isOwnProfile || !user || !currentUserId || !profileId) return;

    const connectedIds = Array.isArray(user.connections)
      ? user.connections.map((id) => id?.toString?.() ?? id)
      : [];

    if (connectedIds.includes(currentUserId)) {
      setConnectionStatus("accepted");
      return;
    }

    try {
      setConnectionError("");
      const token = localStorage.getItem("token");
      const res = await api.get("/user/connections/requests", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const incoming = Array.isArray(res.data?.incoming) ? res.data.incoming : [];
      const outgoing = Array.isArray(res.data?.outgoing) ? res.data.outgoing : [];

      const outgoingMatch = outgoing.find(
        (request) => request.to?._id === profileId
      );
      const incomingMatch = incoming.find(
        (request) => request.from?._id === profileId
      );
      const matched = outgoingMatch || incomingMatch;

      if (!matched) {
        setConnectionStatus("none");
        return;
      }

      if (matched.status === "pending") {
        setConnectionStatus(outgoingMatch ? "pendingOutgoing" : "pendingIncoming");
        return;
      }

      setConnectionStatus(matched.status);
    } catch (err) {
      console.error("Failed to load connection status", err);
      setConnectionError("Failed to load connection status.");
    }
  };

  useEffect(() => {
    refreshConnectionStatus();
  }, [currentUserId, isOwnProfile, profileId, user]);

  useEffect(() => {
    if (!showMoreModal || !user || !isOwnProfile) return;
    setExtraPhone("");
    setExtraWebsite(user.website || "");
    setExtraLocation(user.location || "");
    setExtraError("");
  }, [showMoreModal, user, isOwnProfile]);

  useEffect(() => {
    if (!showEditModal || !user || !isOwnProfile) return;
    setEditForm({
      fname: user.fname || "",
      mname: user.mname || "",
      lname: user.lname || "",
      email: user.email || "",
      phone: user.phone || "",
      roleText: user.roleText || "",
      bio: user.bio || ""
    });
    setEditErrors({});
    setEditError("");
  }, [showEditModal, user, isOwnProfile]);

  const handlePostCreated = (newPost) => {
    setPosts((currentPosts) => [newPost, ...currentPosts]);
  };

  const handlePostDeleted = (postId) => {
    setPosts((currentPosts) => currentPosts.filter((post) => post._id !== postId));
  };

  const handleSaveExtra = async (e) => {
    e.preventDefault();
    if (!user || !isOwnProfile) return;

    const payload = {};
    if (!user.phone && extraPhone.trim()) {
      payload.phone = extraPhone.trim();
    }
    if (extraWebsite.trim() || user.website) {
      payload.website = extraWebsite.trim();
    }
    if (extraLocation.trim() || user.location) {
      payload.location = extraLocation.trim();
    }

    if (Object.keys(payload).length === 0) {
      setShowMoreModal(false);
      return;
    }

    try {
      setIsSavingExtra(true);
      setExtraError("");
      const token = localStorage.getItem("token");
      const res = await api.put("/user/profile", payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(res.data);
      setShowMoreModal(false);
    } catch (err) {
      console.error("Failed to update profile", err);
      setExtraError("Failed to update profile. Please try again.");
    } finally {
      setIsSavingExtra(false);
    }
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((current) => ({ ...current, [name]: value }));
  };

  const validateEditForm = () => {
    const err = {};
    const nameRegex = /^[A-Za-z]+$/;
    const roleRegex = /^[A-Za-z |]+$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneAllowedRegex = /^[0-9+\-()\s]+$/;

    if (!editForm.fname.trim() || !nameRegex.test(editForm.fname.trim())) {
      err.fname = "First name must contain only letters";
    }

    if (editForm.mname.trim() && !nameRegex.test(editForm.mname.trim())) {
      err.mname = "Middle name must contain only letters";
    }

    if (!editForm.lname.trim() || !nameRegex.test(editForm.lname.trim())) {
      err.lname = "Last name must contain only letters";
    }

    if (!editForm.email.trim() || !emailRegex.test(editForm.email.trim())) {
      err.email = "Enter a valid email address";
    }

    if (!editForm.roleText.trim() || !roleRegex.test(editForm.roleText.trim())) {
      err.roleText = "Enter a valid role (letters and | only)";
    }

    if (editForm.bio.trim().split(/\s+/).filter(Boolean).length > 100) {
      err.bio = "Description must be within 100 words";
    }

    if (user?.phone) {
      const phoneValue = editForm.phone.trim();
      const phoneDigits = phoneValue.replace(/[^\d]/g, "");
      if (!phoneValue || !phoneAllowedRegex.test(phoneValue)) {
        err.phone = "Phone can contain only numbers and + ( ) -";
      } else if (phoneDigits.length < 7 || phoneDigits.length > 15) {
        err.phone = "Enter a valid phone number";
      }
    }

    setEditErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!user || !isOwnProfile) return;
    if (!validateEditForm()) return;

    const payload = {
      fname: editForm.fname.trim(),
      mname: editForm.mname.trim(),
      lname: editForm.lname.trim(),
      email: editForm.email.trim(),
      roleText: editForm.roleText.trim(),
      bio: editForm.bio.trim()
    };

    if (user.phone) {
      payload.phone = editForm.phone.trim();
    }

    try {
      setIsSavingEdit(true);
      setEditError("");
      const token = localStorage.getItem("token");
      const res = await api.put("/user/profile", payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(res.data);
      setShowEditModal(false);
    } catch (err) {
      console.error("Failed to update profile", err);
      setEditError("Failed to update profile. Please try again.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConnect = async () => {
    if (!profileId || isRequestingConnection) return;

    try {
      setConnectionError("");
      setIsRequestingConnection(true);
      const token = localStorage.getItem("token");
      await api.post(
        `/user/connections/request/${profileId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setConnectionStatus("pendingOutgoing");
    } catch (err) {
      const message = err.response?.data?.message;
      if (message === "Already connected") {
        setConnectionStatus("accepted");
        return;
      }
      if (message === "Connection request pending") {
        await refreshConnectionStatus();
        return;
      }
      if (message === "Target user required") {
        setConnectionError("Unable to send request.");
        return;
      }
      setConnectionError("Failed to send connection request.");
    } finally {
      setIsRequestingConnection(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* PROFILE HEADER */}
        <div className="bg-white rounded-xl shadow p-8 mb-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex items-center gap-6">
              <div className="w-32 h-32 rounded-full bg-slate-300 overflow-hidden">
                {user.profilePhoto && (
                  <img
                    src={resolveMediaUrl(user.profilePhoto)}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {user.fname} {user.mname ? `${user.mname} ` : ""}{user.lname}
                </h2>

                {user.roleText && (
                  <p className="text-sm text-slate-500 mt-1">{user.roleText}</p>
                )}

                <p className="text-slate-600 mt-1">{user.bio}</p>

                <button
                  type="button"
                  onClick={() => setShowContactModal(true)}
                  className="mt-2 text-sm font-semibold text-amber-600 hover:text-amber-700"
                >
                  Contact info
                </button>

                {(user.location || user.website) && (
                  <div className="mt-2 space-y-1 text-sm text-slate-600">
                    {user.website && (
                      <a
                        href={resolveWebsiteUrl(user.website)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-600 hover:text-amber-700"
                      >
                        {user.website}
                      </a>
                    )}
                    {user.location && <p>{user.location}</p>}
                  </div>
                )}

                <p className="text-sm text-slate-500 mt-2 flex items-center gap-2">
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                  {user.connections?.length || 0} connections
                </p>
              </div>
            </div>

            {isOwnProfile ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowMoreModal(true)}
                  className="px-4 py-2 rounded-full border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50"
                >
                  Add more
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditModal(true)}
                  className="w-10 h-10 inline-flex items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Edit profile"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-end gap-2">
                {connectionStatus === "pendingIncoming" ? (
                  <button
                    type="button"
                    onClick={() => navigate("/connections")}
                    className="px-4 py-2 rounded-full border border-amber-500 text-amber-600 font-semibold text-sm hover:bg-amber-50"
                  >
                    Respond in Connections
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnect}
                    disabled={
                      isRequestingConnection ||
                      connectionStatus === "accepted" ||
                      connectionStatus === "pendingOutgoing"
                    }
                    className="px-4 py-2 rounded-full border border-amber-500 text-amber-600 font-semibold text-sm hover:bg-amber-50 disabled:opacity-60"
                  >
                    {connectionStatus === "accepted"
                      ? "Connected"
                      : connectionStatus === "pendingOutgoing"
                      ? "Requested"
                      : connectionStatus === "rejected"
                      ? "Request again"
                      : isRequestingConnection
                      ? "Requesting..."
                      : "Connect"}
                  </button>
                )}
                {connectionError && (
                  <p className="text-xs text-red-600">{connectionError}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {isOwnProfile && showMoreModal && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
            <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <h3 className="text-lg font-semibold text-slate-900">
                  Add more details
                </h3>
                <button
                  type="button"
                  onClick={() => setShowMoreModal(false)}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveExtra} className="px-6 py-5 space-y-4">
                {!user.phone && (
                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Phone number
                    </label>
                    <input
                      type="tel"
                      value={extraPhone}
                      onChange={(e) => setExtraPhone(e.target.value)}
                      placeholder="Enter phone number"
                      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Personal website
                  </label>
                  <input
                    type="url"
                    value={extraWebsite}
                    onChange={(e) => setExtraWebsite(e.target.value)}
                    placeholder="https://your-site.com"
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Location
                  </label>
                  <input
                    type="text"
                    value={extraLocation}
                    onChange={(e) => setExtraLocation(e.target.value)}
                    placeholder="City, Country"
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                </div>

                {extraError && (
                  <p className="text-sm text-red-600">{extraError}</p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowMoreModal(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingExtra}
                    className="px-5 py-2 rounded-lg bg-amber-500 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {isSavingExtra ? "Saving..." : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isOwnProfile && showEditModal && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
            <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <h3 className="text-lg font-semibold text-slate-900">
                  Edit profile
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="px-6 py-5 space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      First name
                    </label>
                    <input
                      type="text"
                      name="fname"
                      value={editForm.fname}
                      onChange={handleEditChange}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                    {editErrors.fname && (
                      <p className="text-xs text-red-600 mt-1">
                        {editErrors.fname}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Middle name
                    </label>
                    <input
                      type="text"
                      name="mname"
                      value={editForm.mname}
                      onChange={handleEditChange}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                    {editErrors.mname && (
                      <p className="text-xs text-red-600 mt-1">
                        {editErrors.mname}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Last name
                    </label>
                    <input
                      type="text"
                      name="lname"
                      value={editForm.lname}
                      onChange={handleEditChange}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                    {editErrors.lname && (
                      <p className="text-xs text-red-600 mt-1">
                        {editErrors.lname}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Email
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={editForm.email}
                      onChange={handleEditChange}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                    {editErrors.email && (
                      <p className="text-xs text-red-600 mt-1">
                        {editErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                {user.phone && (
                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Phone
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={editForm.phone}
                      onChange={handleEditChange}
                      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                    {editErrors.phone && (
                      <p className="text-xs text-red-600 mt-1">
                        {editErrors.phone}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Role (Director, Producer, etc.)
                  </label>
                  <input
                    type="text"
                    name="roleText"
                    value={editForm.roleText}
                    onChange={handleEditChange}
                    placeholder="Director | Producer | Writer"
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                  {editErrors.roleText && (
                    <p className="text-xs text-red-600 mt-1">
                      {editErrors.roleText}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700">Bio</label>
                  <textarea
                    name="bio"
                    value={editForm.bio}
                    onChange={handleEditChange}
                    rows={4}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                  {editErrors.bio && (
                    <p className="text-xs text-red-600 mt-1">
                      {editErrors.bio}
                    </p>
                  )}
                </div>

                {editError && (
                  <p className="text-sm text-red-600">{editError}</p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit}
                    className="px-5 py-2 rounded-lg bg-amber-500 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {isSavingEdit ? "Saving..." : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showContactModal && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
            <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <h3 className="text-lg font-semibold text-slate-900">
                  Contact info
                </h3>
                <button
                  type="button"
                  onClick={() => setShowContactModal(false)}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="px-6 py-5 space-y-4 text-sm text-slate-700">
                {user.phone && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Phone</p>
                    <p>{user.phone}</p>
                  </div>
                )}

                {user.email && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Email</p>
                    <p>{user.email}</p>
                  </div>
                )}

                {!user.phone && !user.email && (
                  <p className="text-slate-500">
                    No contact details have been added yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CREATE POST */}
        {isOwnProfile && showCreatePost && (
          <div ref={createPostRef} className="mb-6">
            <CreatePost onPostCreated={handlePostCreated} />
          </div>
        )}

        {/* USER POSTS */}
        <div className="mt-6 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-5 border-b border-slate-200">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Activity</h3>
              <p className="text-sm text-slate-500">
                {user.connections?.length || 0} followers
              </p>
            </div>
            {isOwnProfile && (
              <button
                type="button"
                onClick={() =>
                  setShowCreatePost((current) => {
                    const next = !current;
                    if (next) {
                      setTimeout(() => {
                        createPostRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "center"
                        });
                      }, 0);
                    }
                    return next;
                  })
                }
                className="px-4 py-2 rounded-full border border-amber-500 text-amber-600 font-semibold text-sm hover:bg-amber-50"
              >
                {showCreatePost ? "Hide post" : "Create a post"}
              </button>
            )}
          </div>

          <div className="p-6">
            {posts.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                No posts yet.
              </p>
            ) : (
              <>
                {!showAllPosts ? (
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Scroll posts left"
                      onClick={() =>
                        postsScrollRef.current?.scrollBy({
                          left: -360,
                          behavior: "smooth"
                        })
                      }
                      className="hidden md:flex items-center justify-center absolute -left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border border-slate-200 shadow-sm text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    >
                      &#x276E;
                    </button>
                    <div
                      ref={postsScrollRef}
                      className="flex gap-4 overflow-x-auto pb-2 scroll-smooth"
                    >
                      {posts.map((post) => (
                        <div
                          key={post._id}
                          className={`flex-shrink-0 transition-all duration-300 ${
                            expandedPostId === post._id
                              ? "w-[380px] h-[520px]"
                              : "w-[280px] h-[400px]"
                          }`}
                        >
                          <PostCard
                            post={post}
                            user={user}
                            onDelete={handlePostDeleted}
                            onExpand={() =>
                              setExpandedPostId((current) =>
                                current === post._id ? null : post._id
                              )
                            }
                            canExpand={Boolean(post.mediaUrl)}
                            isExpandedCard={expandedPostId === post._id}
                            variant="carousel"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      aria-label="Scroll posts right"
                      onClick={() =>
                        postsScrollRef.current?.scrollBy({
                          left: 360,
                          behavior: "smooth"
                        })
                      }
                      className="hidden md:flex items-center justify-center absolute -right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border border-slate-200 shadow-sm text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    >
                      &#x276F;
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {posts.map((post) => (
                      <div
                        key={post._id}
                        className="w-full max-w-4xl mx-auto h-[560px]"
                      >
                        <PostCard
                          post={post}
                          user={user}
                          onDelete={handlePostDeleted}
                          variant="list"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          {posts.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllPosts((current) => !current)}
              className="w-full border-t border-slate-200 py-4 text-slate-700 font-semibold flex items-center justify-center gap-2 hover:bg-slate-50"
            >
              {showAllPosts ? "Back to carousel" : "Show all posts"}
              {!showAllPosts && <span aria-hidden="true">&#x2192;</span>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
