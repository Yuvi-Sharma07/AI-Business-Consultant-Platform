import React, { useState } from "react";
import { analyticsAPI } from "../services/api";
import { ArrowUp, Database } from "lucide-react";
import { BarChart, Bar, LineChart, Line, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Page, PageHeader, FigureCaption, EmptyState, chart, formatCompact } from "../components/ui";

interface ExecutiveChatProps {
  selectedDataset: { id: number; name: string } | null;
}

interface ChatMessage {
  sender: "user" | "ai";
  text: string;
  question?: string;
  sql?: string;
  results?: any[];
  recommendations?: string[];
  visualizations?: any[];
}

const SUGGESTIONS = ["Top products by revenue", "Which region generated maximum revenue?", "Monthly profit trend"];

const formatCell = (v: any) => (typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: 2 }) : String(v));

export const ExecutiveChat: React.FC<ExecutiveChatProps> = ({ selectedDataset }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "ai",
      text: "Ask about revenue, profit, products, regions or monthly trends. Each answer shows the SQL it ran and the rows it used.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSQL, setShowSQL] = useState<Record<number, boolean>>({});

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedDataset) return;

    const userText = input;
    setInput("");
    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setLoading(true);

    try {
      const data = await analyticsAPI.queryAI(selectedDataset.id, userText);
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: data.explanation,
          question: userText,
          sql: data.sql,
          results: data.results,
          recommendations: data.recommendations,
          visualizations: data.suggested_visualizations,
        },
      ]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: "That question could not be answered from this dataset. Try naming a column, like sales, product or region." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleSQL = (idx: number) => {
    setShowSQL((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  if (!selectedDataset) {
    return (
      <Page>
        <PageHeader title="Ask the data" />
        <EmptyState icon={Database} title="No dataset selected">
          Choose a dataset in the sidebar to ask questions about it
        </EmptyState>
      </Page>
    );
  }

  // Number the charts in order, like figures in a report
  let figure = 0;

  const renderMessageChart = (msg: ChatMessage) => {
    if (!msg.results || msg.results.length === 0 || !msg.visualizations || msg.visualizations.length === 0) return null;

    const vis = msg.visualizations[0];
    const xKey = vis.x_axis;
    const yKey = vis.y_axis;
    const isLine = vis.chart_type === "line";

    const chartData = msg.results
      .map((r) => ({ name: String(r[xKey] ?? "n/a"), value: Number(r[yKey] || 0) }))
      .slice(0, isLine ? 36 : 10);
    const maxValue = Math.max(...chartData.map((d) => d.value));
    figure += 1;

    return (
      <figure className="mt-6">
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            {isLine ? (
              <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={chart.grid} />
                <XAxis dataKey="name" tick={chart.tick} tickLine={false} axisLine={{ stroke: chart.grid }} minTickGap={24} />
                <YAxis tickFormatter={(v) => formatCompact(Number(v))} tick={chart.tick} tickLine={false} axisLine={false} width={48} />
                <Tooltip {...chart.tooltip} formatter={(v) => formatCell(Number(v))} />
                <Line isAnimationActive={false} type="monotone" dataKey="value" name={yKey} stroke={chart.accent} strokeWidth={2} dot={false} />
              </LineChart>
            ) : (
              <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={chart.grid} />
                <XAxis dataKey="name" tick={chart.tick} tickLine={false} axisLine={{ stroke: chart.grid }} />
                <YAxis tickFormatter={(v) => formatCompact(Number(v))} tick={chart.tick} tickLine={false} axisLine={false} width={48} />
                <Tooltip {...chart.tooltip} cursor={{ fill: "rgba(31,27,22,0.04)" }} formatter={(v) => formatCell(Number(v))} />
                <Bar isAnimationActive={false} dataKey="value" name={yKey} radius={[4, 4, 0, 0]} maxBarSize={56}>
                  {chartData.map((d, i) => (
                    <Cell key={i} fill={d.value === maxValue ? chart.accent : chart.neutral} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
        <FigureCaption n={figure}>{msg.question ? `“${msg.question}”` : "Query result"}</FigureCaption>
      </figure>
    );
  };

  const conversationStarted = messages.length > 1;

  return (
    <Page>
      <PageHeader
        eyebrow={selectedDataset.name}
        title="Ask the data"
        description="Questions become read-only SQL. Each answer shows the query and the rows behind it"
      />

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {messages.map((msg, idx) =>
          msg.sender === "user" ? (
            <p key={idx} className="ml-auto max-w-[80%] rounded-xl bg-raised px-4 py-3 text-[15px] leading-6 text-ink">
              {msg.text}
            </p>
          ) : (
            <article key={idx} className={msg.sql ? "rounded-xl border border-line bg-card p-6" : "text-[15px] leading-7 text-ink-2"}>
              <p className={`whitespace-pre-wrap ${msg.sql ? "font-serif text-lg leading-7 text-ink" : ""}`}>{msg.text}</p>

              {msg.sql && (
                <>
                  {renderMessageChart(msg)}

                  {msg.recommendations && msg.recommendations.length > 0 && (
                    <section className="mt-6">
                      <h3 className="mb-2 text-sm font-medium text-ink">Suggested actions</h3>
                      <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-6 text-ink-2 marker:text-ink-3">
                        {msg.recommendations.map((reco, rIdx) => (
                          <li key={rIdx}>{reco}</li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {msg.results && msg.results.length > 0 && (
                    <section className="mt-6">
                      <h3 className="mb-2 text-sm font-medium text-ink">
                        Rows returned <span className="font-normal text-ink-3">· showing {Math.min(5, msg.results.length)} of {msg.results.length}</span>
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-line text-left text-ink-3">
                              {Object.keys(msg.results[0]).map((k) => (
                                <th key={k} scope="col" className="pb-2 pr-4 font-normal">{k}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {msg.results.slice(0, 5).map((row, rId) => (
                              <tr key={rId} className="border-b border-line last:border-0">
                                {Object.values(row).map((v: any, cId) => (
                                  <td key={cId} className={`max-w-[180px] truncate py-2 pr-4 text-ink ${typeof v === "number" ? "tabular" : ""}`}>
                                    {formatCell(v)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  <div className="mt-6 border-t border-line pt-4">
                    <button
                      type="button"
                      onClick={() => toggleSQL(idx)}
                      aria-expanded={!!showSQL[idx]}
                      className="text-sm font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover"
                    >
                      {showSQL[idx] ? "Hide SQL" : "Show SQL"}
                    </button>
                    {showSQL[idx] && (
                      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-raised px-4 py-3 font-mono text-[13px] leading-6 text-ink">{msg.sql}</pre>
                    )}
                  </div>
                </>
              )}
            </article>
          )
        )}

        {loading && <p className="text-sm text-ink-3">Writing the query and reading the results</p>}

        {/* Composer */}
        <div className="sticky bottom-0 -mx-1 bg-paper px-1 pb-6 pt-2">
          {!conversationStarted && (
            <div className="mb-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setInput(s)}
                  className="h-8 rounded-lg border border-line-strong bg-card px-3 text-sm text-ink-2 transition-colors duration-150 ease-out hover:bg-raised hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={handleSend} className="flex items-center gap-2 rounded-xl border border-line-strong bg-card p-1.5 pl-4 transition-colors duration-150 ease-out focus-within:border-accent">
            <label htmlFor="question" className="sr-only">Question</label>
            <input
              id="question"
              type="text"
              required
              value={input}
              disabled={loading}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about this dataset"
              className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-3 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ink text-paper transition-colors duration-150 ease-out hover:bg-ink/85 active:scale-[0.98] disabled:opacity-40"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </Page>
  );
};
export default ExecutiveChat;
