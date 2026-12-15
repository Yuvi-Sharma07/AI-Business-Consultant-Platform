import React, { useState, useEffect } from "react";
import { analyticsAPI, reportsAPI } from "../services/api";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Database, Download, FileText } from "lucide-react";
import {
  Page,
  PageHeader,
  Card,
  CardTitle,
  FigureCaption,
  EmptyState,
  Notice,
  buttonClass,
  chart,
  formatMoney,
  formatCompact,
  formatPercent,
  formatPeriod,
  formatTick,
} from "../components/ui";

interface DashboardProps {
  selectedDataset: { id: number; name: string } | null;
}

export const Dashboard: React.FC<DashboardProps> = ({ selectedDataset }) => {
  const [data, setData] = useState<any | null>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  const fetchSummary = async () => {
    if (!selectedDataset) return;
    setLoading(true);
    setError(null);
    try {
      const summary = await analyticsAPI.getSummary(selectedDataset.id);
      setData(summary);
    } catch (err) {
      console.error(err);
      setError("The overview could not be built from this dataset. Check that it has a date and a numeric sales column");
    } finally {
      setLoading(false);
    }
  };

  const fetchReports = async () => {
    try {
      const res = await reportsAPI.list();
      setReports(res.filter((r: any) => r.dataset_id === selectedDataset?.id));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (selectedDataset) {
      fetchSummary();
      fetchReports();
    } else {
      setData(null);
      setReports([]);
    }
  }, [selectedDataset]);

  const handleGenerateReport = async () => {
    if (!selectedDataset) return;
    setGeneratingReport(true);
    try {
      await reportsAPI.generate(selectedDataset.id);
      fetchReports();
    } catch (err) {
      console.error(err);
      const detail = (err as any)?.response?.data?.detail ?? (err as Error)?.message;
      alert(`The brief could not be generated.${detail ? `\n\n${detail}` : ""}`);
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleDownload = async (reportId: number, type: "pdf" | "pptx") => {
    const key = `${reportId}-${type}`;
    setDownloading(key);
    try {
      await reportsAPI.download(reportId, type);
    } catch (err) {
      console.error(err);
      alert(`The ${type.toUpperCase()} file could not be downloaded.`);
    } finally {
      setDownloading(null);
    }
  };

  if (!selectedDataset) {
    return (
      <Page>
        <PageHeader title="Overview" />
        <EmptyState icon={Database} title="No dataset selected">
          Choose a dataset in the sidebar, or upload a CSV on the Data page
        </EmptyState>
      </Page>
    );
  }

  const trend: any[] = data?.monthly_trend ?? [];
  const range = trend.length ? `${formatPeriod(trend[0].period)} – ${formatPeriod(trend[trend.length - 1].period)}` : "";
  const hasProfit = trend[0]?.profit !== undefined;
  const lastMonth = trend[trend.length - 1];
  const prevMonth = trend[trend.length - 2];

  const regions: any[] = data?.region_performance ?? [];
  const regionMax = Math.max(...regions.map((r) => r.revenue), 1);
  const products: any[] = data?.top_products ?? [];
  const productTotal = products.reduce((sum, p) => sum + p.revenue, 0) || 1;

  return (
    <Page>
      <PageHeader
        eyebrow={selectedDataset.name}
        title="Overview"
        description={range ? `Revenue, profit, regions and products, ${range}` : "Revenue, profit, regions and products"}
        actions={
          <button type="button" onClick={handleGenerateReport} disabled={generatingReport || loading} className={buttonClass.primary}>
            <FileText className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            {generatingReport ? "Generating brief" : "Generate brief"}
          </button>
        }
      />

      {loading ? (
        <p className="py-24 text-center text-sm text-ink-3">Loading overview</p>
      ) : error ? (
        <Notice tone="error">{error}</Notice>
      ) : data ? (
        <>
          {/* Key figures */}
          <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Revenue" value={formatMoney(data.kpis.total_revenue)} note={range} />
            <Kpi label="Profit" value={formatMoney(data.kpis.total_profit)} note={range} />
            <Kpi label="Profit margin" value={`${data.kpis.profit_margin.toFixed(1)}%`} note="Profit as a share of revenue" />
            {lastMonth && prevMonth ? (
              <Kpi
                label={`Revenue, ${formatPeriod(lastMonth.period)}`}
                value={formatMoney(lastMonth.revenue)}
                change={data.kpis.growth_rate}
                note={`vs ${formatPeriod(prevMonth.period)}`}
              />
            ) : (
              <Kpi label="Month on month" value={formatPercent(data.kpis.growth_rate, 2)} note="Latest month vs the one before" />
            )}
          </section>

          {/* Main chart */}
          <Card>
            <figure>
              <CardTitle
                aside={
                  <span className="flex items-center gap-4">
                    <LegendKey color={chart.accent} label="Revenue" />
                    {hasProfit && <LegendKey color={chart.ink} label="Profit" />}
                  </span>
                }
              >
                Revenue and profit by month
              </CardTitle>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke={chart.grid} />
                    <XAxis dataKey="period" tickFormatter={formatTick} tick={chart.tick} tickLine={false} axisLine={{ stroke: chart.grid }} interval="preserveStartEnd" minTickGap={24} />
                    <YAxis tickFormatter={(v) => `$${formatCompact(Number(v))}`} tick={chart.tick} tickLine={false} axisLine={false} width={56} />
                    <Tooltip {...chart.tooltip} formatter={(v) => formatMoney(Number(v))} labelFormatter={(l) => formatPeriod(String(l))} />
                    <Line isAnimationActive={false} type="monotone" dataKey="revenue" name="Revenue" stroke={chart.accent} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    {hasProfit && <Line isAnimationActive={false} type="monotone" dataKey="profit" name="Profit" stroke={chart.ink} strokeWidth={1.5} dot={false} activeDot={{ r: 3 }} />}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <FigureCaption n={1}>Monthly revenue and profit, {range}</FigureCaption>
            </figure>
          </Card>

          {/* Regions and products */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <Card>
              <figure>
                <CardTitle>Revenue by region</CardTitle>
                {regions.length === 0 ? (
                  <p className="text-sm text-ink-3">This dataset has no region column</p>
                ) : (
                  <ol className="flex flex-col gap-4">
                    {regions.map((r, i) => (
                      <li key={r.region}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-4 text-sm">
                          <span className="text-ink">{r.region}</span>
                          <span className="tabular text-ink-2">{formatMoney(r.revenue)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-raised">
                          <div className="h-1.5 rounded-full" style={{ width: `${(r.revenue / regionMax) * 100}%`, background: i === 0 ? chart.accent : chart.neutral }} />
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                <FigureCaption n={2}>Total revenue by region, highest first</FigureCaption>
              </figure>
            </Card>

            <Card>
              <CardTitle aside="Top 5 by revenue">Products</CardTitle>
              {products.length === 0 ? (
                <p className="text-sm text-ink-3">This dataset has no product column</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-ink-3">
                        <th scope="col" className="pb-2 font-normal">Product</th>
                        <th scope="col" className="pb-2 text-right font-normal">Revenue</th>
                        <th scope="col" className="pb-2 pl-6 font-normal">Share of top 5</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((p) => {
                        const share = (p.revenue / productTotal) * 100;
                        return (
                          <tr key={p.name} className="border-b border-line last:border-0">
                            <th scope="row" className="py-3 text-left font-normal text-ink">{p.name}</th>
                            <td className="tabular py-3 text-right text-ink">{formatMoney(p.revenue)}</td>
                            <td className="py-3 pl-6">
                              <div className="flex items-center gap-3">
                                <div className="h-1.5 w-20 rounded-full bg-raised">
                                  <div className="h-1.5 rounded-full bg-[#bfb5a6]" style={{ width: `${share}%` }} />
                                </div>
                                <span className="tabular text-ink-2">{share.toFixed(1)}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          {/* Briefs */}
          <Card>
            <CardTitle aside="PDF report and slide deck">Briefs</CardTitle>
            {reports.length === 0 ? (
              <p className="text-sm text-ink-2">No briefs yet. Generate one to get a PDF report and a slide deck for this dataset</p>
            ) : (
              <ul className="flex flex-col">
                {reports.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-3 first:pt-0 last:border-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
                      <div>
                        <p className="text-sm text-ink">{r.title}</p>
                        <p className="text-xs text-ink-3">{new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownload(r.id, "pdf")}
                        disabled={downloading === `${r.id}-pdf`}
                        className={buttonClass.small}
                        title="Download PDF Document"
                        aria-label="Download PDF report"
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(r.id, "pptx")}
                        disabled={downloading === `${r.id}-pptx`}
                        className={buttonClass.small}
                        title="Download PowerPoint Presentation"
                        aria-label="Download PowerPoint slide deck"
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        PPTX
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : null}
    </Page>
  );
};

const Kpi: React.FC<{ label: string; value: string; note?: string; change?: number }> = ({ label, value, note, change }) => (
  <div className="rounded-xl border border-line bg-card px-5 py-5">
    <p className="text-sm text-ink-2">{label}</p>
    <p className="tabular mt-3 font-serif text-[32px] leading-none text-ink">{value}</p>
    <p className="mt-3 text-sm text-ink-3">
      {change !== undefined && (
        <span className={`tabular mr-1.5 font-medium ${change >= 0 ? "text-positive" : "text-negative"}`}>{formatPercent(change)}</span>
      )}
      {note}
    </p>
  </div>
);

const LegendKey: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span className="flex items-center gap-2">
    <span className="h-0.5 w-4 rounded-full" style={{ background: color }} aria-hidden="true" />
    {label}
  </span>
);

export default Dashboard;
