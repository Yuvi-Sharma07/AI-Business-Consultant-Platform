import React from "react";
import { FigureCaption } from "./ui";

// Monthly revenue of the bundled sample dataset, in $K (Jan 2024 to Dec 2025)
const SAMPLE = [118, 97, 126, 131, 139, 141, 117, 117, 138, 154, 167, 138, 108, 95, 161, 187, 201, 238, 214, 202, 132, 143, 149, 144];

const sparkPath = (() => {
  const w = 440, h = 120, max = 250;
  return SAMPLE.map((v, i) => `${i === 0 ? "M" : "L"}${((i / (SAMPLE.length - 1)) * w).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`).join(" ");
})();

export const AuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
    <section className="flex flex-col justify-between gap-12 border-b border-line bg-card px-6 py-8 lg:border-b-0 lg:border-r lg:px-16 lg:py-12">
      <div className="flex items-center gap-2.5">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <rect x="2" y="11" width="4" height="7" rx="1" fill="#1f1b16" />
          <rect x="8" y="6" width="4" height="12" rx="1" fill="#1f1b16" />
          <rect x="14" y="2" width="4" height="16" rx="1" fill="#24408e" />
        </svg>
        <span className="font-serif text-lg leading-none">AI Consultant</span>
      </div>

      <div className="max-w-xl">
        <h1 className="font-serif text-4xl font-normal leading-[1.08] tracking-[-0.02em] text-ink lg:text-6xl lg:tracking-[-0.03em]">
          Sales data, read like a board report
        </h1>
        <p className="mt-6 max-w-md text-lg leading-7 text-ink-2">
          Upload a CSV and get a cleaned dataset, an overview of revenue and profit, answers to plain-English questions, forecasts and a PDF brief.
        </p>

        <figure className="mt-12 hidden max-w-md sm:block">
          <svg viewBox="0 0 440 120" className="h-28 w-full overflow-visible" role="img" aria-label="Monthly revenue of the sample dataset, January 2024 to December 2025">
            <line x1="0" y1="120" x2="440" y2="120" stroke="rgba(31,27,22,0.18)" />
            <line x1="0" y1="60" x2="440" y2="60" stroke="rgba(31,27,22,0.08)" />
            <path d={sparkPath} fill="none" stroke="#24408e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <FigureCaption n={1}>Monthly revenue of the sample dataset, Jan 2024 – Dec 2025</FigureCaption>
        </figure>
      </div>

      <p className="text-sm text-ink-3">Read-only SQL · Role-based access · Audit log of every action</p>
    </section>

    <main className="flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">{children}</div>
    </main>
  </div>
);
