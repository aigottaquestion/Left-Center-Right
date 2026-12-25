import React, { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  ErrorBar,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LCRConfig, SimulationBundle } from "@/lib/lcr/types";
import { RingDiagram } from "./RingDiagram";

interface SeatWavePanelProps {
  config: LCRConfig;
  simBundle: SimulationBundle | null;
}

export function SeatWavePanel({ config, simBundle }: SeatWavePanelProps) {
  const [hoveredSeat, setHoveredSeat] = useState<number | null>(null);
  const ek = simBundle?.exactKernel ?? null;
  const N = config.numPlayers;
  const uniformPct = 100 / N;

  const { barData, yMin, yMax } = useMemo(() => {
    if (!ek) return { barData: [], yMin: 0, yMax: 10 };
    const rows = ek.seatStats.map((s) => ({
      seat: s.seat,
      winPct: s.winProb * 100,
      err: 1.96 * s.se * 100,
      ciLow: s.ci95Low * 100,
      ciHigh: s.ci95High * 100,
      relPct: s.relVsUniformPct,
      wins: s.wins,
    }));
    const lows = rows.map((r) => r.ciLow);
    const highs = rows.map((r) => r.ciHigh);
    const minV = Math.min(...lows, uniformPct);
    const maxV = Math.max(...highs, uniformPct);
    const pad = Math.max(0.25, (maxV - minV) * 0.25);
    return {
      barData: rows,
      yMin: Math.max(0, Number((minV - pad).toFixed(2))),
      yMax: Number((maxV + pad).toFixed(2)),
    };
  }, [ek, uniformPct]);

  const formatPValue = (p: number): string => {
    if (p < 1e-12) return "< 1e-12";
    if (p < 0.0001) return p.toExponential(1);
    return p.toFixed(4);
  };

  return (
    <section className="bg-white border border-[#DDE2EC] rounded-xl p-5 shadow-[0_1px_3px_rgba(27,54,93,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display font-bold text-base text-[#141C2B]">
            Seat Win-Probability Wave & Ring Topology
          </h3>
          <p className="text-xs text-[#526075] mt-0.5">
            Per-player win probability <span className="font-mono">P(player i wins)</span> with 95%
            confidence intervals vs. uniform fair share{" "}
            <span className="font-mono font-semibold text-[#1B365D]">
              1/{N} = {uniformPct.toFixed(2)}%
            </span>
          </p>
        </div>

        {ek && (
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span title="A fairness check: smaller p-values mean the seat-to-seat differences are unlikely to be random noise." className="px-2.5 py-1 rounded-md bg-[#F1F5FA] border border-[#DDE2EC] text-[#1B365D]">
                χ² = {ek.chiSquareStat.toFixed(1)} (p {formatPValue(ek.chiSquarePValue)})
              </span>
            <span title="The seat with the highest observed chance of winning in the simulation." className="px-2.5 py-1 rounded-md bg-[#E6F4F1] border border-[#0E7C7B]/30 text-[#0A5C5B] font-semibold">
              Peak: Seat {ek.maxSeat.seat} ({(ek.maxSeat.winProb * 100).toFixed(2)}%)
            </span>
            <span title="The seat with the lowest observed chance of winning in the simulation." className="px-2.5 py-1 rounded-md bg-[#FDF2EF] border border-[#C84B31]/30 text-[#A83820] font-semibold">
              Trough: Seat {ek.minSeat.seat} ({(ek.minSeat.winProb * 100).toFixed(2)}%)
            </span>
          </div>
        )}
      </div>

      {!ek ? (
        <div className="h-[310px] rounded-lg bg-[#FAFBFD] border border-[#E8ECF4] flex items-center justify-center text-sm text-[#526075] font-mono">
          Computing exact-kernel seat win probabilities...
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Bar Chart with 95% CIs */}
          <div className="xl:col-span-8 bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3 flex flex-col">
            <div className="flex items-center justify-between text-[11px] text-[#526075] mb-2">
              <span className="font-semibold uppercase tracking-wider">
                Turn-Order Win Probability Across Seats 0–{N - 1}
              </span>
              <span className="font-mono">Hover bars or ring nodes to inspect</span>
            </div>

            <div className="h-[295px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={barData}
                  margin={{ top: 12, right: 16, bottom: 20, left: 4 }}
                  onMouseMove={(state) => {
                    if (state && typeof state.activeTooltipIndex === "number") {
                      setHoveredSeat(state.activeTooltipIndex);
                    }
                  }}
                  onMouseLeave={() => setHoveredSeat(null)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="seat"
                    tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                    label={{
                      value: "Player Seat Index (Seat 0 Rolls First)",
                      position: "insideBottom",
                      offset: -11,
                      style: { fontSize: 11, fill: "#526075" },
                    }}
                  />
                  <YAxis
                    domain={[yMin, yMax]}
                    tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                    tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                    width={50}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(27, 54, 93, 0.06)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#141C2B] text-white text-xs rounded-lg px-3 py-2 shadow-lg font-mono space-y-1">
                          <div className="font-bold text-[#93C5FD]">Seat {d.seat}</div>
                          <div className="text-[#CBD5E1] font-sans max-w-[240px]">
                            This seat&apos;s estimated chance of being the final winner.
                          </div>
                          <div>Win Prob: {d.winPct.toFixed(3)}%</div>
                          <div className="text-[#CBD5E1]">
                            95% CI: [{d.ciLow.toFixed(3)}%, {d.ciHigh.toFixed(3)}%]
                          </div>
                          <div
                            className={
                              d.relPct >= 0 ? "text-[#5EEAD4] font-semibold" : "text-[#FCA5A5] font-semibold"
                            }
                          >
                            vs Fair Share: {d.relPct >= 0 ? "+" : ""}
                            {d.relPct.toFixed(2)}%
                          </div>
                          <div className="text-[#94A3B8] font-sans">
                            Fair share means every seat would win equally: {uniformPct.toFixed(2)}%.
                          </div>
                          <div className="text-[#94A3B8]">
                            Wins: {d.wins.toLocaleString()} / {ek.nGames.toLocaleString()}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine
                    y={uniformPct}
                    stroke="#141C2B"
                    strokeDasharray="5 4"
                    strokeWidth={1.4}
                  />
                  <Bar dataKey="winPct" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                    {barData.map((entry) => {
                      const isPeak = entry.seat === ek.maxSeat.seat;
                      const isTrough = entry.seat === ek.minSeat.seat;
                      const isHov = hoveredSeat === entry.seat;
                      let fill = entry.winPct >= uniformPct ? "#1A8C8B" : "#6B829E";
                      if (isPeak) fill = "#0B6E6D";
                      if (isTrough) fill = "#C84B31";
                      return (
                        <Cell
                          key={entry.seat}
                          fill={fill}
                          fillOpacity={isHov ? 1 : 0.86}
                          stroke={isHov ? "#141C2B" : "none"}
                          strokeWidth={isHov ? 1.8 : 0}
                        />
                      );
                    })}
                    <ErrorBar dataKey="err" width={4} strokeWidth={1.3} stroke="#1E293B" />
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Interactive Circular Table Ring */}
          <div className="xl:col-span-4">
            <RingDiagram
              seatStats={ek.seatStats}
              hoveredSeat={hoveredSeat}
              onHoverSeat={setHoveredSeat}
              minSeat={ek.minSeat.seat}
              maxSeat={ek.maxSeat.seat}
            />
          </div>
        </div>
      )}
    </section>
  );
}
