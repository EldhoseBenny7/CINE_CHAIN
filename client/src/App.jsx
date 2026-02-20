import { Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProfileSetup from "./pages/ProfileSetUp";
import Home from "./pages/Home";
import { useContext } from "react";
import { AuthContext } from "./context/AuthContext";
import Profile from "./pages/Profile";
import Connections from "./pages/Connections";
import Business from "./pages/Business";
import Jobs from "./pages/Jobs";
import JobPost from "./pages/JobPost";
import JobDetails from "./pages/JobDetails";
import JobApplications from "./pages/JobApplications";
import PostedJobs from "./pages/PostedJobs";
import JobApplicants from "./pages/JobApplicants";
import CompanyCreate from "./pages/CompanyCreate";
import CompanyPage from "./pages/CompanyPage";
import AdminDashboard from "./pages/AdminDashboard";
import AdminRoute from "./components/AdminRoute";


export default function App() {
  const { loading } = useContext(AuthContext);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (

    <div>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />
        <Route path="/profile-setup" element={<ProfileSetup />} />
        <Route path="/home" element={<Home />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminDashboard />
            </AdminRoute>
          }
        />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/:id" element={<Profile />} />
        <Route path="/connections" element={<Connections />} />
        <Route path="/business" element={<Business />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/new" element={<JobPost />} />
        <Route path="/jobs/applications" element={<JobApplications />} />
        <Route path="/jobs/posted" element={<PostedJobs />} />
        <Route path="/jobs/:id/applicants" element={<JobApplicants />} />
        <Route path="/jobs/:id" element={<JobDetails />} />
        <Route path="/business/create" element={<CompanyCreate />} />
        <Route path="/companies/:id" element={<CompanyPage />} />

      </Routes>
    </div>

  );
}
