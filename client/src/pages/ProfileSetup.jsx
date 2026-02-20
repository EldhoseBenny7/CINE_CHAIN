import { useState, useRef, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Cropper from "react-easy-crop";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";


export default function ProfileSetup() {
    const navigate = useNavigate();
    const fileRef = useRef(null);
    const { user, login } = useContext(AuthContext);

    const [form, setForm] = useState({
        roleText: "",
        fname: "",
        mname: "",
        lname: "",
        bio: ""
    });

    const [photo, setPhoto] = useState(null);
    const [errors, setErrors] = useState({});

    const [imageSrc, setImageSrc] = useState(null);
    const [showCropper, setShowCropper] = useState(false);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);


    useEffect(() => {
        if (user) {
            setForm({
                fname: user.fname || "",
                mname: user.mname || "",
                lname: user.lname || "",
                roleText: user.roleText || "",
                bio: user.bio || ""
            });

            if (user.profilePhoto) {
                setImageSrc(user.profilePhoto);
                setPhoto(user.profilePhoto);
            }
        }
    }, [user]);


    const nameRegex = /^[A-Za-z]+$/;
    const roleRegex = /^[A-Za-z ]+$/;

    const validateForm = () => {
        const err = {};

        if (!photo) err.photo = "Profile photo is required";

        if (!form.roleText || !roleRegex.test(form.roleText))
            err.roleText = "Enter a valid role (letters only)";

        if (!nameRegex.test(form.fname))
            err.fname = "First name must contain only letters";

        if (form.mname && !nameRegex.test(form.mname))
            err.mname = "Middle name must contain only letters";

        if (!nameRegex.test(form.lname))
            err.lname = "Last name must contain only letters";

        if (form.bio.trim().split(/\s+/).length > 100)
            err.bio = "Description must be within 100 words";

        setErrors(err);
        return Object.keys(err).length === 0;
    };


    const handleChange = (e) =>
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

    const handlePhotoSelect = (file) => {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            setImageSrc(reader.result);
            setShowCropper(true);
        };
        reader.readAsDataURL(file);
    };

    const handleFileInput = (capture) => {
        if (!fileRef.current) return;

        capture
            ? fileRef.current.setAttribute("capture", "user")
            : fileRef.current.removeAttribute("capture");

        fileRef.current.click();
    };

    const handleFinish = async () => {
        if (!validateForm()) return;

        try {
            const token = localStorage.getItem("token");

            const { data } = await api.put(
                "/user/profile",
                {
                    ...form,
                    profilePhoto: photo
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );
            login(data);

            alert("Profile setup completed successfully!");
            navigate("/home");

        } catch (err) {
            alert("Profile update failed", err);
        }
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

    /* ================= UI ================= */

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
            <div className="bg-white max-w-lg w-full p-8 rounded-xl shadow-lg">

                <h2 className="text-2xl font-bold mb-6 text-center">
                    Complete Your Profile
                </h2>

                {/* PROFILE PHOTO */}
                <div className="mb-6 text-center">
                    <div className="flex justify-center mb-4">
                        <div className="w-32 h-32 rounded-full border-4 border-slate-300 overflow-hidden bg-slate-100 flex items-center justify-center">
                            {imageSrc ? (
                                <img src={imageSrc} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-slate-400 text-sm">No Photo</span>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-center gap-3">
                        <button
                            type="button"
                            onClick={() => handleFileInput(false)}
                            className="px-4 py-2 bg-slate-200 rounded"
                        >
                            Choose from phone
                        </button>

                        <button
                            type="button"
                            onClick={() => handleFileInput(true)}
                            className="px-4 py-2 bg-slate-200 rounded"
                        >
                            Take a photo
                        </button>

                        <input
                            ref={fileRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => handlePhotoSelect(e.target.files[0])}
                            className="hidden"
                        />
                    </div>

                    {errors.photo && <p className="text-red-500 mt-2">{errors.photo}</p>}
                </div>

                {/* ROLE */}
                <input
                    name="roleText"
                    value={form.roleText ?? ""}
                    placeholder="Who are you? (Actor, Director...)"
                    onChange={handleChange}
                    className="w-full p-2 border rounded mb-1"
                />
                {errors.roleText && <p className="text-red-500">{errors.roleText}</p>}

                {/* NAME */}
                <div className="grid grid-cols-3 gap-2 mt-3">
                    <input
                        name="fname"
                        value={form.fname}
                        onChange={handleChange}
                        className="p-2 border rounded"
                    />

                    <input
                        name="mname"
                        value={form.mname}
                        onChange={handleChange}
                        className="p-2 border rounded"
                    />

                    <input
                        name="lname"
                        value={form.lname}
                        onChange={handleChange}
                        className="p-2 border rounded"
                    />

                </div>

                {(errors.fname || errors.mname || errors.lname) && (
                    <p className="text-red-500 mt-1">Invalid name format</p>
                )}

                {/* BIO */}
                <textarea
                    name="bio"
                    rows="4"
                    value={form.bio ?? ""}
                    placeholder="Short description (max 100 words)"
                    onChange={handleChange}
                    className="w-full p-2 border rounded mt-4"
                />
                {errors.bio && <p className="text-red-500">{errors.bio}</p>}

                {/* ACTIONS */}
                <div className="flex justify-between mt-6">
                    <button
                        onClick={() => navigate("/login")}
                        className="px-6 py-2 bg-slate-300 rounded"
                    >
                        Cancel
                    </button>

                    <button
                        onClick={handleFinish}
                        className="px-6 py-2 bg-amber-500 text-white rounded"
                    >
                        Finish
                    </button>
                </div>
            </div>

            {/* CROPPER MODAL */}
            {showCropper && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
                    <div className="bg-white p-4 rounded-lg w-[90%] max-w-md">
                        <div className="relative w-full h-64 bg-black rounded">
                            <Cropper
                                image={imageSrc}
                                crop={crop}
                                zoom={zoom}
                                aspect={1}
                                cropShape="round"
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
                                onClick={() => setShowCropper(false)}
                                className="px-4 py-2 bg-slate-300 rounded"
                            >
                                Cancel
                            </button>

                            <button
                                onClick={async () => {
                                    const cropped = await getCroppedImage(imageSrc, croppedAreaPixels);
                                    setImageSrc(cropped);
                                    setPhoto(cropped);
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
