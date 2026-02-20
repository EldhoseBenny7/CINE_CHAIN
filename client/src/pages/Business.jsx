import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Building2, PlusCircle } from "lucide-react";
import Navbar from "../components/Navbar";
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

export default function Business() {
  const location = useLocation();
  const [companies, setCompanies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState(
    location.state?.message || ""
  );

  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        setError("");
        const token = localStorage.getItem("token");
        const res = await api.get("/companies/managed", {
          headers: { Authorization: `Bearer ${token}` }
        });
        setCompanies(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.error("Failed to load companies", err);
        setError("Failed to load companies. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchCompanies();
  }, []);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(""), 4000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [successMessage]);

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Business</h2>
              <p className="text-sm text-slate-500 mt-1">
                Manage and grow your company presence on CineChain.
              </p>
            </div>
          </div>

          {successMessage && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {successMessage}
            </div>
          )}

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Link
              to="/business/create"
              className="group rounded-xl border border-dashed border-amber-300 bg-amber-50 px-5 py-6 flex items-center gap-4 hover:bg-amber-100"
            >
              <span className="w-12 h-12 rounded-full bg-amber-500 text-white flex items-center justify-center">
                <PlusCircle className="w-6 h-6" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Create Company Page
                </h3>
                <p className="text-sm text-slate-600">
                  Build a professional presence for your business.
                </p>
              </div>
            </Link>

            {isLoading && (
              <div className="rounded-xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-500">
                Loading your companies...
              </div>
            )}

            {!isLoading && error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-6 text-sm text-red-600">
                {error}
              </div>
            )}

            {!isLoading && !error && companies.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-500">
                You have not created or managed any company pages yet.
              </div>
            )}

            {!isLoading &&
              !error &&
              companies.map((company) => (
                <Link
                  key={company._id}
                  to={`/companies/${company._id}`}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-5 flex items-center gap-4 hover:shadow-md transition-shadow"
                >
                  <div className="w-12 h-12 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
                    {company.profileImage ? (
                      <img
                        src={resolveMediaUrl(company.profileImage)}
                        alt={company.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Building2 className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {company.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {getCompanyTypeLabel(company)}
                    </p>
                    {company.location && (
                      <p className="text-xs text-slate-400 mt-1">
                        {company.location}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
