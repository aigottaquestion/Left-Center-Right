import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Shuffle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { sampleSingleGameTrajectory } from "@/lib/lcr/simulationEngine";
import type {
  AbsorbingChainAnalytics,
  LCRConfig,
  SampleTrajectory,
  SimulationBundle,
} from "@/lib/lcr/types";

interface StateTrajectoryPanelProps {
  config: LCRConfig;
  analytical: AbsorbingChainAnalytics;
  simBundle: SimulationBundle | null;
}

/** Viridis-inspired YlGnBu perceptual ramp for log10 expected visits [-3.0, +0.6]. */
function occupancyColor(log10Val: number): string {
  const t = Math.max(0, Math.min(1, (log10Val + 3.0) / 3.6));
  // 5-stop YlGnBu ramp: #FAFCE6 -> #A1DAB4 -> #41B6C4 -> #2C7FB8 -> #1B365D
  const stops: [number, number, number][] = [
    [250, 252, 230],
    [161, 218, 180],
    [65, 182, 196],
    [44, 127, 184],
    [27, 54, 93],
  ];
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const c0 = stops[idx];
  const c1 = stops[idx + 1];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
  return `rgb(${r},${g},${b})`;
}

export function StateTrajectoryPanel({
  config,
  analytical,
  simBundle,
}: StateTrajectoryPanelProps) {
  const N = config.numPlayers;
  const C = N * config.coinsPerPlayer;

  const [occSource, setOccSource] = useState<"empirical" | "analytical">("empirical");
  const [sampleSeed, setSampleSeed] = useState<number>(4242);
  const [showSample, setShowSample] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [hoverCell, setHoverCell] = useState<{
    k: number;
    m: number;
    occ: number;
    remTurns: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeChain: AbsorbingChainAnalytics =
    occSource === "empirical" && simBundle ? simBundle.empiricalLumped : analytical;

  // Sample a fresh exact-kernel trajectory whenever config or sampleSeed changes
  const trajectory: SampleTrajectory = useMemo(() => {
    return sampleSingleGameTrajectory(
      config.numPlayers,
      config.coinsPerPlayer,
      config.maxRolls,
      sampleSeed
    );
  }, [config.numPlayers, config.coinsPerPlayer, config.maxRolls, sampleSeed]);

  // Reset step cursor to full trajectory whenever config changes
  useEffect(() => {
    setIsPlaying(false);
    setStepIdx(trajectory.steps.length - 1);
  }, [trajectory]);

  // Replay timer
  useEffect(() => {
    if (!isPlaying) return;
    const total = trajectory.steps.length;
    const intervalMs = total > 250 ? 22 : total > 100 ? 35 : 60;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev + 1 >= total) {
          setIsPlaying(false);
          return total - 1;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, trajectory.steps.length]);

  // Layout geometry for Canvas heatmap
  const PAD = { left: 46, right: 16, top: 14, bottom: 34 };
  const CANVAS_W = 640;
  const CANVAS_H = 310;
  const plotW = CANVAS_W - PAD.left - PAD.right;
  const plotH = CANVAS_H - PAD.top - PAD.bottom;

  // Map (k, m) -> canvas pixel centers. Game flows LEFT (k=C) -> RIGHT (k=1)
  const kSpan = Math.max(1, C - 1); // k from C down to 1
  const mSpan = Math.max(1, N - 1); // m from 1 up to N
  const xForK = (k: number) => PAD.left + ((C - k) / kSpan) * plotW;
  const yForM = (m: number) => PAD.top + plotH - ((m - 1) / mSpan) * plotH;

  // Draw Canvas heatmap + mean trajectory + sample game trajectory
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = "#F7F9FC";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Plot box
    ctx.fillStyle = "#F1F5F9";
    ctx.fillRect(PAD.left, PAD.top, plotW, plotH);

    // Cell dimensions
    const cellW = Math.max(2, plotW / kSpan);
    const cellH = Math.max(3, plotH / mSpan);

    // Draw occupancy cells for k=2..C, m=2..min(k, N)
    for (let k = 2; k <= C; k++) {
      const mMax = Math.min(k, N);
      for (let m = 2; m <= mMax; m++) {
        const occ = activeChain.occupancyGrid[k * (N + 1) + m];
        if (occ <= 1e-4) continue;
        const x = xForK(k) - cellW * 0.5;
        const y = yForM(m) - cellH * 0.5;
        ctx.fillStyle = occupancyColor(Math.log10(occ));
        ctx.fillRect(x, y, cellW + 0.6, cellH + 0.6);
      }
    }

    // Subtle gridlines & axes
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;
    ctx.strokeRect(PAD.left, PAD.top, plotW, plotH);

    // X-axis ticks (k from C down to 2)
    ctx.fillStyle = "#526075";
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    const xTickCount = Math.min(7, C);
    for (let i = 0; i <= xTickCount; i++) {
      const kVal = Math.max(1, Math.round(C - (i / xTickCount) * (C - 1)));
      const x = xForK(kVal);
      ctx.beginPath();
      ctx.moveTo(x, PAD.top + plotH);
      ctx.lineTo(x, PAD.top + plotH + 4);
      ctx.stroke();
      ctx.fillText(String(kVal), x, PAD.top + plotH + 15);
    }

    // Y-axis ticks (m from 1 to N)
    ctx.textAlign = "right";
    const yTicks = N <= 8 ? N : 5;
    for (let i = 0; i <= yTicks; i++) {
      const mVal = Math.max(1, Math.round(1 + (i / yTicks) * (N - 1)));
      const y = yForM(mVal);
      ctx.beginPath();
      ctx.moveTo(PAD.left - 4, y);
      ctx.lineTo(PAD.left, y);
      ctx.stroke();
      ctx.fillText(String(mVal), PAD.left - 7, y + 3.5);
    }

    // Axis titles
    ctx.fillStyle = "#475569";
    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Total Coins Remaining (k)  [Game Flows Left → Right]", PAD.left + plotW / 2, CANVAS_H - 4);
    ctx.save();
    ctx.translate(13, PAD.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("Active Players (m)", 0, 0);
    ctx.restore();

    // Mean trajectory E[m | k] in Signal Vermilion
    ctx.beginPath();
    let started = false;
    for (let k = C; k >= 2; k--) {
      const meanM = activeChain.meanActiveByCoins[k];
      if (!Number.isFinite(meanM)) continue;
      const x = xForK(k);
      const y = yForM(meanM);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = "#C84B31";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Sample game path replay overlay
    if (showSample && trajectory.steps.length > 1) {
      const maxIdx = Math.min(stepIdx, trajectory.steps.length - 1);
      ctx.beginPath();
      for (let i = 0; i <= maxIdx; i++) {
        const st = trajectory.steps[i];
        const x = xForK(st.k);
        const y = yForM(st.m);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Current marker
      const cur = trajectory.steps[maxIdx];
      const cx = xForK(cur.k);
      const cy = yForM(cur.m);
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#F59E0B";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#141C2B";
      ctx.stroke();
    }

    // Start marker (C, N)
    ctx.beginPath();
    ctx.arc(xForK(C), yForM(N), 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1B365D";
    ctx.stroke();

    // Hovered cell highlight
    if (hoverCell) {
      const hx = xForK(hoverCell.k);
      const hy = yForM(hoverCell.m);
      ctx.strokeStyle = "#141C2B";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(hx - cellW * 0.5, hy - cellH * 0.5, cellW, cellH);
    }
  }, [activeChain, C, N, trajectory, stepIdx, showSample, hoverCell]);

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const py = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    if (px < PAD.left || px > PAD.left + plotW || py < PAD.top || py > PAD.top + plotH) {
      setHoverCell(null);
      return;
    }
    const k = Math.max(2, Math.min(C, Math.round(C - ((px - PAD.left) / plotW) * kSpan)));
    const m = Math.max(2, Math.min(Math.min(k, N), Math.round(1 + ((PAD.top + plotH - py) / plotH) * mSpan)));
    const idx = k * (N + 1) + m;
    setHoverCell({
      k,
      m,
      occ: activeChain.occupancyGrid[idx] ?? 0,
      remTurns: activeChain.expectedRemainingGrid[idx] ?? 0,
    });
  };

  // Absorption distribution bar data (k = 1..6)
  const absorptionData = useMemo(() => {
    const maxK = Math.min(6, C);
    const ek = simBundle?.exactKernel ?? null;
    const emp = simBundle?.empiricalLumped ?? null;
    const rows = [];
    for (let k = 1; k <= maxK; k++) {
      rows.push({
        k: `${k} ${k === 1 ? "coin" : "coins"}`,
        exactKernel: ek ? Number(((ek.winCoinProbs[k - 1] ?? 0) * 100).toFixed(2)) : null,
        empLumped: emp ? Number(((emp.winCoinProbs[k - 1] ?? 0) * 100).toFixed(2)) : null,
        analytLumped: Number(((analytical.winCoinProbs[k - 1] ?? 0) * 100).toFixed(2)),
      });
    }
    return rows;
  }, [analytical, simBundle, C]);

  const curStep = trajectory.steps[Math.min(stepIdx, trajectory.steps.length - 1)];

  return (
    <section className="bg-white border border-[#DDE2EC] rounded-xl p-5 shadow-[0_1px_3px_rgba(27,54,93,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display font-bold text-base text-[#141C2B]">
            Macro-State Absorbing Markov Chain Trajectories & Absorption
          </h3>
          <p className="text-xs text-[#526075] mt-0.5">
            Fundamental-matrix expected visits{" "}
            <span title="The expected number of times the game visits each temporary state before someone wins." className="font-mono underline decoration-dotted">N = (I − Q)⁻¹</span> in{" "}
            <span className="font-mono">(k, m)</span> state space with live single-game replay and
            winner coin absorption <span title="The probability distribution for how many coins the winner holds when the game ends." className="font-mono underline decoration-dotted">B = (I − Q)⁻¹R</span>
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#F1F4F9] p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setOccSource("empirical")}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              occSource === "empirical"
                ? "bg-white text-[#1B365D] shadow-xs"
                : "text-[#526075] hover:text-[#141C2B]"
            }`}
          >
            Empirical Lumped N
          </button>
          <button
            type="button"
            onClick={() => setOccSource("analytical")}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              occSource === "analytical"
                ? "bg-white text-[#1B365D] shadow-xs"
                : "text-[#526075] hover:text-[#141C2B]"
            }`}
          >
            Analytical Lumped N
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Occupancy Heatmap + Live Replay */}
        <div className="xl:col-span-7 space-y-3">
          <div className="bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px]">
              <div className="flex items-center gap-3 text-[#526075]">
                <span className="flex items-center gap-1.5 font-medium text-[#141C2B]">
                  <span className="w-3.5 h-0.5 bg-[#C84B31] inline-block" /> Mean E[m | k]
                </span>
                <span className="flex items-center gap-1.5 font-medium text-[#141C2B]">
                  <span className="w-3.5 h-0.5 bg-[#F59E0B] inline-block" /> Sample Path
                </span>
              </div>
              <div className="font-mono text-[#1B365D]">
                {hoverCell ? (
                  <span>
                    <span title="k is the total coins still in play; m is the number of players who currently hold at least one coin.">
                      k={hoverCell.k}, m={hoverCell.m}
                    </span>{" "}· visits={hoverCell.occ.toFixed(3)} · rem={hoverCell.remTurns.toFixed(1)}t
                  </span>
                ) : (
                  <span className="text-[#64748B]">Hover grid: expected visits and rolls left</span>
                )}
              </div>
            </div>

            <canvas
              ref={canvasRef}
              onMouseMove={handleCanvasMove}
              onMouseLeave={() => setHoverCell(null)}
              className="w-full h-auto rounded border border-[#E2E8F0] cursor-crosshair block"
            />

            {/* Colorbar legend */}
            <div className="mt-2 flex items-center justify-between gap-3 text-[10.5px] font-mono text-[#526075]">
              <span>log₁₀ Expected Visits:</span>
              <div className="flex-1 max-w-[260px] flex items-center gap-2">
                <span>10⁻³</span>
                <div
                  className="h-2.5 flex-1 rounded-full border border-[#CBD5E1]"
                  style={{
                    background:
                      "linear-gradient(90deg, rgb(250,252,230) 0%, rgb(161,218,180) 25%, rgb(65,182,196) 50%, rgb(44,127,184) 75%, rgb(27,54,93) 100%)",
                  }}
                />
                <span>4.0+</span>
              </div>
            </div>
          </div>

          {/* Sample Path Interactive Replay Bar */}
          <div className="bg-[#F7F9FC] border border-[#DDE2EC] rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (stepIdx >= trajectory.steps.length - 1) setStepIdx(0);
                    setShowSample(true);
                    setIsPlaying((p) => !p);
                  }}
                  className="px-2.5 py-1.5 rounded-md bg-[#1B365D] hover:bg-[#142947] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? "Pause" : "Replay Path"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIdx(0);
                    setShowSample(true);
                  }}
                  className="p-1.5 rounded-md border border-[#D5DCE8] bg-white hover:bg-[#EEF3F9] text-[#1B365D]"
                  title="Reset to start"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setShowSample(true);
                    setSampleSeed((s) => ((s * 1664525 + 1013904223) >>> 0) % 999983);
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-[#D5DCE8] bg-white hover:bg-[#EEF3F9] text-[#1B365D] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#0E7C7B]" />
                  New Sample Game
                </button>
              </div>

              <label className="flex items-center gap-1.5 text-xs text-[#526075] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSample}
                  onChange={(e) => setShowSample(e.target.checked)}
                  className="accent-[#1B365D]"
                />
                Show overlay
              </label>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={Math.max(0, trajectory.steps.length - 1)}
                value={stepIdx}
                onChange={(e) => {
                  setIsPlaying(false);
                  setShowSample(true);
                  setStepIdx(Number(e.target.value));
                }}
                className="flex-1 instrument-slider"
              />
              <span className="font-mono text-xs text-[#1B365D] font-semibold w-24 text-right">
                {curStep.activeStep} / {trajectory.totalActiveTurns}t
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-mono text-[#526075] pt-0.5">
              <span>
                State:{" "}
                <strong className="text-[#141C2B]">
                  k={curStep.k}, m={curStep.m}
                </strong>
                {curStep.roller >= 0 && (
                  <>
                    {" "}
                    · Seat {curStep.roller} rolled {curStep.diceRolled}d (L:{curStep.nL} C:
                    {curStep.nC} R:{curStep.nR})
                  </>
                )}
              </span>
              <span className="text-[#0E7C7B] font-semibold">
                Winner: Seat {trajectory.winner} ({trajectory.finalCoins}{" "}
                {trajectory.finalCoins === 1 ? "coin" : "coins"})
              </span>
            </div>
          </div>
        </div>

        {/* Right: Absorption Distribution by Winner's Final Coin Count */}
        <div className="xl:col-span-5 bg-[#FAFBFD] border border-[#E8ECF4] rounded-lg p-3 h-full flex flex-col">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#526075] mb-1">
            Absorption Distribution: Winner&apos;s Final Coins
          </div>
          <p className="text-[11.5px] text-[#526075] mb-3">
            Probability that the absorbing state <span className="font-mono">(k_final, 1)</span>{" "}
            leaves the winner holding 1, 2, 3+ coins.
          </p>
          <div className="h-[310px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={absorptionData}
                margin={{ top: 10, right: 10, bottom: 8, left: -4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="k"
                  tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: "#526075", fontFamily: "JetBrains Mono" }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="bg-[#141C2B] text-white text-xs rounded-lg px-3 py-2 shadow-lg font-mono space-y-1">
                          <div className="font-bold text-[#93C5FD]">Final stack: {label}</div>
                          <div className="text-[#CBD5E1] font-sans max-w-[240px]">
                            Chance that the last remaining player holds this many coins.
                          </div>
                        {payload.map((entry) => (
                          <div key={entry.dataKey as string} className="flex justify-between gap-4">
                            <span style={{ color: entry.color }}>{entry.name}:</span>
                            <span className="font-semibold">{Number(entry.value).toFixed(2)}%</span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "11px", paddingTop: "6px" }}
                />
                {simBundle && (
                  <Bar
                    dataKey="exactKernel"
                    name="Exact-Kernel"
                    fill="#1B365D"
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                )}
                {simBundle && (
                  <Bar
                    dataKey="empLumped"
                    name="Empirical B"
                    fill="#0E7C7B"
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                )}
                <Bar
                  dataKey="analytLumped"
                  name="Analytical B"
                  fill="#D97706"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
