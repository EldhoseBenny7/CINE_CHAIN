import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Building2 } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";
import { formatRelativeTime } from "../utils/time";

const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const SORT_OPTIONS = [
  { value: "date", label: "Applied date" },
  { value: "skills", label: "Skills match" },
  { value: "experience", label: "Experience" }
];

export default function JobApplicants() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [sort, setSort] = useState("date");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [isActing, setIsActing] = useState({});
  const [readOnly, setReadOnly] = useState(false);
  const limit = 8;

  const fetchApplicants = async (reset = false) => {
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
      const res = await api.get(`/jobs/${id}/applicants`, {
        params: { limit, skip, sort },
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = res.data || {};
      const items = Array.isArray(payload) ? payload : payload.items || [];
      setJob(payload.job);
      setReadOnly(Boolean(payload.readOnly));
      setApplicants((current) => (reset ? items : [...current, ...items]));
      setHasMore(
        Array.isArray(payload) ? items.length === limit : Boolean(payload.hasMore)
      );
      setPage((current) => (reset ? 1 : current + 1));
    } catch (err) {
      console.error("Failed to load applicants", err);
      setError(
        err?.response?.data?.message ||
          "Failed to load applicants. Please try again."
      );
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchApplicants(true);
    const interval = setInterval(() => fetchApplicants(true), 30000);
    return () => clearInterval(interval);
  }, [sort, id]);

  const handleStatusUpdate = async (applicationId, status) => {
    if (readOnly || isActing[applicationId]) return;

    try {
      setIsActing((current) => ({ ...current, [applicationId]: true }));
      const token = localStorage.getItem("token");
      await api.patch(
        `/job-applications/${applicationId}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setApplicants((current) =>
        current.map((applicant) =>
          applicant._id === applicationId
            ? { ...applicant, status }
            : applicant
        )
      );
    } catch (err) {
      console.error("Failed to update applicant status", err);
      setError(
        err?.response?.data?.message ||
          "Failed to update applicant status."
      );
    } finally {
      setIsActing((current) => ({ ...current, [applicationId]: false }));
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-10 text-sm text-slate-500">
          Loading applicants...
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-screen bg-slate-100">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-10">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error || "Job not found."}
          </div>
          <Link
            to="/jobs"
            className="inline-flex mt-4 text-sm font-semibold text-amber-600 hover:text-amber-700"
          >
            Back to Jobs
          </Link>
        </div>
      </div>
    );
  }

  const company = job.companyId || {};
  const companyImage = resolveMediaUrl(company.profileImage);

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Applicants for {job.title}
              </h2>
              <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                <span className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
                  {companyImage ? (
                    <img
                      src={companyImage}
                      alt={company.name || "Company"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 className="w-4 h-4 text-slate-400" />
                  )}
                </span>
                <span>{company.name || "Company"}</span>
              </div>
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
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="text-sm font-semibold text-slate-700">
              Sort by
            </label>
            <select
              value={sort}
              onChange={(e) => {
                setPage(0);
                setSort(e.target.value);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {readOnly && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              You have read-only access to applicants on this job.
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {applicants.length === 0 && (
            <p className="mt-4 text-sm text-slate-500">
              No applicants yet.
            </p>
          )}

          {applicants.length > 0 && (
            <div className="mt-4 space-y-4">
              {applicants.map((application) => {
                const applicant = application.userId || {};
                const fullName = `${applicant.fname || ""} ${
                  applicant.mname ? `${applicant.mname} ` : ""
                }${applicant.lname || ""}`.trim();
                const profilePath = applicant._id
                  ? `/profile/${applicant._id}`
                  : "/profile";

                return (
                  <div
                    key={application._id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="flex items-start gap-4">
                      <Link
                        to={profilePath}
                        className="w-12 h-12 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center"
                      >
                        {applicant.profilePhoto && (
                          <img
                            src={resolveMediaUrl(applicant.profilePhoto)}
                            alt={fullName || "Applicant"}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </Link>
                      <div>
                        <Link
                          to={profilePath}
                          className="text-sm font-semibold text-slate-900 hover:text-amber-600"
                        >
                          {fullName || "Applicant"}
                        </Link>
                        <p className="text-xs text-slate-500 mt-1">
                          {applicant.roleText || "Film Professional"}
                        </p>
                        <p className="text-xs text-slate-500 mt-2">
                          Applied {formatRelativeTime(application.createdAt)}
                        </p>
                        {application.experience && (
                          <p className="text-xs text-slate-600 mt-2">
                            {application.experience}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                          {(application.skills || []).slice(0, 4).map((skill) => (
                            <span
                              key={skill}
                              className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600"
                            >
                              {skill}
                            </span>
                          ))}
                          {application.skills?.length > 4 && (
                            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                              +{application.skills.length - 4} more
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-semibold px-3 py-1 rounded-full ${
                          application.status === "Shortlisted"
                            ? "bg-emerald-50 text-emerald-600"
                            : application.status === "Rejected"
                            ? "bg-red-50 text-red-600"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {application.status}
                      </span>
                      {typeof application.matchScore === "number" && (
                        <span className="text-xs text-slate-500">
                          Skill match: {application.matchScore}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleStatusUpdate(application._id, "Shortlisted")
                        }
                        disabled={readOnly || isActing[application._id]}
                        className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 disabled:opacity-60"
                      >
                        Shortlist
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleStatusUpdate(application._id, "Rejected")
                        }
                        disabled={readOnly || isActing[application._id]}
                        className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {hasMore && (
            <button
              type="button"
              onClick={() => fetchApplicants(false)}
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
