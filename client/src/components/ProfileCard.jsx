import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import api from "../services/api";



export default function ProfileCard() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [recruiterRequest, setRecruiterRequest] = useState(null);
  const [requestError, setRequestError] = useState("");
  const [isLoadingRequest, setIsLoadingRequest] = useState(false);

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

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");
    if (!token) return undefined;

    const fetchRequest = async () => {
      try {
        setRequestError("");
        setIsLoadingRequest(true);
        const res = await api.get("/user/recruiter-requests/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (active) setRecruiterRequest(res.data);
      } catch (err) {
        console.error("Failed to load recruiter status", err);
        if (active) setRequestError("Failed to load recruiter status.");
      } finally {
        if (active) setIsLoadingRequest(false);
      }
    };

    fetchRequest();

    return () => {
      active = false;
    };
  }, []);

  const statusMeta = getStatusMeta(recruiterRequest?.status);

  return (
    <div className="bg-white rounded-xl shadow p-4 text-center">
      <div className="w-20 h-20 mx-auto rounded-full bg-slate-300 mb-3 overflow-hidden">
        {user && user.profilePhoto ? (
          <img
            src={user.profilePhoto}
            alt="Profile"
            className="w-full h-full object-cover"
          />
        ) : null}
      </div>

      <h3 className="font-semibold text-slate-900">
        {user ? `${user.fname} ${user.lname}` : "Your Name"}
      </h3>
      <p className="text-sm text-slate-500">
        {user && user.roleText ? user.roleText : "Actor | Director"}
      </p>

      <button
        onClick={() => navigate("/profile")}
        className="mt-4 w-full py-2 text-amber-600 border border-amber-500 rounded hover:bg-amber-50"
      >
        View Profile
      </button>

      {isLoadingRequest && (
        <p className="mt-3 text-xs text-slate-500">Loading recruiter status...</p>
      )}

      {!isLoadingRequest && requestError && (
        <p className="mt-3 text-xs text-red-600">{requestError}</p>
      )}

      {!isLoadingRequest && statusMeta && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-left">
          <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
            Recruiter Request
          </p>
          <p className="text-sm font-semibold text-slate-800 mt-1">
            {statusMeta.label}
          </p>
          <p className="text-xs text-slate-600 mt-1">{statusMeta.message}</p>
          {recruiterRequest?.adminMessage && (
            <p className="text-xs text-slate-600 mt-2">
              Admin feedback: {recruiterRequest.adminMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
