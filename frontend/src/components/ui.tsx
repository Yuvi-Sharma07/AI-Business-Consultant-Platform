import React from "react";

/* Shared building blocks for the editorial look. Keeping them here keeps every
   page on the same spacing, type and colour rules. */

export const PageHeader: React.FC<{
  eyebrow?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, description, actions }) => (
  <header className="flex flex-col gap-4 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
    <div className="max-w-3xl">
      {eyebrow && <p className="mb-2 text-sm text-ink-3">{eyebrow}</p>}
      <h1 className="font-serif text-4xl font-normal leading-tight tracking-[-0.01em] text-ink">{title}</h1>
      {description && <p className="mt-2 text-[15px] leading-6 text-ink-2">{description}</p>}
    </div>
    {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
  </header>
);

export const Page: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <main className={`min-h-screen lg:pl-64 ${className}`}>
    <div className="mx-auto flex max-w-[1360px] flex-col gap-8 px-6 py-8 lg:px-8">{children}</div>
  </main>
);

export const Card: React.FC<{ children: React.ReactNode; className?: string; as?: "section" | "div" }> = ({
  children,
  className = "",
  as = "section",
}) => {
  const Tag = as;
  return <Tag className={`rounded-xl border border-line bg-card p-6 ${className}`}>{children}</Tag>;
};

export const CardTitle: React.FC<{ children: React.ReactNode; aside?: React.ReactNode }> = ({ children, aside }) => (
  <div className="mb-4 flex items-baseline justify-between gap-4">
    <h2 className="text-[15px] font-medium text-ink">{children}</h2>
    {aside && <div className="text-sm text-ink-3">{aside}</div>}
  </div>
);

/** The product's signature: every chart carries a numbered caption, as in a printed report. */
export const FigureCaption: React.FC<{ n: number; children: React.ReactNode }> = ({ n, children }) => (
  <figcaption className="mt-4 border-t border-line pt-3 text-sm text-ink-3">
    <span className="font-medium text-ink">Fig. {n}</span>
    <span className="mx-2" aria-hidden="true">·</span>
    {children}
  </figcaption>
);

export const EmptyState: React.FC<{ icon: React.ElementType; title: string; children: React.ReactNode }> = ({
  icon: Icon,
  title,
  children,
}) => (
  <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed border-line-strong px-6 py-12 text-center">
    <Icon className="mb-4 h-6 w-6 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
    <h2 className="font-serif text-2xl text-ink">{title}</h2>
    <p className="mt-2 max-w-sm text-sm leading-6 text-ink-2">{children}</p>
  </div>
);

export const Notice: React.FC<{ tone?: "error" | "info" | "success"; children: React.ReactNode }> = ({
  tone = "info",
  children,
}) => {
  const tones = {
    error: "border-negative/25 bg-negative/5 text-negative",
    info: "border-line bg-raised/60 text-ink-2",
    success: "border-positive/25 bg-positive/5 text-positive",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm leading-6 ${tones[tone]}`}>
      {children}
    </div>
  );
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors duration-150 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const buttonClass = {
  primary: `${base} h-10 bg-ink px-4 text-paper hover:bg-ink/85`,
  secondary: `${base} h-10 border border-line-strong bg-card px-4 text-ink hover:bg-raised`,
  small: `${base} h-8 border border-line-strong bg-card px-3 text-ink hover:bg-raised`,
  quiet: `${base} h-8 px-2 text-ink-2 hover:bg-raised hover:text-ink`,
};

export const fieldClass =
  "h-10 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-ink placeholder:text-ink-3 transition-colors duration-150 ease-out focus:border-accent focus:outline-none";

export const labelClass = "mb-2 block text-sm font-medium text-ink-2";

/* Chart styling shared by every Recharts chart */
export const chart = {
  accent: "#24408e",
  ink: "#1f1b16",
  neutral: "#bfb5a6",
  grid: "rgba(31, 27, 22, 0.08)",
  tick: { fill: "#736a5e", fontSize: 12, fontFamily: "Instrument Sans" },
  tooltip: {
    contentStyle: {
      background: "#fdfbf7",
      border: "1px solid rgba(31, 27, 22, 0.14)",
      borderRadius: 8,
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.06)",
      fontFamily: "Instrument Sans",
      fontSize: 13,
      color: "#1f1b16",
    },
    labelStyle: { color: "#5e554a", marginBottom: 4 },
    cursor: { stroke: "rgba(31, 27, 22, 0.14)" },
  },
};

const money0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** One money format across the app: whole dollars. */
export const formatMoney = (v: number) => money0.format(v);
export const formatCompact = (v: number) => compact.format(v);
export const formatPercent = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}%`;

/** "order_date" → "Order date" */
export const humanize = (col: string) => {
  const s = String(col).replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** "2024-03" → "Mar 2024" */
export const formatPeriod = (p: string) => {
  const [y, m] = String(p).split("-").map(Number);
  if (!y || !m) return String(p);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" });
};
/** "2024-03" → "Mar ’24" for axis ticks */
export const formatTick = (p: string) => {
  const [y, m] = String(p).split("-").map(Number);
  if (!y || !m) return String(p);
  return `${new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short" })} ’${String(y).slice(2)}`;
};
