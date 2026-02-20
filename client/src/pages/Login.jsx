import { useState, useContext } from "react";
import api from "../services/api";
import { Film, Star, Camera, Clapperboard } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

export default function Login() {
  const [form, setForm] = useState({});
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();

    if (!form.email || !form.password) {
      alert("Please enter email and password");
      return;
    }

    try {
      const res = await api.post("/auth/login", {
        email: form.email,
        password: form.password
      });

      localStorage.setItem("token", res.data.token);
      login(res.data.user);

      if (res.data.user?.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/home");
      }

    } catch (error) {
      if (error.response?.status === 401) {
        alert("Invalid email or password");
      } else {
        alert("Login failed. Please try again.");
      }
    }
  };


const handleGoogleSignIn = () => {
  alert("Google Sign-In would be triggered here");
};

return (
  <div className="flex min-h-screen">
    {/* Left Side - 50% - Professional Background with Branding */}
    <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-slate-900 via-amber-900 to-slate-800 overflow-hidden">
      {/* Animated Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-0 left-0 w-full h-1 bg-amber-400"></div>
        <div className="absolute top-4 left-0 w-full h-1 bg-amber-400"></div>
        <div className="absolute top-8 left-0 w-full h-1 bg-amber-400"></div>
        <div className="absolute bottom-0 left-0 w-full h-1 bg-amber-400"></div>
        <div className="absolute bottom-4 left-0 w-full h-1 bg-amber-400"></div>
        <div className="absolute bottom-8 left-0 w-full h-1 bg-amber-400"></div>
      </div>

      {/* Decorative Film Elements */}
      <div className="absolute top-16 right-16 opacity-20 animate-pulse">
        <Clapperboard className="w-24 h-24 text-amber-300" />
      </div>
      <div className="absolute bottom-20 left-16 opacity-15">
        <Camera className="w-32 h-32 text-amber-200" strokeWidth={1} />
      </div>
      <div className="absolute top-1/2 left-1/4 opacity-10">
        <Film className="w-40 h-40 text-amber-100" strokeWidth={1} />
      </div>

      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30"></div>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full px-12 text-center">
        {/* Logo and Brand */}
        <div className="mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-amber-500 p-4 rounded-2xl shadow-2xl">
              <Film className="w-12 h-12 text-slate-900" strokeWidth={2.5} />
            </div>
          </div>
          <h1 className="text-6xl md:text-7xl font-semibold text-white mb-2 tracking-tight font-brand">
            Cine<span className="text-amber-400">Chain</span>
          </h1>
          <div className="flex items-center justify-center gap-1 mb-6">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />
            ))}
          </div>
        </div>

        {/* Tagline */}
        <div className="max-w-md space-y-4">
          <p className="text-3xl text-amber-100 font-light italic">
            "Where Cinema Connects"
          </p>
          <p className="text-lg text-slate-300 leading-relaxed">
            The premier professional network for filmmakers, actors, directors, producers, and creatives in the film industry.
          </p>
        </div>

        {/* Features */}
        <div className="mt-12 grid grid-cols-1 gap-4 text-left max-w-lg">
          <div className="flex items-start gap-3 bg-white/5 backdrop-blur-sm rounded-lg p-4 border border-amber-500/20">
            <div className="bg-amber-500/20 p-2 rounded-lg">
              <Star className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-white font-semibold mb-1">Showcase Your Work</h3>
              <p className="text-slate-400 text-sm">Build your portfolio and share your latest projects</p>
            </div>
          </div>
          <div className="flex items-start gap-3 bg-white/5 backdrop-blur-sm rounded-lg p-4 border border-amber-500/20">
            <div className="bg-amber-500/20 p-2 rounded-lg">
              <Camera className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-white font-semibold mb-1">Connect with Industry Pros</h3>
              <p className="text-slate-400 text-sm">Network with thousands of film professionals</p>
            </div>
          </div>
          <div className="flex items-start gap-3 bg-white/5 backdrop-blur-sm rounded-lg p-4 border border-amber-500/20">
            <div className="bg-amber-500/20 p-2 rounded-lg">
              <Film className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-white font-semibold mb-1">Discover Opportunities</h3>
              <p className="text-slate-400 text-sm">Find your next role or collaboration</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    {/* Right Side - 50% - Login Form */}
    <div className="w-full lg:w-1/2 flex items-center justify-center bg-slate-50 px-6 sm:px-8 py-12">
      <div className="w-full max-w-md">
        {/* Mobile Logo */}
        <div className="lg:hidden text-center mb-8">
          <div className="inline-flex items-center justify-center mb-4">
            <div className="bg-amber-500 p-3 rounded-xl shadow-lg">
              <Film className="w-8 h-8 text-slate-900" strokeWidth={2.5} />
            </div>
          </div>
          <h1 className="text-4xl font-semibold text-slate-900 font-brand">
            Cine<span className="text-amber-600">Chain</span>
          </h1>
          <p className="text-slate-600 mt-2">Where Cinema Connects</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8 border border-slate-200">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-slate-900 mb-2">Welcome Back</h2>
            <p className="text-slate-600">Sign in to continue your creative journey</p>
          </div>

          {/* Google Sign In Button */}
          <button
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-300 text-slate-700 font-semibold py-3 px-4 rounded-lg hover:bg-slate-50 hover:border-slate-400 transition-all shadow-sm mb-6"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          {/* Divider */}
          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-slate-500">Or continue with email</span>
            </div>
          </div>

          {/* Login Form */}
          <div className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-slate-700 mb-2">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                onChange={handleChange}
                className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-slate-700 mb-2">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Enter your password"
                onChange={handleChange}
                className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-slate-900 placeholder-slate-400"
              />
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center cursor-pointer">
                <input type="checkbox" className="w-4 h-4 text-amber-600 border-slate-300 rounded focus:ring-amber-500 cursor-pointer" />
                <span className="ml-2 text-slate-600 select-none">Remember me</span>
              </label>
              <button type="button" className="text-amber-600 hover:text-amber-700 font-semibold transition-colors">
                Forgot password?
              </button>
            </div>

            <button
              onClick={submit}
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold py-3.5 rounded-lg transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Sign In
            </button>
          </div>

          {/* Sign Up Link */}
          <div className="mt-8 text-center">
            <p className="text-slate-600">
              New to CineChain?{" "}
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="text-amber-600 hover:text-amber-700 font-bold transition-colors"
              >
                Create an account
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
// End of Login.jsx
