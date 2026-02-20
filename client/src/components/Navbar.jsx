import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Building2,
  Home,
  LogOut,
  Search,
  Users
} from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../context/AuthContext";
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

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useContext(AuthContext);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchResults, setSearchResults] = useState({
    users: [],
    companies: []
  });
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const searchRef = useRef(null);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) {
      setIsSearching(false);
      setSearchResults({ users: [], companies: [] });
      setSearchError("");
      return;
    }

    let active = true;

    const runSearch = async () => {
      try {
        setIsSearching(true);
        setSearchError("");
        const token = localStorage.getItem("token");
        const [usersRes, companiesRes] = await Promise.all([
          api.get("/user/search", {
            params: { q: debouncedQuery, limit: 6 },
            headers: { Authorization: `Bearer ${token}` }
          }),
          api.get("/companies/search", {
            params: { q: debouncedQuery, limit: 6 },
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);

        const usersPayload = usersRes.data;
        const companiesPayload = companiesRes.data;
        const users = Array.isArray(usersPayload)
          ? usersPayload
          : usersPayload?.items || [];
        const companies = Array.isArray(companiesPayload)
          ? companiesPayload
          : companiesPayload?.items || [];
        if (active) {
          setSearchResults({ users, companies });
        }
      } catch (err) {
        console.error("Search failed", err);
        if (active) {
          setSearchError("Failed to search. Please try again.");
          setSearchResults({ users: [], companies: [] });
        }
      } finally {
        if (active) setIsSearching(false);
      }
    };

    runSearch();

    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;

    const fetchRequestCount = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          if (active) setPendingCount(0);
          return;
        }

        const res = await api.get("/user/connections/requests", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const incoming = Array.isArray(res.data?.incoming)
          ? res.data.incoming
          : [];
        const lastViewed = localStorage.getItem("connectionsLastViewedAt");
        const lastViewedTime = lastViewed ? new Date(lastViewed).getTime() : 0;
        const pendingIncoming = incoming.filter(
          (request) => request.status === "pending"
        );
        const unseenIncoming = lastViewedTime
          ? pendingIncoming.filter((request) => {
              const createdAt = new Date(request.createdAt).getTime();
              return Number.isNaN(createdAt) ? true : createdAt > lastViewedTime;
            })
          : pendingIncoming;

        if (active) setPendingCount(unseenIncoming.length);
      } catch (err) {
        console.error("Failed to load request count", err);
        if (active) setPendingCount(0);
      }
    };

    if (location.pathname === "/connections") {
      setPendingCount(0);
      return () => {
        active = false;
      };
    }

    fetchRequestCount();
    const interval = setInterval(fetchRequestCount, 60000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [location.pathname]);

  const handleResultClick = () => {
    setIsSearchOpen(false);
    setSearchQuery("");
    setSearchResults({ users: [], companies: [] });
  };

  const hasUserResults = searchResults.users.length > 0;
  const hasCompanyResults = searchResults.companies.length > 0;
  const hasAnyResults = hasUserResults || hasCompanyResults;

  const pendingDisplay =
    pendingCount > 9 ? "9+" : pendingCount > 0 ? `${pendingCount}` : "";

  return (
    <nav className="bg-white border-b shadow-sm px-6 py-3 flex justify-between items-center">
      <div className="flex items-center gap-6 flex-1">
        <h1 className="text-2xl font-semibold text-slate-900 font-brand">
          Cine<span className="text-amber-500">Chain</span>
        </h1>

        <div
          ref={searchRef}
          className="relative hidden md:flex flex-1 max-w-xl"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            onFocus={() => setIsSearchOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setIsSearchOpen(false);
            }}
            placeholder="Search people, companies, projects..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-9 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
          />

          {isSearchOpen && searchQuery.trim().length >= 2 && (
            <div className="absolute left-0 right-0 top-full mt-2 rounded-xl border border-slate-200 bg-white shadow-lg z-30">
              {isSearching && (
                <div className="px-4 py-3 text-sm text-slate-500">
                  Searching...
                </div>
              )}
              {!isSearching && searchError && (
                <div className="px-4 py-3 text-sm text-red-600">
                  {searchError}
                </div>
              )}
              {!isSearching && !searchError && !hasAnyResults && (
                <div className="px-4 py-3 text-sm text-slate-500">
                  No results found.
                </div>
              )}
              {!isSearching && !searchError && hasAnyResults && (
                <div className="max-h-80 overflow-y-auto py-2">
                  {hasUserResults && (
                    <>
                      <div className="px-4 pt-2 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                        People
                      </div>
                      {searchResults.users.map((user) => {
                        const fullName = `${user.fname || ""} ${
                          user.mname ? `${user.mname} ` : ""
                        }${user.lname || ""}`.trim();
                        const profilePath = user._id
                          ? `/profile/${user._id}`
                          : "/profile";

                        return (
                          <Link
                            key={user._id}
                            to={profilePath}
                            onClick={handleResultClick}
                            className="flex items-center gap-3 px-4 py-2 hover:bg-slate-50"
                          >
                            <span className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden block">
                              {user.profilePhoto && (
                                <img
                                  src={resolveMediaUrl(user.profilePhoto)}
                                  alt={fullName || "User"}
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </span>
                            <span>
                              <span className="text-sm font-medium text-slate-900 block">
                                {fullName || "User"}
                              </span>
                              <span className="text-xs text-slate-500 block">
                                {user.roleText || "Film Professional"}
                              </span>
                            </span>
                          </Link>
                        );
                      })}
                    </>
                  )}

                  {hasCompanyResults && (
                    <>
                      <div
                        className={`px-4 pt-2 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wide ${
                          hasUserResults ? "border-t border-slate-100 mt-2" : ""
                        }`}
                      >
                        Companies
                      </div>
                      {searchResults.companies.map((company) => {
                        const companyPath = company._id
                          ? `/companies/${company._id}`
                          : "/business";
                        const typeLabel = getCompanyTypeLabel(company);

                        return (
                          <Link
                            key={company._id}
                            to={companyPath}
                            onClick={handleResultClick}
                            className="flex items-center gap-3 px-4 py-2 hover:bg-slate-50"
                          >
                            <span className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
                              {company.profileImage ? (
                                <img
                                  src={resolveMediaUrl(company.profileImage)}
                                  alt={company.name || "Company"}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Building2 className="w-4 h-4 text-slate-400" />
                              )}
                            </span>
                            <span>
                              <span className="text-sm font-medium text-slate-900 block">
                                {company.name || "Company"}
                              </span>
                              <span className="text-xs text-slate-500 block">
                                {typeLabel || "Company page"}
                                {company.location
                                  ? ` • ${company.location}`
                                  : ""}
                              </span>
                            </span>
                          </Link>
                        );
                      })}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-6">
        <Link
          to="/home"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-amber-600"
        >
          <Home className="w-4 h-4" aria-hidden="true" />
          Home
        </Link>
        <Link
          to="/business"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-amber-600"
        >
          <Building2 className="w-4 h-4" aria-hidden="true" />
          Business
        </Link>
        <Link
          to="/jobs"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-amber-600"
        >
          <Briefcase className="w-4 h-4" aria-hidden="true" />
          Jobs
        </Link>
        <Link
          to="/connections"
          className="relative inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-amber-600"
        >
          <span className="relative">
            <Users className="w-4 h-4" aria-hidden="true" />
            {pendingDisplay && (
              <span className="absolute -top-2 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold text-white">
                {pendingDisplay}
              </span>
            )}
          </span>
          Connections
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-red-600"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Log out
        </button>
      </div>
    </nav>
  );
}
