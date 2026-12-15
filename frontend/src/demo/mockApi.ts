/**
 * In-browser stand-in for the FastAPI backend, used only by the static demo build
 * (VITE_DEMO=true, e.g. GitHub Pages). It answers the same routes with the same
 * response shapes. Its data was recorded from the real backend running on the demo
 * dataset (backend/scripts/export_demo_seed.py), and changes a visitor makes are kept
 * in localStorage so the demo behaves like the real app for each visitor.
 */
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import seed from "./seed.json";

type Json = Record<string, any>;

interface Db {
  version: number;
  nextId: number;
  users: Json[];
  datasets: Json[];
  reports: Json[];
  auditLogs: Json[];
  notifications: Json[];
}

const STORAGE_KEY = "ai-consultant-demo-db";
const SESSION_KEY = "ai-consultant-demo-user";
const DB_VERSION = 1;

/** Sign-in details for the demo. The login form is pre-filled with the first one. */
export const DEMO_ACCOUNTS: Record<string, { password: string; userId: number }> = {
  "admin@aiconsultant.com": { password: "AdminPass123!", userId: 1 },
  "priya.analyst@aiconsultant.com": { password: "DemoPass123!", userId: 2 },
  "arjun.manager@aiconsultant.com": { password: "DemoPass123!", userId: 3 },
  "sara.viewer@aiconsultant.com": { password: "DemoPass123!", userId: 4 },
};

const now = () => new Date().toISOString();

function freshDb(): Db {
  return {
    version: DB_VERSION,
    nextId: 1000,
    users: seed.users.map((u) => ({ ...u })),
    datasets: [{ ...seed.dataset }],
    reports: [],
    auditLogs: seed.auditLogs.map((a) => ({ ...a })),
    notifications: seed.notifications.map((n) => ({ ...n })),
  };
}

function load(): Db {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const db = JSON.parse(raw) as Db;
      if (db.version === DB_VERSION) return db;
    }
  } catch {
    // Corrupt or blocked storage: start over below
  }
  return freshDb();
}

let db = load();
const save = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage full or disabled: the demo still works for this page view
  }
};

/** Restores the original demo data. */
export function resetDemo() {
  db = freshDb();
  save();
}

// ---------------------------------------------------------------- helpers

class HttpError extends Error {
  status: number;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
  }
}

const nextId = () => ++db.nextId;

function currentUser(config: InternalAxiosRequestConfig): Json {
  const auth = String(config.headers?.Authorization ?? config.headers?.authorization ?? "");
  const userId = Number(localStorage.getItem(SESSION_KEY));
  const user = db.users.find((u) => u.id === userId);
  if (!auth.startsWith("Bearer ") || !user || !user.is_active) {
    throw new HttpError(401, "Could not validate credentials");
  }
  return user;
}

function requireRole(user: Json, roles: string[]) {
  if (!roles.includes(user.role)) throw new HttpError(403, "Operation not permitted for your role");
}

function audit(userId: number, action: string, target: string) {
  db.auditLogs.push({ id: nextId(), user_id: userId, action, target_table: target, ip_address: null, created_at: now() });
}

function body(config: InternalAxiosRequestConfig): Json {
  if (!config.data || config.data instanceof FormData) return {};
  return typeof config.data === "string" ? JSON.parse(config.data) : config.data;
}

function findDataset(id: number): Json {
  const dataset = db.datasets.find((d) => d.id === id);
  if (!dataset) throw new HttpError(404, "Dataset not found");
  return dataset;
}

// Same keyword rules as the backend's built-in Text-to-SQL parser
// (text_to_sql_service.get_heuristic_query), used when no LLM key is set.
function classifyQuestion(question: string): string {
  const q = question.toLowerCase();
  const metric = q.includes("profit") || q.includes("margin") ? "profit" : "revenue";
  if (["product", "item", "category"].some((k) => q.includes(k))) return `product|${metric}`;
  if (["region", "city", "state", "country"].some((k) => q.includes(k))) return `region|${metric}`;
  if (["trend", "month", "over time", "year"].some((k) => q.includes(k))) return `trend|${metric}`;
  return "other|revenue";
}

