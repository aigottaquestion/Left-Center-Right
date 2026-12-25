import React, { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  EXACT_20P_ENDGAME_BENCHMARKS,
  EXACT_SMALL_N_BENCHMARKS,
} from "@/lib/lcr/benchmarks";
import {
  countLumpedTransientStates,
  exactTotalMicroStatesLog10,
} from "@/lib/lcr/combinatorics";
import type {
  AbsorbingChainAnalytics,
  ExactMicroResult,
  LCRConfig,
  SimulationBundle,
} from "@/lib/lcr/types";

interface ValidationPanelProps {
  config: LCRConfig;
  analytical: AbsorbingChainAnalytics;
  simBundle: SimulationBundle | null;
  exactMicro: ExactMicroResult;
}

export function ValidationPanel({
  config,
  analytical,
  simBundle,
  exactMicro,
}: ValidationPanelProps) {
  const scalingSeries = useMemo(() => {
    const pts = [];
    for (let n = 2; n <= 30; n++) {
      const cTot = n * config.coinsPerPlayer;
      const logExact = exactTotalMicroStatesLog10(n, cTot);
      const lumped = countLumpedTransientStates(n, cTot);
      pts.push({
        N: n,
        logExact: Number(logExact.toFixed(2)),
        logLumped: Number(Math.log10(Math.max(1, lumped)).toFixed(2)),
        lumpedStates: lumped,
      });
    }
    return pts;
  }, [config.coinsPerPlayer]);

  return (
    <section className="bg-white border border-[#DDE2EC] rounded-xl p-5 shadow-[0_1px_3px_rgba(27,54,93,0.04)] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-base text-[#141C2B]">
            Cross-Model Validation, Exact Benchmarks & Combinatorial Scaling
          </h3>
          <p className="text-xs text-[#526075] mt-0.5">
            Ground-truth verification against the exact sparse-linear{" "}
            <span className="font-mono">LeftCenterRight</span> solver and state-space compression
            from <span className="font-mono">N = 2</span> to <span className="font-mono">30</span>
          </p>
        </div>

        {exactMicro.feasible && exactMicro.expectedTurns !== undefined && (
          <div className="px-3 py-1.5 rounded-lg bg-[#E6F4F1] border border-[#0E7C7B]/35 text-xs font-mono text-[#0A5C5B]">
            <strong>Live Exact Browser Solve</strong> (N={config.numPlayers}, c₀=
            {config.coinsPerPlayer}):{" "}
            <strong>{exactMicro.expectedTurns.toFixed(5)}</strong> active turns (
            {exactMicro.elapsedMs?.toFixed(1)} ms)
            {simBundle && (
              <span className="ml-2 text-[#1B365D]">
                · Analyt err:{" "}
                {(
                  ((analytical.expectedTurns - exactMicro.expectedTurns) /
                    exactMicro.expectedTurns) *
                  100
                ).toFixed(2)}
                %
              </span>
            )}
          </div>
        )}
      </div>

      {/* Top row: Combinatorial scaling chart + Exact Small-N validation table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#526075] mb-2">
            State-Space Explosion (log₁₀ States at c₀ = {config.coinsPerPlayer})
          </div>
          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scalingSeries} margin={{ top: 10, right: 16, bottom: 18, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="N"
                  tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                  label={{
                    value: "Players (N)",
                    position: "insideBottom",
                    offset: -10,
                    style: { fontSize: 11, fill: "#526075" },
                  }}
                />
                <YAxis
                  tickFormatter={(v) => `10^${v}`}
                  tick={{ fontSize: 10.5, fill: "#526075", fontFamily: "JetBrains Mono" }}
                  width={48}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return (
                        <div className="bg-[#141C2B] text-white text-xs rounded-lg px-3 py-2 shadow-lg font-mono space-y-1">
                          <div className="font-bold text-[#93C5FD]">
                            N = {label} players (C = {Number(label) * config.coinsPerPlayer} coins)
                          </div>
                          <div className="text-[#CBD5E1] font-sans max-w-[250px]">
                            This compares the huge player-by-player state space with the smaller compressed model.
                          </div>
                        <div className="text-[#FCA5A5]">
                          Exact micro-states: ~10^{row.logExact}
                        </div>
                        <div className="text-[#5EEAD4]">
                          Lumped (k,m): {row.lumpedStates.toLocaleString()} states (10^
                          {row.logLumped})
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <ReferenceLine
                  x={config.numPlayers}
                  stroke="#1B365D"
                  strokeDasharray="4 3"
                  label={{
                    value: `Current N=${config.numPlayers}`,
                    position: "insideTopRight",
                    fontSize: 10,
                    fill: "#1B365D",
                  }}
                />
                <ReferenceLine
                  y={7.5}
                  stroke="#94A3B8"
                  strokeDasharray="2 3"
                  label={{
                    value: "RAM Wall (~3e7)",
                    position: "insideBottomRight",
                    fontSize: 9.5,
                    fill: "#64748B",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="logExact"
                  name="Exact Micro-States (all layers)"
                  stroke="#C84B31"
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="logLumped"
                  name="Lumped (k, m) Transient States"
                  stroke="#0E7C7B"
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Exact Small-N Ground Truth Table */}
        <div className="xl:col-span-6 bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3 overflow-x-auto">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#526075] mb-2">
            Exact Micro-State Ground Truth vs. Lumped Models (c₀ = 3, r_max = 3)
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DDE2EC] text-[#526075] text-left">
                <th className="py-1.5 pr-2 font-mono">N</th>
                <th title="All player-by-player coin configurations across every transient layer." className="py-1.5 px-2 font-mono text-right">Exact States</th>
                <th title="Compressed states identified only by total coins remaining and active-player count." className="py-1.5 px-2 font-mono text-right">Lumped</th>
                <th title="Exact average game length from the full micro-state solver." className="py-1.5 px-2 font-mono text-right">Exact E[T]</th>
                <th title="Analytical expected length using the multinomial closure." className="py-1.5 px-2 font-mono text-right">Analyt-MN</th>
                <th title="Expected length estimated from simulated transitions between compressed states." className="py-1.5 pl-2 font-mono text-right">Emp Lumped</th>
              </tr>
            </thead>
            <tbody className="font-mono divide-y divide-[#EEF2F7]">
              {EXACT_SMALL_N_BENCHMARKS.map((row) => (
                <tr
                  key={row.N}
                  className={
                    row.N === config.numPlayers && config.coinsPerPlayer === 3
                      ? "bg-[#E6F4F1]/60 font-semibold"
                      : ""
                  }
                >
                  <td className="py-1.5 pr-2 text-[#1B365D] font-bold">{row.N}</td>
                  <td className="py-1.5 px-2 text-right text-[#C84B31]">
                    {row.exactMicroStatesAllLayers}
                  </td>
                  <td className="py-1.5 px-2 text-right text-[#0E7C7B]">
                    {row.lumpedTransientStates}
                  </td>
                  <td className="py-1.5 px-2 text-right font-semibold text-[#141C2B]">
                    {row.exactEV.toFixed(4)}
                  </td>
                  <td className="py-1.5 px-2 text-right text-[#B45309]">
                    {row.analyticalMultinomialEV.toFixed(4)}
                  </td>
                  <td className="py-1.5 pl-2 text-right text-[#0E7C7B]">
                    {row.empiricalLumpedEV.toFixed(4)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#EEF3F9] font-semibold">
                <td className="py-1.5 pr-2 text-[#1B365D]">20</td>
                <td className="py-1.5 px-2 text-right text-[#C84B31]">7.07e+19</td>
                <td className="py-1.5 px-2 text-right text-[#0E7C7B]">950</td>
                <td className="py-1.5 px-2 text-right text-[#64748B] font-sans italic">
                  intractable
                </td>
                <td className="py-1.5 px-2 text-right text-[#B45309]">191.0003</td>
                <td className="py-1.5 pl-2 text-right text-[#0E7C7B]">187.9800</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom row: Exact 20-Player Endgame k=1..5 */}
      <div className="bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
            Exact 20-Player Micro-State Endgame Layers (k = 1 to 5 Remaining Coins)
          </span>
          <span className="text-[11px] text-[#526075]">
            Solved exactly via <span className="font-mono">ExactSymmetricLCR</span> — quantifies
            ring-spacing delay when final coins are separated
          </span>
        </div>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#DDE2EC] text-[#526075] text-left">
              <th className="py-1.5 pr-2 font-mono">Coins k</th>
              <th title="Unique rotationally equivalent endgame arrangements." className="py-1.5 px-2 font-mono text-right">Symmetric States</th>
              <th title="Arrangements expanded by whose turn it is." className="py-1.5 px-2 font-mono text-right">Full (state, turn)</th>
              <th title="Average rolls left when the remaining coins are next to one another." className="py-1.5 px-2 font-mono text-right">Adjacent Singles E[T]</th>
              <th title="Average rolls left when the remaining coins are spread around the table." className="py-1.5 px-2 font-mono text-right">Evenly Spread E[T]</th>
              <th title="How much longer the evenly spread arrangement takes than adjacent coins." className="py-1.5 pl-2 font-mono text-right">Spacing Premium</th>
            </tr>
          </thead>
          <tbody className="font-mono divide-y divide-[#EEF2F7]">
            {EXACT_20P_ENDGAME_BENCHMARKS.map((r) => (
              <tr key={r.k}>
                <td className="py-1.5 pr-2 font-bold text-[#1B365D]">k = {r.k}</td>
                <td className="py-1.5 px-2 text-right">{r.symmetricStates.toLocaleString()}</td>
                <td className="py-1.5 px-2 text-right text-[#64748B]">
                  {r.fullStates.toLocaleString()}
                </td>
                <td className="py-1.5 px-2 text-right text-[#0E7C7B] font-semibold">
                  {r.adjacentSinglesEV.toFixed(4)}
                </td>
                <td className="py-1.5 px-2 text-right text-[#C84B31] font-semibold">
                  {r.evenlySpreadEV.toFixed(4)}
                </td>
                <td className="py-1.5 pl-2 text-right text-[#141C2B]">
                  {r.k === 1 ? "—" : `+${r.topologyPremiumPct.toFixed(1)}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
