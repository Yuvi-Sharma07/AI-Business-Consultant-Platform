import React, { useState, useEffect } from "react";
import { analyticsAPI } from "../services/api";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Database, SlidersHorizontal } from "lucide-react";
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
  formatMoney,
  formatPercent,
  formatPeriod,
  formatTick,
  humanize,
} from "../components/ui";

interface ScenarioSimulationProps {
  selectedDataset: { id: number; name: string; schema_definition?: any } | null;
}

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}%`;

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
      discount: discountChange,
    };

    try {
      const data = await analyticsAPI.simulate(selectedDataset.id, targetCol, dateCol, modifiers);
      setSimulationResult({ ...data, target: targetCol });
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || "The scenario could not be calculated");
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
      <Page>
        <PageHeader title="Scenarios" />
        <EmptyState icon={Database} title="No dataset selected">
          Choose a dataset in the sidebar to test changes against it
        </EmptyState>
      </Page>
    );
  }

  // Restructure simulation series for dual lines chart plotting
  const chartData = simulationResult
    ? simulationResult.original_series.map((orig: any, idx: number) => {
        const sim = simulationResult.simulated_series[idx];
        return { date: orig.date, actual: orig.value, scenario: sim ? sim.value : orig.value };
      })
    : [];
  const difference = simulationResult ? simulationResult.simulated_sum - simulationResult.original_sum : 0;

  const sliders = [
    { id: "price", label: "Price", value: priceChange, set: setPriceChange, min: -30, max: 30 },
    { id: "marketing", label: "Marketing spend", value: marketingChange, set: setMarketingChange, min: -50, max: 100 },
    { id: "discount", label: "Discount", value: discountChange, set: setDiscountChange, min: 0, max: 20 },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow={selectedDataset.name}
        title="Scenarios"
        description="How a change in price, marketing spend or discount would have moved a metric over the same months"
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <CardTitle
            aside={
              <button type="button" onClick={resetSliders} className={buttonClass.quiet}>
                Reset
              </button>
            }
          >
            Changes to test
          </CardTitle>

          <form onSubmit={handleSimulate} className="flex flex-col gap-5">
            <div>
              <label htmlFor="sc-metric" className={labelClass}>Metric</label>
              <select id="sc-metric" value={targetCol} onChange={(e) => setTargetCol(e.target.value)} className={`${fieldClass} cursor-pointer`}>
                <option value="">Choose a metric</option>
                {numericColumns.map((col) => (
                  <option key={col} value={col}>{col}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sc-date" className={labelClass}>Date column</label>
              <select id="sc-date" value={dateCol} onChange={(e) => setDateCol(e.target.value)} className={`${fieldClass} cursor-pointer`}>
                <option value="">Choose a date column</option>
                {dateColumns.map((col) => (
                  <option key={col} value={col}>{col}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-5 border-t border-line pt-5">
              {sliders.map((s) => (
                <div key={s.id}>
                  <div className="mb-2 flex items-baseline justify-between text-sm">
                    <label htmlFor={`sc-${s.id}`} className="font-medium text-ink-2">{s.label}</label>
                    <span className="tabular text-ink">{signed(s.value)}</span>
                  </div>
                  <input
                    id={`sc-${s.id}`}
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={s.value}
                    onChange={(e) => s.set(Number(e.target.value))}
                    className="w-full cursor-pointer"
                  />
                  <div className="tabular mt-1 flex justify-between text-xs text-ink-3">
                    <span>{signed(s.min)}</span>
                    <span>{signed(s.max)}</span>
                  </div>
                </div>
              ))}
            </div>

            <button type="submit" disabled={loading || !targetCol || !dateCol} className={`${buttonClass.primary} w-full`}>
              {loading ? "Calculating" : "Run scenario"}
            </button>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          {error && <Notice tone="error">{error}</Notice>}

          {simulationResult ? (
            <>
              <Card>
                <dl className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                  <Figure label="Actual" value={formatMoney(simulationResult.original_sum)} />
                  <Figure label="With these changes" value={formatMoney(simulationResult.simulated_sum)} />
                  <Figure
                    label="Difference"
                    value={formatPercent(simulationResult.percentage_change, 2)}
                    note={`${difference >= 0 ? "+" : "−"}${formatMoney(Math.abs(difference))}`}
                    tone={simulationResult.percentage_change >= 0 ? "text-positive" : "text-negative"}
                  />
                </dl>
              </Card>

              <Card>
                <figure>
                  <CardTitle
                    aside={
                      <span className="flex items-center gap-4">
                        <span className="flex items-center gap-2"><span className="h-0.5 w-4 rounded-full bg-ink" aria-hidden="true" />Actual</span>
                        <span className="flex items-center gap-2"><span className="h-0.5 w-4 rounded-full bg-accent" aria-hidden="true" />Scenario</span>
                      </span>
                    }
                  >
                    {humanize(simulationResult.target)} by month
                  </CardTitle>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                        <CartesianGrid vertical={false} stroke={chart.grid} />
                        <XAxis dataKey="date" tickFormatter={formatTick} tick={chart.tick} tickLine={false} axisLine={{ stroke: chart.grid }} minTickGap={24} />
                        <YAxis tickFormatter={(v) => formatCompact(Number(v))} tick={chart.tick} tickLine={false} axisLine={false} width={48} />
                        <Tooltip {...chart.tooltip} labelFormatter={(l) => formatPeriod(String(l))} formatter={(v) => Number(v).toLocaleString("en-US", { maximumFractionDigits: 0 })} />
                        <Line isAnimationActive={false} type="monotone" dataKey="actual" name="Actual" stroke={chart.ink} strokeWidth={1.5} dot={false} />
                        <Line isAnimationActive={false} type="monotone" dataKey="scenario" name="Scenario" stroke={chart.accent} strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <FigureCaption n={1}>
                    {humanize(simulationResult.target)} by month, actual and with price {signed(priceChange)}, marketing {signed(marketingChange)}, discount {signed(discountChange)}
                  </FigureCaption>
                </figure>
              </Card>

              <Card>
                <CardTitle>What drives the result</CardTitle>
                <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm leading-6 text-ink-2 marker:text-ink-3">
                  {simulationResult.insights.map((ins: string, idx: number) => (
                    <li key={idx}>{ins}</li>
                  ))}
                </ol>
              </Card>
            </>
          ) : (
            <EmptyState icon={SlidersHorizontal} title="No scenario yet">
              Move the sliders and run the scenario to compare it with what actually happened
            </EmptyState>
          )}
        </div>
      </div>
    </Page>
  );
};

const Figure: React.FC<{ label: string; value: string; note?: string; tone?: string }> = ({ label, value, note, tone = "text-ink" }) => (
  <div>
    <dt className="text-sm text-ink-2">{label}</dt>
    <dd className={`tabular mt-3 font-serif text-[32px] leading-none ${tone}`}>{value}</dd>
    {note && <dd className="tabular mt-2 text-sm text-ink-3">{note}</dd>}
  </div>
);

export default ScenarioSimulation;
