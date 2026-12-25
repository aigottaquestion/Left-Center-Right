import React from "react";
import {
  countLumpedTransientStates,
  exactTotalMicroStatesLog10,
  formatLargeCountFromLog10,
} from "@/lib/lcr/combinatorics";
import type {
  AbsorbingChainAnalytics,
  ExactMicroResult,
  LCRConfig,
  SimulationBundle,
} from "@/lib/lcr/types";

interface KpiStripProps {
  config: LCRConfig;
  analytical: AbsorbingChainAnalytics;
  simBundle: SimulationBundle | null;
  exactMicro: ExactMicroResult;
  isSimulating: boolean;
}

export function KpiStrip({
  config,
  analytical,
  simBundle,
  exactMicro,
  isSimulating,
}: KpiStripProps) {
  const ek = simBundle?.exactKernel;
  const totalCoins = config.numPlayers * config.coinsPerPlayer;
  const lumpedCount = countLumpedTransientStates(config.numPlayers, totalCoins);
  const microLabel = formatLargeCountFromLog10(
    exactTotalMicroStatesLog10(config.numPlayers, totalCoins)
  );

  const primaryTurns = ek ? ek.expectedActiveTurns : analytical.expectedTurns;
  const analytDeltaPct = ek
    ? ((analytical.expectedTurns - ek.expectedActiveTurns) / ek.expectedActiveTurns) * 100
    : 0;

  const p05 = ek ? ek.p05ActiveTurns : analytical.p05Turns;
  const median = ek ? ek.medianActiveTurns : analytical.medianTurns;
  const p95 = ek ? ek.p95ActiveTurns : analytical.p95Turns;
  const sd = ek ? ek.stdActiveTurns : analytical.stdTurns;

  const pWin1 = (ek ? ek.winCoinProbs[0] : analytical.winCoinProbs[0]) * 100;

  return (
    <section
      aria-label="Key model metrics"
      className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3"
    >
      {/* 1. Expected Active Turns */}
      <div className="bg-white border border-[#DDE2EC] rounded-xl p-3.5 flex flex-col justify-between shadow-[0_1px_2px_rgba(27,54,93,0.03)]">
        <div title="Average number of active player rolls until one player has all the coins." className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
          E[Active Turns]
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono font-bold text-2xl text-[#1B365D]">
            {primaryTurns.toFixed(1)}
          </span>
          {ek && (
            <span className="font-mono text-[11px] text-[#64748B]">
              ±{(1.96 * ek.seActiveTurns).toFixed(2)}
            </span>
          )}
        </div>
        <div className="mt-1.5 text-[11px] font-mono text-[#526075] truncate">
          {exactMicro.feasible && exactMicro.expectedTurns !== undefined ? (
            <span className="text-[#0E7C7B] font-semibold">
              Exact: {exactMicro.expectedTurns.toFixed(2)}
            </span>
          ) : (
            <span>
              Analyt: {analytical.expectedTurns.toFixed(1)} (
              {analytDeltaPct >= 0 ? "+" : ""}
              {analytDeltaPct.toFixed(1)}%)
            </span>
          )}
        </div>
      </div>

      {/* 2. SD & 90% Interval */}
      <div className="bg-white border border-[#DDE2EC] rounded-xl p-3.5 flex flex-col justify-between shadow-[0_1px_2px_rgba(27,54,93,0.03)]">
        <div title="Standard deviation shows how much game lengths typically vary around the average; the bracket is the central 90% of simulated games." className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
          SD & 90% Interval
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono font-bold text-2xl text-[#141C2B]">
            {sd.toFixed(1)}
          </span>
          <span className="text-[11px] text-[#64748B] font-mono">SD</span>
        </div>
        <div className="mt-1.5 text-[11px] font-mono text-[#526075]">
          [{p05}, {p95}] · Med {median}
        </div>
      </div>

      {/* 3. Expected Full Rounds */}
      <div className="bg-white border border-[#DDE2EC] rounded-xl p-3.5 flex flex-col justify-between shadow-[0_1px_2px_rgba(27,54,93,0.03)]">
        <div title="A round gives each player one turn, while a seat turn is one individual player's roll." className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
          Expected Rounds
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono font-bold text-2xl text-[#141C2B]">
            {ek ? ek.expectedRounds.toFixed(2) : "—"}
          </span>
          <span className="text-[11px] text-[#64748B]">rounds</span>
        </div>
        <div className="mt-1.5 text-[11px] font-mono text-[#526075]">
          {ek
            ? `${ek.expectedSeatTurns.toFixed(1)} seat turns`
            : isSimulating
              ? "Simulating..."
              : "Waiting..."}
        </div>
      </div>

      {/* 4. Winner's Final Coins */}
      <div className="bg-white border border-[#DDE2EC] rounded-xl p-3.5 flex flex-col justify-between shadow-[0_1px_2px_rgba(27,54,93,0.03)]">
        <div title="The percentage of games where the winner ends with exactly one coin." className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
          1-Coin Finish Rate
        </div>
        <div className="mt-1.5 flex items-baseline gap-1">
          <span className="font-mono font-bold text-2xl text-[#0E7C7B]">
            {pWin1.toFixed(1)}%
          </span>
        </div>
        <div className="mt-1.5 text-[11px] font-mono text-[#526075]">
          {ek ? `E[k_win] = ${ek.expectedWinCoins.toFixed(3)} coins` : "P(winner holds 1)"}
        </div>
      </div>

      {/* 5. Seat Wave Spread */}
      <div className="bg-white border border-[#DDE2EC] rounded-xl p-3.5 flex flex-col justify-between shadow-[0_1px_2px_rgba(27,54,93,0.03)]">
        <div title="Difference between the most advantaged and least advantaged seats, measured relative to an equal-share table." className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
          Seat Wave Spread
        </div>
        <div className="mt-1.5 flex items-baseline gap-1">
          <span className="font-mono font-bold text-2xl text-[#C84B31]">
            {ek ? `${ek.seatSpreadPct.toFixed(1)}%` : "—"}
          </span>
        </div>
        <div className="mt-1.5 text-[11px] font-mono text-[#526075] truncate">
          {ek ? `Peak S${ek.maxSeat.seat} vs Trough S${ek.minSeat.seat}` : "Max − Min vs 1/N"}
        </div>
      </div>

      {/* 6. State Compression */}
      <div className="bg-white border border-[#DDE2EC] rounded-xl p-3.5 flex flex-col justify-between shadow-[0_1px_2px_rgba(27,54,93,0.03)]">
        <div title="The compressed model groups games by total coins remaining and number of active players instead of tracking every player's coin count." className="text-[11px] font-semibold uppercase tracking-wider text-[#526075]">
          Lumped Chain Size
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono font-bold text-2xl text-[#1B365D]">
            {lumpedCount.toLocaleString()}
          </span>
          <span className="text-[11px] text-[#64748B]">states</span>
        </div>
        <div className="mt-1.5 text-[11px] font-mono text-[#526075] truncate">
          vs {microLabel} exact
        </div>
      </div>
    </section>
  );
}
