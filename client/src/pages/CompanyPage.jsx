import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import Cropper from "react-easy-crop";
import {
  Building2,
  Pencil,
  Plus,
  Shield,
  UserPlus,
  X
} from "lucide-react";
import Navbar from "../components/Navbar";
import CreatePost from "../components/CreatePost";
import PostCard from "../components/PostCard";
import api from "../services/api";

const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const getCompanyTypeLabel = (company) => {
  if (!company) return "";
  if (company.type === "Other") return company.customType || "Other";
  return company.type || "";
};

const getCroppedImage = async (src, pixels) => {
  const image = new Image();
  image.src = src;
  await new Promise((resolve) => (image.onload = resolve));

  const canvas = document.createElement("canvas");
  canvas.width = pixels.width;
  canvas.height = pixels.height;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(
    image,
    pixels.x,
    pixels.y,
    pixels.width,
    pixels.height,
    0,
    0,
    pixels.width,
    pixels.height
  );

  return canvas.toDataURL("image/jpeg");
};

export default function CompanyPage() {
  const { id } = useParams();
  const fileRef = useRef(null);
  const postsScrollRef = useRef(null);
  const [company, setCompany] = useState(null);
  const [posts, setPosts] = useState([]);
  const [connections, setConnections] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [showAllPosts, setShowAllPosts] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    type: "",
    customType: "",
    description: "",
    location: "",
    profileImage: ""
  });
  const [editErrors, setEditErrors] = useState({});
  const [editError, setEditError] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [imageSrc, setImageSrc] = useState(null);
  const [showCropper, setShowCropper] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [adminQuery, setAdminQuery] = useState("");
  const [adminActionError, setAdminActionError] = useState("");
  const [isAdminActionLoading, setIsAdminActionLoading] = useState(false);

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await api.get(`/companies/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = res.data;
        setCompany(data);
        setIsFollowing(Boolean(data.isFollowing));
        setIsAdmin(Boolean(data.isAdmin));
        setAdminRole(data.adminRole || null);
        if (data.admins) setAdmins(data.admins);

        const postsRes = await api.get(`/companies/${id}/posts`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setPosts(Array.isArray(postsRes.data) ? postsRes.data : []);
      } catch (err) {
        console.error("Failed to load company", err);
        setError("Failed to load company. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchCompany();
  }, [id]);

  useEffect(() => {
    if (!isAdmin) return;
    const fetchConnections = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await api.get("/user/connections", {
          params: { limit: 50, skip: 0 },
          headers: { Authorization: `Bearer ${token}` }
        });
        const payload = res.data;
        const items = Array.isArray(payload) ? payload : payload?.items || [];
        setConnections(items);
      } catch (err) {
        console.error("Failed to load connections", err);
      }
    };

    fetchConnections();
  }, [isAdmin]);

  useEffect(() => {
    if (!showEditModal || !company) return;
    setEditForm({
      name: company.name || "",
      type: company.type || "",
      customType: company.customType || "",
      description: company.description || "",
      location: company.location || "",
      profileImage: company.profileImage || ""
    });
    setEditErrors({});
    setEditError("");
  }, [showEditModal, company]);

  const validateEditForm = () => {
    const nextErrors = {};
    if (!editForm.name.trim()) nextErrors.name = "Company name is required";
    if (!editForm.type) nextErrors.type = "Company type is required";
    if (editForm.type === "Other" && !editForm.customType.trim()) {
      nextErrors.customType = "Custom company type is required";
    }
    if (!editForm.description.trim()) {
      nextErrors.description = "Short description is required";
    }
    if (!editForm.location.trim()) {
      nextErrors.location = "Location is required";
    }
    if (!editForm.profileImage) {
      nextErrors.profileImage = "Company profile image is required";
    }

    setEditErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((current) => ({
      ...current,
      [name]: value
    }));
  };

  const handleEditTypeChange = (e) => {
    const value = e.target.value;
    setEditForm((current) => ({
      ...current,
      type: value,
      customType: value === "Other" ? current.customType : ""
    }));
  };

  const handlePhotoSelect = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setEditErrors((current) => ({
        ...current,
        profileImage: "Please select a valid image file."
      }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result);
      setShowCropper(true);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!validateEditForm()) return;

    try {
      setIsSavingEdit(true);
      setEditError("");
      const token = localStorage.getItem("token");
      const payload = {
        name: editForm.name.trim(),
        type: editForm.type,
        customType: editForm.type === "Other" ? editForm.customType.trim() : "",
        description: editForm.description.trim(),
        location: editForm.location.trim(),
        profileImage: editForm.profileImage
      };
      const res = await api.put(`/companies/${id}`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCompany(res.data);
      setAdmins(res.data.admins || admins);
      setIsFollowing(Boolean(res.data.isFollowing));
      setIsAdmin(Boolean(res.data.isAdmin));
      setAdminRole(res.data.adminRole || adminRole);
      setShowEditModal(false);
    } catch (err) {
      console.error("Failed to update company", err);
      setEditError("Failed to update company. Please try again.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleFollowToggle = async () => {
    if (isFollowLoading) return;
    try {
      setIsFollowLoading(true);
      const token = localStorage.getItem("token");
      const res = await api.post(
        `/companies/${id}/follow`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setIsFollowing(Boolean(res.data?.isFollowing));
      setCompany((current) =>
        current
          ? { ...current, followersCount: res.data?.followersCount ?? 0 }
          : current
      );
    } catch (err) {
      console.error("Failed to update follow status", err);
    } finally {
      setIsFollowLoading(false);
    }
  };

  const refreshAdmins = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await api.get(`/companies/${id}/admins`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAdmins(res.data?.admins || []);
      setAdminRole(res.data?.adminRole || adminRole);
    } catch (err) {
      console.error("Failed to refresh admins", err);
    }
  };

  const handleAddAdmin = async (user) => {
    if (!user?._id || adminRole !== "main") return;
    try {
      setIsAdminActionLoading(true);
      setAdminActionError("");
      const token = localStorage.getItem("token");
      await api.post(
        `/companies/${id}/admins`,
        { adminId: user._id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await refreshAdmins();
      setAdminQuery("");
    } catch (err) {
      console.error("Failed to add admin", err);
      setAdminActionError("Failed to add admin. Please try again.");
    } finally {
      setIsAdminActionLoading(false);
    }
  };

  const handleRemoveAdmin = async (adminId) => {
    if (adminRole !== "main") return;
    const confirmed = window.confirm("Remove this admin?");
    if (!confirmed) return;

    try {
      setIsAdminActionLoading(true);
      setAdminActionError("");
      const token = localStorage.getItem("token");
      await api.delete(`/companies/${id}/admins/${adminId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await refreshAdmins();
    } catch (err) {
      console.error("Failed to remove admin", err);
      setAdminActionError("Failed to remove admin. Please try again.");
    } finally {
      setIsAdminActionLoading(false);
    }
  };

  const handlePromoteAdmin = async (adminId) => {
    if (adminRole !== "main") return;
    const confirmed = window.confirm("Upgrade this admin to Main Admin?");
    if (!confirmed) return;

    try {
      setIsAdminActionLoading(true);
      setAdminActionError("");
      const token = localStorage.getItem("token");
      await api.patch(
        `/companies/${id}/admins/${adminId}/role`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await refreshAdmins();
    } catch (err) {
      console.error("Failed to promote admin", err);
      setAdminActionError("Failed to update admin role. Please try again.");
    } finally {
      setIsAdminActionLoading(false);
    }
  };

  const handlePostCreated = (post) => {
    setPosts((current) => [post, ...current]);
  };

  const handlePostDeleted = (postId) => {
    setPosts((current) => current.filter((post) => post._id !== postId));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-6">
          <div className="bg-white rounded-xl shadow p-6 text-sm text-slate-500">
            Loading company...
          </div>
        </div>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="min-h-screen bg-slate-100">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-6">
          <div className="bg-white rounded-xl shadow p-6 text-sm text-red-600">
            {error || "Company not found."}
          </div>
        </div>
      </div>
    );
  }

  const filteredConnections = connections.filter((user) => {
    const fullName = `${user.fname || ""} ${user.mname || ""} ${
      user.lname || ""
    }`.toLowerCase();
    const isAlreadyAdmin = admins.some(
      (admin) => admin.user?._id === user._id
    );
    return (
      fullName.includes(adminQuery.trim().toLowerCase()) && !isAlreadyAdmin
    );
  });

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-8 mb-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex items-center gap-6">
              <div className="w-28 h-28 rounded-2xl bg-slate-200 overflow-hidden flex items-center justify-center">
                {company.profileImage ? (
                  <img
                    src={resolveMediaUrl(company.profileImage)}
                    alt={company.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Building2 className="w-8 h-8 text-slate-400" />
                )}
              </div>

              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {company.name}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {getCompanyTypeLabel(company)}
                </p>
                <p className="text-slate-600 mt-2">{company.description}</p>
                {company.location && (
                  <p className="text-sm text-slate-500 mt-2">
                    {company.location}
                  </p>
                )}
                <p className="text-sm text-slate-500 mt-2">
                  {company.followersCount || 0} followers
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleFollowToggle}
                disabled={isFollowLoading}
                className="px-4 py-2 rounded-full border border-amber-500 text-amber-600 font-semibold text-sm hover:bg-amber-50 disabled:opacity-60"
              >
                {isFollowLoading
                  ? "Updating..."
                  : isFollowing
                  ? "Unfollow"
                  : "Follow"}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowEditModal(true)}
                  className="w-10 h-10 inline-flex items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Edit company"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="mb-6">
            <CreatePost
              endpoint={`/companies/${id}/posts`}
              placeholder={`Share an update as ${company.name}...`}
              submitLabel="Post"
              onPostCreated={handlePostCreated}
            />
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Activity</h3>
              <p className="text-sm text-slate-500">
                {company.followersCount || 0} followers
              </p>
            </div>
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
                            company={company}
                            postType="company"
                            onDelete={handlePostDeleted}
                            onExpand={() =>
                              setExpandedPostId((current) =>
                                current === post._id ? null : post._id
                              )
                            }
                            canExpand={Boolean(post.mediaUrl)}
                            isExpandedCard={expandedPostId === post._id}
                            variant="carousel"
                            canDelete={isAdmin}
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
                          company={company}
                          postType="company"
                          onDelete={handlePostDeleted}
                          variant="list"
                          canDelete={isAdmin}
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

        {isAdmin && (
          <div className="mt-6 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Admins
                </h3>
                <p className="text-sm text-slate-500">
                  Manage administrators and permissions.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Shield className="w-4 h-4" />
                {adminRole === "main" ? "Main Admin" : "Sub Admin"}
              </span>
            </div>

            <div className="p-6 space-y-4">
              {adminRole === "main" && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <UserPlus className="w-4 h-4" />
                    Add new admin
                  </div>
                  <input
                    type="text"
                    value={adminQuery}
                    onChange={(e) => setAdminQuery(e.target.value)}
                    placeholder="Search your connections..."
                    className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                  <div className="mt-3 max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y">
                    {filteredConnections.length === 0 ? (
                      <p className="px-3 py-3 text-sm text-slate-500">
                        No connections available.
                      </p>
                    ) : (
                      filteredConnections.map((user) => {
                        const fullName = `${user.fname || ""} ${
                          user.mname ? `${user.mname} ` : ""
                        }${user.lname || ""}`.trim();

                        return (
                          <button
                            type="button"
                            key={user._id}
                            onClick={() => handleAddAdmin(user)}
                            disabled={isAdminActionLoading}
                            className="w-full flex items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-60"
                          >
                            <span className="flex items-center gap-2">
                              <span className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden">
                                {user.profilePhoto && (
                                  <img
                                    src={resolveMediaUrl(user.profilePhoto)}
                                    alt={fullName}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </span>
                              {fullName || "User"}
                            </span>
                            <span className="text-xs text-amber-600 font-semibold">
                              <Plus className="w-3 h-3" />
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {adminActionError && (
                <p className="text-sm text-red-600">{adminActionError}</p>
              )}

              <div className="space-y-3">
                {admins.map((admin) => {
                  const user = admin.user || {};
                  const fullName = `${user.fname || ""} ${
                    user.mname ? `${user.mname} ` : ""
                  }${user.lname || ""}`.trim();
                  const isMain = admin.role === "main";

                  return (
                    <div
                      key={admin.user?._id || admin.user || admin._id}
                      className="flex items-center justify-between border border-slate-200 rounded-xl px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden">
                          {user.profilePhoto && (
                            <img
                              src={resolveMediaUrl(user.profilePhoto)}
                              alt={fullName || "Admin"}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {fullName || "User"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {isMain ? "Main Admin" : "Sub Admin"}
                          </p>
                        </div>
                      </div>

                      {adminRole === "main" && !isMain && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handlePromoteAdmin(user._id)}
                            disabled={isAdminActionLoading}
                            className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                          >
                            Make Main
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveAdmin(user._id)}
                            disabled={isAdminActionLoading}
                            className="text-xs font-semibold text-red-600 hover:text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {showEditModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-lg font-semibold text-slate-900">
                Edit company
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
              <div>
                <label className="text-sm font-medium text-slate-700">
                  Company Profile Picture
                </label>
                <div className="mt-3 flex items-center gap-4">
                  <div className="w-20 h-20 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center">
                    {editForm.profileImage ? (
                      <img
                        src={resolveMediaUrl(editForm.profileImage)}
                        alt={company.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Building2 className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Upload & Crop
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handlePhotoSelect(e.target.files[0])}
                      className="hidden"
                    />
                    {editErrors.profileImage && (
                      <p className="text-xs text-red-600 mt-2">
                        {editErrors.profileImage}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Organization Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={editForm.name}
                  onChange={handleEditChange}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                {editErrors.name && (
                  <p className="text-xs text-red-600 mt-1">
                    {editErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Company Type
                </label>
                <select
                  value={editForm.type}
                  onChange={handleEditTypeChange}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                >
                  <option value="">Select type</option>
                  {[
                    "Production",
                    "Theater",
                    "Service & Post-Production",
                    "Distribution",
                    "Marketing",
                    "Regulatory & Industry Bodies",
                    "Other"
                  ].map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                {editErrors.type && (
                  <p className="text-xs text-red-600 mt-1">
                    {editErrors.type}
                  </p>
                )}
              </div>

              {editForm.type === "Other" && (
                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Custom Company Type
                  </label>
                  <input
                    type="text"
                    name="customType"
                    value={editForm.customType}
                    onChange={handleEditChange}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                  {editErrors.customType && (
                    <p className="text-xs text-red-600 mt-1">
                      {editErrors.customType}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Short Description
                </label>
                <textarea
                  name="description"
                  value={editForm.description}
                  onChange={handleEditChange}
                  rows={4}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                {editErrors.description && (
                  <p className="text-xs text-red-600 mt-1">
                    {editErrors.description}
                  </p>
                )}
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">
                  Location
                </label>
                <input
                  type="text"
                  name="location"
                  value={editForm.location}
                  onChange={handleEditChange}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                {editErrors.location && (
                  <p className="text-xs text-red-600 mt-1">
                    {editErrors.location}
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

      {showCropper && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 px-4">
          <div className="bg-white p-4 rounded-lg w-full max-w-md">
            <div className="relative w-full h-64 bg-black rounded">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)}
              />
            </div>

            <input
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(e.target.value)}
              className="w-full mt-4"
            />

            <div className="flex justify-between mt-4">
              <button
                type="button"
                onClick={() => setShowCropper(false)}
                className="px-4 py-2 bg-slate-200 rounded"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (!croppedAreaPixels) return;
                  const cropped = await getCroppedImage(
                    imageSrc,
                    croppedAreaPixels
                  );
                  setEditForm((current) => ({
                    ...current,
                    profileImage: cropped
                  }));
                  setEditErrors((current) => ({ ...current, profileImage: "" }));
                  setShowCropper(false);
                }}
                className="px-4 py-2 bg-amber-500 text-white rounded"
              >
                Use Photo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
