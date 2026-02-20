import { useContext, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";
import { formatRelativeTime } from "../utils/time";

export default function PostedJobs() {
  const { user } = useContext(AuthContext);
  const location = useLocation();
  const [jobs, setJobs] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [pageMessage, setPageMessage] = useState(
    location.state?.message || ""
  );
  const limit = 6;

  const role = `${user?.role || ""}`.toLowerCase().trim();
  const isAdmin = role === "admin";

  const fetchJobs = async (reset = false) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      setError("");
      if (reset) {
        setIsLoading(true);
      } else {
        setIsLoadingMore(true);
      }

      const skip = reset ? 0 : page * limit;
      const res = await api.get("/jobs/posted", {
        params: { limit, skip },
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = res.data || {};
      const items = Array.isArray(payload) ? payload : payload.items || [];
      setJobs((current) => (reset ? items : [...current, ...items]));
      setHasMore(
        Array.isArray(payload) ? items.length === limit : Boolean(payload.hasMore)
      );
      setPage((current) => (reset ? 1 : current + 1));
    } catch (err) {
      console.error("Failed to load posted jobs", err);
      setError("Failed to load posted jobs. Please try again.");
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchJobs(true);
    const interval = setInterval(() => fetchJobs(true), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (pageMessage) {
      const timer = setTimeout(() => setPageMessage(""), 4000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pageMessage]);

  if (isAdmin) {
    return (
      <div className="min-h-screen bg-slate-100">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-10">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Posted Jobs
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Admin accounts have read-only access and do not own posted jobs.
            </p>
            <Link
              to="/jobs"
              className="inline-flex mt-4 text-sm font-semibold text-amber-600 hover:text-amber-700"
            >
              Back to Jobs
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Posted Jobs
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Manage roles you have published.
              </p>
            </div>
          </div>

          {pageMessage && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {pageMessage}
            </div>
          )}

          {isLoading && (
            <p className="mt-4 text-sm text-slate-500">Loading...</p>
          )}

          {!isLoading && error && (
            <p className="mt-4 text-sm text-red-600">{error}</p>
          )}

          {!isLoading && !error && jobs.length === 0 && (
            <p className="mt-4 text-sm text-slate-500">
              You have not posted any jobs yet.
            </p>
          )}

          {!isLoading && !error && jobs.length > 0 && (
            <div className="mt-4 space-y-4">
              {jobs.map((job) => {
                const company = job.companyId || {};
                return (
                  <div
                    key={job._id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {job.title}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1">
                        {company.name || "Company"}
                      </p>
                      <p className="text-xs text-slate-500 mt-2">
                        Posted {formatRelativeTime(job.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-semibold px-3 py-1 rounded-full ${
                          job.status === "Open"
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {job.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        Applicants: {job.applicationCount || 0}
                      </span>
                      <Link
                        to={`/jobs/${job._id}`}
                        className="text-sm font-semibold text-amber-600 hover:text-amber-700"
                      >
                        View Job
                      </Link>
                      <Link
                        to={`/jobs/${job._id}/applicants`}
                        className="text-sm font-semibold text-slate-600 hover:text-slate-800"
                      >
                        View Applicants
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!isLoading && !error && hasMore && (
            <button
              type="button"
              onClick={() => fetchJobs(false)}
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
