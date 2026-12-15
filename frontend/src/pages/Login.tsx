import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { authAPI, IS_DEMO } from "../services/api";
import { AuthLayout } from "../components/AuthLayout";
import { Notice, buttonClass, fieldClass, labelClass } from "../components/ui";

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
      setError(err.response?.data?.detail || "The email or password is not right");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="font-serif text-3xl text-ink">Sign in</h2>
      <p className="mt-2 text-sm text-ink-2">Use your work email and password</p>

      <div className="mt-8 flex flex-col gap-4">
        {IS_DEMO && (
          <Notice>
            Live demo with sample data. The admin account is filled in, so press <span className="font-medium text-ink">Sign in</span>
          </Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
        <div>
          <label htmlFor="email" className={labelClass}>Email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className={fieldClass} />
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <label htmlFor="password" className="text-sm font-medium text-ink-2">Password</label>
            <a href="#" className="text-sm text-accent hover:text-accent-hover">Forgot password?</a>
          </div>
          <input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={fieldClass} />
        </div>

        <label className="flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" className="h-4 w-4 accent-[#24408e]" />
          Keep me signed in
        </label>

        <button type="submit" disabled={loading} className={`${buttonClass.primary} mt-2 w-full`}>
          {loading ? "Signing in" : "Sign in"}
        </button>
      </form>

      <p className="mt-8 border-t border-line pt-6 text-center text-sm text-ink-2">
        No account?{" "}
        <Link to="/register" className="font-medium text-accent hover:text-accent-hover">Create one</Link>
      </p>
    </AuthLayout>
  );
};
export default Login;
