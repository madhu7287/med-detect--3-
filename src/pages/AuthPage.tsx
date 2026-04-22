import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { ShieldCheck, Mail, Lock, User, Briefcase } from "lucide-react";
import toast from "react-hot-toast";
import api from "../lib/api";

interface AuthPageProps {
  type: "login" | "register";
  onAuth: (user: any, token: string) => void;
}

export default function AuthPage({ type, onAuth }: AuthPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "consumer",
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const roleParam = params.get("role");
    if (roleParam && ["consumer", "manufacturer", "admin"].includes(roleParam)) {
      setFormData(prev => ({ ...prev, role: roleParam }));
    }
  }, [location]);

  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const endpoint = type === "login" ? "/auth/login" : "/auth/register";
      const { data } = await api.post(endpoint, formData);

      if (type === "login") {
        onAuth(data.user, data.token);
        toast.success(`Welcome back, ${data.user.name}!`);
        navigate(`/${data.user.role}/dashboard`);
      } else {
        toast.success("Registration successful! Please login.");
        navigate("/login");
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-160px)]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md glass p-8 rounded-2xl border border-white/10"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-blue-600 rounded-xl mb-4">
            <ShieldCheck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold gradient-text">
            {type === "login" ? "Welcome Back" : "Create Account"}
          </h1>
          <p className="text-slate-400 text-sm mt-2">
            {type === "login"
              ? "Login to access your dashboard"
              : "Register to start authenticating medicines"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {type === "register" && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-400 ml-1">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-900 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                  placeholder="John Doe"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-400 ml-1">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-slate-900 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                placeholder="user@example.com"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-400 ml-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full bg-slate-900 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                placeholder="••••••••"
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-xs font-medium text-slate-400 ml-1">Select Your Role</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: "consumer", label: "Consumer", icon: <User className="w-4 h-4" /> },
                { id: "manufacturer", label: "Manufacturer", icon: <Briefcase className="w-4 h-4" /> },
                { id: "admin", label: "Admin", icon: <ShieldCheck className="w-4 h-4" /> },
              ].map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, role: role.id })}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all gap-2 ${
                    formData.role === role.id
                      ? "bg-blue-600/20 border-blue-500 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.2)]"
                      : "bg-slate-900 border-white/10 text-slate-500 hover:border-white/20"
                  }`}
                >
                  {role.icon}
                  <span className="text-[10px] font-bold uppercase tracking-wider">{role.label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 py-3 rounded-lg font-bold transition-all mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Processing..." : type === "login" ? "Login" : "Register"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-slate-400 text-sm">
            {type === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
            <Link
              to={type === "login" ? "/register" : "/login"}
              className="text-blue-400 hover:text-blue-300 font-medium"
            >
              {type === "login" ? "Register Now" : "Login Here"}
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
