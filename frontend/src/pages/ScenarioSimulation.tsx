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
  ResponsiveContainer 
} from "recharts";
import { 
  Sliders, 
  TrendingUp, 
  Info,
  Lightbulb,
  AlertTriangle,
  RefreshCcw,
  Sparkles
} from "lucide-react";

interface ScenarioSimulationProps {
  selectedDataset: { id: number; name: string; schema_definition?: any } | null;
}

export const ScenarioSimulation: React.FC<ScenarioSimulationProps> = ({ selectedDataset }) => {
  const [targetCol, setTargetCol] = useState("");
  const [dateCol, setDateCol] = useState("");
  const [priceChange, setPriceChange] = useState(0); // slider -30% to +30%
  const [marketingChange, setMarketingChange] = useState(0); // slider -50% to +100%
  const [discountChange, setDiscountChange] = useState(0); // slider 0% to +20%
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simulationResult, setSimulationResult] = useState<any | null>(null);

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

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDataset || !targetCol || !dateCol) return;
    setLoading(true);
    setError(null);

    const modifiers = {
      price: priceChange,
      marketing: marketingChange,
      discount: discountChange
    };

    try {
      const data = await analyticsAPI.simulate(selectedDataset.id, targetCol, dateCol, modifiers);
      setSimulationResult(data);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "Simulation calculation error.");
    } finally {
      setLoading(false);
    }
  };

  const resetSliders = () => {
    setPriceChange(0);
    setMarketingChange(0);
    setDiscountChange(0);
    setSimulationResult(null);
  };

  if (!selectedDataset) {
    return (
      <div className="pl-64 p-8 min-h-screen flex flex-col items-center justify-center bg-slate-950/20 text-center">
        <AlertTriangle className="w-12 h-12 text-indigo-500 mb-3" />
        <h1 className="text-xl font-bold text-slate-200">No Active Analytical Dataset</h1>
        <p className="text-slate-500 text-xs mt-1 max-w-sm">Please select an active dataset using the select dropdown in the sidebar to configure simulations.</p>
      </div>
    );
  }

  // Restructure simulation series for dual lines chart plotting
  const chartData = simulationResult 
    ? simulationResult.original_series.map((orig: any, idx: number) => {
        const sim = simulationResult.simulated_series[idx];
        return {
          date: orig.date,
          original: orig.value,
          simulated: sim ? sim.value : orig.value
        };
      })
    : [];

  return (
    <div className="pl-64 p-8 min-h-screen bg-slate-950/20 text-slate-100 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <Sliders className="w-8 h-8 text-indigo-400" />
          <span>What-If Scenario Simulator</span>
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Adjust price elasticity curves or advertising investments and forecast net shifts in target parameters. Active table: <span className="text-indigo-400 font-bold">{selectedDataset.name}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Form: Sliders & Settings */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-card border border-slate-800 rounded-2xl p-6">
            <h2 className="text-md font-bold text-white mb-6 flex items-center justify-between">
              <span>Simulation Controls</span>
              <button 
                onClick={resetSliders} 
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition"
                type="button"
              >
                <RefreshCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </h2>

            <form onSubmit={handleSimulate} className="space-y-6">
              {/* Target column config */}
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-2 tracking-wide uppercase">Simulated Metric Target</label>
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

              {/* Slider 1: Price Change */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-slate-400 uppercase">Unit Price Modifier</span>
                  <span className={`font-mono font-bold ${priceChange > 0 ? "text-emerald-400" : priceChange < 0 ? "text-rose-400" : "text-slate-400"}`}>
                    {priceChange >= 0 ? "+" : ""}{priceChange}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  value={priceChange}
                  onChange={(e) => setPriceChange(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-850 rounded-lg appearance-none cursor-pointer accent-indigo-550"
                />
              </div>

              {/* Slider 2: Marketing Change */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-slate-400 uppercase">Marketing Ad Spend</span>
                  <span className={`font-mono font-bold ${marketingChange > 0 ? "text-emerald-400" : marketingChange < 0 ? "text-rose-400" : "text-slate-400"}`}>
                    {marketingChange >= 0 ? "+" : ""}{marketingChange}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={100}
                  value={marketingChange}
                  onChange={(e) => setMarketingChange(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-850 rounded-lg appearance-none cursor-pointer accent-indigo-550"
                />
              </div>

              {/* Slider 3: Discount Change */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-slate-400 uppercase">Campaign Discount Rate</span>
                  <span className={`font-mono font-bold ${discountChange > 0 ? "text-emerald-400" : "text-slate-400"}`}>
                    +{discountChange}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={discountChange}
                  onChange={(e) => setDiscountChange(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-850 rounded-lg appearance-none cursor-pointer accent-indigo-550"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !targetCol || !dateCol}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider glow-indigo transition disabled:opacity-50 mt-4"
              >
                {loading ? "Re-calculating elasticities..." : "Run Scenario Simulation"}
              </button>
            </form>
          </div>
        </div>

        {/* Right Form: Results Charts & Summary */}
        <div className="lg:col-span-2 space-y-6">
          {error && (
            <div className="p-4 bg-rose-950/20 border border-rose-900 text-rose-400 text-xs rounded-xl">
              {error}
            </div>
          )}

          {simulationResult ? (
            <div className="space-y-6 animate-fade-in">
              {/* Top Result Card */}
              <div className="glass-card border border-slate-800 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Baseline Aggregates</span>
                  <p className="text-xl font-extrabold text-slate-400">${simulationResult.original_sum.toLocaleString(undefined, {maximumFractionDigits: 2})}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Simulated Projections</span>
                  <p className="text-xl font-extrabold text-white">${simulationResult.simulated_sum.toLocaleString(undefined, {maximumFractionDigits: 2})}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Net Metric Impact</span>
                  <p className={`text-xl font-extrabold flex items-center gap-1.5 ${
                    simulationResult.percentage_change >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}>
                    <span>{simulationResult.percentage_change >= 0 ? "+" : ""}{simulationResult.percentage_change.toFixed(2)}%</span>
                  </p>
                </div>
              </div>

              {/* Chart Comparison */}
              <div className="glass-card border border-slate-800 rounded-2xl p-6">
                <h2 className="text-md font-bold text-white mb-6">Timeline Multiplier Shifts Comparison</h2>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} />
                      <YAxis stroke="#94a3b8" fontSize={10} />
                      <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                      <Legend />
                      <Line type="monotone" dataKey="original" name="Observed Actuals" stroke="#94a3b8" strokeWidth={1.5} dot={{ r: 1.5 }} />
                      <Line type="monotone" dataKey="simulated" name="Simulated Scenario" stroke="#6366f1" strokeWidth={2.5} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Elasticity Insights */}
              <div className="glass-card border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-md font-bold text-white flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-400" />
                  <span>McKinsey Strategic Analysis</span>
                </h2>
                <div className="space-y-2.5">
                  {simulationResult.insights.map((ins: string, idx: number) => (
                    <div key={idx} className="p-3 bg-slate-900 border border-slate-850 rounded-xl text-xs text-slate-350 leading-relaxed">
                      {ins}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[350px] flex flex-col items-center justify-center glass-card border border-slate-800 rounded-2xl p-6 text-center">
              <Sparkles className="w-12 h-12 text-slate-700 mb-3" />
              <h3 className="text-md font-bold text-slate-300 font-medium">Simulation Canvas Empty</h3>
              <p className="text-slate-500 text-xs max-w-sm mt-1">Adjust sliders on the left control panel and execute scenario triggers to calculate model variations.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default ScenarioSimulation;