// Same arithmetic as the backend's simulation_service.run_scenario
function simulate(target: string, dateCol: string, modifiers: Json): Json {
  const series = (seed.monthly as Record<string, { date: string; value: number }[]>)[`${target}|${dateCol}`];
  if (!series) throw new HttpError(400, `Scenario simulation execution failed: column '${target}' or '${dateCol}' not found`);

  const price = (Number(modifiers.price) || 0) / 100;
  const marketing = (Number(modifiers.marketing) || 0) / 100;
  const discount = (Number(modifiers.discount) || 0) / 100;

  const volumeFromPrice = 1 + price * -1.5;
  const revenueFromPrice = volumeFromPrice * (1 + price);
  const revenueFromMarketing = 1 + marketing * 0.25;
  const revenueFromDiscount = (1 + discount * -1) * (1 - discount);
  const multiplier = revenueFromPrice * revenueFromMarketing * revenueFromDiscount;

  const originalSum = series.reduce((sum, p) => sum + p.value, 0);
  const simulatedSum = originalSum * multiplier;
  const change = originalSum > 0 ? ((simulatedSum - originalSum) / originalSum) * 100 : 0;
  const money = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const insights: string[] = [];
  if (price !== 0) {
    insights.push(
      `A ${Math.abs(price * 100).toFixed(1)}% ${price < 0 ? "decrease" : "increase"} in pricing is simulated to cause a ` +
        `${Math.abs((volumeFromPrice - 1) * 100).toFixed(1)}% ${price < 0 ? "rise" : "fall"} in sales volume, ` +
        `yielding a net revenue modifier of ${revenueFromPrice.toFixed(3)}x.`
    );
  }
  if (marketing !== 0) {
    insights.push(
      `By ${marketing > 0 ? "expanding" : "reducing"} marketing budgets by ${Math.abs(marketing * 100).toFixed(1)}%, sales conversion rate ` +
        `adjusts, contributing a positive ${Math.abs((revenueFromMarketing - 1) * 100).toFixed(1)}% volume scale.`
    );
  }
  insights.push(
    change > 0
      ? `Overall, the simulated interventions are projected to generate an additional $${money(simulatedSum - originalSum)} in sales, growing top-line metrics by ${change.toFixed(2)}%.`
      : `Interventions decrease total revenue by $${money(Math.abs(simulatedSum - originalSum))} (${change.toFixed(2)}%) due to profit margin squeeze overriding volume growth.`
  );
  insights.push("Recommendation: Balance pricing adjustments with targeted marketing campaigns to maximize the cross-elasticity curves.");

  return {
    original_sum: originalSum,
    simulated_sum: simulatedSum,
    percentage_change: change,
    original_series: series,
    simulated_series: series.map((p) => ({ date: p.date, value: p.value * multiplier })),
    insights,
  };
}

async function reportFile(type: string): Promise<{ blob: Blob; filename: string }> {
  const ext = type === "pdf" ? "pdf" : "pptx";
  const res = await fetch(`${import.meta.env.BASE_URL}demo/report.${ext}`);
  if (!res.ok) throw new HttpError(404, "File not found on disk");
  return { blob: await res.blob(), filename: `executive_${type === "pdf" ? "report" : "brief"}_demo.${ext}` };
}

// ---------------------------------------------------------------- routes

