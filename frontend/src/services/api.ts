import axios from "axios";

const API_BASE_URL = "http://localhost:8000/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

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
export const reportsAPI = {
  generate: async (datasetId: number) => {
    const res = await api.post(`/reports/${datasetId}/generate`);
    return res.data;
  },
  list: async () => {
    const res = await api.get("/reports");
    return res.data;
  },
  getDownloadUrl: (reportId: number, type: "pdf" | "pptx") => {
    return `${API_BASE_URL}/reports/download/${type}/${reportId}`;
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
