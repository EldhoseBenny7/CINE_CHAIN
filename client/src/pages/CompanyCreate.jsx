import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Cropper from "react-easy-crop";
import { ImagePlus, X } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";

const API_BASE_URL = "http://localhost:3000";
const companyTypes = [
  "Production",
  "Theater",
  "Service & Post-Production",
  "Distribution",
  "Marketing",
  "Regulatory & Industry Bodies",
  "Other"
];

const resolveMediaUrl = (value) => {
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http")) return value;
  if (value.startsWith("/")) return `${API_BASE_URL}${value}`;
  return `${API_BASE_URL}/${value}`;
};

const getCroppedImage = async (src, pixels) => {
  const image = new Image();
  image.src = src;
  await new Promise((resolve) => (image.onload = resolve));

  const canvas = document.createElement("canvas");
  canvas.width = pixels.width;
  canvas.height = pixels.height;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(
    image,
    pixels.x,
    pixels.y,
    pixels.width,
    pixels.height,
    0,
    0,
    pixels.width,
    pixels.height
  );

  return canvas.toDataURL("image/jpeg");
};

export default function CompanyCreate() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [connections, setConnections] = useState([]);
  const [form, setForm] = useState({
    name: "",
    type: "",
    customType: "",
    description: "",
    location: ""
  });
  const [profileImage, setProfileImage] = useState("");
  const [imageSrc, setImageSrc] = useState(null);
  const [showCropper, setShowCropper] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [adminQuery, setAdminQuery] = useState("");
  const [selectedAdmins, setSelectedAdmins] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchConnections = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await api.get("/user/connections", {
          params: { limit: 50, skip: 0 },
          headers: { Authorization: `Bearer ${token}` }
        });
        const payload = res.data;
        const items = Array.isArray(payload) ? payload : payload?.items || [];
        setConnections(items);
      } catch (err) {
        console.error("Failed to load connections", err);
      }
    };

    fetchConnections();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((current) => ({
      ...current,
      [name]: value
    }));
  };

  const handleTypeChange = (e) => {
    const value = e.target.value;
    setForm((current) => ({
      ...current,
      type: value,
      customType: value === "Other" ? current.customType : ""
    }));
  };

  const handlePhotoSelect = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrors((current) => ({
        ...current,
        profileImage: "Please select a valid image file."
      }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result);
      setShowCropper(true);
    };
    reader.readAsDataURL(file);
  };

  const handleFileInput = () => {
    if (fileRef.current) fileRef.current.click();
  };

  const handleAddAdmin = (user) => {
    if (!user?._id) return;
    if (selectedAdmins.some((admin) => admin._id === user._id)) return;
    setSelectedAdmins((current) => [...current, user]);
  };

  const handleRemoveAdmin = (userId) => {
    setSelectedAdmins((current) =>
      current.filter((admin) => admin._id !== userId)
    );
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!profileImage) {
      nextErrors.profileImage = "Company profile image is required";
    }

    if (!form.name.trim()) {
      nextErrors.name = "Organization name is required";
    }

    if (!form.type) {
      nextErrors.type = "Company type is required";
    }

    if (form.type === "Other" && !form.customType.trim()) {
      nextErrors.customType = "Custom company type is required";
    }

    if (!form.description.trim()) {
      nextErrors.description = "Short description is required";
    }

    if (!form.location.trim()) {
      nextErrors.location = "Location is required";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const filteredConnections = connections.filter((user) => {
    const fullName = `${user.fname || ""} ${user.mname || ""} ${
      user.lname || ""
    }`.toLowerCase();
    return fullName.includes(adminQuery.trim().toLowerCase());
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      setSubmitError("");
      const token = localStorage.getItem("token");
      const payload = {
        name: form.name.trim(),
        type: form.type,
        customType: form.type === "Other" ? form.customType.trim() : "",
        description: form.description.trim(),
        location: form.location.trim(),
        profileImage,
        admins: selectedAdmins.map((admin) => admin._id)
      };

      const res = await api.post("/companies", payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      navigate("/business", {
        state: {
          message: "Company Page Created Successfully",
          createdCompanyId: res.data?._id
        }
      });
    } catch (err) {
      console.error("Failed to create company", err);
      setSubmitError("Failed to create company. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />

      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Create Company Page
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Build a professional presence for your business.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="text-sm font-medium text-slate-700">
                Company Profile Picture
              </label>
              <div className="mt-3 flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center">
                  {profileImage ? (
                    <img
                      src={resolveMediaUrl(profileImage)}
                      alt="Company"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={handleFileInput}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Upload & Crop
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoSelect(e.target.files[0])}
                    className="hidden"
                  />
                  {errors.profileImage && (
                    <p className="text-xs text-red-600 mt-2">
                      {errors.profileImage}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">
                Organization Name
              </label>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
              {errors.name && (
                <p className="text-xs text-red-600 mt-1">{errors.name}</p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">
                Company Type
              </label>
              <select
                value={form.type}
                onChange={handleTypeChange}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              >
                <option value="">Select type</option>
                {companyTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              {errors.type && (
                <p className="text-xs text-red-600 mt-1">{errors.type}</p>
              )}
            </div>

            {form.type === "Other" && (
              <div>
                <label className="text-sm font-medium text-slate-700">
                  Custom Company Type
                </label>
                <input
                  type="text"
                  name="customType"
                  value={form.customType}
                  onChange={handleChange}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                {errors.customType && (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.customType}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="text-sm font-medium text-slate-700">
                Short Description
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={4}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
              {errors.description && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.description}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">
                Location
              </label>
              <input
                type="text"
                name="location"
                value={form.location}
                onChange={handleChange}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
              {errors.location && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.location}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">
                Add Admins
              </label>
              <p className="text-xs text-slate-500 mt-1">
                You will be the main admin by default.
              </p>

              <input
                type="text"
                value={adminQuery}
                onChange={(e) => setAdminQuery(e.target.value)}
                placeholder="Search your connections..."
                className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />

              <div className="mt-3 max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y">
                {filteredConnections.length === 0 ? (
                  <p className="px-3 py-3 text-sm text-slate-500">
                    No connections found.
                  </p>
                ) : (
                  filteredConnections.map((user) => {
                    const fullName = `${user.fname || ""} ${
                      user.mname ? `${user.mname} ` : ""
                    }${user.lname || ""}`.trim();
                    const isSelected = selectedAdmins.some(
                      (admin) => admin._id === user._id
                    );

                    return (
                      <button
                        type="button"
                        key={user._id}
                        onClick={() => handleAddAdmin(user)}
                        disabled={isSelected}
                        className="w-full flex items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-60"
                      >
                        <span className="flex items-center gap-2">
                          <span className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden">
                            {user.profilePhoto && (
                              <img
                                src={resolveMediaUrl(user.profilePhoto)}
                                alt={fullName}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </span>
                          {fullName || "User"}
                        </span>
                        <span className="text-xs text-amber-600 font-semibold">
                          {isSelected ? "Added" : "Add"}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {selectedAdmins.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedAdmins.map((admin) => {
                    const fullName = `${admin.fname || ""} ${
                      admin.mname ? `${admin.mname} ` : ""
                    }${admin.lname || ""}`.trim();

                    return (
                      <span
                        key={admin._id}
                        className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600"
                      >
                        {fullName || "User"}
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(admin._id)}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {submitError && (
              <p className="text-sm text-red-600">{submitError}</p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate("/business")}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-lg bg-amber-500 text-white text-sm font-semibold disabled:opacity-60"
              >
                {isSubmitting ? "Creating..." : "Submit"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showCropper && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 px-4">
          <div className="bg-white p-4 rounded-lg w-full max-w-md">
            <div className="relative w-full h-64 bg-black rounded">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)}
              />
            </div>

            <input
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(e.target.value)}
              className="w-full mt-4"
            />

            <div className="flex justify-between mt-4">
              <button
                type="button"
                onClick={() => setShowCropper(false)}
                className="px-4 py-2 bg-slate-200 rounded"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (!croppedAreaPixels) return;
                  const cropped = await getCroppedImage(
                    imageSrc,
                    croppedAreaPixels
                  );
                  setProfileImage(cropped);
                  setErrors((current) => ({ ...current, profileImage: "" }));
                  setShowCropper(false);
                }}
                className="px-4 py-2 bg-amber-500 text-white rounded"
              >
                Use Photo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
