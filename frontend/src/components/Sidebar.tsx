import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Upload, MessageSquare, TrendingUp, SlidersHorizontal, ShieldCheck, LogOut, ChevronsUpDown } from "lucide-react";

interface SidebarProps {
  user: {
    name: string;
    email: string;
    role: string;
  } | null;
  selectedDataset: { id: number; name: string } | null;
  datasets: Array<{ id: number; name: string }>;
  onSelectDataset: (dataset: { id: number; name: string } | null) => void;
}

const navItems = [
  { name: "Overview", path: "/", icon: LayoutDashboard },
  { name: "Data", path: "/upload", icon: Upload },
  { name: "Ask the data", path: "/chat", icon: MessageSquare },
  { name: "Forecast", path: "/forecast", icon: TrendingUp },
  { name: "Scenarios", path: "/simulate", icon: SlidersHorizontal },
];

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150 ease-out ${
    isActive ? "bg-raised font-medium text-ink" : "text-ink-2 hover:bg-raised/60 hover:text-ink"
  }`;

export const Sidebar: React.FC<SidebarProps> = ({ user, selectedDataset, datasets, onSelectDataset }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_role");
    // Reload so the app re-reads the (now missing) token and shows the login screen
    navigate("/login", { replace: true });
    window.location.reload();
  };

  return (
    <aside className="flex flex-col gap-6 border-b border-line bg-card px-4 py-5 lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:w-64 lg:border-b-0 lg:border-r">
      {/* Wordmark */}
      <div className="flex items-center gap-2.5 px-2.5">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <rect x="2" y="11" width="4" height="7" rx="1" fill="#1f1b16" />
          <rect x="8" y="6" width="4" height="12" rx="1" fill="#1f1b16" />
          <rect x="14" y="2" width="4" height="16" rx="1" fill="#24408e" />
        </svg>
        <span className="font-serif text-lg leading-none text-ink">AI Consultant</span>
      </div>

      {/* Dataset selector */}
      <div>
        <label htmlFor="dataset-select" className="mb-2 block px-2.5 text-xs text-ink-3">
          Dataset
        </label>
        <div className="relative">
          <select
            id="dataset-select"
            value={selectedDataset?.id || ""}
            onChange={(e) => {
              const id = Number(e.target.value);
              const ds = datasets.find((d) => d.id === id);
              onSelectDataset(ds || null);
            }}
            className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-line-strong bg-paper pl-3 pr-8 text-sm text-ink transition-colors duration-150 ease-out focus:border-accent focus:outline-none"
          >
            <option value="">No dataset selected</option>
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <ChevronsUpDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Main" className="flex flex-col">
        <span className="mb-2 px-2.5 text-xs text-ink-3">Workspace</span>
        <div className="flex flex-col gap-0.5">
          {navItems.map((item) => (
            <NavLink key={item.path} to={item.path} end={item.path === "/"} className={navClass}>
              <item.icon className="h-4 w-4 shrink-0 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </div>

        {user?.role === "Admin" && (
          <>
            <span className="mb-2 mt-6 px-2.5 text-xs text-ink-3">Administration</span>
            <NavLink to="/admin" className={navClass}>
              <ShieldCheck className="h-4 w-4 shrink-0 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
              <span>Users and audit log</span>
            </NavLink>
          </>
        )}
      </nav>

      {/* Account */}
      <div className="mt-auto flex items-center gap-2.5 border-t border-line px-2.5 pt-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-xs font-medium text-ink-2">
          {user?.name ? user.name[0].toUpperCase() : "·"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{user?.name || "Loading"}</p>
          <p className="truncate text-xs text-ink-3">{user?.role}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 ease-out hover:bg-raised hover:text-ink"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
export default Sidebar;