async function route(method: string, path: string, config: InternalAxiosRequestConfig): Promise<{ status: number; data: unknown; headers?: Json }> {
  let m: RegExpMatchArray | null;

  // Auth
  if (method === "post" && path === "/auth/login") {
    const { email, password } = body(config);
    const account = DEMO_ACCOUNTS[String(email).toLowerCase()];
    const user = account && db.users.find((u) => u.id === account.userId);
    if (!account || account.password !== password || !user) throw new HttpError(401, "Incorrect email or password");
    if (!user.is_active) throw new HttpError(400, "Inactive user account");
    localStorage.setItem(SESSION_KEY, String(user.id));
    audit(user.id, "LOGIN_USER", "users");
    return { status: 200, data: { access_token: `demo-token-${user.id}`, refresh_token: "demo-refresh", token_type: "bearer", role: user.role } };
  }
  if (method === "post" && path === "/auth/register") {
    throw new HttpError(403, "Creating accounts is turned off in the live demo. Sign in with the pre-filled demo account.");
  }
  if (method === "get" && path === "/auth/me") return { status: 200, data: currentUser(config) };

  const user = currentUser(config);

  // Datasets
  if (method === "get" && path === "/datasets") return { status: 200, data: db.datasets };
  if (method === "post" && path === "/datasets/upload") {
    requireRole(user, ["Admin", "Business Analyst", "Manager"]);
    throw new HttpError(
      403,
      "Uploading files is turned off in the live demo, so nothing leaves your browser. The sample Retail Sales dataset is already loaded: select it under Available Tables to see its cleaning report. Run the app locally to analyse your own CSV."
    );
  }
  if ((m = path.match(/^\/datasets\/(\d+)$/))) {
    const dataset = findDataset(Number(m[1]));
    if (method === "get") return { status: 200, data: dataset };
    if (method === "delete") {
      requireRole(user, ["Admin", "Business Analyst"]);
      db.datasets = db.datasets.filter((d) => d.id !== dataset.id);
      audit(user.id, `DELETE_DATASET: ${dataset.name}`, "datasets");
      save();
      return { status: 204, data: null };
    }
  }

  // Analytics
  if ((m = path.match(/^\/analytics\/(\d+)\/(summary|query|forecast|simulate)$/))) {
    const dataset = findDataset(Number(m[1]));
    const payload = body(config);
    switch (m[2]) {
      case "summary":
        return { status: 200, data: seed.summary };
      case "query": {
        const question = String(payload.question ?? "");
        audit(user.id, `TEXT_TO_SQL_QUERY on dataset ${dataset.id}: '${question.slice(0, 40)}...'`, "datasets");
        save();
        return { status: 200, data: (seed.queries as Record<string, Json>)[classifyQuestion(question)] };
      }
      case "forecast": {
        const key = `${payload.target_column}|${payload.date_column}|${payload.periods}`;
        const result = (seed.forecasts as Record<string, Json>)[key];
        if (!result) throw new HttpError(400, "Forecasting computation failed: choose a numeric metric and the order_date column.");
        return { status: 200, data: result };
      }
      case "simulate":
        return { status: 200, data: simulate(String(payload.target_column), String(payload.date_column), payload.modifiers ?? {}) };
    }
  }

  // Reports: generation finishes at once, so the task is already done
  if (method === "post" && (m = path.match(/^\/reports\/(\d+)\/generate$/))) {
    const dataset = findDataset(Number(m[1]));
    const report = { ...seed.report, id: nextId(), dataset_id: dataset.id, user_id: user.id, title: `Executive Briefing: ${dataset.name}`, created_at: now() };
    db.reports.push(report);
    audit(user.id, `GENERATE_REPORT: ${report.title}`, "reports");
    save();
    return { status: 202, data: { task_id: `demo-task-${report.id}`, status: "SUCCESS", report_id: report.id, error: null } };
  }
  if (method === "get" && (m = path.match(/^\/reports\/tasks\/demo-task-(\d+)$/))) {
    return { status: 200, data: { task_id: `demo-task-${m[1]}`, status: "SUCCESS", report_id: Number(m[1]), error: null } };
  }
  if (method === "get" && path === "/reports") return { status: 200, data: db.reports };
  if (method === "get" && (m = path.match(/^\/reports\/download\/(\w+)\/(\d+)$/))) {
    const type = m[1].toLowerCase();
    if (type !== "pdf" && type !== "pptx") throw new HttpError(400, "file_type must be 'pdf' or 'pptx'");
    if (!db.reports.some((r) => r.id === Number(m![2]))) throw new HttpError(404, "Report not found");
    const { blob, filename } = await reportFile(type);
    return { status: 200, data: blob, headers: { "content-disposition": `attachment; filename="${filename}"` } };
  }

  // Admin
  if (method === "get" && path === "/admin/audit-logs") {
    requireRole(user, ["Admin"]);
    return { status: 200, data: db.auditLogs.slice(0, 100) };
  }
  if (method === "get" && path === "/admin/users") {
    requireRole(user, ["Admin"]);
    return { status: 200, data: db.users };
  }
  if (method === "put" && (m = path.match(/^\/admin\/users\/(\d+)$/))) {
    requireRole(user, ["Admin"]);
    const target = db.users.find((u) => u.id === Number(m![1]));
    if (!target) throw new HttpError(404, "User not found");
    const update: Json = {};
    for (const key of ["name", "role", "is_active"]) if (key in body(config)) update[key] = body(config)[key];
    Object.assign(target, update);
    audit(user.id, `UPDATE_USER_ROLE user_id=${target.id} update=${JSON.stringify(update)}`, "users");
    save();
    return { status: 200, data: target };
  }
  if (method === "get" && path === "/admin/notifications") {
    return { status: 200, data: db.notifications.filter((n) => n.user_id === user.id && n.status === "unread") };
  }
  if (method === "put" && (m = path.match(/^\/admin\/notifications\/(\d+)\/read$/))) {
    const notif = db.notifications.find((n) => n.id === Number(m![1]) && n.user_id === user.id);
    if (!notif) throw new HttpError(404, "Notification not found");
    notif.status = "read";
    save();
    return { status: 200, data: notif };
  }

  throw new HttpError(404, "Not Found");
}

/** Axios adapter that answers requests in the browser instead of over the network. */
export async function demoAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const method = (config.method ?? "get").toLowerCase();
  const path = (config.url ?? "").replace(/^https?:\/\/[^/]+/, "").replace(/^\/api/, "").split("?")[0];

  // A short pause, so loading states show as they do against the real server
  await new Promise((resolve) => setTimeout(resolve, path.includes("/generate") ? 900 : 250));

  let status: number;
  let data: unknown;
  let headers: Json = {};
  try {
    ({ status, data, headers = {} } = await route(method, path, config));
  } catch (err) {
    if (!(err instanceof HttpError)) throw err;
    status = err.status;
    data = { detail: err.message };
  }

  const response: AxiosResponse = {
    data,
    status,
    statusText: String(status),
    headers: new AxiosHeaders(headers),
    config,
    request: {},
  };
  if (status >= 400) {
    throw new AxiosError(`Request failed with status code ${status}`, status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST, config, {}, response);
  }
  return response;
}
