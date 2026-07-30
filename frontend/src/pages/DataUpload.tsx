import React, { useState, useEffect } from "react";
import { datasetsAPI } from "../services/api";
import { 
  UploadCloud, 
  Trash2, 
  CheckCircle, 
  AlertTriangle,
  Info,
  Database,
  RefreshCcw,
  Sparkles
} from "lucide-react";

interface DataUploadProps {
  onDatasetUploaded: () => void;
  onSelectDataset: (dataset: { id: number; name: string } | null) => void;
  selectedDataset: { id: number; name: string } | null;
  userRole: string;
}

export const DataUpload: React.FC<DataUploadProps> = ({ 
  onDatasetUploaded, 
  onSelectDataset,
  selectedDataset,
  userRole
}) => {
  const [datasets, setDatasets] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<any | null>(null);

  const canModify = userRole === "Admin" || userRole === "Business Analyst" || userRole === "Manager";

  const fetchDatasets = async () => {
    try {
      const data = await datasetsAPI.list();
      setDatasets(data);
    } catch (err) {
      console.error("Error listing datasets", err);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const result = await datasetsAPI.upload(name, file);
      setSuccess(`Successfully uploaded and cleaned dataset '${result.name}'!`);
      setName("");
      setFile(null);
      
      // Select report to show in detail
      setActiveReport(result.cleaning_report);
      
      // Auto-set as active dataset
      onSelectDataset({ id: result.id, name: result.name });
      
      fetchDatasets();
      onDatasetUploaded();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Error uploading dataset.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this dataset? This drops the generated SQL table.")) return;
    try {
      await datasetsAPI.delete(id);
      if (selectedDataset?.id === id) {
        onSelectDataset(null);
      }
      fetchDatasets();
      onDatasetUploaded();
    } catch (err) {
      console.error("Error deleting dataset", err);
    }
  };

  return (
    <div className="pl-64 p-8 min-h-screen bg-slate-950/20 text-slate-100 space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Dataset Onboarding</h1>
        <p className="text-slate-400 text-sm mt-1">Upload business Excel/CSVs, trigger data sanitization engines, and map relational tables.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Upload Form & Registry */}
        <div className="lg:col-span-1 space-y-6">
          {/* Upload Form Box */}
          <div className="glass-card border border-slate-800 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-indigo-400" />
              <span>Import CSV File</span>
            </h2>

            {!canModify ? (
              <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl flex gap-3 text-slate-400 text-xs">
                <Info className="w-4 h-4 shrink-0" />
                <span>Your account role (Viewer) does not possess upload permissions. Connect with an Admin or Analyst to load datasets.</span>
              </div>
            ) : (
              <form onSubmit={handleUpload} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1 tracking-wide uppercase">Dataset Title</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. FY2026 Sales Data"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl py-2 px-3 text-sm text-slate-200 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1 tracking-wide uppercase">CSV File Select</label>
                  <input
                    type="file"
                    required
                    accept=".csv"
                    onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
                    className="w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-600/20 file:text-indigo-400 hover:file:bg-indigo-600/30 file:cursor-pointer"
                  />
                </div>

                {error && <div className="text-rose-400 text-xs py-1">{error}</div>}
                {success && <div className="text-emerald-400 text-xs py-1">{success}</div>}

                <button
                  type="submit"
                  disabled={loading || !file}
                  className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-xs font-bold tracking-wider uppercase transition-all glow-indigo disabled:opacity-50 mt-2"
                >
                  {loading ? "Parsing & Cleaning..." : "Upload & Analyze"}
                </button>
              </form>
            )}
          </div>

          {/* Datasets Registry */}
          <div className="glass-card border border-slate-800 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-400" />
              <span>Available Tables</span>
            </h2>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {datasets.length === 0 ? (
                <p className="text-slate-500 text-xs italic">No datasets loaded in the environment.</p>
              ) : (
                datasets.map((d) => (
                  <div 
                    key={d.id} 
                    className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                      selectedDataset?.id === d.id 
                        ? "bg-indigo-600/10 border-indigo-500" 
                        : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                    }`}
                    onClick={() => {
                      onSelectDataset({ id: d.id, name: d.name });
                      setActiveReport(d.cleaning_report);
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-200 truncate">{d.name}</p>
                      <span className="text-[10px] text-slate-400 truncate block mt-0.5">{d.filename}</span>
                    </div>

                    <div className="flex items-center gap-2 ml-4">
                      {selectedDataset?.id === d.id && (
                        <span className="bg-indigo-950/60 border border-indigo-700 text-indigo-400 text-[9px] font-bold rounded px-1.5 py-0.5">ACTIVE</span>
                      )}
                      
                      {canModify && userRole !== "Manager" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(d.id);
                          }}
                          className="text-slate-500 hover:text-rose-400 p-1.5 rounded transition"
                          title="Delete Dataset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Dynamic Data Cleaning Report */}
        <div className="lg:col-span-2">
          {activeReport ? (
            <div className="glass-card border border-slate-800 rounded-2xl p-6 space-y-6 animate-fade-in">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-5.5 h-5.5 text-violet-400" />
                    <span>Automated Data Cleaning Diagnostic</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">Automated validation report compiled on import.</p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 font-bold">SQL Identifier:</span>
                  <p className="text-slate-300 text-xs font-mono">{datasets.find(d => d.cleaning_report === activeReport)?.dynamic_table_name || "N/A"}</p>
                </div>
              </div>

              {/* Cleaning Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Rows Processed</span>
                  <div className="text-lg font-bold text-white flex items-baseline gap-1.5">
                    <span>{activeReport.final_rows}</span>
                    <span className="text-xs text-slate-400 font-normal">/ {activeReport.initial_rows}</span>
                  </div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Duplicates Dropped</span>
                  <div className="text-lg font-bold text-emerald-400 flex items-center gap-1.5">
                    <span>{activeReport.duplicate_rows}</span>
                    {activeReport.duplicate_rows > 0 && <CheckCircle className="w-4.5 h-4.5" />}
                  </div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Outliers Clipped</span>
                  <div className="text-lg font-bold text-indigo-400">
                    <span>{Object.values(activeReport.outliers || {}).reduce((a: any, b: any) => a + b, 0) as number}</span>
                  </div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Null Cells Imputed</span>
                  <div className="text-lg font-bold text-violet-400">
                    <span>{Object.values(activeReport.missing_values || {}).reduce((a: any, b: any) => a + b, 0) as number}</span>
                  </div>
                </div>
              </div>

              {/* Cleaning Actions List */}
              <div>
                <h3 className="text-xs font-bold text-slate-300 tracking-wider uppercase mb-3">Sanitization Log</h3>
                <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 space-y-2 max-h-48 overflow-y-auto">
                  {activeReport.cleaning_actions?.length === 0 ? (
                    <p className="text-slate-500 text-xs italic">Data parsed clean; no adjustments needed.</p>
                  ) : (
                    activeReport.cleaning_actions?.map((act: string, idx: number) => (
                      <div key={idx} className="flex gap-2 text-xs text-slate-300">
                        <span className="text-indigo-400 font-semibold">•</span>
                        <span>{act}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Table Schema mapping */}
              <div>
                <h3 className="text-xs font-bold text-slate-300 tracking-wider uppercase mb-3">Relational Column Definitions</h3>
                <div className="border border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-bold">
                        <th className="py-2.5 px-4">Column Index</th>
                        <th className="py-2.5 px-4">SQL Target Name</th>
                        <th className="py-2.5 px-4">Mapped Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {Object.entries(activeReport.schema || {}).map(([col, type]: any, idx: number) => (
                        <tr key={col} className="hover:bg-slate-900/40">
                          <td className="py-2.5 px-4 font-mono text-slate-500">{idx + 1}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-200">{col}</td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              type === "TIMESTAMP" ? "bg-amber-950 text-amber-400 border border-amber-900" :
                              type === "FLOAT" || type === "INTEGER" ? "bg-emerald-950 text-emerald-400 border border-emerald-900" :
                              "bg-indigo-950 text-indigo-400 border border-indigo-900"
                            }`}>
                              {type}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-96 flex flex-col items-center justify-center glass-card border border-slate-800 rounded-2xl p-6 text-center">
              <Database className="w-12 h-12 text-slate-700 mb-3" />
              <h3 className="text-md font-bold text-slate-300">No Clean Report Loaded</h3>
              <p className="text-slate-500 text-xs max-w-sm mt-1">Select an active dataset or upload a new file on the left to review diagnostic analytics.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default DataUpload;
