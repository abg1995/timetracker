"use client";

import { useState } from "react";

type Range = "today" | "week" | "month" | "year" | "custom";

export default function DateFilter({
  onFilterChange,
}: {
  onFilterChange: (from: Date, to: Date) => void;
}) {
  const [range, setRange] = useState<Range>("week");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const applyRange = (r: Range) => {
    setRange(r);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let fromDate = today;
    let toDate = new Date(now);

    switch (r) {
      case "today":
        break;
      case "week":
        const dayOfWeek = now.getDay() || 7;
        fromDate = new Date(today);
        fromDate.setDate(today.getDate() - dayOfWeek + 1);
        break;
      case "month":
        fromDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case "year":
        fromDate = new Date(now.getFullYear(), 0, 1);
        break;
    }
    onFilterChange(fromDate, toDate);
  };

  const applyCustom = () => {
    if (from && to) {
      onFilterChange(new Date(from), new Date(to));
    }
  };

  const buttons: { label: string; value: Range }[] = [
    { label: "Hoy", value: "today" },
    { label: "Semana", value: "week" },
    { label: "Mes", value: "month" },
    { label: "Año", value: "year" },
    { label: "Personalizado", value: "custom" },
  ];

  return (
    <div className="bg-card p-4 rounded-xl shadow-sm border border-border mb-6">
      <div className="flex flex-wrap gap-2 mb-3">
        {buttons.map((btn) => (
          <button
            key={btn.value}
            onClick={() => applyRange(btn.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              range === btn.value
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>
      {range === "custom" && (
        <div className="flex gap-3 items-center">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="p-2 border rounded"
          />
          <span className="text-muted-foreground">→</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="p-2 border rounded"
          />
          <button
            onClick={applyCustom}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg"
          >
            Aplicar
          </button>
        </div>
      )}
    </div>
  );
}
