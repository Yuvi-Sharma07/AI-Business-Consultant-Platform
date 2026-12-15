import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { Dashboard } from "./pages/Dashboard";
import { DataUpload } from "./pages/DataUpload";
import { ExecutiveChat } from "./pages/ExecutiveChat";
import { Forecasting } from "./pages/Forecasting";
import { ScenarioSimulation } from "./pages/ScenarioSimulation";
import { AdminPanel } from "./pages/AdminPanel";
import { authAPI, datasetsAPI, IS_DEMO } from "./services/api";

// Shown only in the static demo build: explains the sample data and offers a reset.
const DemoBar: React.FC = () => {
  const reset = async () => {
    (await import("./demo/mockApi")).resetDemo();
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_role");
    window.location.reload();
  };
  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-full border border-slate-700 bg-slate-900/95 px-4 py-2 text-xs text-slate-300 shadow-lg">
      <span><span className="font-semibold text-indigo-300">Live demo</span> · sample data, runs in your browser</span>
      <button type="button" onClick={reset} className="cursor-pointer font-semibold text-white underline underline-offset-2 hover:opacity-80">
        Reset demo
      </button>
    </div>
  );
};

export const App: React.FC = () => {
  const [user, setUser] = useState<any | null>(null);
  const [datasets, setDatasets] = useState<any[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem("access_token");

  const initApp = async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      // 1. Fetch user context
      const userData = await authAPI.getMe();
      setUser(userData);
      
      // 2. Fetch dataset tables list
      const datasetsList = await datasetsAPI.list();
      setDatasets(datasetsList);
      
      if (datasetsList.length > 0) {
        setSelectedDataset(datasetsList[0]); // default to first active
      }
    } catch (err) {
      console.error("Session initialize failed", err);
      // Session expired, wipe local token
      localStorage.removeItem("access_token");
      localStorage.removeItem("user_role");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    initApp();
  }, [token]);

  const refreshDatasets = async () => {
    try {
      const list = await datasetsAPI.list();
      setDatasets(list);
      // Keep selection active if it still exists
      if (selectedDataset) {
        const found = list.find((d: { id: number }) => d.id === selectedDataset.id);
        if (!found) setSelectedDataset(list.length > 0 ? list[0] : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="w-screen h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        <span>Initializing Enterprise Workspace Environment...</span>
      </div>
    );
  }

  return (
    <Router basename={import.meta.env.BASE_URL}>
      {IS_DEMO && <DemoBar />}
      {!token ? (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-100 flex">
          {/* Nav Sidebar */}
          <Sidebar 
            user={user} 
            selectedDataset={selectedDataset} 
            datasets={datasets} 
            onSelectDataset={setSelectedDataset}
          />
          
          {/* Main Workspace Frame */}
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<Dashboard selectedDataset={selectedDataset} />} />
              <Route 
                path="/upload" 
                element={
                  <DataUpload 
                    onDatasetUploaded={refreshDatasets} 
                    onSelectDataset={setSelectedDataset} 
                    selectedDataset={selectedDataset}
                    userRole={user?.role || "Viewer"}
                  />
                } 
              />
              <Route path="/chat" element={<ExecutiveChat selectedDataset={selectedDataset} />} />
              <Route path="/forecast" element={<Forecasting selectedDataset={selectedDataset} />} />
              <Route path="/simulate" element={<ScenarioSimulation selectedDataset={selectedDataset} />} />
              {user?.role === "Admin" && (
                <Route path="/admin" element={<AdminPanel />} />
              )}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      )}
    </Router>
  );
};
export default App;
