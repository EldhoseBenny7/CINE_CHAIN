import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Building2 } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";
import { formatRelativeTime } from "../utils/time";

const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const parseSkills = (value) =>
  value
    .split(/,|\n/)
    .map((item) => item.trim())
    .filter(Boolean);

export default function JobDetails() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [jobData, setJobData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    interest: "",
    skills: "",
    experience: ""
  });
  const [touched, setTouched] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [applyFeedback, setApplyFeedback] = useState({ type: "", message: "" });
  const [actionFeedback, setActionFeedback] = useState({
    type: "",
    message: ""
  });

  const role = `${user?.role || ""}`.toLowerCase().trim();
  const isAdmin = role === "admin";

  const fetchJob = async () => {
    try {
      setError("");
      const token = localStorage.getItem("token");
      const res = await api.get(`/jobs/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setJobData(res.data);
    } catch (err) {
      console.error("Failed to load job", err);
      setError("Failed to load job.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchJob();
    const interval = setInterval(fetchJob, 30000);
    return () => clearInterval(interval);
  }, [id]);

  const applyErrors = useMemo(() => {
    const errors = {};
    if (!applyForm.interest.trim()) {
      errors.interest = "Interest note is required.";
    }
    if (!applyForm.experience.trim()) {
      errors.experience = "Experience summary is required.";
    }
    return errors;
  }, [applyForm]);

  const isApplyValid = Object.keys(applyErrors).length === 0;

  const job = jobData?.job;
  const company = job?.companyId || {};
  const recruiter = job?.recruiterId || {};
  const recruiterName = `${recruiter.fname || ""} ${
    recruiter.mname ? `${recruiter.mname} ` : ""
  }${recruiter.lname || ""}`.trim();
  const companyImage = resolveMediaUrl(company.profileImage);

  const hasApplied = jobData?.hasApplied;
  const applicationStatus = jobData?.applicationStatus;
  const canManage = jobData?.canManage;
  const applicationLimitReached =
    job?.applicationLimit && job.applicationCount >= job.applicationLimit;
  const canApply =
    !isAdmin &&
    job?.status === "Open" &&
    !hasApplied &&
    !applicationLimitReached &&
    !jobData?.canManage &&
    !jobData?.isCompanyAdmin;

  const handleApplySubmit = async (event) => {
    event.preventDefault();
    setHasSubmitted(true);
    setApplyFeedback({ type: "", message: "" });
    if (!isApplyValid) return;

    try {
      setIsApplying(true);
      const token = localStorage.getItem("token");
      const payload = {
        interest: applyForm.interest.trim(),
        skills: parseSkills(applyForm.skills),
        experience: applyForm.experience.trim()
      };
      await api.post(`/jobs/${id}/apply`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setApplyFeedback({
        type: "success",
        message: "Application submitted successfully."
      });
      setApplyOpen(false);
      setApplyForm({ interest: "", skills: "", experience: "" });
      setTouched({});
      setHasSubmitted(false);
      fetchJob();
    } catch (err) {
      console.error("Failed to apply", err);
      const message =
        err?.response?.data?.message || "Failed to apply.";
      setApplyFeedback({ type: "error", message });
    } finally {
      setIsApplying(false);
    }
  };

  const handleCloseJob = async () => {
    const confirmed = window.confirm("Close this job to new applications?");
    if (!confirmed) return;

    try {
      setActionFeedback({ type: "", message: "" });
      const token = localStorage.getItem("token");
      await api.patch(
        `/jobs/${id}/status`,
        { status: "Closed" },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setActionFeedback({ type: "success", message: "Job closed successfully." });
      fetchJob();
    } catch (err) {
      console.error("Failed to close job", err);
      const message =
        err?.response?.data?.message || "Failed to close job.";
      setActionFeedback({ type: "error", message });
    }
  };

  const handleDeleteJob = async () => {
    const confirmed = window.confirm(
      "Remove this job? It will be hidden from public listings."
    );
    if (!confirmed) return;

    try {
      setActionFeedback({ type: "", message: "" });
      const token = localStorage.getItem("token");
      await api.patch(`/jobs/${id}/delete`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      navigate("/jobs/posted", {
        state: { message: "Job removed successfully." }
      });
    } catch (err) {
      console.error("Failed to remove job", err);
      const message =
        err?.response?.data?.message || "Failed to remove job.";
      setActionFeedback({ type: "error", message });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-10 text-sm text-slate-500">
          Loading job details...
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

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-slate-900">
                {job.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                <span className="inline-flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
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
                  {company._id ? (
                    <Link
                      to={`/companies/${company._id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-amber-600"
                    >
                      {company.name || "Company"}
                    </Link>
                  ) : (
                    <span className="text-sm font-semibold text-slate-900">
                      {company.name || "Company"}
                    </span>
                  )}
                </span>
                <span className="text-xs text-slate-400">
                  Recruiter: {recruiterName || "N/A"}
                </span>
                <span className="text-xs text-slate-400">
                  Posted {formatRelativeTime(job.createdAt)}
                </span>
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
              {canApply && (
                <button
                  type="button"
                  onClick={() => setApplyOpen(true)}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
                >
                  Apply
                </button>
              )}
              {!canApply && !isAdmin && (
                <span className="text-xs text-slate-500">
                  {hasApplied
                    ? `Application status: ${applicationStatus}`
                    : job.status === "Closed"
                    ? "Job is closed"
                    : applicationLimitReached
                    ? "Application limit reached"
                    : "Applications not available"}
                </span>
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Job Description
                </h3>
                <p className="text-sm text-slate-600 mt-2 whitespace-pre-line">
                  {job.description}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Skills Required
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(job.skills || []).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Experience
                  </p>
                  <p className="text-sm text-slate-700 mt-2">
                    {job.experience}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Salary
                  </p>
                  <p className="text-sm text-slate-700 mt-2">{job.salary}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Mode
                  </p>
                  <p className="text-sm text-slate-700 mt-2">{job.mode}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Location
                  </p>
                  <p className="text-sm text-slate-700 mt-2">
                    {job.location || "Remote / Flexible"}
                  </p>
                </div>
              </div>

              {job.benefits && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Benefits
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 whitespace-pre-line">
                    {job.benefits}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Application Overview
                </h3>
                <div className="mt-3 space-y-2 text-sm text-slate-600">
                  <p>
                    Applications: {job.applicationCount || 0} /{" "}
                    {job.applicationLimit || "—"}
                  </p>
                  <p>Status: {job.status}</p>
                </div>
                {hasApplied && (
                  <p className="mt-3 text-xs font-semibold text-amber-600">
                    You already applied ({applicationStatus}).
                  </p>
                )}
              </div>

              {applyFeedback.message && (
                <div
                  className={`rounded-lg px-4 py-3 text-sm ${
                    applyFeedback.type === "error"
                      ? "border border-red-200 bg-red-50 text-red-600"
                      : "border border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {applyFeedback.message}
                </div>
              )}

              {applyOpen && canApply && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Apply for this role
                  </h4>
                  <form className="mt-3 space-y-3" onSubmit={handleApplySubmit}>
                    <div>
                      <label className="text-sm font-semibold text-slate-700">
                        Interest / Cover Note
                      </label>
                      <textarea
                        value={applyForm.interest}
                        onChange={(e) =>
                          setApplyForm((current) => ({
                            ...current,
                            interest: e.target.value
                          }))
                        }
                        onBlur={() =>
                          setTouched((current) => ({
                            ...current,
                            interest: true
                          }))
                        }
                        rows={3}
                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                      {(touched.interest || hasSubmitted) &&
                        applyErrors.interest && (
                          <p className="text-xs text-red-600 mt-1">
                            {applyErrors.interest}
                          </p>
                        )}
                    </div>

                    <div>
                      <label className="text-sm font-semibold text-slate-700">
                        Skills
                      </label>
                      <textarea
                        value={applyForm.skills}
                        onChange={(e) =>
                          setApplyForm((current) => ({
                            ...current,
                            skills: e.target.value
                          }))
                        }
                        rows={2}
                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                        placeholder="List your relevant skills"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-semibold text-slate-700">
                        Experience Summary
                      </label>
                      <textarea
                        value={applyForm.experience}
                        onChange={(e) =>
                          setApplyForm((current) => ({
                            ...current,
                            experience: e.target.value
                          }))
                        }
                        onBlur={() =>
                          setTouched((current) => ({
                            ...current,
                            experience: true
                          }))
                        }
                        rows={3}
                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                      />
                      {(touched.experience || hasSubmitted) &&
                        applyErrors.experience && (
                          <p className="text-xs text-red-600 mt-1">
                            {applyErrors.experience}
                          </p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setApplyOpen(false)}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!isApplyValid || isApplying}
                        className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
                      >
                        {isApplying ? "Submitting..." : "Submit"}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {canManage && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Job Management
                  </h3>
                  {actionFeedback.message && (
                    <p
                      className={`mt-3 text-sm ${
                        actionFeedback.type === "error"
                          ? "text-red-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {actionFeedback.message}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {job.status === "Open" && (
                      <button
                        type="button"
                        onClick={handleCloseJob}
                        className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100"
                      >
                        Close Job
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleDeleteJob}
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
                    >
                      Remove Job
                    </button>
                    <Link
                      to={`/jobs/${job._id}/applicants`}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-slate-300"
                    >
                      View Applicants
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
