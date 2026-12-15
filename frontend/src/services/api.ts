import axios from "axios";

// Relative by default: nginx (Docker) and the Vite dev server both proxy /api
// to the backend. Set VITE_API_URL at build time to call a different host.
const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

/** True in the static demo build (GitHub Pages), where requests are answered in the browser. */
export const IS_DEMO = import.meta.env.VITE_DEMO === "true";

if (IS_DEMO) {
  // Loaded lazily, so the regular app never downloads the demo data.
  api.defaults.adapter = async (config) => (await import("../demo/mockApi")).demoAdapter(config);
}

// Auto inject Bearer Auth token from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Auth Services
export const authAPI = {
  login: async (email: string, password: string) => {
    const res = await api.post("/auth/login", { email, password });
    return res.data;
  },
  register: async (email: string, password: string, name: string) => {
    const res = await api.post("/auth/register", { email, password, name });
    return res.data;
  },
  getMe: async () => {
    const res = await api.get("/auth/me");
    return res.data;
  },
};

// Datasets Services
export const datasetsAPI = {
  upload: async (name: string, file: File) => {
    const formData = new FormData();
    formData.append("name", name);
    formData.append("file", file);
    const res = await api.post("/datasets/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return res.data;
  },
  list: async () => {
    const res = await api.get("/datasets");
    return res.data;
  },
  get: async (id: number) => {
    const res = await api.get(`/datasets/${id}`);
    return res.data;
  },
  delete: async (id: number) => {
    await api.delete(`/datasets/${id}`);
  },
};

// Analytics Services
export const analyticsAPI = {
  getSummary: async (datasetId: number) => {
    const res = await api.get(`/analytics/${datasetId}/summary`);
    return res.data;
  },
  queryAI: async (datasetId: number, question: string) => {
    const res = await api.post(`/analytics/${datasetId}/query`, { question });
    return res.data;
  },
  forecast: async (datasetId: number, targetCol: string, dateCol: string, periods: number) => {
    const res = await api.post(`/analytics/${datasetId}/forecast`, {
      target_column: targetCol,
      date_column: dateCol,
      periods,
    });
    return res.data;
  },
  simulate: async (datasetId: number, targetCol: string, dateCol: string, modifiers: Record<string, number>) => {
    const res = await api.post(`/analytics/${datasetId}/simulate`, {
      target_column: targetCol,
      date_column: dateCol,
      modifiers,
    });
    return res.data;
  },
};

// Reports Services
export interface ReportTask {
  task_id: string;
  status: "PENDING" | "STARTED" | "RETRY" | "SUCCESS" | "FAILURE";
  report_id?: number | null;
  error?: string | null;
}

export const reportsAPI = {
  // Queues generation on the Celery worker and resolves once it finishes.
  generate: async (datasetId: number, { intervalMs = 1500, timeoutMs = 180000 } = {}) => {
    let task: ReportTask = (await api.post(`/reports/${datasetId}/generate`)).data;
    const deadline = Date.now() + timeoutMs;
    while (task.status !== "SUCCESS" && task.status !== "FAILURE") {
      if (Date.now() > deadline) {
        throw new Error("Report generation is taking longer than expected. Check back shortly.");
      }
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      task = (await api.get(`/reports/tasks/${task.task_id}`)).data;
    }
    if (task.status === "FAILURE") {
      throw new Error(task.error || "Report generation failed.");
    }
    return task;
  },
  list: async () => {
    const res = await api.get("/reports");
    return res.data;
  },
  // Fetched through the API client (not a plain link) so the auth token is sent.
  download: async (reportId: number, type: "pdf" | "pptx") => {
    const res = await api.get(`/reports/download/${type}/${reportId}`, {
      responseType: "blob",
    });
    const disposition: string = res.headers["content-disposition"] ?? "";
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    const filename = match ? decodeURIComponent(match[1]) : `report-${reportId}.${type}`;

    const url = URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

// Admin Services
export const adminAPI = {
  getAuditLogs: async () => {
    const res = await api.get("/admin/audit-logs");
    return res.data;
  },
  getUsers: async () => {
    const res = await api.get("/admin/users");
    return res.data;
  },
  updateUserRole: async (userId: number, role: string, isActive: boolean) => {
    const res = await api.put(`/admin/users/${userId}`, { role, is_active: isActive });
    return res.data;
  },
  getNotifications: async () => {
    const res = await api.get("/admin/notifications");
    return res.data;
  },
  markNotificationRead: async (notifId: number) => {
    const res = await api.put(`/admin/notifications/${notifId}/read`);
    return res.data;
  },
};
