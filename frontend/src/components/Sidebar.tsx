import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, 
  UploadCloud, 
  MessageSquare, 
  LineChart, 
  Sliders, 
  ShieldAlert, 
  LogOut,
  Sparkles,
  Database
} from "lucide-react";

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

export const Sidebar: React.FC<SidebarProps> = ({ user, selectedDataset, datasets, onSelectDataset }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_role");
    // Reload so the app re-reads the (now missing) token and shows the login screen
    navigate("/login", { replace: true });
    window.location.reload();
  };

  const navItems = [
    { name: "Summary Dashboard", path: "/", icon: LayoutDashboard },
    { name: "Upload Dataset", path: "/upload", icon: UploadCloud },
    { name: "AI Consulting Chat", path: "/chat", icon: MessageSquare },
    { name: "Predictive Forecast", path: "/forecast", icon: LineChart },
    { name: "Scenario Simulator", path: "/simulate", icon: Sliders },
  ];

  return (
    <aside className="w-64 h-screen glass-card flex flex-col justify-between border-r border-slate-800 p-4 fixed left-0 top-0 z-40">
      <div className="flex flex-col gap-6">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2 py-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center glow-indigo">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-md font-bold tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">AI Consultant</h1>
            <span className="text-[10px] text-indigo-400 font-semibold tracking-wider uppercase">Enterprise SaaS</span>
          </div>
        </div>

        {/* Dataset Selector */}
        <div className="px-2">
          <label className="text-[10px] font-bold text-slate-400 tracking-wider uppercase block mb-1">Active Dataset</label>
          <div className="relative">
            <select
              value={selectedDataset?.id || ""}
              onChange={(e) => {
                const id = Number(e.target.value);
                const ds = datasets.find(d => d.id === id);
                onSelectDataset(ds || null);
              }}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-lg py-2 px-3 text-xs text-slate-200 outline-none focus:border-indigo-500 cursor-pointer appearance-none"
            >
              <option value="">-- No Dataset Active --</option>
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  📊 {d.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
              <Database className="w-3 h-3" />
            </div>
          </div>
        </div>

        {/* Navigation Routes */}
        <nav className="flex flex-col gap-1">
          <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase px-2 mb-1">Workspace</span>
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => 
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                  isActive 
                    ? "bg-indigo-600/20 text-indigo-300 border-l-2 border-indigo-500" 
                    : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-200"
                }`
              }
            >
              <item.icon className="w-4 h-4" />
              <span>{item.name}</span>
            </NavLink>
          ))}
          
          {user?.role === "Admin" && (
            <>
              <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase px-2 mt-4 mb-1">Control Panel</span>
              <NavLink
                to="/admin"
                className={({ isActive }) => 
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                    isActive 
                      ? "bg-rose-600/20 text-rose-300 border-l-2 border-rose-500" 
                      : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-200"
                  }`
                }
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Admin & Audits</span>
              </NavLink>
            </>
          )}
        </nav>
      </div>

      {/* Footer Profile & Logout */}
      <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 px-2">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300 text-xs border border-slate-700">
            {user?.name ? user.name[0].toUpperCase() : "U"}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-200 truncate">{user?.name || "Loading..."}</p>
            <span className="inline-block text-[9px] font-bold text-indigo-400 bg-indigo-950/60 border border-indigo-900 rounded px-1 mt-0.5">{user?.role}</span>
          </div>
        </div>
        
        <button 
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full py-2 bg-slate-950 hover:bg-rose-950/20 hover:text-rose-400 border border-slate-800 text-slate-400 rounded-lg text-xs font-medium transition-all duration-200"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
export default Sidebar;
