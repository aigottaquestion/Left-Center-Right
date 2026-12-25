import React from "react";
import type { SeatStat } from "@/lib/lcr/types";

interface RingDiagramProps {
  seatStats: SeatStat[];
  hoveredSeat: number | null;
  onHoverSeat: (seat: number | null) => void;
  minSeat: number;
  maxSeat: number;
}

export function RingDiagram({
  seatStats,
  hoveredSeat,
  onHoverSeat,
  minSeat,
  maxSeat,
}: RingDiagramProps) {
  const N = seatStats.length;
  const size = 290;
  const cx = size / 2;
  const cy = size / 2;
  const ringR = 104;
  const uniformPct = 100 / N;

  const activeStat =
    hoveredSeat !== null ? seatStats[hoveredSeat] : seatStats[maxSeat] ?? seatStats[0];

  const maxAbsRel = Math.max(
    1,
    ...seatStats.map((s) => Math.abs(s.relVsUniformPct))
  );

  function seatColor(s: SeatStat): string {
    if (s.seat === maxSeat) return "#0B6E6D";
    if (s.seat === minSeat) return "#C84B31";
    const norm = s.relVsUniformPct / maxAbsRel; // -1..1
    if (norm >= 0) {
      // Blend neutral teal -> strong teal
      return norm > 0.45 ? "#148F8D" : "#5AAFA9";
    }
    return norm < -0.45 ? "#D16B54" : "#8FA1B8";
  }

  return (
    <div className="flex flex-col items-center justify-center bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3 h-full">
      <div className="w-full flex items-center justify-between mb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
          Ring Topology View
        </span>
        <span className="text-[10.5px] font-mono text-[#64748B]">Clockwise 0 → {N - 1}</span>
      </div>

      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[290px] h-auto select-none"
        role="img"
        aria-label={`Circular table ring showing ${N} seats colored by win probability edge`}
      >
        {/* Subtle orbit guide */}
        <circle
          cx={cx}
          cy={cy}
          r={ringR}
          fill="none"
          stroke="#CBD5E1"
          strokeWidth={1.6}
          strokeDasharray="4 4"
        />

        {/* Clockwise direction indicator arc near top-right */}
        <path
          d={`M ${cx + 22} ${cy - ringR - 14} A ${ringR + 14} ${ringR + 14} 0 0 1 ${
            cx + 68
          } ${cy - ringR + 12}`}
          fill="none"
          stroke="#94A3B8"
          strokeWidth={1.2}
          markerEnd="url(#ring-arrow)"
        />
        <defs>
          <marker
            id="ring-arrow"
            viewBox="0 0 8 8"
            refX="6"
            refY="4"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill="#94A3B8" />
          </marker>
        </defs>

        {/* Neighbor pass lines when a seat is hovered */}
        {hoveredSeat !== null && N >= 2 && (() => {
          const leftIdx = (hoveredSeat - 1 + N) % N;
          const rightIdx = (hoveredSeat + 1) % N;
          const pt = (idx: number) => {
            const a = -Math.PI / 2 + (2 * Math.PI * idx) / N;
            return { x: cx + ringR * Math.cos(a), y: cy + ringR * Math.sin(a) };
          };
          const pCur = pt(hoveredSeat);
          const pLeft = pt(leftIdx);
          const pRight = pt(rightIdx);
          return (
            <g>
              <line
                x1={pCur.x}
                y1={pCur.y}
                x2={cx}
                y2={cy}
                stroke="#C84B31"
                strokeWidth={1.6}
                strokeDasharray="3 2"
                strokeOpacity={0.75}
              />
              <line
                x1={pCur.x}
                y1={pCur.y}
                x2={pLeft.x}
                y2={pLeft.y}
                stroke="#1B365D"
                strokeWidth={2}
                strokeOpacity={0.7}
              />
              <line
                x1={pCur.x}
                y1={pCur.y}
                x2={pRight.x}
                y2={pRight.y}
                stroke="#0E7C7B"
                strokeWidth={2}
                strokeOpacity={0.7}
              />
            </g>
          );
        })()}

        {/* Central Absorbing Pot Readout */}
        <circle
          cx={cx}
          cy={cy}
          r={54}
          fill="#FFFFFF"
          stroke={hoveredSeat !== null ? "#1B365D" : "#D5DCE8"}
          strokeWidth={hoveredSeat !== null ? 2 : 1.4}
        />
        {activeStat && (
          <g textAnchor="middle">
            <text
              x={cx}
              y={cy - 22}
              fontSize="9.5"
              fontWeight="600"
              fill="#64748B"
              fontFamily="Inter, sans-serif"
            >
              {hoveredSeat !== null ? "SELECTED SEAT" : "PEAK SEAT"}
            </text>
            <text
              x={cx}
              y={cy - 4}
              fontSize="15"
              fontWeight="700"
              fill="#1B365D"
              fontFamily="Space Grotesk, sans-serif"
            >
              Seat {activeStat.seat}
            </text>
            <text
              x={cx}
              y={cy + 14}
              fontSize="14"
              fontWeight="700"
              fill={activeStat.relVsUniformPct >= 0 ? "#0E7C7B" : "#C84B31"}
              fontFamily="JetBrains Mono, monospace"
            >
              {(activeStat.winProb * 100).toFixed(2)}%
            </text>
            <text
              x={cx}
              y={cy + 29}
              fontSize="10"
              fontWeight="600"
              fill="#526075"
              fontFamily="JetBrains Mono, monospace"
            >
              {activeStat.relVsUniformPct >= 0 ? "+" : ""}
              {activeStat.relVsUniformPct.toFixed(1)}% vs {uniformPct.toFixed(1)}%
            </text>
          </g>
        )}

        {/* Seat Nodes */}
        {seatStats.map((s) => {
          const angle = -Math.PI / 2 + (2 * Math.PI * s.seat) / N;
          const x = cx + ringR * Math.cos(angle);
          const y = cy + ringR * Math.sin(angle);
          const isHov = hoveredSeat === s.seat;
          const baseR = N <= 12 ? 12.5 : N <= 22 ? 9.6 : 7.4;
          const r = isHov ? baseR + 3 : s.seat === maxSeat || s.seat === minSeat ? baseR + 1.3 : baseR;
          const labelR = ringR + (N <= 16 ? 21 : 18.5);
          const lx = cx + labelR * Math.cos(angle);
          const ly = cy + labelR * Math.sin(angle);

          return (
            <g
              key={s.seat}
              onMouseEnter={() => onHoverSeat(s.seat)}
              onMouseLeave={() => onHoverSeat(null)}
              className="cursor-pointer"
            >
              <title>
                Seat {s.seat}: {(s.winProb * 100).toFixed(2)}% chance to win; {s.relVsUniformPct >= 0 ? "+" : ""}
                {s.relVsUniformPct.toFixed(2)}% versus equal-share expectation.
              </title>
              <circle
                cx={x}
                cy={y}
                r={r}
                fill={seatColor(s)}
                stroke={isHov ? "#141C2B" : "#FFFFFF"}
                strokeWidth={isHov ? 2.4 : 1.5}
              />
              {N <= 24 && (
                <text
                  x={x}
                  y={y + 3.2}
                  textAnchor="middle"
                  fontSize={N <= 14 ? "9.5" : "8"}
                  fontWeight="700"
                  fill="#FFFFFF"
                  fontFamily="JetBrains Mono, monospace"
                  pointerEvents="none"
                >
                  {s.seat}
                </text>
              )}
              {s.seat === 0 && (
                <text
                  x={lx}
                  y={ly + 3}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#1B365D"
                  fontFamily="Inter, sans-serif"
                >
                  START
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="w-full flex items-center justify-center gap-3 text-[10.5px] text-[#526075] mt-1">
        <span title="Lowest observed win probability" className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C84B31]" /> Trough
        </span>
        <span title="Below the equal-share probability 1/N" className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#8FA1B8]" /> Below 1/N
        </span>
        <span title="Above the equal-share probability 1/N" className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#148F8D]" /> Above 1/N
        </span>
        <span title="Highest observed win probability" className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0B6E6D]" /> Peak
        </span>
      </div>
    </div>
  );
}
