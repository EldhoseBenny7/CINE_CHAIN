import { useCallback, useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import ProfileCard from "../components/ProfileCard";
import PostCard from "../components/PostCard";
import Suggestions from "../components/Suggestions";
import api from "../services/api";

export default function Home() {
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [pendingPosts, setPendingPosts] = useState([]);
  const [hasNewPosts, setHasNewPosts] = useState(false);

  const fetchFeedData = useCallback(async () => {
    const token = localStorage.getItem("token");
    const res = await api.get("/user/feed", {
      headers: { Authorization: `Bearer ${token}` }
    });
    const payload = res.data;
    const items = Array.isArray(payload) ? payload : payload?.items || [];
    return [...items].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  }, []);

  const loadFeed = useCallback(async () => {
    setIsLoading(true);
    try {
      setError("");
      const sorted = await fetchFeedData();
      setPosts(sorted);
      setLastUpdatedAt(new Date());
      setPendingPosts([]);
      setHasNewPosts(false);
    } catch (err) {
      console.error("Failed to load feed", err);
      setError("Failed to load feed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchFeedData]);

  const refreshFeed = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      setError("");
      const sorted = await fetchFeedData();
      setPosts(sorted);
      setLastUpdatedAt(new Date());
      setPendingPosts([]);
      setHasNewPosts(false);
    } catch (err) {
      console.error("Failed to refresh feed", err);
      setError("Failed to refresh feed. Please try again.");
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchFeedData, isRefreshing]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const checkForUpdates = useCallback(async () => {
    if (isCheckingUpdates || isLoading || isRefreshing) return;
    setIsCheckingUpdates(true);
    try {
      const sorted = await fetchFeedData();
      if (sorted.length === 0) return;

      const latestIncoming = sorted[0];
      const latestCurrent = posts[0];
      const latestIncomingTime = new Date(latestIncoming.createdAt).getTime();
      const latestCurrentTime = latestCurrent
        ? new Date(latestCurrent.createdAt).getTime()
        : 0;
      const hasNew =
        latestIncomingTime > latestCurrentTime ||
        (latestCurrent && latestIncoming._id !== latestCurrent._id);

      if (hasNew) {
        setPendingPosts(sorted);
        setHasNewPosts(true);
      }
    } catch (err) {
      console.error("Failed to check feed updates", err);
    } finally {
      setIsCheckingUpdates(false);
    }
  }, [fetchFeedData, isCheckingUpdates, isLoading, isRefreshing, posts]);

  useEffect(() => {
    const handleFocus = () => {
      if (isLoading || isRefreshing) return;
      checkForUpdates();
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [checkForUpdates, isLoading, isRefreshing]);

  useEffect(() => {
    const interval = setInterval(() => {
      checkForUpdates();
    }, 120000);

    return () => clearInterval(interval);
  }, [checkForUpdates]);

  const handleShowNewPosts = () => {
    if (pendingPosts.length > 0) {
      setPosts(pendingPosts);
      setPendingPosts([]);
      setHasNewPosts(false);
      setLastUpdatedAt(new Date());
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    refreshFeed();
  };

  const formatUpdatedLabel = (value) => {
    if (!value) return "Not updated yet";
    const diffMs = Date.now() - value.getTime();
    if (diffMs < 60000) return "Updated just now";
    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 60) return `Updated ${minutes}m ago`;
    return `Updated at ${value.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit"
    })}`;
  };

  const handlePostDeleted = (postId) => {
    setPosts((currentPosts) =>
      currentPosts.filter((post) => post._id !== postId)
    );
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 md:grid-cols-4 gap-6">
        
        {/* LEFT */}
        <div className="md:col-span-1">
          <ProfileCard />
        </div>

        {/* CENTER */}
        <div className="md:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Feed</h2>
              <p className="text-xs text-slate-500 flex items-center gap-2">
                {formatUpdatedLabel(lastUpdatedAt)}
                {isRefreshing && (
                  <span className="inline-flex items-center gap-1 text-amber-600">
                    <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
                    Updating
                  </span>
                )}
              </p>
            </div>
          </div>

          {hasNewPosts && (
            <div className="sticky top-20 z-10 mb-4 flex justify-center">
              <button
                type="button"
                onClick={handleShowNewPosts}
                className="inline-flex items-center gap-2 rounded-full bg-amber-500 px-5 py-2 text-sm font-semibold text-white shadow-md hover:bg-amber-600"
              >
                New posts available
              </button>
            </div>
          )}

          <div className="space-y-4">
            {isLoading && (
              <div className="space-y-4">
                {[...Array(2)].map((_, idx) => (
                  <div
                    key={`feed-skeleton-${idx}`}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 animate-pulse"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-full bg-slate-200" />
                      <div className="space-y-2 flex-1">
                        <div className="h-3 bg-slate-200 rounded w-1/3" />
                        <div className="h-2 bg-slate-100 rounded w-1/4" />
                      </div>
                    </div>
                    <div className="space-y-2 mb-4">
                      <div className="h-3 bg-slate-200 rounded w-full" />
                      <div className="h-3 bg-slate-200 rounded w-5/6" />
                    </div>
                    <div className="h-40 bg-slate-100 rounded-xl" />
                  </div>
                ))}
              </div>
            )}

            {!isLoading && error && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 text-sm text-red-600 text-center">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={refreshFeed}
                  className="mt-3 inline-flex items-center justify-center rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  Retry
                </button>
              </div>
            )}

            {!isLoading && !error && posts.length === 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-sm text-slate-500 text-center space-y-3">
                <p>No posts from your connections or followed companies yet.</p>
                <p className="text-xs text-slate-400">
                  Follow company pages or connect with film professionals to
                  personalize your feed.
                </p>
              </div>
            )}

            {!isLoading &&
              !error &&
              posts.map((post) => {
                const postType = post.postType || (post.company ? "company" : "user");
                return (
                  <PostCard
                    key={post._id}
                    post={post}
                    user={post.user}
                    company={post.company}
                    postType={postType}
                    onDelete={handlePostDeleted}
                    variant="list"
                  />
                );
              })}
          </div>
        </div>

        {/* RIGHT */}
        <div className="md:col-span-1">
          <Suggestions />
        </div>
      </div>
    </div>
  );
}
