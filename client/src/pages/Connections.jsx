import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import api from "../services/api";

const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

export default function Connections() {
  const limit = 10;
  const [connections, setConnections] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [requestsError, setRequestsError] = useState("");
  const [isActing, setIsActing] = useState({});
  const [isRemoving, setIsRemoving] = useState({});

  useEffect(() => {
    localStorage.setItem("connectionsLastViewedAt", new Date().toISOString());
  }, []);

  useEffect(() => {
    const fetchConnections = async () => {
      try {
        setError("");
        const token = localStorage.getItem("token");
        const res = await api.get("/user/connections", {
          params: { limit, skip: 0 },
          headers: { Authorization: `Bearer ${token}` }
        });
        const payload = res.data;
        const nextConnections = Array.isArray(payload)
          ? payload
          : payload?.items || [];
        setConnections(nextConnections);
        setHasMore(
          Array.isArray(payload)
            ? nextConnections.length === limit
            : Boolean(payload?.hasMore)
        );
        setPage(1);
      } catch (err) {
        console.error("Failed to load connections", err);
        setError("Failed to load connections. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchConnections();
  }, [limit]);

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        setRequestsError("");
        const token = localStorage.getItem("token");
        const res = await api.get("/user/connections/requests", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const payload = res.data || {};
        setRequests({
          incoming: Array.isArray(payload.incoming) ? payload.incoming : [],
          outgoing: Array.isArray(payload.outgoing) ? payload.outgoing : []
        });
      } catch (err) {
        console.error("Failed to load connection requests", err);
        setRequestsError("Failed to load requests. Please try again.");
      } finally {
        setIsLoadingRequests(false);
      }
    };

    fetchRequests();
  }, []);

  const handleRequestAction = async (requestId, action) => {
    if (!requestId || isActing[requestId]) return;

    try {
      setRequestsError("");
      setIsActing((current) => ({ ...current, [requestId]: true }));
      const token = localStorage.getItem("token");
      const res = await api.post(
        `/user/connections/requests/${requestId}/${action}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updatedRequest = res.data;

      setRequests((current) => ({
        ...current,
        incoming: current.incoming.map((request) =>
          request._id === requestId
            ? { ...request, status: updatedRequest.status }
            : request
        )
      }));

      if (action === "accept" && updatedRequest?.from?._id) {
        setConnections((current) => {
          if (current.some((user) => user._id === updatedRequest.from._id)) {
            return current;
          }
          return [updatedRequest.from, ...current];
        });
      }
    } catch (err) {
      console.error("Failed to update request", err);
      setRequestsError("Failed to update request. Please try again.");
    } finally {
      setIsActing((current) => ({ ...current, [requestId]: false }));
    }
  };

  const handleCancelRequest = async (requestId) => {
    if (!requestId || isActing[requestId]) return;

    try {
      setRequestsError("");
      setIsActing((current) => ({ ...current, [requestId]: true }));
      const token = localStorage.getItem("token");
      await api.post(
        `/user/connections/requests/${requestId}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRequests((current) => ({
        ...current,
        outgoing: current.outgoing.filter((request) => request._id !== requestId)
      }));
    } catch (err) {
      console.error("Failed to cancel request", err);
      setRequestsError("Failed to cancel request. Please try again.");
    } finally {
      setIsActing((current) => ({ ...current, [requestId]: false }));
    }
  };

  const handleRemoveConnection = async (userId) => {
    if (!userId || isRemoving[userId]) return;
    const confirmed = window.confirm("Remove this connection?");
    if (!confirmed) return;

    try {
      setError("");
      setIsRemoving((current) => ({ ...current, [userId]: true }));
      const token = localStorage.getItem("token");
      await api.delete(`/user/connections/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConnections((current) =>
        current.filter((user) => user._id !== userId)
      );
    } catch (err) {
      console.error("Failed to remove connection", err);
      setError("Failed to remove connection. Please try again.");
    } finally {
      setIsRemoving((current) => ({ ...current, [userId]: false }));
    }
  };

  const handleShowMore = async () => {
    if (isLoadingMore || !hasMore) return;

    try {
      setIsLoadingMore(true);
      setError("");
      const token = localStorage.getItem("token");
      const res = await api.get("/user/connections", {
        params: { limit, skip: page * limit },
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = res.data;
      const nextConnections = Array.isArray(payload)
        ? payload
        : payload?.items || [];
      setConnections((current) => [...current, ...nextConnections]);
      setHasMore(
        Array.isArray(payload)
          ? nextConnections.length === limit
          : Boolean(payload?.hasMore)
      );
      setPage((current) => current + 1);
    } catch (err) {
      console.error("Failed to load more connections", err);
      setError("Failed to load connections. Please try again.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-xl font-semibold text-slate-900">Connections</h2>

          <div className="mt-5">
            <h3 className="text-sm font-semibold text-slate-900">Requests</h3>

            {isLoadingRequests && (
              <p className="text-sm text-slate-500 mt-3">Loading requests...</p>
            )}

            {!isLoadingRequests && requestsError && (
              <p className="text-sm text-red-600 mt-3">{requestsError}</p>
            )}

            {!isLoadingRequests &&
              !requestsError &&
              requests.incoming.length === 0 &&
              requests.outgoing.length === 0 && (
                <p className="text-sm text-slate-500 mt-3">
                  No connection requests yet.
                </p>
              )}

            {!isLoadingRequests &&
              !requestsError &&
              (requests.incoming.length > 0 || requests.outgoing.length > 0) && (
                <div className="mt-3 space-y-4">
                  {requests.incoming.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                        Incoming
                      </p>
                      <div className="mt-2 space-y-3">
                        {requests.incoming.map((request) => {
                          const user = request.from || {};
                          const fullName = `${user.fname || ""} ${
                            user.mname ? `${user.mname} ` : ""
                          }${user.lname || ""}`.trim();
                          const profilePath = user._id
                            ? `/profile/${user._id}`
                            : "/profile";
                          const isPending = request.status === "pending";

                          return (
                            <div
                              key={request._id}
                              className="flex items-center justify-between"
                            >
                              <Link
                                to={profilePath}
                                className="flex items-center gap-3"
                                aria-label={`View ${fullName || "user"} profile`}
                              >
                                <span className="w-9 h-9 rounded-full bg-slate-300 overflow-hidden block">
                                  {user.profilePhoto && (
                                    <img
                                      src={resolveMediaUrl(user.profilePhoto)}
                                      alt={fullName || "User"}
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                </span>
                                <span>
                                  <span className="text-sm font-medium text-slate-900 hover:underline block">
                                    {fullName || "User"}
                                  </span>
                                  <span className="text-xs text-slate-500 block">
                                    {user.roleText || "Film Professional"}
                                  </span>
                                </span>
                              </Link>

                              <div className="flex items-center gap-2">
                                {isPending ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRequestAction(request._id, "accept")
                                      }
                                      disabled={Boolean(isActing[request._id])}
                                      className="text-sm font-semibold text-amber-600 hover:text-amber-700 disabled:opacity-60"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRequestAction(request._id, "reject")
                                      }
                                      disabled={Boolean(isActing[request._id])}
                                      className="text-sm font-semibold text-slate-500 hover:text-slate-700 disabled:opacity-60"
                                    >
                                      Reject
                                    </button>
                                  </>
                                ) : (
                                  <span
                                    className={`text-xs font-semibold ${
                                      request.status === "accepted"
                                        ? "text-green-600"
                                        : "text-red-600"
                                    }`}
                                  >
                                    {request.status === "accepted"
                                      ? "Connection Accepted"
                                      : "You rejected this connection request"}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {requests.outgoing.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                        Sent
                      </p>
                      <div className="mt-2 space-y-3">
                        {requests.outgoing.map((request) => {
                          const user = request.to || {};
                          const fullName = `${user.fname || ""} ${
                            user.mname ? `${user.mname} ` : ""
                          }${user.lname || ""}`.trim();
                          const profilePath = user._id
                            ? `/profile/${user._id}`
                            : "/profile";

                          return (
                            <div
                              key={request._id}
                              className="flex items-center justify-between"
                            >
                              <Link
                                to={profilePath}
                                className="flex items-center gap-3"
                                aria-label={`View ${fullName || "user"} profile`}
                              >
                                <span className="w-9 h-9 rounded-full bg-slate-300 overflow-hidden block">
                                  {user.profilePhoto && (
                                    <img
                                      src={resolveMediaUrl(user.profilePhoto)}
                                      alt={fullName || "User"}
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                </span>
                                <span>
                                  <span className="text-sm font-medium text-slate-900 hover:underline block">
                                    {fullName || "User"}
                                  </span>
                                  <span className="text-xs text-slate-500 block">
                                    {user.roleText || "Film Professional"}
                                  </span>
                                </span>
                              </Link>

                              {request.status === "pending" ? (
                                <button
                                  type="button"
                                  onClick={() => handleCancelRequest(request._id)}
                                  disabled={Boolean(isActing[request._id])}
                                  className="text-sm font-semibold text-slate-500 hover:text-slate-700 disabled:opacity-60"
                                >
                                  {isActing[request._id]
                                    ? "Cancelling..."
                                    : "Cancel"}
                                </button>
                              ) : (
                                <span
                                  className={`text-xs font-semibold ${
                                    request.status === "accepted"
                                      ? "text-green-600"
                                      : "text-red-600"
                                  }`}
                                >
                                  {request.status === "accepted"
                                    ? "Connection Accepted"
                                    : "You rejected this connection request"}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>

          <div className="mt-8 border-t border-slate-200 pt-6">
            <h3 className="text-sm font-semibold text-slate-900">
              Your connections
            </h3>
          </div>

          {isLoading && (
            <p className="text-sm text-slate-500 mt-4">Loading...</p>
          )}

          {!isLoading && error && (
            <p className="text-sm text-red-600 mt-4">{error}</p>
          )}

          {!isLoading && !error && connections.length === 0 && (
            <p className="text-sm text-slate-500 mt-4">
              You have no connections yet.
            </p>
          )}

          {!isLoading && !error && connections.length > 0 && (
            <div className="mt-4 space-y-3">
              {connections.map((user) => {
                const fullName = `${user.fname} ${
                  user.mname ? `${user.mname} ` : ""
                }${user.lname}`.trim();
                const profilePath = `/profile/${user._id}`;

                return (
                  <div
                    key={user._id}
                    className="flex items-center justify-between"
                  >
                    <Link
                      to={profilePath}
                      className="flex items-center gap-3"
                      aria-label={`View ${fullName || "user"} profile`}
                    >
                      <span className="w-10 h-10 rounded-full bg-slate-300 overflow-hidden block">
                        {user.profilePhoto && (
                          <img
                            src={resolveMediaUrl(user.profilePhoto)}
                            alt={fullName || "User"}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </span>
                      <span>
                        <span className="text-sm font-medium text-slate-900 hover:underline block">
                          {fullName}
                        </span>
                        <span className="text-xs text-slate-500 block">
                          {user.roleText || "Film Professional"}
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemoveConnection(user._id)}
                      disabled={Boolean(isRemoving[user._id])}
                      className="text-sm font-semibold text-slate-500 hover:text-red-600 disabled:opacity-60"
                    >
                      {isRemoving[user._id] ? "Removing..." : "Remove"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {!isLoading && !error && hasMore && (
            <button
              type="button"
              onClick={handleShowMore}
              disabled={isLoadingMore}
              className="mt-4 text-sm font-semibold text-amber-600 hover:text-amber-700 disabled:opacity-60"
            >
              {isLoadingMore ? "Loading..." : "Show more"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
