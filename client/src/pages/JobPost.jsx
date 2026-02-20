import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2 } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";

const API_BASE_URL = "http://localhost:3000";
const MODES = ["Online", "On-site", "Hybrid", "Other"];

const INITIAL_FORM = {
  title: "",
  description: "",
  skills: "",
  experience: "",
  salary: "",
  applicationLimit: "",
  location: "",
  mode: "Online",
  benefits: ""
};

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const parseSkills = (value) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const isValidSalary = (value) => {
  const text = value.trim();
  if (!text) return false;
  const match = text.match(/^(\d+(?:\.\d+)?)(\s*-\s*(\d+(?:\.\d+)?))?$/);
  if (!match) return false;
  if (match[3] && Number.parseFloat(match[3]) < Number.parseFloat(match[1])) {
    return false;
  }
  return true;
};

const ensureDraftId = () => {
  const existing = sessionStorage.getItem("jobPostDraftId");
  if (existing) return existing;
  const next =
    (typeof crypto !== "undefined" && crypto.randomUUID?.()) ||
    `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  sessionStorage.setItem("jobPostDraftId", next);
  return next;
};

export default function JobPost() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState("");
  const [isLoadingCompanies, setIsLoadingCompanies] = useState(true);
  const [companyError, setCompanyError] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);
  const [touched, setTouched] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [draftId, setDraftId] = useState(() => ensureDraftId());

  const role = `${user?.role || ""}`.toLowerCase().trim();
  const isAdmin = role === "admin";

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");

    if (!token) {
      setIsLoadingCompanies(false);
      return;
    }

    const fetchCompanies = async () => {
      try {
        setCompanyError("");
        const res = await api.get("/companies/managed", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const list = Array.isArray(res.data) ? res.data : [];
        if (active) {
          setCompanies(list);
          if (list.length === 1) {
            setSelectedCompany(list[0]._id);
          }
        }
      } catch (err) {
        console.error("Failed to load managed companies", err);
        if (active) setCompanyError("Failed to load companies.");
      } finally {
        if (active) setIsLoadingCompanies(false);
      }
    };

    fetchCompanies();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!draftId) {
      setDraftId(ensureDraftId());
    }
  }, [draftId]);

  const formErrors = useMemo(() => {
    const errors = {};
    if (!selectedCompany) {
      errors.company = "Select a company.";
    }
    if (!form.title.trim()) {
      errors.title = "Job title is required.";
    }
    if (!form.description.trim()) {
      errors.description = "Job description is required.";
    }
    const skills = parseSkills(form.skills);
    if (!skills.length) {
      errors.skills = "Enter at least one skill.";
    }
    if (!form.experience.trim()) {
      errors.experience = "Experience is required.";
    }
    if (!form.salary.trim() || !isValidSalary(form.salary)) {
      errors.salary = "Salary must be a number or range (e.g., 5000-8000).";
    }
    const limit = Number.parseInt(form.applicationLimit, 10);
    if (!Number.isFinite(limit) || limit <= 0) {
      errors.applicationLimit = "Application limit must be positive.";
    }
    return errors;
  }, [form, selectedCompany]);

  const isFormValid = Object.keys(formErrors).length === 0;

  const handleChange = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleBlur = (field) => {
    setTouched((current) => ({ ...current, [field]: true }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setHasSubmitted(true);
    setFeedback({ type: "", message: "" });

    if (!isFormValid) return;

    try {
      setIsSubmitting(true);
      const token = localStorage.getItem("token");
      const payload = {
        companyId: selectedCompany,
        title: form.title.trim(),
        description: form.description.trim(),
        skills: parseSkills(form.skills),
        experience: form.experience.trim(),
        salary: form.salary.trim(),
        applicationLimit: Number.parseInt(form.applicationLimit, 10),
        location: form.location.trim(),
        mode: form.mode,
        benefits: form.benefits.trim(),
        clientRequestId: draftId
      };

      const res = await api.post("/jobs", payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      sessionStorage.removeItem("jobPostDraftId");
      setFeedback({ type: "success", message: "Job posted successfully." });
      setForm(INITIAL_FORM);
      setTouched({});
      setHasSubmitted(false);
      setDraftId(ensureDraftId());
      navigate(`/jobs/${res.data._id}`, {
        state: { message: "Job posted successfully." }
      });
    } catch (err) {
      console.error("Failed to post job", err);
      const message =
        err?.response?.data?.message || "Failed to post job.";
      setFeedback({ type: "error", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const showCompanySelection =
    !isLoadingCompanies && companies.length > 1 && !selectedCompany;

  if (isAdmin) {
    return (
      <div className="min-h-screen bg-slate-100">
        <Navbar />
        <div className="max-w-3xl mx-auto px-4 py-10">
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Job Posting
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Admin accounts have read-only access and cannot post jobs.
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

      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Post a Job
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Share the role requirements and start receiving applicants.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/jobs")}
              className="text-sm font-semibold text-slate-500 hover:text-slate-700"
            >
              Cancel
            </button>
          </div>

          {feedback.message && (
            <div
              className={`mt-4 rounded-lg px-4 py-3 text-sm ${
                feedback.type === "error"
                  ? "border border-red-200 bg-red-50 text-red-600"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {feedback.message}
            </div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-slate-900">
              Select Company
            </h3>

            {isLoadingCompanies && (
              <p className="text-sm text-slate-500 mt-2">
                Loading companies...
              </p>
            )}

            {!isLoadingCompanies && companyError && (
              <p className="text-sm text-red-600 mt-2">{companyError}</p>
            )}

            {!isLoadingCompanies && !companyError && companies.length === 0 && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
                You do not manage any company pages yet. Create a company page
                before posting jobs.
                <div className="mt-2">
                  <Link
                    to="/business/create"
                    className="text-sm font-semibold text-amber-600 hover:text-amber-700"
                  >
                    Create company page
                  </Link>
                </div>
              </div>
            )}

            {!isLoadingCompanies &&
              !companyError &&
              companies.length > 0 && (
                <div className="mt-3">
                  {showCompanySelection && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {companies.map((company) => (
                        <button
                          key={company._id}
                          type="button"
                          onClick={() => setSelectedCompany(company._id)}
                          className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left hover:border-amber-300"
                        >
                          <span className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
                            {company.profileImage ? (
                              <img
                                src={resolveMediaUrl(company.profileImage)}
                                alt={company.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Building2 className="w-5 h-5 text-slate-400" />
                            )}
                          </span>
                          <span>
                            <span className="text-sm font-semibold text-slate-900 block">
                              {company.name}
                            </span>
                            {company.location && (
                              <span className="text-xs text-slate-500 block">
                                {company.location}
                              </span>
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {!showCompanySelection && selectedCompany && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between">
                      <span className="text-sm text-slate-700">
                        Company selected:{" "}
                        <span className="font-semibold text-slate-900">
                          {companies.find((company) => company._id === selectedCompany)
                            ?.name || "Company"}
                        </span>
                      </span>
                      {companies.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSelectedCompany("")}
                          className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                        >
                          Change
                        </button>
                      )}
                    </div>
                  )}
                  {(touched.company || hasSubmitted) && formErrors.company && (
                    <p className="text-xs text-red-600 mt-2">
                      {formErrors.company}
                    </p>
                  )}
                </div>
              )}
          </div>

          {selectedCompany && (
            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="text-sm font-semibold text-slate-700">
                  Job Title
                </label>
                <input
                  value={form.title}
                  onChange={(e) => handleChange("title", e.target.value)}
                  onBlur={() => handleBlur("title")}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  placeholder="Lead Producer"
                />
                {(touched.title || hasSubmitted) && formErrors.title && (
                  <p className="text-xs text-red-600 mt-1">
                    {formErrors.title}
                  </p>
                )}
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700">
                  Job Description
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => handleChange("description", e.target.value)}
                  onBlur={() => handleBlur("description")}
                  rows={4}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  placeholder="Outline the role responsibilities and expectations."
                />
                {(touched.description || hasSubmitted) &&
                  formErrors.description && (
                    <p className="text-xs text-red-600 mt-1">
                      {formErrors.description}
                    </p>
                  )}
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700">
                  Expected Skill Set (comma-separated)
                </label>
                <input
                  value={form.skills}
                  onChange={(e) => handleChange("skills", e.target.value)}
                  onBlur={() => handleBlur("skills")}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  placeholder="React, Node.js, MongoDB"
                />
                {(touched.skills || hasSubmitted) && formErrors.skills && (
                  <p className="text-xs text-red-600 mt-1">
                    {formErrors.skills}
                  </p>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Experience Required
                  </label>
                  <input
                    value={form.experience}
                    onChange={(e) => handleChange("experience", e.target.value)}
                    onBlur={() => handleBlur("experience")}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="1-3 years"
                  />
                  {(touched.experience || hasSubmitted) &&
                    formErrors.experience && (
                      <p className="text-xs text-red-600 mt-1">
                        {formErrors.experience}
                      </p>
                    )}
                </div>
                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Salary (range or fixed)
                  </label>
                  <input
                    value={form.salary}
                    onChange={(e) => handleChange("salary", e.target.value)}
                    onBlur={() => handleBlur("salary")}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="5000-8000"
                  />
                  {(touched.salary || hasSubmitted) && formErrors.salary && (
                    <p className="text-xs text-red-600 mt-1">
                      {formErrors.salary}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Application Limit
                  </label>
                  <input
                    value={form.applicationLimit}
                    onChange={(e) =>
                      handleChange("applicationLimit", e.target.value)
                    }
                    onBlur={() => handleBlur("applicationLimit")}
                    type="number"
                    min="1"
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="30"
                  />
                  {(touched.applicationLimit || hasSubmitted) &&
                    formErrors.applicationLimit && (
                      <p className="text-xs text-red-600 mt-1">
                        {formErrors.applicationLimit}
                      </p>
                    )}
                </div>
                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Mode of Work
                  </label>
                  <select
                    value={form.mode}
                    onChange={(e) => handleChange("mode", e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  >
                    {MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Location (optional)
                  </label>
                  <input
                    value={form.location}
                    onChange={(e) => handleChange("location", e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="Mumbai, India"
                  />
                </div>
                <div>
                  <label className="text-sm font-semibold text-slate-700">
                    Other Benefits (optional)
                  </label>
                  <textarea
                    value={form.benefits}
                    onChange={(e) => handleChange("benefits", e.target.value)}
                    rows={2}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
                    placeholder="Insurance, travel support, meal allowance"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/jobs")}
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
          )}
        </div>
      </div>
    </div>
  );
}
