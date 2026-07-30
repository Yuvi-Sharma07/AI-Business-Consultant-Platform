import React, { useState, useEffect } from "react";
import { analyticsAPI } from "../services/api";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Area,
  ComposedChart
} from "recharts";
import { 
  LineChart as LineIcon, 
  TrendingUp, 
  Activity, 
  Calendar,
  AlertTriangle,
  Lightbulb
} from "lucide-react";

interface ForecastingProps {
  selectedDataset: { id: number; name: string; schema_definition?: any } | null;
}

export const Forecasting: React.FC<ForecastingProps> = ({ selectedDataset }) => {
  const [targetCol, setTargetCol] = useState("");
  const [dateCol, setDateCol] = useState("");
  const [periods, setPeriods] = useState(12);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forecastData, setForecastData] = useState<any | null>(null);

  // Extract columns based on schema definition
  const columns = selectedDataset?.schema_definition 
    ? Object.keys(selectedDataset.schema_definition) 
    : [];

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
      setForecastData(data);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "Forecasting failed. Verify chronological order of dates.");
    } finally {
      setLoading(false);
    }
  };

  if (!selectedDataset) {
    return (
      <div className="pl-64 p-8 min-h-screen flex flex-col items-center justify-center bg-slate-950/20 text-center">
        <AlertTriangle className="w-12 h-12 text-indigo-500 mb-3" />
        <h1 className="text-xl font-bold text-slate-200">No Active Analytical Dataset</h1>
        <p className="text-slate-500 text-xs mt-1 max-w-sm">Please activate a dataset using the select dropdown in the sidebar to run predictive trend models.</p>
      </div>
    );
  }

  return (
    <div className="pl-64 p-8 min-h-screen bg-slate-950/20 text-slate-100 space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <LineIcon className="w-8 h-8 text-indigo-400" />
          <span>Predictive Trend Forecasting</span>
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Simulate future growth paths using a linear-seasonality statistical modeling engine. Active table: <span className="text-indigo-400 font-bold">{selectedDataset.name}</span>
        </p>
      </div>

      {/* Model Parameters Form */}
      <div className="glass-card border border-slate-800 rounded-2xl p-6">
        <form onSubmit={handleForecast} className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
          <div>
            <label className="text-xs font-bold text-slate-400 block mb-2 tracking-wide uppercase">Target KPI Metric</label>
            <select
              value={targetCol}
              onChange={(e) => setTargetCol(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl py-2.5 px-3 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value="">-- Choose Metric --</option>
              {numericColumns.map((col) => (
                <option key={col} value={col}>{col}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400 block mb-2 tracking-wide uppercase">Timeline Column</label>
            <select
              value={dateCol}
              onChange={(e) => setDateCol(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl py-2.5 px-3 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value="">-- Choose Date --</option>
              {dateColumns.map((col) => (
                <option key={col} value={col}>{col}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400 block mb-2 tracking-wide uppercase">Forecast Periods (Months)</label>
            <select
              value={periods}
              onChange={(e) => setPeriods(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl py-2.5 px-3 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value={3}>3 Periods</option>
              <option value={6}>6 Periods</option>
              <option value={12}>12 Periods</option>
              <option value={24}>24 Periods</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || !targetCol || !dateCol}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider glow-indigo transition disabled:opacity-50"
          >
            {loading ? "Calculating Models..." : "Fit & Run Forecast"}
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 bg-rose-950/20 border border-rose-900 text-rose-400 text-xs rounded-xl">
          {error}
        </div>
      )}

      {forecastData ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Chart View */}
          <div className="lg:col-span-2 glass-card border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-md font-bold text-white">Target Prediction Intervals</h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecastData.forecasts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                  <Legend />
                  {/* Confidence Interval Shaded Area */}
                  <Area type="monotone" dataKey="lower_bound" stroke="none" fill="rgba(99, 102, 241, 0.08)" />
                  <Area type="monotone" dataKey="upper_bound" stroke="none" fill="rgba(99, 102, 241, 0.08)" name="95% Confidence Bounds" />
                  {/* Historical Values Line */}
                  <Line type="monotone" dataKey="historical" name="Historical Observed" stroke="#818cf8" strokeWidth={2} dot={{ r: 2 }} />
                  {/* Forecast Line */}
                  <Line type="monotone" dataKey="forecast" name="Model Projected" stroke="#a78bfa" strokeDasharray="5 5" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Model Statistics & Insights */}
          <div className="lg:col-span-1 space-y-6">
            {/* Metric Details */}
            <div className="glass-card border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-md font-bold text-white flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-indigo-400" />
                <span>Forecasting Diagnostics</span>
              </h2>

              <div className="space-y-3">
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs text-slate-400">Mean Absolute Error (MAE)</span>
                  <span className="text-xs font-bold text-white font-mono">{forecastData.metrics.mae.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs text-slate-400">Root Mean Squared Error (RMSE)</span>
                  <span className="text-xs font-bold text-white font-mono">{forecastData.metrics.rmse.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs text-slate-400">Trend Growth Slope</span>
                  <span className={`text-xs font-bold font-mono ${forecastData.metrics.slope >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {forecastData.metrics.slope >= 0 ? "Upward" : "Downward"} ({forecastData.metrics.slope.toFixed(2)}/mo)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-400">Projected Mean Value</span>
                  <span className="text-xs font-bold text-white font-mono">{forecastData.metrics.projected_mean.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Model Insights Callouts */}
            <div className="glass-card border border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-md font-bold text-white flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-amber-400" />
                <span>AI Projection Insights</span>
              </h2>
              <div className="space-y-3">
                {forecastData.insights.map((ins: string, idx: number) => (
                  <div key={idx} className="p-3 bg-slate-900 border border-slate-850 rounded-xl text-xs text-slate-350 leading-relaxed">
                    {ins}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-80 flex flex-col items-center justify-center glass-card border border-slate-800 rounded-2xl p-6 text-center">
          <Calendar className="w-12 h-12 text-slate-700 mb-3" />
          <h3 className="text-md font-bold text-slate-300 font-medium">Model Ready</h3>
          <p className="text-slate-500 text-xs max-w-sm mt-1">Configure target variable fields and timeline criteria above to compile predictive models.</p>
        </div>
      )}
    </div>
  );
};
export default Forecasting;
