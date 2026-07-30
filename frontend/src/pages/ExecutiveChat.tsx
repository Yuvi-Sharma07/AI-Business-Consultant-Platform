import React, { useState } from "react";
import { analyticsAPI } from "../services/api";
import { 
  Send, 
  Bot, 
  User as UserIcon, 
  Terminal, 
  FileSpreadsheet, 
  Lightbulb, 
  BarChart2, 
  TrendingUp, 
  Percent, 
  PieChart as PieIcon,
  LineChart as LineIcon,
  AlertTriangle 
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from "recharts";

interface ExecutiveChatProps {
  selectedDataset: { id: number; name: string } | null;
}

interface ChatMessage {
  sender: "user" | "ai";
  text: string;
  sql?: string;
  results?: any[];
  recommendations?: string[];
  visualizations?: any[];
}

export const ExecutiveChat: React.FC<ExecutiveChatProps> = ({ selectedDataset }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "ai",
      text: "Hello, I am your McKinsey-grade strategic advisor. Ask me anything about your loaded dataset! I will translate your request to SQL, fetch data, and formulate insights.",
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSQL, setShowSQL] = useState<Record<number, boolean>>({});

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedDataset) return;

    const userText = input;
    setInput("");
    setMessages(prev => [...prev, { sender: "user", text: userText }]);
    setLoading(true);

    try {
      const data = await analyticsAPI.queryAI(selectedDataset.id, userText);
      setMessages(prev => [...prev, {
        sender: "ai",
        text: data.explanation,
        sql: data.sql,
        results: data.results,
        recommendations: data.recommendations,
        visualizations: data.suggested_visualizations
      }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        sender: "ai",
        text: "Apologies, I encountered an issue querying the database. Please ensure your query matches the columns inside your schema."
      }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleSQL = (idx: number) => {
    setShowSQL(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const renderMessageChart = (msg: ChatMessage) => {
    if (!msg.results || msg.results.length === 0 || !msg.visualizations || msg.visualizations.length === 0) return null;
    
    const vis = msg.visualizations[0];
    const xKey = vis.x_axis;
    const yKey = vis.y_axis;
    const chartType = vis.chart_type;

    // Format data slightly to prevent rendering crashes
    const chartData = msg.results.map(r => ({
      name: String(r[xKey] || "N/A"),
      value: Number(r[yKey] || 0)
    })).slice(0, 10);

    const COLORS = ["#6366f1", "#a78bfa", "#f43f5e", "#10b981", "#f59e0b"];

    return (
      <div className="mt-4 p-4 bg-slate-950 border border-slate-800 rounded-xl">
        <span className="text-[10px] font-bold text-slate-400 block mb-3 uppercase tracking-wider flex items-center gap-1.5">
          <BarChart2 className="w-3.5 h-3.5 text-indigo-400" />
          <span>Suggested Visual Representation</span>
        </span>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === "line" ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                <YAxis stroke="#94a3b8" fontSize={9} />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                <Line type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={2} name="Metric Value" />
              </LineChart>
            ) : chartType === "pie" ? (
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  outerRadius={65}
                  dataKey="value"
                  label={({ name, percent }) => `${name.substring(0, 10)} (${(percent * 100).toFixed(0)}%)`}
                >
                  {chartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
              </PieChart>
            ) : (
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                <YAxis stroke="#94a3b8" fontSize={9} />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)" }} />
                <Bar dataKey="value" fill="#818cf8" radius={[4, 4, 0, 0]} name="Metric Value" />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  if (!selectedDataset) {
    return (
      <div className="pl-64 p-8 min-h-screen flex flex-col items-center justify-center bg-slate-950/20 text-center">
        <AlertTriangle className="w-12 h-12 text-indigo-500 mb-3" />
        <h1 className="text-xl font-bold text-slate-200">No Active Analytical Dataset</h1>
        <p className="text-slate-500 text-xs mt-1 max-w-sm">Please choose an active dataset using the select dropdown in the sidebar to begin conversation with AI.</p>
      </div>
    );
  }

  return (
    <div className="pl-64 min-h-screen bg-slate-950/20 text-slate-100 flex flex-col">
      {/* Top Banner */}
      <div className="border-b border-slate-800 p-6 bg-slate-950/40">
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Bot className="w-6 h-6 text-indigo-400" />
          <span>Executive Consulting Chatroom</span>
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Ask metrics, identify bottlenecks, or retrieve database segments via Text-to-SQL logic. Active Dataset: <span className="text-indigo-400 font-bold">{selectedDataset.name}</span>
        </p>
      </div>

      {/* Messages Log */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 max-h-[calc(100vh-210px)]">
        {messages.map((msg, idx) => (
          <div 
            key={idx} 
            className={`flex gap-4 max-w-3xl ${
              msg.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
            }`}
          >
            {/* Avatar Bubble */}
            <div className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border font-bold text-xs ${
              msg.sender === "user" 
                ? "bg-indigo-600/20 border-indigo-700 text-indigo-400" 
                : "bg-slate-900 border-slate-700 text-slate-300"
            }`}>
              {msg.sender === "user" ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4 text-violet-400" />}
            </div>

            {/* Bubble Content */}
            <div className={`rounded-2xl p-5 text-sm space-y-4 shadow-md ${
              msg.sender === "user" 
                ? "bg-indigo-600/10 border border-indigo-500/20 text-slate-200" 
                : "bg-slate-900/60 border border-slate-800/80 text-slate-350"
            }`}>
              {/* Core Text */}
              <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>

              {/* Advanced Items for AI reply */}
              {msg.sender === "ai" && msg.sql && (
                <div className="space-y-4 pt-2 border-t border-slate-800">
                  {/* SQL Toggle Console */}
                  <div>
                    <button 
                      onClick={() => toggleSQL(idx)} 
                      className="flex items-center gap-1.5 text-[10px] text-slate-400 hover:text-indigo-400 font-bold tracking-wider uppercase transition"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>{showSQL[idx] ? "Hide Compiled SQL" : "Show Generated SQL"}</span>
                    </button>
                    {showSQL[idx] && (
                      <pre className="mt-2 p-3 bg-slate-950 border border-slate-850 rounded-lg text-xs font-mono text-indigo-300 overflow-x-auto whitespace-pre-wrap">
                        {msg.sql}
                      </pre>
                    )}
                  </div>

                  {/* Render Chart */}
                  {renderMessageChart(msg)}

                  {/* Recommendations */}
                  {msg.recommendations && msg.recommendations.length > 0 && (
                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider flex items-center gap-1.5">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                        <span>Recommended Actions</span>
                      </span>
                      <ul className="space-y-1.5">
                        {msg.recommendations.map((reco, rIdx) => (
                          <li key={rIdx} className="text-xs text-slate-300 list-decimal list-inside">
                            {reco}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Data Rows Preview */}
                  {msg.results && msg.results.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider flex items-center gap-1.5">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                        <span>SQL Results Table Preview (Top 5 rows)</span>
                      </span>
                      <div className="border border-slate-800 rounded-lg overflow-x-auto">
                        <table className="w-full text-left text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-950 text-slate-400 font-bold border-b border-slate-800">
                              {Object.keys(msg.results[0]).map(k => (
                                <th key={k} className="p-2">{k}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {msg.results.slice(0, 5).map((row, rId) => (
                              <tr key={rId} className="hover:bg-slate-900/40">
                                {Object.values(row).map((v: any, cId) => (
                                  <td key={cId} className="p-2 text-slate-300 truncate max-w-[150px]">
                                    {typeof v === "number" ? v.toLocaleString(undefined, {maximumFractionDigits:2}) : String(v)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-4 max-w-lg mr-auto">
            <div className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center bg-slate-900 border border-slate-700 font-bold text-xs text-slate-300">
              <Bot className="w-4 h-4 text-violet-400 animate-pulse" />
            </div>
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 text-xs text-slate-400 animate-pulse">
              AI Consultant is translating query to SQL, executing database read operations, and structuring strategic advice...
            </div>
          </div>
        )}
      </div>

      {/* Input Box Form */}
      <div className="p-6 border-t border-slate-800 bg-slate-950/40">
        <form onSubmit={handleSend} className="max-w-3xl mx-auto relative flex items-center">
          <input
            type="text"
            required
            value={input}
            disabled={loading}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Ask anything: "top products by sales", "monthly revenue margins", "why did sales fall in mid year?"'
            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl py-3.5 pl-4 pr-14 text-sm text-slate-200 outline-none transition"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="absolute right-2 p-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
export default ExecutiveChat;
