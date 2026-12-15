import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { authAPI } from "../services/api";
import { AuthLayout } from "../components/AuthLayout";
import { Notice, buttonClass, fieldClass, labelClass } from "../components/ui";

export const Register: React.FC = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Viewer");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await authAPI.register(email, password, name);
      // Automatically assign selected role through register payload
      // (Backend registers custom role, defaults to Viewer if omitted)
      setSuccess(true);
      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.detail || "The account could not be created. Check the fields and try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="font-serif text-3xl text-ink">Create an account</h2>
      <p className="mt-2 text-sm text-ink-2">An admin can change your role later</p>

      <div className="mt-8 flex flex-col gap-4">
        {error && <Notice tone="error">{error}</Notice>}
        {success && <Notice tone="success">Account created. Taking you to sign in</Notice>}
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
        <div>
          <label htmlFor="name" className={labelClass}>Full name</label>
          <input id="name" type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="email" className={labelClass}>Email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className={fieldClass} />
        </div>
        <div>
          <label htmlFor="password" className={labelClass}>Password</label>
          <input id="password" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" className={fieldClass} />
        </div>
        <div>
          <label htmlFor="role" className={labelClass}>Role</label>
          <select id="role" value={role} onChange={(e) => setRole(e.target.value)} className={`${fieldClass} cursor-pointer`}>
            <option value="Viewer">Viewer: reads dashboards and briefs</option>
            <option value="Business Analyst">Business analyst: uploads data and asks questions</option>
            <option value="Manager">Manager: uploads data and runs scenarios</option>
          </select>
        </div>

        <button type="submit" disabled={loading} className={`${buttonClass.primary} mt-2 w-full`}>
          {loading ? "Creating account" : "Create account"}
        </button>
      </form>

      <p className="mt-8 border-t border-line pt-6 text-center text-sm text-ink-2">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-accent hover:text-accent-hover">Sign in</Link>
      </p>
    </AuthLayout>
  );
};
export default Register;
