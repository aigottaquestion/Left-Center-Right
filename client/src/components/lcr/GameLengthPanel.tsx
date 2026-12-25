import React, { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AbsorbingChainAnalytics, LCRConfig, SimulationBundle } from "@/lib/lcr/types";

interface GameLengthPanelProps {
  config: LCRConfig;
  analytical: AbsorbingChainAnalytics;
  simBundle: SimulationBundle | null;
}

type ViewMode = "both" | "pmf" | "cdf";

interface ChartPoint {
  t: number;
  pmfExact: number | null;
  pmfEmp: number | null;
  pmfAnalyt: number;
  cdfExact: number | null;
  cdfEmp: number | null;
  cdfAnalyt: number;
}

export function GameLengthPanel({ config, analytical, simBundle }: GameLengthPanelProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("both");
  const ek = simBundle?.exactKernel ?? null;
  const emp = simBundle?.empiricalLumped ?? null;

  const { chartData, minT, maxT } = useMemo(() => {
    const meanRef = ek ? ek.expectedActiveTurns : analytical.expectedTurns;
    const sdRef = Math.max(2, ek ? ek.stdActiveTurns : analytical.stdTurns);
    const low = Math.max(1, Math.floor(meanRef - 3.6 * sdRef));
    const maxLen = Math.max(
      analytical.pmf.length - 1,
      ek ? ek.pmf.length - 1 : 0,
      emp ? emp.pmf.length - 1 : 0
    );
    const high = Math.min(maxLen, Math.ceil(meanRef + 4.0 * sdRef));
    // Subsample only if range > 260 points so hover stays razor crisp
    const step = high - low > 260 ? Math.ceil((high - low) / 220) : 1;

    const points: ChartPoint[] = [];
    for (let t = low; t <= high; t += step) {
      points.push({
        t,
        pmfExact: ek ? (ek.pmf[t] ?? 0) * 100 : null,
        pmfEmp: emp ? (emp.pmf[t] ?? 0) * 100 : null,
        pmfAnalyt: (analytical.pmf[t] ?? 0) * 100,
        cdfExact: ek ? (ek.cdf[Math.min(t, ek.cdf.length - 1)] ?? 1) * 100 : null,
        cdfEmp: emp ? (emp.cdf[Math.min(t, emp.cdf.length - 1)] ?? 1) * 100 : null,
        cdfAnalyt: (analytical.cdf[Math.min(t, analytical.cdf.length - 1)] ?? 1) * 100,
      });
    }
    return { chartData: points, minT: low, maxT: high };
  }, [analytical, ek, emp]);

  const meanT = ek ? ek.expectedActiveTurns : analytical.expectedTurns;
  const medianT = ek ? ek.medianActiveTurns : analytical.medianTurns;
  const p05T = ek ? ek.p05ActiveTurns : analytical.p05Turns;
  const p95T = ek ? ek.p95ActiveTurns : analytical.p95Turns;

  return (
    <section className="bg-white border border-[#DDE2EC] rounded-xl p-5 shadow-[0_1px_3px_rgba(27,54,93,0.04)]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display font-bold text-base text-[#141C2B]">
            Absorbing-Time Distribution (Game Length in Active Turns)
          </h3>
          <p className="text-xs text-[#526075] mt-0.5">
            Probability Mass Function <span className="font-mono">P(T = t)</span> and Cumulative
            Distribution <span className="font-mono">P(T ≤ t)</span> across{" "}
            <span className="font-mono font-semibold text-[#1B365D]">
              N={config.numPlayers}, c₀={config.coinsPerPlayer}, r≤{config.maxRolls}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#F1F4F9] p-1 rounded-lg">
          {(
            [
              ["both", "PMF + CDF"],
              ["pmf", "PMF Only"],
              ["cdf", "CDF Only"],
            ] as [ViewMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === mode
                  ? "bg-white text-[#1B365D] shadow-xs"
                  : "text-[#526075] hover:text-[#141C2B]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Legend strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11.5px] mb-3 px-1">
        <span className="flex items-center gap-1.5 text-[#141C2B] font-medium">
          <span className="w-3.5 h-2.5 rounded-xs bg-[#1B365D]/25 border border-[#1B365D]" />
          Exact-Kernel Ensemble {ek ? `(${(ek.nGames / 1000).toFixed(0)}k)` : ""}
        </span>
        <span className="flex items-center gap-1.5 text-[#141C2B] font-medium">
          <span className="w-4 h-0 border-t-2 border-dashed border-[#0E7C7B]" />
          Empirical Lumped Chain ({analytical.numTransientStates} states)
        </span>
        <span className="flex items-center gap-1.5 text-[#141C2B] font-medium">
          <span className="w-4 h-0 border-t-2 border-dotted border-[#D97706]" />
          Analytical {config.occupancyModel === "multinomial" ? "Multinomial" : "Bose-Einstein"}{" "}
          Chain
        </span>
        <span className="flex items-center gap-1.5 text-[#C84B31] font-mono text-[11px] ml-auto">
          Mean = {meanT.toFixed(1)} · 90% CI [{p05T}, {p95T}]
        </span>
      </div>

      {/* Charts */}
      <div
        className={`grid gap-5 ${
          viewMode === "both" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {(viewMode === "both" || viewMode === "pmf") && (
          <div className="bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#526075] mb-2">
              Probability Mass Function P(T = t)
            </div>
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, bottom: 18, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="t"
                    type="number"
                    domain={[minT, maxT]}
                    tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                    label={{
                      value: "Active Turns (Rolls)",
                      position: "insideBottom",
                      offset: -10,
                      style: { fontSize: 11, fill: "#526075" },
                    }}
                  />
                  <YAxis
                    tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                    tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                    width={48}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="bg-[#141C2B] text-white text-xs rounded-lg px-3 py-2 shadow-lg font-mono space-y-1">
                          <div className="font-bold text-[#93C5FD]">Active Turn t = {label}</div>
                          <div className="text-[#CBD5E1] font-sans max-w-[230px]">
                            How likely is the game to finish on exactly this roll.
                          </div>
                          {payload.map((entry) => (
                            <div key={entry.dataKey as string} className="flex justify-between gap-4">
                              <span style={{ color: entry.color }}>{entry.name}:</span>
                              <span className="font-semibold">
                                {Number(entry.value).toFixed(3)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine
                    x={Math.round(meanT)}
                    stroke="#C84B31"
                    strokeDasharray="3 3"
                    strokeWidth={1.5}
                  />
                  {ek && (
                    <Area
                      type="monotone"
                      dataKey="pmfExact"
                      name="Exact-Kernel"
                      stroke="#1B365D"
                      strokeWidth={2}
                      fill="#1B365D"
                      fillOpacity={0.16}
                      isAnimationActive={false}
                    />
                  )}
                  {emp && (
                    <Line
                      type="monotone"
                      dataKey="pmfEmp"
                      name="Empirical Lumped"
                      stroke="#0E7C7B"
                      strokeWidth={2}
                      strokeDasharray="6 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="pmfAnalyt"
                    name="Analytical Lumped"
                    stroke="#D97706"
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {(viewMode === "both" || viewMode === "cdf") && (
          <div className="bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#526075] mb-2">
              Cumulative Distribution P(T ≤ t)
            </div>
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, bottom: 18, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="t"
                    type="number"
                    domain={[minT, maxT]}
                    tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                    label={{
                      value: "Active Turns (Rolls)",
                      position: "insideBottom",
                      offset: -10,
                      style: { fontSize: 11, fill: "#526075" },
                    }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                    width={46}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="bg-[#141C2B] text-white text-xs rounded-lg px-3 py-2 shadow-lg font-mono space-y-1">
                          <div className="font-bold text-[#93C5FD]">Turn t ≤ {label}</div>
                          <div className="text-[#CBD5E1] font-sans max-w-[230px]">
                            Chance the game has already finished by this roll.
                          </div>
                          {payload.map((entry) => (
                            <div key={entry.dataKey as string} className="flex justify-between gap-4">
                              <span style={{ color: entry.color }}>{entry.name}:</span>
                              <span className="font-semibold">
                                {Number(entry.value).toFixed(2)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine
                    x={p05T}
                    stroke="#94A3B8"
                    strokeDasharray="2 3"
                    label={{ value: `P05:${p05T}`, position: "insideTopLeft", fontSize: 10, fill: "#475569" }}
                  />
                  <ReferenceLine
                    x={medianT}
                    stroke="#C84B31"
                    strokeDasharray="3 3"
                    label={{ value: `Med:${medianT}`, position: "insideTop", fontSize: 10, fill: "#C84B31" }}
                  />
                  <ReferenceLine
                    x={p95T}
                    stroke="#94A3B8"
                    strokeDasharray="2 3"
                    label={{ value: `P95:${p95T}`, position: "insideTopRight", fontSize: 10, fill: "#475569" }}
                  />
                  {ek && (
                    <Line
                      type="monotone"
                      dataKey="cdfExact"
                      name="Exact-Kernel"
                      stroke="#1B365D"
                      strokeWidth={2.3}
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  {emp && (
                    <Line
                      type="monotone"
                      dataKey="cdfEmp"
                      name="Empirical Lumped"
                      stroke="#0E7C7B"
                      strokeWidth={2}
                      strokeDasharray="6 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="cdfAnalyt"
                    name="Analytical Lumped"
                    stroke="#D97706"
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Quantile Comparison Strip */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-[#526075] text-left">
              <th className="py-1.5 pr-3 font-semibold">Model</th>
              <th title="Average number of active rolls until one player wins" className="py-1.5 px-2 font-mono text-right">Mean</th>
              <th title="Typical spread around the average game length" className="py-1.5 px-2 font-mono text-right">SD</th>
              <th title="5% of games finish at or before this roll" className="py-1.5 px-2 font-mono text-right">P05</th>
              <th title="25% of games finish at or before this roll" className="py-1.5 px-2 font-mono text-right">P25</th>
              <th title="Half of games finish at or before this roll" className="py-1.5 px-2 font-mono text-right">Median</th>
              <th title="75% of games finish at or before this roll" className="py-1.5 px-2 font-mono text-right">P75</th>
              <th title="95% of games finish at or before this roll" className="py-1.5 px-2 font-mono text-right">P95</th>
              <th title="99% of games finish at or before this roll" className="py-1.5 pl-2 font-mono text-right">P99</th>
            </tr>
          </thead>
          <tbody className="font-mono divide-y divide-[#F1F5F9]">
            {ek && (
              <tr className="text-[#1B365D] font-semibold bg-[#F8FAFC]">
                <td className="py-1.5 pr-3 font-sans">Exact-Kernel Ensemble</td>
                <td className="py-1.5 px-2 text-right">{ek.expectedActiveTurns.toFixed(2)}</td>
                <td className="py-1.5 px-2 text-right">{ek.stdActiveTurns.toFixed(2)}</td>
                <td className="py-1.5 px-2 text-right">{ek.p05ActiveTurns}</td>
                <td className="py-1.5 px-2 text-right">{ek.p25ActiveTurns}</td>
                <td className="py-1.5 px-2 text-right">{ek.medianActiveTurns}</td>
                <td className="py-1.5 px-2 text-right">{ek.p75ActiveTurns}</td>
                <td className="py-1.5 px-2 text-right">{ek.p95ActiveTurns}</td>
                <td className="py-1.5 pl-2 text-right">{ek.p99ActiveTurns}</td>
              </tr>
            )}
            {emp && (
              <tr className="text-[#0E7C7B]">
                <td className="py-1.5 pr-3 font-sans font-medium">Empirical Lumped Chain</td>
                <td className="py-1.5 px-2 text-right">{emp.expectedTurns.toFixed(2)}</td>
                <td className="py-1.5 px-2 text-right">{emp.stdTurns.toFixed(2)}</td>
                <td className="py-1.5 px-2 text-right">{emp.p05Turns}</td>
                <td className="py-1.5 px-2 text-right">{emp.p25Turns}</td>
                <td className="py-1.5 px-2 text-right">{emp.medianTurns}</td>
                <td className="py-1.5 px-2 text-right">{emp.p75Turns}</td>
                <td className="py-1.5 px-2 text-right">{emp.p95Turns}</td>
                <td className="py-1.5 pl-2 text-right">{emp.p99Turns}</td>
              </tr>
            )}
            <tr className="text-[#B45309]">
              <td className="py-1.5 pr-3 font-sans font-medium">
                Analytical {config.occupancyModel === "multinomial" ? "Multinomial" : "Bose-Einstein"}
              </td>
              <td className="py-1.5 px-2 text-right">{analytical.expectedTurns.toFixed(2)}</td>
              <td className="py-1.5 px-2 text-right">{analytical.stdTurns.toFixed(2)}</td>
              <td className="py-1.5 px-2 text-right">{analytical.p05Turns}</td>
              <td className="py-1.5 px-2 text-right">{analytical.p25Turns}</td>
              <td className="py-1.5 px-2 text-right">{analytical.medianTurns}</td>
              <td className="py-1.5 px-2 text-right">{analytical.p75Turns}</td>
              <td className="py-1.5 px-2 text-right">{analytical.p95Turns}</td>
              <td className="py-1.5 pl-2 text-right">{analytical.p99Turns}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
