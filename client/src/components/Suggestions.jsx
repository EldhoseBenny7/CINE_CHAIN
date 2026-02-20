import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

export default function Suggestions() {
  const limit = 10;
  const [suggestions, setSuggestions] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isConnecting, setIsConnecting] = useState({});
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => {
    const fetchSuggestions = async () => {
      try {
        setError("");
        const token = localStorage.getItem("token");
        const res = await api.get("/user/suggestions", {
          params: { limit, skip: 0 },
          headers: { Authorization: `Bearer ${token}` }
        });
        const payload = res.data;
        const nextSuggestions = Array.isArray(payload)
          ? payload
          : payload?.items || [];
        setSuggestions(nextSuggestions);
        setHasMore(
          Array.isArray(payload)
            ? nextSuggestions.length === limit
            : Boolean(payload?.hasMore)
        );
        setPage(1);
      } catch (err) {
        console.error("Failed to load suggestions", err);
        setError("Failed to load suggestions. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSuggestions();
  }, [limit]);

  const handleShowMore = async () => {
    if (isLoadingMore || !hasMore) return;

    try {
      setIsLoadingMore(true);
      setError("");
      const token = localStorage.getItem("token");
      const res = await api.get("/user/suggestions", {
        params: { limit, skip: page * limit },
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = res.data;
      const nextSuggestions = Array.isArray(payload)
        ? payload
        : payload?.items || [];
      setSuggestions((current) => [...current, ...nextSuggestions]);
      setHasMore(
        Array.isArray(payload)
          ? nextSuggestions.length === limit
          : Boolean(payload?.hasMore)
      );
      setPage((current) => current + 1);
    } catch (err) {
      console.error("Failed to load more suggestions", err);
      setError("Failed to load suggestions. Please try again.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleConnect = async (userId) => {
    if (!userId || isConnecting[userId]) return;

    try {
      setError("");
      setIsConnecting((current) => ({ ...current, [userId]: true }));
      const token = localStorage.getItem("token");
      await api.post(
        `/user/connections/request/${userId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSuggestions((current) => current.filter((user) => user._id !== userId));
    } catch (err) {
      console.error("Failed to connect", err);
      const message = err.response?.data?.message;
      setError(message || "Failed to connect. Please try again.");
    } finally {
      setIsConnecting((current) => ({ ...current, [userId]: false }));
    }
  };

  return (
    <div className="bg-white rounded-xl shadow p-4">
      <h3 className="font-semibold mb-4">People you may know</h3>

      {isLoading && <p className="text-sm text-slate-500">Loading...</p>}
      {!isLoading && error && <p className="text-sm text-red-600">{error}</p>}

      {!isLoading && !error && suggestions.length === 0 && (
        <p className="text-sm text-slate-500">No suggestions right now.</p>
      )}

      {!isLoading &&
        !error &&
        suggestions.map((user) => {
          const fullName = `${user.fname} ${
            user.mname ? `${user.mname} ` : ""
          }${user.lname}`.trim();
          const profilePath = `/profile/${user._id}`;

          return (
            <div key={user._id} className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <Link
                  to={profilePath}
                  className="w-8 h-8 rounded-full bg-slate-300 overflow-hidden block"
                  aria-label={`View ${fullName || "user"} profile`}
                >
                  {user.profilePhoto && (
                    <img
                      src={resolveMediaUrl(user.profilePhoto)}
                      alt={fullName || "User"}
                      className="w-full h-full object-cover"
                    />
                  )}
                </Link>
                <div>
                  <Link
                    to={profilePath}
                    className="text-sm font-medium text-slate-900 hover:underline"
                  >
                    {fullName}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {user.roleText || "Film Professional"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleConnect(user._id)}
                disabled={Boolean(isConnecting[user._id])}
                className="text-amber-600 text-sm font-semibold disabled:opacity-60"
              >
                {isConnecting[user._id] ? "Connecting..." : "Connect"}
              </button>
            </div>
          );
        })}

      {!isLoading && !error && hasMore && (
        <button
          type="button"
          onClick={handleShowMore}
          disabled={isLoadingMore}
          className="mt-2 text-sm font-semibold text-amber-600 hover:text-amber-700 disabled:opacity-60"
        >
          {isLoadingMore ? "Loading..." : "Show more"}
        </button>
      )}
    </div>
  );
}
