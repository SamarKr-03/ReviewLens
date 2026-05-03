import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const API_URL = "http://localhost:8000/analyze";
const DEFAULT_NEUTRAL_THRESHOLD = 0.6;

const MOCK_REVIEWS = `The battery life on this is absolutely incredible, lasts two full days easily
Delivery was painfully slow, took 3 weeks to arrive
Build quality feels premium and solid, very happy with the purchase
The packaging was completely damaged when it arrived, product was scratched
Customer service resolved my issue within hours, very impressed
Price is a bit high compared to competitors but quality justifies it
Stopped working after just one month, total waste of money
Screen quality is stunning, colors are vivid and sharp
Setup was confusing, instructions were poorly written
Fast shipping and product exactly as described, very satisfied
The product overheats after 30 minutes of use, serious concern
Excellent value for money, would definitely recommend to friends
Size was much smaller than what the photos suggested
Performance is smooth and snappy, no lag whatsoever
Returned it immediately, the quality was far below expectations`;

const emptyResult = {
  summary: {
    positive: 0,
    negative: 0,
    neutral: 0,
    total: 0,
  },
  topics: {
    positive: [],
    negative: [],
  },
  insight: "Paste reviews and run an analysis to generate consumer insight.",
  per_review: [],
};

const sentimentColors = {
  positive: "#22c55e",
  negative: "#ef4444",
  neutral: "#f59e0b",
};

