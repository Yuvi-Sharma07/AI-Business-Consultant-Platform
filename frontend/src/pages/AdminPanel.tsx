import React, { useState, useEffect } from "react";
import { adminAPI } from "../services/api";
import { 
  Users, 
  ShieldAlert, 
  UserCheck, 
  FileClock, 
  AlertCircle,
  Bell
} from "lucide-react";

export const AdminPanel: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"users" | "audits">("users");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === "users") {
        const usersData = await adminAPI.getUsers();
        setUsers(usersData);
      } else {
        const logsData = await adminAPI.getAuditLogs();
        setAuditLogs(logsData);
      }
    } catch (err) {
      console.error(err);
      setError("Forbidden. Access restricted to Administrator accounts only.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, [activeTab]);

  const handleRoleChange = async (userId: number, newRole: string, isActive: boolean) => {
    try {
      await adminAPI.updateUserRole(userId, newRole, isActive);
      // Refresh user list
      const usersData = await adminAPI.getUsers();
      setUsers(usersData);
    } catch (err) {
      console.error(err);
      alert("Failed to update user parameters.");
    }
  };

  const handleStatusToggle = async (userId: number, role: string, currentActiveState: boolean) => {
    try {
      await adminAPI.updateUserRole(userId, role, !currentActiveState);
      const usersData = await adminAPI.getUsers();
      setUsers(usersData);
    } catch (err) {
       console.error(err);
       alert("Failed to adjust account active status.");
    }
  };

  return (
    <div className="pl-64 p-8 min-h-screen bg-slate-950/20 text-slate-100 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <ShieldAlert className="w-8 h-8 text-rose-500" />
          <span>Governance & Administration</span>
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Manage corporate workspace profiles, adjust authorization levels, and audit system log trails.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveTab("users")}
          className={`flex items-center gap-2 px-6 py-3 border-b-2 text-sm font-medium transition ${
            activeTab === "users" 
              ? "border-indigo-500 text-indigo-400" 
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Workspace Users</span>
        </button>

        <button
          onClick={() => setActiveTab("audits")}
          className={`flex items-center gap-2 px-6 py-3 border-b-2 text-sm font-medium transition ${
            activeTab === "audits" 
              ? "border-indigo-500 text-indigo-400" 
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <FileClock className="w-4 h-4" />
          <span>Audit Log Trails</span>
        </button>
      </div>

      {error ? (
        <div className="p-6 bg-rose-950/20 border border-rose-900/60 text-rose-400 text-xs rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : loading ? (
        <div className="h-64 flex items-center justify-center text-slate-500 text-sm">
          Loading audit metadata details...
        </div>
      ) : (
        <div className="glass-card border border-slate-800 rounded-2xl p-6">
          {activeTab === "users" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-slate-400 font-bold border-b border-slate-800">
                    <th className="p-4">Profile Name</th>
                    <th className="p-4">Corporate Email</th>
                    <th className="p-4">Account Access Role</th>
                    <th className="p-4">Active Status</th>
                    <th className="p-4">Authorized On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-900/40">
                      <td className="p-4 text-slate-250 font-bold">{u.name}</td>
                      <td className="p-4 text-slate-400 font-mono">{u.email}</td>
                      <td className="p-4">
                        <select
                          value={u.role}
                          disabled={u.email === "admin@aiconsultant.com"} // Lock root admin
                          onChange={(e) => handleRoleChange(u.id, e.target.value, u.is_active)}
                          className="bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded px-2 py-1 text-slate-300 text-xs cursor-pointer disabled:opacity-50"
                        >
                          <option value="Admin">Admin</option>
                          <option value="Business Analyst">Business Analyst</option>
                          <option value="Manager">Manager</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      </td>
                      <td className="p-4">
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={u.is_active} 
                            disabled={u.email === "admin@aiconsultant.com"} // Lock root admin
                            onChange={() => handleStatusToggle(u.id, u.role, u.is_active)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-400 after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600 peer-checked:after:bg-white"></div>
                          <span className="ml-2 text-slate-300 font-semibold">{u.is_active ? "Active" : "Suspended"}</span>
                        </label>
                      </td>
                      <td className="p-4 text-slate-400 font-mono">{new Date(u.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-slate-400 font-bold border-b border-slate-800">
                    <th className="p-4">ID Trace</th>
                    <th className="p-4">Operator User ID</th>
                    <th className="p-4">Action Event Description</th>
                    <th className="p-4">Impacted Database Area</th>
                    <th className="p-4">Execution Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-900/40">
                      <td className="p-4 text-slate-500 font-mono">{log.id}</td>
                      <td className="p-4 text-slate-400 font-bold">User #{log.user_id}</td>
                      <td className="p-4 text-slate-250 font-semibold">{log.action}</td>
                      <td className="p-4 text-slate-400 font-mono">{log.target_table || "SYSTEM"}</td>
                      <td className="p-4 text-slate-400 font-mono">{new Date(log.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
export default AdminPanel;
