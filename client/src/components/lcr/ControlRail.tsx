import React from "react";
import { RefreshCw, SlidersHorizontal, Sparkles, CheckCircle2, Layers } from "lucide-react";
import { LCR_PRESETS } from "@/lib/lcr/benchmarks";
import {
  countLumpedTransientStates,
  exactTotalMicroStatesLog10,
  formatLargeCountFromLog10,
} from "@/lib/lcr/combinatorics";
import type { ExactMicroResult, LCRConfig, OccupancyModel } from "@/lib/lcr/types";

interface ControlRailProps {
  config: LCRConfig;
  onChange: (patch: Partial<LCRConfig>) => void;
  onReseed: () => void;
  isSimulating: boolean;
  simProgress: number; // 0..1
  analyticalMs: number;
  simMs: number | null;
  exactMicro: ExactMicroResult;
}

const SIM_OPTIONS = [10_000, 50_000, 100_000, 250_000];

export function ControlRail({
  config,
  onChange,
  onReseed,
  isSimulating,
  simProgress,
  analyticalMs,
  simMs,
  exactMicro,
}: ControlRailProps) {
  const totalCoins = config.numPlayers * config.coinsPerPlayer;
  const lumpedTransient = countLumpedTransientStates(config.numPlayers, totalCoins);
  const exactAllLog10 = exactTotalMicroStatesLog10(config.numPlayers, totalCoins);
  const exactAllLabel = formatLargeCountFromLog10(exactAllLog10);
  const compressionLog10 = Math.max(0, exactAllLog10 - Math.log10(Math.max(1, lumpedTransient)));

  return (
    <aside className="w-full lg:w-[312px] shrink-0 bg-white border border-[#DDE2EC] rounded-xl p-4 flex flex-col gap-5 shadow-[0_1px_3px_rgba(27,54,93,0.04)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E8ECF4] pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#1B365D]" />
          <h2 className="font-display font-semibold text-sm text-[#141C2B] uppercase tracking-wider">
            Model Parameters
          </h2>
        </div>
        <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EEF3F9] text-[#1B365D]">
          C = {totalCoins} coins
        </span>
      </div>

      {/* Quick Presets */}
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#526075] mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#0E7C7B]" />
          Presets
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {LCR_PRESETS.map((preset) => {
            const active =
              preset.patch.numPlayers === config.numPlayers &&
              preset.patch.coinsPerPlayer === config.coinsPerPlayer &&
              preset.patch.maxRolls === config.maxRolls;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.patch)}
                className={`text-left px-2.5 py-2 rounded-lg border transition-all ${
                  active
                    ? "bg-[#1B365D] text-white border-[#1B365D] shadow-xs"
                    : "bg-[#F8FAFC] text-[#141C2B] border-[#E2E6EE] hover:border-[#1B365D]/40 hover:bg-[#F1F5FA]"
                }`}
              >
                <div className="text-[12px] font-semibold leading-tight">{preset.label}</div>
                <div
                  className={`text-[10.5px] mt-0.5 font-mono ${
                    active ? "text-[#B8D0EC]" : "text-[#64748B]"
                  }`}
                >
                  {preset.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Player Count Slider */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="slider-players" className="text-xs font-semibold text-[#141C2B]">
            Players (<span className="font-mono">N</span>)
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Decrease players"
              onClick={() => onChange({ numPlayers: Math.max(2, config.numPlayers - 1) })}
              className="w-6 h-6 rounded border border-[#D5DCE8] bg-[#F8FAFC] hover:bg-[#E8EEF6] text-[#1B365D] font-mono text-xs font-bold flex items-center justify-center"
            >
              -
            </button>
            <span className="font-mono text-sm font-bold text-[#1B365D] w-9 text-center">
              {config.numPlayers}
            </span>
            <button
              type="button"
              aria-label="Increase players"
              onClick={() => onChange({ numPlayers: Math.min(30, config.numPlayers + 1) })}
              className="w-6 h-6 rounded border border-[#D5DCE8] bg-[#F8FAFC] hover:bg-[#E8EEF6] text-[#1B365D] font-mono text-xs font-bold flex items-center justify-center"
            >
              +
            </button>
          </div>
        </div>
        <input
          id="slider-players"
          type="range"
          min={2}
          max={30}
          step={1}
          value={config.numPlayers}
          onChange={(e) => onChange({ numPlayers: Number(e.target.value) })}
          className="w-full instrument-slider"
        />
        <div className="flex justify-between font-mono text-[10px] text-[#64748B]">
          <span>2</span>
          <span>10</span>
          <span className="text-[#1B365D] font-semibold">20</span>
          <span>30</span>
        </div>
      </div>

      {/* Starting Coins Slider */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="slider-coins" className="text-xs font-semibold text-[#141C2B]">
            Starting Coins / Player (<span className="font-mono">c₀</span>)
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Decrease starting coins"
              onClick={() => onChange({ coinsPerPlayer: Math.max(1, config.coinsPerPlayer - 1) })}
              className="w-6 h-6 rounded border border-[#D5DCE8] bg-[#F8FAFC] hover:bg-[#E8EEF6] text-[#1B365D] font-mono text-xs font-bold flex items-center justify-center"
            >
              -
            </button>
            <span className="font-mono text-sm font-bold text-[#1B365D] w-9 text-center">
              {config.coinsPerPlayer}
            </span>
            <button
              type="button"
              aria-label="Increase starting coins"
              onClick={() => onChange({ coinsPerPlayer: Math.min(6, config.coinsPerPlayer + 1) })}
              className="w-6 h-6 rounded border border-[#D5DCE8] bg-[#F8FAFC] hover:bg-[#E8EEF6] text-[#1B365D] font-mono text-xs font-bold flex items-center justify-center"
            >
              +
            </button>
          </div>
        </div>
        <input
          id="slider-coins"
          type="range"
          min={1}
          max={6}
          step={1}
          value={config.coinsPerPlayer}
          onChange={(e) => onChange({ coinsPerPlayer: Number(e.target.value) })}
          className="w-full instrument-slider"
        />
        <div className="flex justify-between font-mono text-[10px] text-[#64748B]">
          <span>1</span>
          <span>2</span>
          <span className="text-[#1B365D] font-semibold">3 (std)</span>
          <span>4</span>
          <span>5</span>
          <span>6</span>
        </div>
      </div>

      {/* Max Dice per Roll */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#141C2B]">
            Max Dice / Roll (<span className="font-mono">r_max</span>)
          </span>
          <span className="font-mono text-[11px] text-[#64748B]">min(c, {config.maxRolls})</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 bg-[#F1F4F9] p-1 rounded-lg">
          {[1, 2, 3].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChange({ maxRolls: r })}
              className={`py-1.5 rounded-md font-mono text-xs font-semibold transition-all ${
                config.maxRolls === r
                  ? "bg-white text-[#1B365D] shadow-xs"
                  : "text-[#526075] hover:text-[#141C2B]"
              }`}
            >
              {r} {r === 1 ? "die" : "dice"}
            </button>
          ))}
        </div>
      </div>

      {/* Analytical Prior */}
      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-[#141C2B] block">
          Analytical Occupancy Model
        </span>
        <div className="grid grid-cols-2 gap-1.5 bg-[#F1F4F9] p-1 rounded-lg">
          {(
            [
              ["multinomial", "Multinomial"],
              ["bose_einstein", "Bose-Einstein"],
            ] as [OccupancyModel, string][]
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => onChange({ occupancyModel: val })}
              className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold transition-all ${
                config.occupancyModel === val
                  ? "bg-white text-[#1B365D] shadow-xs"
                  : "text-[#526075] hover:text-[#141C2B]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[#526075] leading-snug">
          {config.occupancyModel === "multinomial"
            ? "Surplus coins follow Binomial(k−m, 1/m), matching random-walk diffusion within ~1.6%."
            : "Uniform weak composition prior; higher coin variance slightly overpredicts turn count."}
        </p>
      </div>

      {/* Exact-Kernel Ensemble Size */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#141C2B]">
            Exact-Kernel Ensemble (<span className="font-mono">M</span>)
          </span>
          <span className="font-mono text-[11px] text-[#0E7C7B]">
            {config.numSimulations.toLocaleString()} runs
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1 bg-[#F1F4F9] p-1 rounded-lg">
          {SIM_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ numSimulations: m })}
              className={`py-1.5 rounded-md font-mono text-[11px] font-semibold transition-all ${
                config.numSimulations === m
                  ? "bg-white text-[#1B365D] shadow-xs"
                  : "text-[#526075] hover:text-[#141C2B]"
              }`}
            >
              {m / 1000}k
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onReseed}
          disabled={isSimulating}
          className="w-full py-2 px-3 rounded-lg bg-[#1B365D] hover:bg-[#142947] disabled:opacity-65 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSimulating ? "animate-spin" : ""}`} />
          {isSimulating
            ? `Computing Ensemble (${Math.round(simProgress * 100)}%)`
            : "Reseed & Run Ensemble"}
        </button>

        {isSimulating && (
          <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0E7C7B] transition-all duration-100"
              style={{ width: `${Math.max(8, Math.round(simProgress * 100))}%` }}
            />
          </div>
        )}
      </div>

      {/* State-Space Compression Telemetry */}
      <div className="mt-auto rounded-lg bg-[#F7F9FC] border border-[#E2E8F0] p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1B365D]">
          <Layers className="w-3.5 h-3.5 text-[#0E7C7B]" />
          State-Space Compression
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <div className="text-[10.5px] text-[#64748B]">Exact Micro-States</div>
            <div className="font-mono font-bold text-[#C84B31] text-[13px]">{exactAllLabel}</div>
          </div>
          <div>
            <div className="text-[10.5px] text-[#64748B]">Lumped (k, m)</div>
            <div className="font-mono font-bold text-[#0E7C7B] text-[13px]">
              {lumpedTransient.toLocaleString()} states
            </div>
          </div>
        </div>
        <div className="text-[10.5px] font-mono text-[#526075] border-t border-[#E2E8F0] pt-2 flex justify-between">
          <span>Analytical solve:</span>
          <span className="font-semibold text-[#141C2B]">{analyticalMs.toFixed(1)} ms</span>
        </div>
        {simMs !== null && (
          <div className="text-[10.5px] font-mono text-[#526075] flex justify-between">
            <span>Worker ensemble:</span>
            <span className="font-semibold text-[#141C2B]">{Math.round(simMs)} ms</span>
          </div>
        )}
        {exactMicro.feasible && exactMicro.expectedTurns !== undefined ? (
          <div className="mt-1 rounded bg-[#E6F4F1] border border-[#0E7C7B]/30 px-2.5 py-1.5 text-[11px] text-[#0A5C5B] flex items-start gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Live Exact Solver:</span>{" "}
              <span className="font-mono font-bold">{exactMicro.expectedTurns.toFixed(4)}</span>{" "}
              turns ({exactMicro.layerStates.toLocaleString()} sym. states)
            </div>
          </div>
        ) : (
          <div className="text-[10.5px] text-[#64748B] leading-snug">
            Compression factor{" "}
            <span className="font-mono font-semibold text-[#1B365D]">
              10^{compressionLog10.toFixed(1)}×
            </span>{" "}
            vs. full micro-state enumeration.
          </div>
        )}
      </div>
    </aside>
  );
}