function App() {
  const [reviewText, setReviewText] = useState(MOCK_REVIEWS);
  const [analysis, setAnalysis] = useState(emptyResult);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [neutralThreshold, setNeutralThreshold] = useState(DEFAULT_NEUTRAL_THRESHOLD);

  const hasResults = analysis.per_review.length > 0;

  const reviews = useMemo(
    () => reviewText.split("\n").map((line) => line.trim()).filter(Boolean),
    [reviewText],
  );

  const chartData = useMemo(
    () => [
      { name: "Positive", count: analysis.summary.positive, fill: sentimentColors.positive },
      { name: "Negative", count: analysis.summary.negative, fill: sentimentColors.negative },
      { name: "Neutral", count: analysis.summary.neutral, fill: sentimentColors.neutral },
    ],
    [analysis],
  );

  const trendData = useMemo(
    () =>
      analysis.per_review.map((item, index) => {
        const score = Math.round(item.confidence * 100);

        return {
          reviewNumber: index + 1,
          positiveScore: item.label === "positive" ? score : null,
          negativeScore: item.label === "negative" ? score : null,
        };
      }),
    [analysis],
  );

  function updateNeutralThreshold(nextValue) {
    const clampedValue = Math.min(0.99, Math.max(0.5, Number(nextValue)));
    setNeutralThreshold(Number(clampedValue.toFixed(2)));
  }

  async function handleAnalyze() {
    if (reviews.length === 0) {
      setError("Please enter at least one review before analyzing.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reviews, neutral_threshold: neutralThreshold }),
      });

      if (!response.ok) {
        const details = await response.json().catch(() => null);
        throw new Error(details?.detail || "The analysis API returned an error.");
      }

      const data = await response.json();
      setAnalysis(data);
    } catch (requestError) {
      setError(
        requestError.message ||
          "Unable to reach the analysis API. Confirm the FastAPI server is running on port 8000.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleExportCsv() {
    if (!hasResults) {
      return;
    }

    const rows = [
      ["ReviewLens Export"],
      ["Insight", analysis.insight],
      ["Neutral threshold", `${Math.round((analysis.neutral_threshold ?? neutralThreshold) * 100)}%`],
      [],
      ["Metric", "Count"],
      ["Positive", analysis.summary.positive],
      ["Negative", analysis.summary.negative],
      ["Neutral", analysis.summary.neutral],
      ["Total", analysis.summary.total],
      [],
      ["What customers love", ...analysis.topics.positive],
      ["What customers dislike", ...analysis.topics.negative],
      [],
      ["Review", "Label", "Confidence"],
      ...analysis.per_review.map((item) => [
        item.review,
        item.label,
        `${Math.round(item.confidence * 100)}%`,
      ]),
    ];

    const csv = rows.map((row) => row.map(escapeCsvValue).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `consumer-insight-export-${getTimestamp()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function handlePrintPdf() {
    if (hasResults) {
      window.print();
    }
  }

  return (
    <main className="app-shell">
      <style>{styles}</style>

      <section className="hero">
        <div>
          <p className="eyebrow">NLP and behavioral analysis</p>
          <h1>ReviewLens</h1>
          <p className="hero-copy">
            Analyze e-commerce reviews for sentiment, recurring themes, and consumer behavioral patterns.
          </p>
        </div>
        <div className="status-pill">
          <span className="pulse" />
          Local analysis
        </div>
      </section>

      <section className="workspace">
        <div className="input-panel">
          <div className="section-heading">
            <div>
              <h2>Review Input</h2>
              <p>{reviews.length} review{reviews.length === 1 ? "" : "s"} ready</p>
            </div>
            <button type="button" onClick={handleAnalyze} disabled={isLoading}>
              {isLoading ? "Analyzing..." : "Analyze"}
            </button>
          </div>
          <textarea
            value={reviewText}
            onChange={(event) => setReviewText(event.target.value)}
            spellCheck="true"
            aria-label="Product reviews, one per line"
          />
          <div className="threshold-control">
            <div>
              <label htmlFor="neutral-threshold">Neutral threshold</label>
              <strong>{Math.round(neutralThreshold * 100)}%</strong>
            </div>
            <div className="threshold-row">
              <button
                type="button"
                className="step-button"
                onClick={() => updateNeutralThreshold(neutralThreshold - 0.01)}
                disabled={isLoading || neutralThreshold <= 0.5}
                aria-label="Decrease neutral threshold"
              >
                -
              </button>
              <input
                id="neutral-threshold"
                type="range"
                min="0.5"
                max="0.99"
                step="0.01"
                value={neutralThreshold}
                onInput={(event) => updateNeutralThreshold(event.currentTarget.value)}
                onChange={(event) => updateNeutralThreshold(event.currentTarget.value)}
                disabled={isLoading}
                aria-valuetext={`${Math.round(neutralThreshold * 100)} percent`}
              />
              <button
                type="button"
                className="step-button"
                onClick={() => updateNeutralThreshold(neutralThreshold + 0.01)}
                disabled={isLoading || neutralThreshold >= 0.99}
                aria-label="Increase neutral threshold"
              >
                +
              </button>
            </div>
            <p>Model confidence below this value is labeled neutral.</p>
          </div>
          {error && <div className="error-message">{error}</div>}
        </div>

        <div className="insight-panel">
          <p className="eyebrow">Behavioral insight</p>
          <h2>{analysis.insight}</h2>
          <div className="export-actions">
            <button type="button" className="secondary-button" onClick={handleExportCsv} disabled={!hasResults}>
              Export CSV
            </button>
            <button type="button" className="secondary-button" onClick={handlePrintPdf} disabled={!hasResults}>
              Save PDF
            </button>
          </div>
        </div>
      </section>

      <section className="metrics-grid" aria-label="Sentiment metrics">
        <MetricCard title="Positive" value={analysis.summary.positive} tone="positive" />
        <MetricCard title="Negative" value={analysis.summary.negative} tone="negative" />
        <MetricCard title="Neutral" value={analysis.summary.neutral} tone="neutral" />
        <MetricCard title="Total Reviews" value={analysis.summary.total} tone="total" />
      </section>

      <section className="results-grid">
        <div className="chart-panel">
          <div className="section-heading">
            <div>
              <h2>Sentiment Distribution</h2>
              <p>Counts by predicted label</p>
            </div>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 12, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#243044" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#94a3b8" tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                  contentStyle={{
                    background: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: "8px",
                    color: "#e2e8f0",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="trend-section">
            <div className="section-heading compact-heading">
              <div>
                <h2>Sentiment Trend</h2>
                <p>Confidence score per review</p>
              </div>
            </div>
            <div className="chart-wrap trend-chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 12, right: 18, left: -14, bottom: 0 }}>
                  <CartesianGrid stroke="#243044" strokeDasharray="4 4" vertical={false} />
                  <XAxis
                    dataKey="reviewNumber"
                    stroke="#94a3b8"
                    tickLine={false}
                    axisLine={false}
                    label={{ value: "Review", position: "insideBottom", offset: -4, fill: "#94a3b8" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    stroke="#94a3b8"
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `${value}%`}
                  />
                  <Tooltip
                    cursor={{ stroke: "rgba(148, 163, 184, 0.28)" }}
                    formatter={(value, name) => [
                      `${value}%`,
                      name === "positiveScore" ? "Positive" : "Negative",
                    ]}
                    labelFormatter={(value) => `Review ${value}`}
                    contentStyle={{
                      background: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: "8px",
                      color: "#e2e8f0",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="positiveScore"
                    stroke={sentimentColors.positive}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: sentimentColors.positive, strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="negativeScore"
                    stroke={sentimentColors.negative}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: sentimentColors.negative, strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="topics-panel">
          <div className="section-heading">
            <div>
              <h2>Top Topics</h2>
              <p>Positive and negative review themes</p>
            </div>
          </div>
          <div className="topic-groups">
            <TopicGroup title="What customers love" topics={analysis.topics.positive} tone="positive" />
            <TopicGroup title="What customers dislike" topics={analysis.topics.negative} tone="negative" />
          </div>
        </div>
      </section>

      <section className="table-panel">
        <div className="section-heading">
          <div>
            <h2>Per-review Results</h2>
            <p>Sentiment label and model confidence</p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Review</th>
                <th>Label</th>
                <th>Confidence</th>
              </tr>
            </thead>
            <tbody>
              {analysis.per_review.length > 0 ? (
                analysis.per_review.map((item, index) => (
                  <tr key={`${item.review}-${index}`}>
                    <td title={item.review}>{truncateReview(item.review)}</td>
                    <td>
                      <span className={`label-pill ${item.label}`}>{item.label}</span>
                    </td>
                    <td>{Math.round(item.confidence * 100)}%</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="3" className="empty-row">
                    Run an analysis to populate review-level results.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function MetricCard({ title, value, tone }) {
  return (
    <article className={`metric-card ${tone}`}>
      <p>{title}</p>
      <strong>{value}</strong>
    </article>
  );
}

function TopicGroup({ title, topics, tone }) {
  return (
    <div className="topic-group">
      <h3>{title}</h3>
      <div className={`topic-list ${tone}`}>
        {topics.length > 0 ? (
          topics.map((topic) => <span key={`${tone}-${topic}`}>{topic}</span>)
        ) : (
          <p className="empty-state">Topics will appear after analysis.</p>
        )}
      </div>
    </div>
  );
}

function truncateReview(review) {
  if (review.length <= 92) {
    return review;
  }

  return `${review.slice(0, 89)}...`;
}

function escapeCsvValue(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function getTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

const styles = `
  :root {
    color: #e5edf7;
    background: #080c14;
    font-family:
      Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
      sans-serif;
    font-synthesis: none;
    text-rendering: optimizeLegibility;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    min-width: 320px;
    min-height: 100vh;
    background:
      radial-gradient(circle at top left, rgba(20, 184, 166, 0.14), transparent 34rem),
      linear-gradient(135deg, #080c14 0%, #111827 48%, #10151f 100%);
  }

  button,
  textarea {
    font: inherit;
  }

  button {
    border: 0;
    border-radius: 8px;
    color: #061014;
    background: linear-gradient(135deg, #67e8f9, #34d399);
    min-height: 44px;
    padding: 0 22px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 14px 30px rgba(45, 212, 191, 0.18);
  }

  button:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }

  .secondary-button {
    border: 1px solid rgba(148, 163, 184, 0.28);
    color: #dbeafe;
    background: rgba(15, 23, 42, 0.82);
    box-shadow: none;
  }

  .app-shell {
    width: min(1180px, calc(100% - 32px));
    margin: 0 auto;
    padding: 32px 0 48px;
  }

  .hero {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
    padding: 18px 0 30px;
  }

  .hero h1 {
    margin: 0;
    color: #f8fafc;
    font-size: clamp(2rem, 4vw, 4.25rem);
    line-height: 1;
    letter-spacing: 0;
  }

  .hero-copy {
    margin: 16px 0 0;
    max-width: 680px;
    color: #b6c2d1;
    font-size: 1.05rem;
    line-height: 1.7;
  }

  .eyebrow {
    margin: 0 0 10px;
    color: #67e8f9;
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
    border: 1px solid rgba(148, 163, 184, 0.24);
    border-radius: 999px;
    padding: 10px 14px;
    color: #cbd5e1;
    background: rgba(15, 23, 42, 0.72);
  }

  .pulse {
    width: 9px;
    height: 9px;
    border-radius: 999px;
    background: #34d399;
    box-shadow: 0 0 0 5px rgba(52, 211, 153, 0.14);
  }

  .workspace,
  .results-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(320px, 0.75fr);
    gap: 18px;
    margin-top: 18px;
  }

  .input-panel,
  .insight-panel,
  .chart-panel,
  .topics-panel,
  .table-panel,
  .metric-card {
    border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 8px;
    background: rgba(15, 23, 42, 0.78);
    box-shadow: 0 18px 45px rgba(0, 0, 0, 0.28);
  }

  .input-panel,
  .chart-panel,
  .topics-panel,
  .table-panel {
    padding: 20px;
  }

  .section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
  }

  .section-heading h2,
  .insight-panel h2 {
    margin: 0;
    color: #f8fafc;
    font-size: 1.12rem;
    line-height: 1.35;
    letter-spacing: 0;
  }

  .section-heading p {
    margin: 5px 0 0;
    color: #94a3b8;
    font-size: 0.9rem;
  }

  textarea {
    width: 100%;
    min-height: 342px;
    resize: vertical;
    border: 1px solid rgba(148, 163, 184, 0.22);
    border-radius: 8px;
    outline: none;
    padding: 16px;
    color: #dbeafe;
    background: rgba(2, 6, 23, 0.58);
    line-height: 1.55;
  }

  textarea:focus {
    border-color: rgba(103, 232, 249, 0.72);
    box-shadow: 0 0 0 3px rgba(103, 232, 249, 0.12);
  }

  .threshold-control {
    margin-top: 14px;
    border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 8px;
    padding: 14px;
    background: rgba(2, 6, 23, 0.32);
    user-select: none;
  }

  .threshold-control > div:first-child {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .threshold-control label {
    color: #dbeafe;
    font-weight: 800;
  }

  .threshold-control strong {
    color: #67e8f9;
  }

  .threshold-row {
    display: grid;
    grid-template-columns: 38px minmax(0, 1fr) 38px;
    align-items: center;
    gap: 12px;
    margin: 12px 0 8px;
  }

  .threshold-row input[type="range"] {
    width: 100%;
    height: 32px;
    margin: 0;
    accent-color: #34d399;
    cursor: pointer;
    touch-action: pan-y;
  }

  .threshold-row input[type="range"]::-webkit-slider-runnable-track {
    height: 8px;
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.28);
  }

  .threshold-row input[type="range"]::-webkit-slider-thumb {
    width: 24px;
    height: 24px;
    margin-top: -8px;
    border: 3px solid #082f2a;
    border-radius: 999px;
    background: #34d399;
    box-shadow: 0 0 0 5px rgba(52, 211, 153, 0.16);
    -webkit-appearance: none;
    appearance: none;
  }

  .threshold-row input[type="range"]::-moz-range-track {
    height: 8px;
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.28);
  }

  .threshold-row input[type="range"]::-moz-range-thumb {
    width: 22px;
    height: 22px;
    border: 3px solid #082f2a;
    border-radius: 999px;
    background: #34d399;
    box-shadow: 0 0 0 5px rgba(52, 211, 153, 0.16);
  }

  .step-button {
    min-height: 38px;
    width: 38px;
    padding: 0;
    border: 1px solid rgba(148, 163, 184, 0.28);
    color: #dbeafe;
    background: rgba(15, 23, 42, 0.82);
    box-shadow: none;
    font-size: 1.15rem;
  }

  .threshold-control p {
    margin: 0;
    color: #94a3b8;
    font-size: 0.86rem;
  }

  .error-message {
    margin-top: 12px;
    border: 1px solid rgba(248, 113, 113, 0.35);
    border-radius: 8px;
    padding: 12px 14px;
    color: #fecaca;
    background: rgba(127, 29, 29, 0.28);
  }

  .insight-panel {
    display: flex;
    min-height: 210px;
    flex-direction: column;
    justify-content: center;
    padding: 28px;
    background:
      linear-gradient(145deg, rgba(20, 184, 166, 0.15), rgba(15, 23, 42, 0.88)),
      rgba(15, 23, 42, 0.78);
  }

  .insight-panel h2 {
    font-size: clamp(1.35rem, 2vw, 2rem);
  }

  .export-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 22px;
  }

  .metrics-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 18px;
    margin-top: 18px;
  }

  .metric-card {
    padding: 20px;
    min-height: 132px;
  }

  .metric-card p {
    margin: 0;
    color: #a8b5c6;
    font-size: 0.92rem;
    font-weight: 700;
  }

  .metric-card strong {
    display: block;
    margin-top: 18px;
    color: #f8fafc;
    font-size: 2.8rem;
    line-height: 1;
  }

  .metric-card.positive {
    border-top: 4px solid #22c55e;
  }

  .metric-card.negative {
    border-top: 4px solid #ef4444;
  }

  .metric-card.neutral {
    border-top: 4px solid #f59e0b;
  }

  .metric-card.total {
    border-top: 4px solid #67e8f9;
  }

  .chart-wrap {
    width: 100%;
    height: 315px;
  }

  .trend-section {
    margin-top: 22px;
    border-top: 1px solid rgba(148, 163, 184, 0.14);
    padding-top: 18px;
  }

  .compact-heading {
    margin-bottom: 10px;
  }

  .trend-chart {
    height: 260px;
  }

  .topic-groups {
    display: grid;
    gap: 18px;
  }

  .topic-group h3 {
    margin: 0 0 10px;
    color: #dbeafe;
    font-size: 0.95rem;
  }

  .topic-list {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-content: flex-start;
    min-height: 130px;
  }

  .topic-list span,
  .label-pill {
    display: inline-flex;
    align-items: center;
    border-radius: 999px;
    font-weight: 800;
    text-transform: capitalize;
  }

  .topic-list span {
    min-height: 34px;
    padding: 7px 12px;
    color: #dffcff;
    background: rgba(14, 165, 233, 0.15);
    border: 1px solid rgba(103, 232, 249, 0.24);
  }

  .topic-list.positive span {
    color: #bbf7d0;
    background: rgba(34, 197, 94, 0.14);
    border-color: rgba(34, 197, 94, 0.28);
  }

  .topic-list.negative span {
    color: #fecaca;
    background: rgba(239, 68, 68, 0.14);
    border-color: rgba(239, 68, 68, 0.28);
  }

  .empty-state,
  .empty-row {
    color: #94a3b8;
  }

  .table-panel {
    margin-top: 18px;
  }

  .table-scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    min-width: 720px;
  }

  th,
  td {
    border-bottom: 1px solid rgba(148, 163, 184, 0.14);
    padding: 14px 12px;
    text-align: left;
    vertical-align: middle;
  }

  th {
    color: #93a4bb;
    font-size: 0.78rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  td {
    color: #d8e2ef;
  }

  .label-pill {
    min-width: 86px;
    justify-content: center;
    padding: 6px 10px;
    font-size: 0.78rem;
  }

  .label-pill.positive {
    color: #bbf7d0;
    background: rgba(34, 197, 94, 0.14);
  }

  .label-pill.negative {
    color: #fecaca;
    background: rgba(239, 68, 68, 0.14);
  }

  .label-pill.neutral {
    color: #fde68a;
    background: rgba(245, 158, 11, 0.15);
  }

  .empty-row {
    padding: 24px 12px;
    text-align: center;
  }

  @media (max-width: 860px) {
    .app-shell {
      width: min(100% - 24px, 1180px);
      padding-top: 18px;
    }

    .hero,
    .section-heading {
      align-items: stretch;
      flex-direction: column;
    }

    .workspace,
    .results-grid,
    .metrics-grid {
      grid-template-columns: 1fr;
    }

    .status-pill {
      width: fit-content;
    }

    button {
      width: 100%;
    }

    textarea {
      min-height: 300px;
    }
  }

  @media print {
    body {
      background: #ffffff;
    }

    .app-shell {
      width: 100%;
      padding: 0;
    }

    textarea,
    button,
    .threshold-control,
    .status-pill {
      display: none;
    }

    .hero,
    .workspace,
    .results-grid,
    .metrics-grid {
      display: block;
    }

    .input-panel,
    .insight-panel,
    .chart-panel,
    .topics-panel,
    .table-panel,
    .metric-card {
      break-inside: avoid;
      margin: 0 0 14px;
      border-color: #cbd5e1;
      color: #0f172a;
      background: #ffffff;
      box-shadow: none;
    }

    .hero h1,
    .section-heading h2,
    .insight-panel h2,
    .metric-card strong,
    td {
      color: #0f172a;
    }
  }
`;

export default App;
