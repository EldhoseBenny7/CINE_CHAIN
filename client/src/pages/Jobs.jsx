import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Briefcase, Building2, UserPlus } from "lucide-react";
import Navbar from "../components/Navbar";
import { AuthContext } from "../context/AuthContext";
import api from "../services/api";
import { formatRelativeTime } from "../utils/time";

const API_BASE_URL = "http://localhost:3000";

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const INITIAL_FORM = {
  reason: "",
  professionalLink: "",
  experience: "",
  declaration: false
};

const isValidUrl = (value) => {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch (err) {
    return false;
  }
};

const getStatusMeta = (status) => {
  switch (status) {
    case "Pending":
      return {
        label: "Pending",
        message: "Your request is under review."
      };
    case "Accepted":
      return {
        label: "Accepted",
        message: "You are now a Recruiter."
      };
    case "Rejected":
      return {
        label: "Rejected",
        message: "Your request was rejected."
      };
    case "Removed":
      return {
        label: "Removed",
        message: "Your recruiter access was removed."
      };
    default:
      return null;
  }
};

export default function Jobs() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [managedCompanies, setManagedCompanies] = useState([]);
  const [request, setRequest] = useState(null);
  const [isLoadingRequest, setIsLoadingRequest] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [touched, setTouched] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [pageMessage, setPageMessage] = useState(
    location.state?.message || ""
  );

  const jobsLimit = 6;
  const [jobs, setJobs] = useState([]);
  const [jobsPage, setJobsPage] = useState(0);
  const [jobsHasMore, setJobsHasMore] = useState(true);
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [isLoadingMoreJobs, setIsLoadingMoreJobs] = useState(false);

  const role = `${user?.role || ""}`.toLowerCase().trim();
  const isRecruiter = role === "recruiter";
  const isAdmin = role === "admin";
  const isCompanyAdmin = managedCompanies.length > 0;
  const canPostJob =
    !isAdmin &&
    (isRecruiter || isCompanyAdmin || request?.status === "Accepted");

  const formErrors = useMemo(() => {
    const errors = {};

    if (!form.reason.trim()) {
      errors.reason = "Reason is required.";
    }

    if (!form.professionalLink.trim()) {
      errors.professionalLink = "Professional link is required.";
    } else if (!isValidUrl(form.professionalLink.trim())) {
      errors.professionalLink = "Enter a valid URL (http/https).";
    }

    if (!form.declaration) {
      errors.declaration = "You must confirm the declaration.";
    }

    return errors;
  }, [form]);

  const isFormValid = Object.keys(formErrors).length === 0;
  const statusMeta = getStatusMeta(request?.status);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");

    if (!token) {
      setManagedCompanies([]);
      return;
    }

    const fetchManagedCompanies = async () => {
      try {
        const res = await api.get("/companies/managed", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const companies = Array.isArray(res.data) ? res.data : [];
        if (active) setManagedCompanies(companies);
      } catch (err) {
        console.error("Failed to load managed companies", err);
        if (active) setManagedCompanies([]);
      }
    };

    fetchManagedCompanies();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (pageMessage) {
      const timer = setTimeout(() => setPageMessage(""), 4000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pageMessage]);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");

    if (!token) {
      setRequest(null);
      return;
    }

    const fetchRequest = async () => {
      try {
        setRequestError("");
        setIsLoadingRequest(true);
        const res = await api.get("/user/recruiter-requests/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (active) setRequest(res.data);
      } catch (err) {
        console.error("Failed to load recruiter request", err);
        if (active) setRequestError("Failed to load recruiter request.");
      } finally {
        if (active) setIsLoadingRequest(false);
      }
    };

    fetchRequest();

    return () => {
      active = false;
    };
  }, []);

  const handleFormChange = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleBlur = (field) => {
    setTouched((current) => ({ ...current, [field]: true }));
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setTouched({});
    setHasSubmitted(false);
  };

  const handleCancel = () => {
    setIsFormOpen(false);
    resetForm();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setHasSubmitted(true);

    if (!isFormValid) return;

    try {
      setIsSubmitting(true);
      setSuccessMessage("");
      setRequestError("");
      const token = localStorage.getItem("token");
      const res = await api.post(
        "/user/recruiter-requests",
        {
          reason: form.reason.trim(),
          professionalLink: form.professionalLink.trim(),
          experience: form.experience.trim()
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRequest(res.data);
      setSuccessMessage("Your recruiter request has been submitted.");
      setIsFormOpen(false);
      resetForm();
    } catch (err) {
      console.error("Failed to submit recruiter request", err);
      const message =
        err?.response?.data?.message ||
        "Failed to submit recruiter request.";
      setRequestError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchJobs = async (reset = false) => {
    const token = localStorage.getItem("token");
    if (!token) {
      setJobs([]);
      setJobsHasMore(false);
      setIsLoadingJobs(false);
      return;
    }

    try {
      setJobsError("");
      if (reset) {
        setIsLoadingJobs(true);
      } else {
        setIsLoadingMoreJobs(true);
      }

      const skip = reset ? 0 : jobsPage * jobsLimit;
      const res = await api.get("/jobs", {
        params: { limit: jobsLimit, skip },
        headers: { Authorization: `Bearer ${token}` }
      });
      const payload = res.data || {};
      const items = Array.isArray(payload) ? payload : payload.items || [];

      setJobs((current) =>
        reset ? items : [...current, ...items.filter((job) => job)]
      );
      setJobsHasMore(
        Array.isArray(payload) ? items.length === jobsLimit : Boolean(payload.hasMore)
      );
      setJobsPage((current) => (reset ? 1 : current + 1));
    } catch (err) {
      console.error("Failed to load jobs", err);
      setJobsError("Failed to load jobs. Please try again.");
    } finally {
      setIsLoadingJobs(false);
      setIsLoadingMoreJobs(false);
    }
  };

  useEffect(() => {
    fetchJobs(true);
  }, []);

  const handleLoadMoreJobs = () => {
    if (isLoadingMoreJobs || !jobsHasMore) return;
    fetchJobs(false);
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Jobs</h2>
              <p className="text-sm text-slate-500 mt-1">
                Discover opportunities and build your production team in one
                place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!isAdmin && (
                <Link
                  to="/jobs/applications"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-amber-200 hover:text-amber-700"
                >
                  View Applications
                </Link>
              )}

              {canPostJob && (
                <Link
                  to="/jobs/posted"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-amber-200 hover:text-amber-700"
                >
                  View Posted Jobs
                </Link>
              )}

              {canPostJob && (
                <button
                  type="button"
                  onClick={() => navigate("/jobs/new")}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
                >
                  <Briefcase className="w-4 h-4" aria-hidden="true" />
                  Post a Job
                </button>
              )}

              {!canPostJob && !isAdmin && (
                <button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  disabled={request?.status === "Pending"}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-60"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  Become a Recruiter
                </button>
              )}
            </div>
          </div>

          {successMessage && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {successMessage}
            </div>
          )}

          {pageMessage && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {pageMessage}
            </div>
          )}

          {isAdmin && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Admin accounts have read-only visibility into job activity.
            </div>
          )}

          {!isAdmin &&
            (isRecruiter || request?.status === "Accepted") &&
            !isCompanyAdmin && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              You need to manage at least one company page before posting jobs.
              Create a company page under Business to get started.
            </div>
          )}

          {requestError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {requestError}
            </div>
          )}

          {isLoadingRequest && (
            <div className="mt-4 text-sm text-slate-500">
              Loading recruiter status...
            </div>
          )}

          {!isLoadingRequest && statusMeta && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-sm font-semibold text-slate-800">
                Recruiter request: {statusMeta.label}
              </p>
              <p className="text-sm text-slate-600 mt-1">
                {statusMeta.message}
              </p>
              {request?.adminMessage && (
                <p className="text-sm text-slate-600 mt-2">
                  Admin feedback: {request.adminMessage}
                </p>
              )}
            </div>
          )}

          {isFormOpen && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Reason for becoming a recruiter
                  </label>
                  <textarea
                    value={form.reason}
                    onChange={(e) => handleFormChange("reason", e.target.value)}
                    onBlur={() => handleBlur("reason")}
                    rows={4}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="Describe why you want to become a recruiter."
                  />
                  {(touched.reason || hasSubmitted) && formErrors.reason && (
                    <p className="text-xs text-red-600 mt-1">
                      {formErrors.reason}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Professional link
                  </label>
                  <input
                    type="url"
                    value={form.professionalLink}
                    onChange={(e) =>
                      handleFormChange("professionalLink", e.target.value)
                    }
                    onBlur={() => handleBlur("professionalLink")}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="Portfolio, showreel, IMDb, company site, or Instagram reel"
                  />
                  {(touched.professionalLink || hasSubmitted) &&
                    formErrors.professionalLink && (
                      <p className="text-xs text-red-600 mt-1">
                        {formErrors.professionalLink}
                      </p>
                    )}
                </div>

                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Experience (optional)
                  </label>
                  <textarea
                    value={form.experience}
                    onChange={(e) =>
                      handleFormChange("experience", e.target.value)
                    }
                    rows={3}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="Share relevant recruiting or production experience."
                  />
                </div>

                <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                  <label className="flex items-start gap-3 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={form.declaration}
                      onChange={(e) =>
                        handleFormChange("declaration", e.target.checked)
                      }
                      onBlur={() => handleBlur("declaration")}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-300"
                    />
                    <span>
                      I confirm that the information provided is true and I am
                      part of the film industry.
                    </span>
                  </label>
                  {(touched.declaration || hasSubmitted) &&
                    formErrors.declaration && (
                      <p className="text-xs text-red-600 mt-2">
                        {formErrors.declaration}
                      </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!isFormValid || isSubmitting}
                    className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
                  >
                    {isSubmitting ? "Submitting..." : "Submit"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Open roles
                </h3>
                <span className="text-xs text-slate-500">
                  {jobs.length} listings
                </span>
              </div>

              {isLoadingJobs && (
                <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                  Loading job listings...
                </div>
              )}

              {!isLoadingJobs && jobsError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {jobsError}
                </div>
              )}

              {!isLoadingJobs && !jobsError && jobs.length === 0 && (
                <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                  No job listings yet. Check back soon.
                </div>
              )}

              {!isLoadingJobs && !jobsError && jobs.length > 0 && (
                <div className="mt-4 space-y-4">
                  {jobs.map((job) => {
                    const company = job.companyId || {};
                    const recruiter = job.recruiterId || {};
                    const recruiterName = `${recruiter.fname || ""} ${
                      recruiter.mname ? `${recruiter.mname} ` : ""
                    }${recruiter.lname || ""}`.trim();
                    const companyImage = resolveMediaUrl(company.profileImage);
                    const timeLabel = formatRelativeTime(job.createdAt);
                    const statusLabel = job.status || "Open";

                    return (
                      <div
                        key={job._id}
                        className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
                      >
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-semibold text-slate-900">
                              {job.title}
                            </h4>
                            <span
                              className={`text-xs font-semibold px-2 py-1 rounded-full ${
                                statusLabel === "Open"
                                  ? "bg-emerald-50 text-emerald-600"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-3 text-sm text-slate-600">
                            <span className="flex items-center gap-2">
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
                              <span className="text-sm font-semibold text-slate-800">
                                {company.name || "Company"}
                              </span>
                            </span>
                            <span className="text-xs text-slate-400">
                              Recruiter: {recruiterName || "N/A"}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            {(job.skills || []).slice(0, 4).map((skill) => (
                              <span
                                key={skill}
                                className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
                              >
                                {skill}
                              </span>
                            ))}
                            {job.skills?.length > 4 && (
                              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
                                +{job.skills.length - 4} more
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                            <span>
                              Applicants: {job.applicationCount || 0}
                            </span>
                            {job.applicationLimit && (
                              <span>Limit: {job.applicationLimit}</span>
                            )}
                            {timeLabel && <span>Posted {timeLabel}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Link
                            to={`/jobs/${job._id}`}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-amber-200 hover:text-amber-700"
                          >
                            View
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!isLoadingJobs && !jobsError && jobsHasMore && (
                <button
                  type="button"
                  onClick={handleLoadMoreJobs}
                  disabled={isLoadingMoreJobs}
                  className="mt-4 text-sm font-semibold text-amber-600 hover:text-amber-700 disabled:opacity-60"
                >
                  {isLoadingMoreJobs ? "Loading..." : "Show more jobs"}
                </button>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  How Jobs works
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  <li>Build a role card with requirements and timelines.</li>
                  <li>Reach your connections and recommended talent.</li>
                  <li>Organize applicants and shortlists in one view.</li>
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 text-white">
                    <Briefcase className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {canPostJob
                        ? "Hiring tools unlocked"
                        : "Unlock recruiter tools"}
                    </p>
                    <p className="text-sm text-slate-600 mt-1">
                      {canPostJob
                        ? "Post new roles, track applicants, and promote your projects."
                        : "Become a recruiter to post jobs and reach verified talent faster."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
