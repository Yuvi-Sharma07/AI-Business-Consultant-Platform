import React, { useState, useEffect } from "react";
import { datasetsAPI } from "../services/api";
import { Trash2, Check, FileSpreadsheet } from "lucide-react";
import { Page, PageHeader, Card, CardTitle, EmptyState, Notice, buttonClass, fieldClass, labelClass } from "../components/ui";

interface DataUploadProps {
  onDatasetUploaded: () => void;
  onSelectDataset: (dataset: { id: number; name: string } | null) => void;
  selectedDataset: { id: number; name: string } | null;
  userRole: string;
}

const TYPE_LABELS: Record<string, string> = {
  TIMESTAMP: "Date",
  FLOAT: "Decimal number",
  INTEGER: "Whole number",
  "VARCHAR(255)": "Text",
};

export const DataUpload: React.FC<DataUploadProps> = ({ onDatasetUploaded, onSelectDataset, selectedDataset, userRole }) => {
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
      setSuccess(`Uploaded and cleaned “${result.name}”`);
      setName("");
      setFile(null);

      // Select report to show in detail
      setActiveReport(result.cleaning_report);

      // Auto-set as active dataset (the whole record, so other pages get its columns)
      onSelectDataset(result);

      fetchDatasets();
      onDatasetUploaded();
    } catch (err: any) {
      setError(err.response?.data?.detail || "The file could not be uploaded");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this dataset? Its table and any analysis built on it will be removed.")) return;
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

  const sum = (obj: Record<string, number> | undefined) => Object.values(obj || {}).reduce((a, b) => a + Number(b), 0);
  const tableName = datasets.find((d) => d.cleaning_report === activeReport)?.dynamic_table_name;

  return (
    <Page>
      <PageHeader title="Data" description="Upload a CSV to clean it. Duplicates, gaps and outliers are fixed, and every change is listed" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {/* Upload and datasets */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardTitle>Upload a CSV</CardTitle>
            {!canModify ? (
              <Notice>Your role is Viewer, so you can’t upload. Ask an admin or analyst to add data</Notice>
            ) : (
              <form onSubmit={handleUpload} className="flex flex-col gap-5">
                <div>
                  <label htmlFor="dataset-name" className={labelClass}>Name</label>
                  <input id="dataset-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. FY2026 Sales Data" className={fieldClass} />
                </div>

                <div>
                  <label htmlFor="dataset-file" className={labelClass}>File</label>
                  <input
                    id="dataset-file"
                    type="file"
                    required
                    accept=".csv"
                    onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
                    className="w-full text-sm text-ink-2 file:mr-3 file:h-8 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-line-strong file:bg-card file:px-3 file:text-sm file:font-medium file:text-ink file:transition-colors hover:file:bg-raised"
                  />
                </div>

                {error && <Notice tone="error">{error}</Notice>}
                {success && <Notice tone="success">{success}</Notice>}

                <button type="submit" disabled={loading || !file} className={`${buttonClass.primary} w-full`}>
                  {loading ? "Cleaning" : "Upload and clean"}
                </button>
              </form>
            )}
          </Card>

          <Card>
            <CardTitle>Your datasets</CardTitle>
            {datasets.length === 0 ? (
              <p className="text-sm text-ink-2">No datasets yet</p>
            ) : (
              <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto">
                {datasets.map((d) => {
                  const active = selectedDataset?.id === d.id;
                  return (
                    <li key={d.id} className={`flex items-center gap-2 rounded-lg pr-1 transition-colors duration-150 ease-out ${active ? "bg-raised" : "hover:bg-raised/60"}`}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectDataset(d);
                          setActiveReport(d.cleaning_report);
                        }}
                        className="min-w-0 flex-1 px-3 py-2.5 text-left"
                        aria-pressed={active}
                      >
                        <span className="block truncate text-sm text-ink">{d.name}</span>
                        <span className="block truncate text-xs text-ink-3">
                          {d.filename}
                          {active && " · in use"}
                        </span>
                      </button>
                      {canModify && userRole !== "Manager" && (
                        <button
                          type="button"
                          onClick={() => handleDelete(d.id)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors duration-150 ease-out hover:bg-card hover:text-negative"
                          title="Delete dataset"
                          aria-label={`Delete ${d.name}`}
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* Cleaning report */}
        <div>
          {activeReport ? (
            <Card className="flex flex-col gap-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-2xl text-ink">Cleaning report</h2>
                {tableName && <span className="font-mono text-xs text-ink-3">{tableName}</span>}
              </div>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-6 border-b border-line pb-8 md:grid-cols-4">
                <Stat label="Rows kept" value={activeReport.final_rows} note={`of ${activeReport.initial_rows} uploaded`} />
                <Stat label="Duplicates removed" value={activeReport.duplicate_rows} note="identical rows" />
                <Stat label="Values filled" value={sum(activeReport.missing_values)} note="empty cells" />
                <Stat label="Outliers capped" value={sum(activeReport.outliers)} note="outside the normal range" />
              </dl>

              <section>
                <h3 className="mb-3 text-[15px] font-medium text-ink">What was changed</h3>
                {activeReport.cleaning_actions?.length === 0 ? (
                  <p className="text-sm text-ink-2">Nothing. The file was already clean</p>
                ) : (
                  <ul className="flex flex-col gap-2.5">
                    {activeReport.cleaning_actions?.map((act: string, idx: number) => (
                      <li key={idx} className="flex gap-3 text-sm leading-6 text-ink-2">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-positive" strokeWidth={1.5} aria-hidden="true" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="mb-3 text-[15px] font-medium text-ink">Columns</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-ink-3">
                        <th scope="col" className="w-12 pb-2 font-normal">#</th>
                        <th scope="col" className="pb-2 font-normal">Column</th>
                        <th scope="col" className="pb-2 font-normal">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(activeReport.schema || {}).map(([col, type]: any, idx: number) => (
                        <tr key={col} className="border-b border-line last:border-0">
                          <td className="tabular py-2.5 text-ink-3">{idx + 1}</td>
                          <th scope="row" className="py-2.5 text-left font-mono text-[13px] font-normal text-ink">{col}</th>
                          <td className="py-2.5 text-ink-2">{TYPE_LABELS[type] ?? type}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </Card>
          ) : (
            <EmptyState icon={FileSpreadsheet} title="No report selected">
              Select a dataset on the left, or upload a CSV, to see what was cleaned
            </EmptyState>
          )}
        </div>
      </div>
    </Page>
  );
};

const Stat: React.FC<{ label: string; value: number; note: string }> = ({ label, value, note }) => (
  <div>
    <dt className="text-sm text-ink-2">{label}</dt>
    <dd className="tabular mt-2 font-serif text-[28px] leading-none text-ink">{value.toLocaleString("en-US")}</dd>
    <dd className="mt-2 text-xs text-ink-3">{note}</dd>
  </div>
);

export default DataUpload;
