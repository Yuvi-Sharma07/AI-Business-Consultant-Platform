import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Sparkles, Mail, Lock, AlertCircle } from "lucide-react";
import { authAPI, IS_DEMO } from "../services/api";

export const Login: React.FC = () => {
  const [email, setEmail] = useState(IS_DEMO ? "admin@aiconsultant.com" : "");
  const [password, setPassword] = useState(IS_DEMO ? "AdminPass123!" : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const data = await authAPI.login(email, password);
      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("user_role", data.role);
      navigate("/");
      window.location.reload();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Invalid email or password combination.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-screen h-screen flex items-center justify-center gradient-bg relative overflow-hidden">
      {/* Background Neon Glows */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-violet-600/10 blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md p-8 rounded-2xl glass-card border border-slate-800 glow-indigo z-10 animate-fade-in mx-4">
        {/* Logo/Branding */}
        <div className="flex flex-col items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center glow-indigo">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white tracking-tight">Enterprise Suite Sign In</h2>
            <p className="text-slate-400 text-xs mt-1">AI Business Consultant Platform</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-rose-950/40 border border-rose-900/60 rounded-xl flex items-center gap-3 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {IS_DEMO && (
          <p className="mb-5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-xs leading-relaxed text-indigo-200">
            This is a live demo with sample data. The admin account is filled in: press <span className="font-semibold text-white">Enter Workspace</span>.
          </p>
        )}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-xs font-bold text-slate-400 block mb-2 tracking-wide uppercase">Corporate Email</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl py-3 pl-11 pr-4 text-sm text-slate-200 outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400 block mb-2 tracking-wide uppercase">Password</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl py-3 pl-11 pr-4 text-sm text-slate-200 outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-slate-400">
              <input type="checkbox" className="rounded bg-slate-950 border-slate-850 accent-indigo-500" />
              <span>Remember me</span>
            </label>
            <a href="#" className="text-indigo-400 hover:underline">Forgot password?</a>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl font-semibold text-sm transition-all focus:outline-none glow-indigo disabled:opacity-50 disabled:cursor-not-allowed mt-2"
          >
            {loading ? "Verifying Credentials..." : "Enter Workspace"}
          </button>
        </form>

        <div className="mt-8 text-center text-xs text-slate-500 border-t border-slate-800/60 pt-6">
          Do not have an account?{" "}
          <Link to="/register" className="text-indigo-400 font-semibold hover:underline">
            Register Workspace Profile
          </Link>
        </div>
      </div>
    </div>
  );
};
export default Login;
