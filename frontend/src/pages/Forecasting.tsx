import React, { useState, useEffect } from "react";
import { analyticsAPI } from "../services/api";
import { Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, ComposedChart } from "recharts";
import { Database, TrendingUp } from "lucide-react";
import {
  Page,
  PageHeader,
  Card,
  CardTitle,
  FigureCaption,
  EmptyState,
  Notice,
  buttonClass,
  fieldClass,
  labelClass,
  chart,
  formatCompact,
  formatPeriod,
  formatTick,
  humanize,
} from "../components/ui";

interface ForecastingProps {
  selectedDataset: { id: number; name: string; schema_definition?: any } | null;
}

const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });

export const Forecasting: React.FC<ForecastingProps> = ({ selectedDataset }) => {
  const [targetCol, setTargetCol] = useState("");
  const [dateCol, setDateCol] = useState("");
  const [periods, setPeriods] = useState(12);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forecastData, setForecastData] = useState<any | null>(null);

  const numericColumns = selectedDataset?.schema_definition
    ? Object.entries(selectedDataset.schema_definition)
        .filter(([_, t]) => t === "FLOAT" || t === "INTEGER")
        .map(([c]) => c)
    : [];

  const dateColumns = selectedDataset?.schema_definition
    ? Object.entries(selectedDataset.schema_definition)
        .filter(([_, t]) => t === "TIMESTAMP" || t === "VARCHAR(255)")
        .map(([c]) => c)
    : [];

  // Default selections
  useEffect(() => {
    if (numericColumns.length > 0) setTargetCol(numericColumns[0]);
    if (dateColumns.length > 0) setDateCol(dateColumns[0]);
  }, [selectedDataset]);

  const handleForecast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDataset || !targetCol || !dateCol) return;
    setLoading(true);
    setError(null);

    try {
      const data = await analyticsAPI.forecast(selectedDataset.id, targetCol, dateCol, periods);
      setForecastData({ ...data, target: targetCol, periods });
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "The forecast could not run. Check that the date column holds dates in order");
    } finally {
      setLoading(false);
    }
  };

  if (!selectedDataset) {
    return (
      <Page>
        <PageHeader title="Forecast" />
        <EmptyState icon={Database} title="No dataset selected">
          Choose a dataset in the sidebar to forecast one of its metrics
        </EmptyState>
      </Page>
    );
  }

  // Shade only between the lower and upper bounds, and join the forecast line to the last actual month
  const points: any[] = forecastData?.forecasts ?? [];
  const lastActual = points.filter((p) => p.historical !== null).length - 1;
  const chartData = points.map((p, i) => ({
    date: p.date,
    actual: p.historical,
    forecast: i === lastActual ? p.historical : p.forecast,
    range: p.lower_bound !== null && p.upper_bound !== null ? [p.lower_bound, p.upper_bound] : undefined,
  }));
  const metrics = forecastData?.metrics;

  return (
    <Page>
      <PageHeader
        eyebrow={selectedDataset.name}
        title="Forecast"
        description="Projects a metric month by month from its trend and seasonality, with a 95% range"
      />

      <Card>
        <form onSubmit={handleForecast} className="grid grid-cols-1 items-end gap-4 md:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
          <div>
            <label htmlFor="fc-metric" className={labelClass}>Metric</label>
            <select id="fc-metric" value={targetCol} onChange={(e) => setTargetCol(e.target.value)} className={`${fieldClass} cursor-pointer`}>
              <option value="">Choose a metric</option>
              {numericColumns.map((col) => (
                <option key={col} value={col}>{col}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="fc-date" className={labelClass}>Date column</label>
            <select id="fc-date" value={dateCol} onChange={(e) => setDateCol(e.target.value)} className={`${fieldClass} cursor-pointer`}>
              <option value="">Choose a date column</option>
              {dateColumns.map((col) => (
                <option key={col} value={col}>{col}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="fc-periods" className={labelClass}>Months ahead</label>
            <select id="fc-periods" value={periods} onChange={(e) => setPeriods(Number(e.target.value))} className={`${fieldClass} cursor-pointer`}>
              <option value={3}>3 months</option>
              <option value={6}>6 months</option>
              <option value={12}>12 months</option>
              <option value={24}>24 months</option>
            </select>
          </div>
          <button type="submit" disabled={loading || !targetCol || !dateCol} className={buttonClass.primary}>
            {loading ? "Fitting model" : "Run forecast"}
          </button>
        </form>
      </Card>

      {error && <Notice tone="error">{error}</Notice>}

      {forecastData ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card>
            <figure>
              <CardTitle
                aside={
                  <span className="flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-2"><span className="h-0.5 w-4 rounded-full bg-ink" aria-hidden="true" />Actual</span>
                    <span className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-accent" aria-hidden="true" />Forecast</span>
                    <span className="flex items-center gap-2"><span className="h-3 w-4 rounded-sm bg-accent/15" aria-hidden="true" />95% range</span>
                  </span>
                }
              >
                {humanize(forecastData.target)} by month
              </CardTitle>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke={chart.grid} />
                    <XAxis dataKey="date" tickFormatter={formatTick} tick={chart.tick} tickLine={false} axisLine={{ stroke: chart.grid }} minTickGap={24} />
                    <YAxis tickFormatter={(v) => formatCompact(Number(v))} tick={chart.tick} tickLine={false} axisLine={false} width={48} />
                    <Tooltip
                      {...chart.tooltip}
                      labelFormatter={(l) => formatPeriod(String(l))}
                      formatter={(v: any) => (Array.isArray(v) ? `${fmt(v[0])} – ${fmt(v[1])}` : fmt(Number(v)))}
                    />
                    <Area isAnimationActive={false} type="monotone" dataKey="range" name="95% range" stroke="none" fill={chart.accent} fillOpacity={0.12} />
                    <Line isAnimationActive={false} type="monotone" dataKey="actual" name="Actual" stroke={chart.ink} strokeWidth={1.5} dot={false} connectNulls={false} />
                    <Line isAnimationActive={false} type="monotone" dataKey="forecast" name="Forecast" stroke={chart.accent} strokeWidth={2} strokeDasharray="5 4" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <FigureCaption n={1}>
                {humanize(forecastData.target)}: monthly actuals and a {forecastData.periods}-month forecast with its 95% range
              </FigureCaption>
            </figure>
          </Card>

          <div className="flex flex-col gap-4">
            <Card>
              <CardTitle>Model fit</CardTitle>
              <dl className="flex flex-col text-sm">
                <Row label="Average error (MAE)" value={fmt(metrics.mae)} />
                <Row label="Root mean squared error" value={fmt(metrics.rmse)} />
                <Row
                  label="Trend per month"
                  value={`${metrics.slope >= 0 ? "+" : "−"}${fmt(Math.abs(metrics.slope))}`}
                  tone={metrics.slope >= 0 ? "text-positive" : "text-negative"}
                />
                <Row label="Forecast monthly average" value={fmt(metrics.projected_mean)} />
                <Row label="Past monthly average" value={fmt(metrics.historical_mean)} />
              </dl>
            </Card>

            <Card>
              <CardTitle>Notes</CardTitle>
              <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm leading-6 text-ink-2 marker:text-ink-3">
                {forecastData.insights.map((ins: string, idx: number) => (
                  <li key={idx}>{ins}</li>
                ))}
              </ol>
            </Card>
          </div>
        </div>
      ) : (
        <EmptyState icon={TrendingUp} title="No forecast yet">
          Pick a metric and how far ahead to look, then run the forecast
        </EmptyState>
      )}
    </Page>
  );
};

const Row: React.FC<{ label: string; value: string; tone?: string }> = ({ label, value, tone = "text-ink" }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
    <dt className="text-ink-2">{label}</dt>
    <dd className={`tabular font-medium ${tone}`}>{value}</dd>
  </div>
);

export default Forecasting;
