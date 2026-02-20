import { useEffect, useMemo, useRef, useState, useContext } from "react";
import { Eye, LogOut, Search, Trash2, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";

const API_BASE_URL = "http://localhost:3000";
const LIMIT = 10;

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const isAdminUser = (user) => {
  if (!user) return false;
  const role = `${user.role || user.roleText || ""}`.toLowerCase().trim();
  return role === "admin";
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeSection, setActiveSection] = useState("users");
  const [isViewing, setIsViewing] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [viewError, setViewError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [requests, setRequests] = useState([]);
  const [requestsPage, setRequestsPage] = useState(0);
  const [requestsHasMore, setRequestsHasMore] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState("");
  const [actingRequestId, setActingRequestId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [recruiters, setRecruiters] = useState([]);
  const [recruitersPage, setRecruitersPage] = useState(0);
  const [recruitersHasMore, setRecruitersHasMore] = useState(true);
  const [recruitersLoading, setRecruitersLoading] = useState(false);
  const [recruitersError, setRecruitersError] = useState("");
  const [removingRecruiterId, setRemovingRecruiterId] = useState(null);
  const [removeReason, setRemoveReason] = useState("");
  const [removeError, setRemoveError] = useState("");
  const [removeTargetId, setRemoveTargetId] = useState(null);
  const hasMountedRef = useRef(false);

  const token = useMemo(() => localStorage.getItem("token"), []);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(handler);
  }, [search]);

  const fetchCount = async () => {
    try {
      const res = await api.get("/admin/users/count", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTotalUsers(res.data?.total ?? 0);
    } catch (err) {
      console.error("Failed to load user count", err);
    }
  };

  const fetchUsers = async ({ reset = false, pageIndex = 0, query = "" }) => {
    const endpoint = query ? "/admin/users/search" : "/admin/users";
    const params = {
      limit: LIMIT,
      skip: pageIndex * LIMIT
    };
    if (query) params.q = query;

    const res = await api.get(endpoint, {
      params,
      headers: { Authorization: `Bearer ${token}` }
    });

    const payload = res.data;
    const items = Array.isArray(payload) ? payload : payload?.items || [];
    const nextHasMore = Array.isArray(payload)
      ? items.length === LIMIT
      : Boolean(payload?.hasMore);

    const filteredItems = items.filter((user) => !isAdminUser(user));

    setUsers((current) =>
      reset ? filteredItems : [...current, ...filteredItems]
    );
    setHasMore(nextHasMore);
    setPage(pageIndex + 1);
  };

  const fetchRecruiterRequests = async ({ reset = false, pageIndex = 0 }) => {
    const res = await api.get("/admin/recruiter-requests", {
      params: { limit: LIMIT, skip: pageIndex * LIMIT },
      headers: { Authorization: `Bearer ${token}` }
    });

    const payload = res.data;
    const items = Array.isArray(payload) ? payload : payload?.items || [];
    const nextHasMore = Array.isArray(payload)
      ? items.length === LIMIT
      : Boolean(payload?.hasMore);

    setRequests((current) => (reset ? items : [...current, ...items]));
    setRequestsHasMore(nextHasMore);
    setRequestsPage(pageIndex + 1);
  };

  const fetchRecruiters = async ({ reset = false, pageIndex = 0 }) => {
    const res = await api.get("/admin/recruiters", {
      params: { limit: LIMIT, skip: pageIndex * LIMIT },
      headers: { Authorization: `Bearer ${token}` }
    });

    const payload = res.data;
    const items = Array.isArray(payload) ? payload : payload?.items || [];
    const nextHasMore = Array.isArray(payload)
      ? items.length === LIMIT
      : Boolean(payload?.hasMore);

    setRecruiters((current) => (reset ? items : [...current, ...items]));
    setRecruitersHasMore(nextHasMore);
    setRecruitersPage(pageIndex + 1);
  };

  useEffect(() => {
    const load = async () => {
      try {
        setError("");
        setIsLoading(true);
        await Promise.all([fetchCount(), fetchUsers({ reset: true })]);
      } catch (err) {
        console.error("Failed to load users", err);
        setError("Failed to load users. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const runSearch = async () => {
      try {
        setError("");
        setIsLoading(true);
        await fetchUsers({ reset: true, pageIndex: 0, query: debouncedSearch });
      } catch (err) {
        console.error("Failed to search users", err);
        setError("Failed to search users. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    runSearch();
  }, [debouncedSearch]);

  useEffect(() => {
    if (activeSection !== "requests") return;
    if (requestsLoading || requests.length > 0) return;

    const loadRequests = async () => {
      try {
        setRequestsError("");
        setRequestsLoading(true);
        await fetchRecruiterRequests({ reset: true });
      } catch (err) {
        console.error("Failed to load recruiter requests", err);
        setRequestsError("Failed to load recruiter requests.");
      } finally {
        setRequestsLoading(false);
      }
    };

    loadRequests();
  }, [activeSection, requestsLoading, requests.length]);

  useEffect(() => {
    if (activeSection !== "recruiters") return;
    if (recruitersLoading || recruiters.length > 0) return;

    const loadRecruiters = async () => {
      try {
        setRecruitersError("");
        setRecruitersLoading(true);
        await fetchRecruiters({ reset: true });
      } catch (err) {
        console.error("Failed to load recruiters", err);
        setRecruitersError("Failed to load recruiters.");
      } finally {
        setRecruitersLoading(false);
      }
    };

    loadRecruiters();
  }, [activeSection, recruitersLoading, recruiters.length]);

  const handleShowMore = async () => {
    if (isLoadingMore || !hasMore) return;
    try {
      setIsLoadingMore(true);
      await fetchUsers({ pageIndex: page, query: debouncedSearch });
    } catch (err) {
      console.error("Failed to load more users", err);
      setError("Failed to load more users. Please try again.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleShowMoreRequests = async () => {
    if (requestsLoading || !requestsHasMore) return;
    try {
      setRequestsLoading(true);
      await fetchRecruiterRequests({ pageIndex: requestsPage });
    } catch (err) {
      console.error("Failed to load more recruiter requests", err);
      setRequestsError("Failed to load more recruiter requests.");
    } finally {
      setRequestsLoading(false);
    }
  };

  const handleShowMoreRecruiters = async () => {
    if (recruitersLoading || !recruitersHasMore) return;
    try {
      setRecruitersLoading(true);
      await fetchRecruiters({ pageIndex: recruitersPage });
    } catch (err) {
      console.error("Failed to load more recruiters", err);
      setRecruitersError("Failed to load more recruiters.");
    } finally {
      setRecruitersLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      console.error("Logout failed", err);
    } finally {
      logout();
      navigate("/login");
    }
  };

  const handleViewUser = async (userId) => {
    if (!userId) return;
    try {
      setViewError("");
      setIsViewing(true);
      const res = await api.get(`/admin/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSelectedUser(res.data);
    } catch (err) {
      console.error("Failed to load user details", err);
      setViewError("Failed to load user details.");
    } finally {
      setIsViewing(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!userId || deletingId) return;
    const confirmed = window.confirm("Delete this user? This cannot be undone.");
    if (!confirmed) return;

    try {
      setDeletingId(userId);
      await api.delete(`/admin/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers((current) => current.filter((user) => user._id !== userId));
      setTotalUsers((current) => Math.max(0, current - 1));
      if (selectedUser?._id === userId) {
        setSelectedUser(null);
      }
    } catch (err) {
      console.error("Failed to delete user", err);
      setError("Failed to delete user. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleAcceptRequest = async (requestId) => {
    if (!requestId || actingRequestId) return;
    try {
      setRequestsError("");
      setActingRequestId(requestId);
      const res = await api.patch(
        `/admin/recruiter-requests/${requestId}/accept`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = res.data;
      setRequests((current) =>
        current.map((item) => (item._id === requestId ? updated : item))
      );
      if (rejectingId === requestId) {
        handleRejectCancel();
      }
    } catch (err) {
      console.error("Failed to accept recruiter request", err);
      setRequestsError("Failed to accept recruiter request.");
    } finally {
      setActingRequestId(null);
    }
  };

  const handleRejectStart = (requestId) => {
    setRejectingId(requestId);
    setRejectReason("");
    setRejectError("");
  };

  const handleRejectCancel = () => {
    setRejectingId(null);
    setRejectReason("");
    setRejectError("");
  };

  const handleRejectSubmit = async (requestId) => {
    if (!requestId || actingRequestId) return;
    if (!rejectReason.trim()) {
      setRejectError("Rejection reason is required.");
      return;
    }

    try {
      setRequestsError("");
      setActingRequestId(requestId);
      const res = await api.patch(
        `/admin/recruiter-requests/${requestId}/reject`,
        { reason: rejectReason.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = res.data;
      setRequests((current) =>
        current.map((item) => (item._id === requestId ? updated : item))
      );
      handleRejectCancel();
    } catch (err) {
      console.error("Failed to reject recruiter request", err);
      setRequestsError("Failed to reject recruiter request.");
    } finally {
      setActingRequestId(null);
    }
  };

  const handleRemoveStart = (userId) => {
    setRemoveTargetId(userId);
    setRemoveReason("");
    setRemoveError("");
  };

  const handleRemoveCancel = () => {
    setRemoveTargetId(null);
    setRemoveReason("");
    setRemoveError("");
  };

  const handleRemoveRecruiter = async (userId) => {
    if (!userId || removingRecruiterId) return;
    if (!removeReason.trim()) {
      setRemoveError("Removal reason is required.");
      return;
    }

    try {
      setRecruitersError("");
      setRemovingRecruiterId(userId);
      await api.patch(
        `/admin/recruiters/${userId}/remove`,
        { reason: removeReason.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRecruiters((current) =>
        current.filter((item) => item.user?._id !== userId)
      );
      handleRemoveCancel();
    } catch (err) {
      console.error("Failed to remove recruiter", err);
      setRecruitersError("Failed to remove recruiter.");
    } finally {
      setRemovingRecruiterId(null);
    }
  };

  const formatDate = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white border-b shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-slate-400">
              Admin Console
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              CineChain Dashboard
            </h1>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:text-red-600 hover:border-red-200"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "users", label: "Users" },
            { id: "requests", label: "Recruiter Requests" },
            { id: "recruiters", label: "Recruiters" }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                activeSection === item.id
                  ? "border-amber-500 bg-amber-500 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-amber-200 hover:text-amber-600"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {activeSection === "users" && (
          <>
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Total Users</p>
                    <p className="text-3xl font-bold text-slate-900">
                      {totalUsers}
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                    <Users className="w-6 h-6 text-amber-600" aria-hidden="true" />
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:col-span-2">
                <p className="text-sm font-semibold text-slate-700 mb-2">
                  Search users
                </p>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name, email, or role"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-9 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  />
                </div>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    User Management
                  </h2>
                  <p className="text-sm text-slate-500">
                    Manage registered users and roles
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  {debouncedSearch
                    ? `Results for "${debouncedSearch}"`
                    : "Showing latest users"}
                </span>
              </div>

              {isLoading && (
                <div className="p-6 text-sm text-slate-500">Loading users...</div>
              )}

              {!isLoading && error && (
                <div className="p-6 text-sm text-red-600">{error}</div>
              )}

              {!isLoading && !error && users.length === 0 && (
                <div className="p-6 text-sm text-slate-500">
                  No users found.
                </div>
              )}

              {!isLoading && !error && users.length > 0 && (
                <div className="divide-y divide-slate-200">
                  {users.map((user) => {
                    const fullName = `${user.fname || ""} ${
                      user.mname ? `${user.mname} ` : ""
                    }${user.lname || ""}`.trim();

                    return (
                      <div
                        key={user._id}
                        className="flex flex-col gap-3 px-6 py-4 md:flex-row md:items-center md:justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-full bg-slate-200 overflow-hidden">
                            {user.profilePhoto && (
                              <img
                                src={resolveMediaUrl(user.profilePhoto)}
                                alt={fullName || "User"}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {fullName || "User"}
                            </p>
                            <p className="text-xs text-slate-500">{user.email}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-sm">
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-700">
                            {user.role || "user"}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleViewUser(user._id)}
                              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-amber-200 hover:text-amber-600"
                            >
                              <Eye className="w-4 h-4" aria-hidden="true" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(user._id)}
                              disabled={deletingId === user._id}
                              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-200 hover:text-red-600 disabled:opacity-60"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                              {deletingId === user._id ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!isLoading && !error && hasMore && (
                <div className="px-6 py-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={handleShowMore}
                    disabled={isLoadingMore}
                    className="w-full rounded-xl border border-slate-200 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {isLoadingMore ? "Loading..." : "Show more"}
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {activeSection === "requests" && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Recruiter Requests
                </h2>
                <p className="text-sm text-slate-500">
                  Review and approve recruiter access requests
                </p>
              </div>
              <span className="text-xs text-slate-500">
                {requests.length} request{requests.length === 1 ? "" : "s"}
              </span>
            </div>

            {requestsLoading && (
              <div className="p-6 text-sm text-slate-500">
                Loading recruiter requests...
              </div>
            )}

            {!requestsLoading && requestsError && (
              <div className="p-6 text-sm text-red-600">{requestsError}</div>
            )}

            {!requestsLoading && !requestsError && requests.length === 0 && (
              <div className="p-6 text-sm text-slate-500">
                No recruiter requests yet.
              </div>
            )}

            {!requestsLoading && !requestsError && requests.length > 0 && (
              <div className="divide-y divide-slate-200">
                {requests.map((request) => (
                  <div key={request._id} className="px-6 py-4 space-y-3">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900">
                          {request.userName || "User"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {request.userEmail || "N/A"}
                        </p>
                        <p className="text-xs text-slate-400">
                          Submitted: {formatDate(request.createdAt)}
                        </p>
                      </div>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
                        {request.status}
                      </span>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <p className="text-xs uppercase text-slate-400">Reason</p>
                        <p className="text-sm text-slate-700">
                          {request.reason}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase text-slate-400">
                          Professional Link
                        </p>
                        {request.professionalLink ? (
                          <a
                            href={request.professionalLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm text-amber-600 hover:underline break-all"
                          >
                            {request.professionalLink}
                          </a>
                        ) : (
                          <p className="text-sm text-slate-500">N/A</p>
                        )}
                      </div>
                      <div className="md:col-span-2">
                        <p className="text-xs uppercase text-slate-400">
                          Experience
                        </p>
                        <p className="text-sm text-slate-700">
                          {request.experience || "Not provided."}
                        </p>
                      </div>
                      {request.adminMessage && (
                        <div className="md:col-span-2">
                          <p className="text-xs uppercase text-slate-400">
                            Admin Feedback
                          </p>
                          <p className="text-sm text-slate-700">
                            {request.adminMessage}
                          </p>
                        </div>
                      )}
                    </div>

                    {request.status === "Pending" && (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleAcceptRequest(request._id)}
                          disabled={actingRequestId === request._id}
                          className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                        >
                          {actingRequestId === request._id
                            ? "Accepting..."
                            : "Accept"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectStart(request._id)}
                          className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:border-red-200 hover:text-red-600"
                        >
                          Reject
                        </button>
                      </div>
                    )}

                    {rejectingId === request._id && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                        <div>
                          <label className="text-xs font-semibold text-slate-600">
                            Rejection reason
                          </label>
                          <textarea
                            value={rejectReason}
                            onChange={(e) => {
                              setRejectReason(e.target.value);
                              if (rejectError) setRejectError("");
                            }}
                            rows={3}
                            className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                            placeholder="Explain why this request was rejected."
                          />
                          {rejectError && (
                            <p className="text-xs text-red-600 mt-1">
                              {rejectError}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRejectSubmit(request._id)}
                            disabled={actingRequestId === request._id}
                            className="rounded-lg bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-60"
                          >
                            {actingRequestId === request._id
                              ? "Submitting..."
                              : "Confirm Reject"}
                          </button>
                          <button
                            type="button"
                            onClick={handleRejectCancel}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:border-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {!requestsLoading && !requestsError && requestsHasMore && (
              <div className="px-6 py-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleShowMoreRequests}
                  disabled={requestsLoading}
                  className="w-full rounded-xl border border-slate-200 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  {requestsLoading ? "Loading..." : "Show more"}
                </button>
              </div>
            )}
          </section>
        )}

        {activeSection === "recruiters" && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Recruiters
                </h2>
                <p className="text-sm text-slate-500">
                  Manage current recruiter accounts
                </p>
              </div>
              <span className="text-xs text-slate-500">
                {recruiters.length} recruiter
                {recruiters.length === 1 ? "" : "s"}
              </span>
            </div>

            {recruitersLoading && (
              <div className="p-6 text-sm text-slate-500">
                Loading recruiters...
              </div>
            )}

            {!recruitersLoading && recruitersError && (
              <div className="p-6 text-sm text-red-600">
                {recruitersError}
              </div>
            )}

            {!recruitersLoading && !recruitersError && recruiters.length === 0 && (
              <div className="p-6 text-sm text-slate-500">
                No recruiters found.
              </div>
            )}

            {!recruitersLoading && !recruitersError && recruiters.length > 0 && (
              <div className="divide-y divide-slate-200">
                {recruiters.map((item) => {
                  const user = item.user || {};
                  const fullName = `${user.fname || ""} ${
                    user.mname ? `${user.mname} ` : ""
                  }${user.lname || ""}`.trim();

                  return (
                    <div key={user._id} className="px-6 py-4 space-y-3">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            {fullName || "User"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {user.email || "N/A"}
                          </p>
                          <p className="text-xs text-slate-400">
                            Joined: {formatDate(item.joinedAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => navigate(`/profile/${user._id}`)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:border-amber-200 hover:text-amber-600"
                          >
                            View Profile
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveStart(user._id)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:border-red-200 hover:text-red-600"
                          >
                            Remove Recruiter
                          </button>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs uppercase text-slate-400">
                          Professional Link
                        </p>
                        {item.professionalLink ? (
                          <a
                            href={item.professionalLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm text-amber-600 hover:underline break-all"
                          >
                            {item.professionalLink}
                          </a>
                        ) : (
                          <p className="text-sm text-slate-500">N/A</p>
                        )}
                      </div>

                      {removeTargetId === user._id && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                          <div>
                            <label className="text-xs font-semibold text-slate-600">
                              Removal reason
                            </label>
                            <textarea
                              value={removeReason}
                              onChange={(e) => {
                                setRemoveReason(e.target.value);
                                if (removeError) setRemoveError("");
                              }}
                              rows={3}
                              className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                              placeholder="Explain why recruiter access is removed."
                            />
                            {removeError && (
                              <p className="text-xs text-red-600 mt-1">
                                {removeError}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRemoveRecruiter(user._id)}
                              disabled={removingRecruiterId === user._id}
                              className="rounded-lg bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-60"
                            >
                              {removingRecruiterId === user._id
                                ? "Removing..."
                                : "Confirm Removal"}
                            </button>
                            <button
                              type="button"
                              onClick={handleRemoveCancel}
                              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:border-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {!recruitersLoading && !recruitersError && recruitersHasMore && (
              <div className="px-6 py-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleShowMoreRecruiters}
                  disabled={recruitersLoading}
                  className="w-full rounded-xl border border-slate-200 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  {recruitersLoading ? "Loading..." : "Show more"}
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {selectedUser && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-lg font-semibold text-slate-900">
                User Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="text-sm font-semibold text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>
            <div className="px-6 py-5 space-y-4 text-sm text-slate-700">
              {isViewing && <p className="text-slate-500">Loading...</p>}
              {viewError && <p className="text-red-600">{viewError}</p>}
              {!isViewing && !viewError && (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-slate-200 overflow-hidden">
                      {selectedUser.profilePhoto && (
                        <img
                          src={resolveMediaUrl(selectedUser.profilePhoto)}
                          alt="User"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div>
                      <p className="text-base font-semibold text-slate-900">
                        {`${selectedUser.fname || ""} ${
                          selectedUser.mname ? `${selectedUser.mname} ` : ""
                        }${selectedUser.lname || ""}`.trim() || "User"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {selectedUser.email}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs uppercase text-slate-400">Role</p>
                      <p className="font-medium">{selectedUser.role}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase text-slate-400">
                        Role Text
                      </p>
                      <p className="font-medium">
                        {selectedUser.roleText || "N/A"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase text-slate-400">Phone</p>
                      <p className="font-medium">
                        {selectedUser.phone || "N/A"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase text-slate-400">Location</p>
                      <p className="font-medium">
                        {selectedUser.location || "N/A"}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-xs uppercase text-slate-400">Website</p>
                      <p className="font-medium">
                        {selectedUser.website || "N/A"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-slate-400">Bio</p>
                    <p className="text-sm text-slate-600">
                      {selectedUser.bio || "No bio added."}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Connections: {selectedUser.connections?.length || 0}
                    </span>
                    <span>
                      Joined:{" "}
                      {selectedUser.createdAt
                        ? new Date(selectedUser.createdAt).toLocaleDateString()
                        : "N/A"}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
