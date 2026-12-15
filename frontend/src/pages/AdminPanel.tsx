import React, { useState, useEffect } from "react";
import { adminAPI } from "../services/api";
import { Page, PageHeader, Card, Notice } from "../components/ui";

const ROOT_ADMIN = "admin@aiconsultant.com";

const tabClass = (active: boolean) =>
  `-mb-px h-10 border-b-2 px-1 text-sm transition-colors duration-150 ease-out ${
    active ? "border-ink font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink"
  }`;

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
      setError("Only admins can see this page");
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
      alert("The role could not be changed.");
    }
  };

  const handleStatusToggle = async (userId: number, role: string, currentActiveState: boolean) => {
    try {
      await adminAPI.updateUserRole(userId, role, !currentActiveState);
      const usersData = await adminAPI.getUsers();
      setUsers(usersData);
    } catch (err) {
      console.error(err);
      alert("The account status could not be changed.");
    }
  };

  const dateTime = (v: string) =>
    new Date(v).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <Page>
      <PageHeader title="Users and audit log" description="Change roles, suspend accounts and see every action taken in the workspace" />

      <div role="tablist" aria-label="Administration" className="flex gap-6 border-b border-line">
        <button type="button" role="tab" aria-selected={activeTab === "users"} onClick={() => setActiveTab("users")} className={tabClass(activeTab === "users")}>
          Users
        </button>
        <button type="button" role="tab" aria-selected={activeTab === "audits"} onClick={() => setActiveTab("audits")} className={tabClass(activeTab === "audits")}>
          Audit log
        </button>
      </div>

      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : loading ? (
        <p className="py-16 text-center text-sm text-ink-3">Loading</p>
      ) : (
        <Card className="overflow-x-auto p-0">
          {activeTab === "users" ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-ink-3">
                  <th scope="col" className="px-6 py-3 font-normal">Name</th>
                  <th scope="col" className="px-6 py-3 font-normal">Email</th>
                  <th scope="col" className="px-6 py-3 font-normal">Role</th>
                  <th scope="col" className="px-6 py-3 font-normal">Status</th>
                  <th scope="col" className="px-6 py-3 font-normal">Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const locked = u.email === ROOT_ADMIN;
                  return (
                    <tr key={u.id} className="border-b border-line last:border-0">
                      <th scope="row" className="px-6 py-3 text-left font-medium text-ink">{u.name}</th>
                      <td className="px-6 py-3 text-ink-2">{u.email}</td>
                      <td className="px-6 py-3">
                        <select
                          value={u.role}
                          disabled={locked}
                          aria-label={`Role for ${u.name}`}
                          onChange={(e) => handleRoleChange(u.id, e.target.value, u.is_active)}
                          className="h-8 cursor-pointer rounded-lg border border-line-strong bg-card px-2 text-sm text-ink focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <option value="Admin">Admin</option>
                          <option value="Business Analyst">Business analyst</option>
                          <option value="Manager">Manager</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      </td>
                      <td className="px-6 py-3">
                        <label className={`inline-flex items-center gap-2.5 ${locked ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                          <input
                            type="checkbox"
                            checked={u.is_active}
                            disabled={locked}
                            onChange={() => handleStatusToggle(u.id, u.role, u.is_active)}
                            className="peer sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className="relative h-5 w-9 rounded-full bg-raised ring-1 ring-inset ring-line-strong transition-colors duration-150 ease-out after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-card after:shadow-[0_1px_2px_rgba(0,0,0,0.15)] after:transition-transform after:duration-150 after:ease-out peer-checked:bg-ink peer-checked:ring-ink peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
                          />
                          <span className="text-ink-2">{u.is_active ? "Active" : "Suspended"}</span>
                        </label>
                      </td>
                      <td className="tabular px-6 py-3 text-ink-2">
                        {new Date(u.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-ink-3">
                  <th scope="col" className="w-16 px-6 py-3 font-normal">#</th>
                  <th scope="col" className="px-6 py-3 font-normal">User</th>
                  <th scope="col" className="px-6 py-3 font-normal">Action</th>
                  <th scope="col" className="px-6 py-3 font-normal">Area</th>
                  <th scope="col" className="px-6 py-3 font-normal">Time</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id} className="border-b border-line last:border-0">
                    <td className="tabular px-6 py-3 text-ink-3">{log.id}</td>
                    <td className="px-6 py-3 text-ink-2">User {log.user_id}</td>
                    <th scope="row" className="px-6 py-3 text-left font-normal text-ink">{log.action}</th>
                    <td className="px-6 py-3 font-mono text-[13px] text-ink-3">{log.target_table || "system"}</td>
                    <td className="tabular whitespace-nowrap px-6 py-3 text-ink-2">{dateTime(log.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </Page>
  );
};
export default AdminPanel;
