import { useState, useContext } from "react";
import { Film, Star, Video, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";

export default function Register() {
  const { login } = useContext(AuthContext);

    const navigate = useNavigate();

  const [form, setForm] = useState({
    fname: "",
    mname: "",
    lname: "",
    email: "",
    phone: "",
    password: ""
  });

  const [errors, setErrors] = useState({});

  const nameRegex = /^[A-Za-z]+$/;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const indianPhoneRegex = /^[6-9]\d{9}$/;

  const validatePassword = (password) => {
    const pwd = password.trim();

    if (pwd.length < 8)
      return "Password must be at least 8 characters long";
    if (!/[A-Z]/.test(pwd))
      return "Password must contain at least one uppercase letter";
    if (!/[a-z]/.test(pwd))
      return "Password must contain at least one lowercase letter";
    if (!/\d/.test(pwd))
      return "Password must contain at least one number";
    if (!/[^\w\s]/.test(pwd))
      return "Password must contain at least one special character";
    return null;
  };

  const handleChange = (e) => {
    const updatedForm = { ...form, [e.target.name]: e.target.value };
    setForm(updatedForm);
    console.log("Form Data:", updatedForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = {};

    if (!form.fname || !nameRegex.test(form.fname))
      newErrors.fname = "Valid first name required";

    if (form.mname && !nameRegex.test(form.mname))
      newErrors.mname = "Middle name must contain only letters";

    if (!form.lname || !nameRegex.test(form.lname))
      newErrors.lname = "Valid last name required";

    if (!emailRegex.test(form.email))
      newErrors.email = "Invalid email address";

    if (form.phone && !indianPhoneRegex.test(form.phone))
      newErrors.phone = "Invalid Indian phone number";

    const passwordError = validatePassword(form.password.trim());
    if (passwordError) newErrors.password = passwordError;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      // Simulated API call - replace with: await api.post("/auth/register", form);
      
        const res = await api.post("/auth/register", {
      fname: form.fname,
      mname: form.mname,
      lname: form.lname,
      email: form.email,
      phone: form.phone,
      password: form.password
    });



            // ✅ SAVE REAL TOKEN



            localStorage.setItem("token", res.data.token);



            login(res.data.user);



      



            alert("Registration successful!");



      // ✅ go to profile setup

      navigate("/profile-setup");

    } catch (err) {      alert(err.response?.data?.message || "Registration failed");
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Left Side - 50% - Purple/Indigo Gradient Background */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-purple-900 via-indigo-800 to-violet-900 overflow-hidden">
        {/* Animated Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-full h-1 bg-purple-400"></div>
          <div className="absolute top-4 left-0 w-full h-1 bg-purple-400"></div>
          <div className="absolute top-8 left-0 w-full h-1 bg-purple-400"></div>
          <div className="absolute bottom-0 left-0 w-full h-1 bg-purple-400"></div>
          <div className="absolute bottom-4 left-0 w-full h-1 bg-purple-400"></div>
          <div className="absolute bottom-8 left-0 w-full h-1 bg-purple-400"></div>
        </div>

        {/* Decorative Film Elements */}
        <div className="absolute top-20 right-20 opacity-20 animate-pulse">
          <Video className="w-28 h-28 text-purple-300" />
        </div>
        <div className="absolute bottom-24 left-20 opacity-15">
          <Sparkles className="w-36 h-36 text-indigo-200" strokeWidth={1} />
        </div>
        <div className="absolute top-1/2 left-1/3 opacity-10">
          <Film className="w-44 h-44 text-purple-100" strokeWidth={1} />
        </div>

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20"></div>

        {/* Main Content */}
        <div className="relative z-10 flex flex-col items-center justify-center w-full px-12 text-center">
          {/* Logo and Brand */}
          <div className="mb-8">
            <div className="flex items-center justify-center mb-4">
              <div className="bg-purple-500 p-4 rounded-2xl shadow-2xl">
                <Film className="w-12 h-12 text-white" strokeWidth={2.5} />
              </div>
            </div>
            <h1 className="text-6xl md:text-7xl font-semibold text-white mb-2 tracking-tight font-brand">
              Cine<span className="text-purple-400">Chain</span>
            </h1>
            <div className="flex items-center justify-center gap-1 mb-6">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-4 h-4 text-purple-400 fill-purple-400" />
              ))}
            </div>
          </div>

          {/* Tagline */}
          <div className="max-w-md space-y-4">
            <p className="text-3xl text-purple-100 font-light italic">
              "Begin Your Journey"
            </p>
            <p className="text-lg text-slate-300 leading-relaxed">
              Join thousands of creative professionals and start building your legacy in the film industry today.
            </p>
          </div>

          {/* Features */}
          <div className="mt-12 grid grid-cols-1 gap-4 text-left max-w-lg">
            <div className="flex items-start gap-3 bg-white/5 backdrop-blur-sm rounded-lg p-4 border border-purple-500/20">
              <div className="bg-purple-500/20 p-2 rounded-lg">
                <Star className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold mb-1">Build Your Profile</h3>
                <p className="text-slate-400 text-sm">Create a stunning portfolio that stands out</p>
              </div>
            </div>
            <div className="flex items-start gap-3 bg-white/5 backdrop-blur-sm rounded-lg p-4 border border-purple-500/20">
              <div className="bg-purple-500/20 p-2 rounded-lg">
                <Video className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold mb-1">Collaborate & Create</h3>
                <p className="text-slate-400 text-sm">Find your next team and bring stories to life</p>
              </div>
            </div>
            <div className="flex items-start gap-3 bg-white/5 backdrop-blur-sm rounded-lg p-4 border border-purple-500/20">
              <div className="bg-purple-500/20 p-2 rounded-lg">
                <Sparkles className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold mb-1">Grow Your Career</h3>
                <p className="text-slate-400 text-sm">Access exclusive opportunities and industry insights</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Side - 50% - Register Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-slate-50 px-6 sm:px-8 py-12">
        <div className="w-full max-w-xl">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-8">
            <div className="inline-flex items-center justify-center mb-4">
              <div className="bg-purple-500 p-3 rounded-xl shadow-lg">
                <Film className="w-8 h-8 text-white" strokeWidth={2.5} />
              </div>
            </div>
            <h1 className="text-4xl font-semibold text-slate-900 font-brand">
              Cine<span className="text-purple-600">Chain</span>
            </h1>
            <p className="text-slate-600 mt-2">Where Cinema Connects</p>
          </div>

          {/* Register Card */}
          <div className="bg-white rounded-2xl shadow-2xl p-8 border border-slate-200">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-slate-900 mb-2">Create Your Account</h2>
              <p className="text-slate-600">Join the premier network for film professionals</p>
            </div>

            {/* Register Form */}
            <div className="space-y-5">
              {/* First Name and Middle Name - Same Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fname" className="block text-sm font-semibold text-slate-700 mb-2">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="fname"
                    name="fname"
                    type="text"
                    placeholder="John"
                    value={form.fname}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 ${errors.fname ? 'border-red-500' : 'border-slate-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400`}
                  />
                  {errors.fname && <p className="text-red-500 text-xs mt-1">{errors.fname}</p>}
                </div>

                <div>
                  <label htmlFor="mname" className="block text-sm font-semibold text-slate-700 mb-2">
                    Middle Name
                  </label>
                  <input
                    id="mname"
                    name="mname"
                    type="text"
                    placeholder="Michael"
                    value={form.mname}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 ${errors.mname ? 'border-red-500' : 'border-slate-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400`}
                  />
                  {errors.mname && <p className="text-red-500 text-xs mt-1">{errors.mname}</p>}
                </div>
              </div>

              {/* Last Name and Email - Same Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="lname" className="block text-sm font-semibold text-slate-700 mb-2">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="lname"
                    name="lname"
                    type="text"
                    placeholder="Doe"
                    value={form.lname}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 ${errors.lname ? 'border-red-500' : 'border-slate-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400`}
                  />
                  {errors.lname && <p className="text-red-500 text-xs mt-1">{errors.lname}</p>}
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-semibold text-slate-700 mb-2">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 ${errors.email ? 'border-red-500' : 'border-slate-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400`}
                  />
                  {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                </div>
              </div>

              {/* Phone Number and Password - Same Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="phone" className="block text-sm font-semibold text-slate-700 mb-2">
                    Phone Number
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    placeholder="9876543210"
                    value={form.phone}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 ${errors.phone ? 'border-red-500' : 'border-slate-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400`}
                  />
                  {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-semibold text-slate-700 mb-2">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Create a strong password"
                    value={form.password}
                    onChange={handleChange}
                    className={`w-full px-4 py-3 border-2 ${errors.password ? 'border-red-500' : 'border-slate-300'} rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400`}
                  />
                  {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
                </div>
              </div>

              {/* Password Requirements */}
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                <p className="text-xs font-semibold text-purple-900 mb-2">Password must contain:</p>
                <ul className="text-xs text-purple-700 space-y-1">
                  <li>• At least 8 characters</li>
                  <li>• One uppercase and one lowercase letter</li>
                  <li>• One number and one special character</li>
                </ul>
              </div>

              <button
                onClick={handleSubmit}
                className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold py-3.5 rounded-lg transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 active:translate-y-0"
              >
                Create Account
              </button>
            </div>

            {/* Sign In Link */}
            <div className="mt-8 text-center">
              <p className="text-slate-600">
                Already have an account?{" "}
                 <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="text-amber-600 hover:text-amber-700 font-bold transition-colors"
                >
                  Sign in here
                </button>
              </p>
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-sm text-slate-500 mt-8">
            © 2026 CineChain. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
