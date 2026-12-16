import React, { useState, useEffect, lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";

// Workspace pages (and the charts library they use) load only after sign-in,
// so the login screen downloads a fraction of the app.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const DataUpload = lazy(() => import("./pages/DataUpload"));
const ExecutiveChat = lazy(() => import("./pages/ExecutiveChat"));
const Forecasting = lazy(() => import("./pages/Forecasting"));
const ScenarioSimulation = lazy(() => import("./pages/ScenarioSimulation"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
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
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line bg-card px-4 py-2.5 text-sm text-ink-2 lg:fixed lg:right-4 lg:top-4 lg:z-50 lg:rounded-lg lg:border lg:border-line-strong lg:shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
      <span>
        <span className="font-medium text-ink">Live demo</span> · sample data, runs in your browser
      </span>
      <button type="button" onClick={reset} className="font-medium text-accent underline underline-offset-4 transition-colors duration-150 ease-out hover:text-accent-hover">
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
      <div className="flex h-screen w-screen items-center justify-center text-sm text-ink-3">
        <span>Loading workspace</span>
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
        <div className="min-h-screen">
          {/* Nav Sidebar */}
          <Sidebar 
            user={user} 
            selectedDataset={selectedDataset} 
            datasets={datasets} 
            onSelectDataset={setSelectedDataset}
          />
          
          {/* Pages pad themselves past the fixed sidebar */}
          <div>
            <Suspense fallback={<p className="py-24 text-center text-sm text-ink-3 lg:pl-64">Loading</p>}>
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
            </Suspense>
          </div>
        </div>
      )}
    </Router>
  );
};
export default App;
