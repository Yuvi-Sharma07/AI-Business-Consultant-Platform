import React, { useState, useEffect } from "react";
import { analyticsAPI, reportsAPI } from "../services/api";
import { 
  LineChart as ReChartsLine, 
  BarChart as ReChartsBar, 
  PieChart as ReChartsPie,
  Line, 
  Bar, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from "recharts";
import { 
  TrendingUp, 
  DollarSign, 
  Percent, 
  BarChart, 
  FileText, 
  Sparkles,
  Download,
  AlertTriangle
} from "lucide-react";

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
      setError("Failed to compile summary. Check dataset values format.");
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
      alert(`Error compiling briefing PDF/PPTX.${detail ? `\n\n${detail}` : ""}`);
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
      alert(`Could not download the ${type.toUpperCase()} file.`);
    } finally {
      setDownloading(null);
    }
  };

  // Recharts color palette
  const COLORS = ["#6366f1", "#a78bfa", "#f43f5e", "#10b981", "#f59e0b"];

  if (!selectedDataset) {
    return (
      <div className="pl-64 p-8 min-h-screen flex flex-col items-center justify-center bg-slate-950/20 text-center">
        <AlertTriangle className="w-12 h-12 text-indigo-500 mb-3" />
        <h1 className="text-xl font-bold text-slate-200">No Active Analytical Dataset</h1>
        <p className="text-slate-500 text-xs mt-1 max-w-sm">Use the dropdown in the sidebar to activate an imported SQL table, or load a new CSV in the Upload tab.</p>
      </div>
    );
  }

  return (
    <div className="pl-64 p-8 min-h-screen bg-slate-950/20 text-slate-100 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Executive BI Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">
            Analyzing active table: <span className="text-indigo-400 font-mono font-bold">{selectedDataset.name}</span>
          </p>
        </div>

        <button
          onClick={handleGenerateReport}
          disabled={generatingReport || loading}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider glow-indigo transition-all disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          <span>{generatingReport ? "Compiling Briefings..." : "Generate PDF / PPTX Pack"}</span>
        </button>
      </div>

      {loading ? (
        <div className="h-96 flex items-center justify-center text-slate-400 text-sm">
          <span>Compiling business metrics aggregates...</span>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-950/20 border border-rose-900 rounded-xl text-rose-400 text-sm text-center">
          {error}
        </div>
      ) : data ? (
        <>
          {/* KPI Counters Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* KPI 1 */}
            <div className="glass-card border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Total Sales Revenue</span>
                <p className="text-2xl font-extrabold text-white">${data.kpis.total_revenue.toLocaleString(undefined, {maximumFractionDigits: 2})}</p>
              </div>
              <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-550/20 rounded-xl flex items-center justify-center text-indigo-400">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>

            {/* KPI 2 */}
            <div className="glass-card border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Operating profit</span>
                <p className="text-2xl font-extrabold text-white">${data.kpis.total_profit.toLocaleString(undefined, {maximumFractionDigits: 2})}</p>
              </div>
              <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-555/20 rounded-xl flex items-center justify-center text-emerald-400">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>

            {/* KPI 3 */}
            <div className="glass-card border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Profit margin</span>
                <p className="text-2xl font-extrabold text-white">{data.kpis.profit_margin.toFixed(1)}%</p>
              </div>
              <div className="w-12 h-12 bg-violet-500/10 border border-violet-555/20 rounded-xl flex items-center justify-center text-violet-400">
                <Percent className="w-5 h-5" />
              </div>
            </div>

            {/* KPI 4 */}
            <div className="glass-card border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Recent Period Growth</span>
                <p className={`text-2xl font-extrabold ${data.kpis.growth_rate >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {data.kpis.growth_rate >= 0 ? "+" : ""}{data.kpis.growth_rate.toFixed(2)}%
                </p>
              </div>
              <div className="w-12 h-12 bg-amber-500/10 border border-amber-555/20 rounded-xl flex items-center justify-center text-amber-400">
                <BarChart className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Charts Row 1: Monthly Trend Line Chart */}
          <div className="grid grid-cols-1 gap-6">
            <div className="glass-card border border-slate-800 rounded-2xl p-6">
              <h2 className="text-md font-bold text-white mb-6">Financial Performance Timeline</h2>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ReChartsLine data={data.monthly_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                    <Legend />
                    <Line type="monotone" dataKey="revenue" name="Gross Revenue" stroke="#6366f1" strokeWidth={2.5} activeDot={{ r: 6 }} />
                    {data.monthly_trend?.[0]?.profit !== undefined && (
                      <Line type="monotone" dataKey="profit" name="Net Profit" stroke="#10b981" strokeWidth={2} />
                    )}
                  </ReChartsLine>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2: Regional performance & Top products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Regional Bar Chart */}
            <div className="glass-card border border-slate-800 rounded-2xl p-6">
              <h2 className="text-md font-bold text-white mb-6">Regional Sales Distribution</h2>
              <div className="h-80">
                {data.region_performance?.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-500 text-xs italic">No regional metrics detected in dataset.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ReChartsBar data={data.region_performance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="region" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                      <Bar dataKey="revenue" name="Revenue Contribution" fill="#818cf8" radius={[4, 4, 0, 0]} />
                    </ReChartsBar>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Top Products Pie Chart */}
            <div className="glass-card border border-slate-800 rounded-2xl p-6">
              <h2 className="text-md font-bold text-white mb-6">Top Product Share</h2>
              <div className="h-80">
                {data.top_products?.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-500 text-xs italic">No categorical product values mapped.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ReChartsPie>
                      <Pie
                        data={data.top_products}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="revenue"
                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      >
                        {data.top_products.map((_: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                      <Legend verticalAlign="bottom" height={36} />
                    </ReChartsPie>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Generated Reports List Widget */}
          <div className="glass-card border border-slate-800 rounded-2xl p-6">
            <h2 className="text-md font-bold text-white mb-4">Exported Slide Briefs & Executive PDFs</h2>
            {reports.length === 0 ? (
              <p className="text-slate-500 text-xs italic">No briefs compiled yet for this table. Click 'Generate PDF / PPTX Pack' above to export reports.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reports.map((r) => (
                  <div key={r.id} className="flex items-center justify-between p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
                    <div className="flex items-center gap-3">
                      <FileText className="w-8 h-8 text-indigo-400" />
                      <div>
                        <p className="text-xs font-bold text-slate-200">{r.title}</p>
                        <span className="text-[10px] text-slate-400">Created: {new Date(r.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownload(r.id, "pdf")}
                        disabled={downloading === `${r.id}-pdf`}
                        className="p-2 bg-slate-900 border border-slate-800 hover:border-indigo-500 text-indigo-400 rounded-lg hover:text-indigo-300 transition duration-200 disabled:opacity-50 disabled:cursor-wait"
                        title="Download PDF Document"
                        aria-label="Download PDF Document"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(r.id, "pptx")}
                        disabled={downloading === `${r.id}-pptx`}
                        className="p-2 bg-slate-900 border border-slate-800 hover:border-violet-500 text-violet-400 rounded-lg hover:text-violet-300 transition duration-200 disabled:opacity-50 disabled:cursor-wait"
                        title="Download PowerPoint Presentation"
                        aria-label="Download PowerPoint Presentation"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
export default Dashboard;
