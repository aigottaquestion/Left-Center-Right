import type { AbsorbingChainAnalytics, LCRConfig, SimulationBundle } from "./types";

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportModelJson(
  config: LCRConfig,
  analytical: AbsorbingChainAnalytics,
  simBundle: SimulationBundle | null
): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    config,
    analyticalLumped: {
      expectedTurns: analytical.expectedTurns,
      stdTurns: analytical.stdTurns,
      medianTurns: analytical.medianTurns,
      p05Turns: analytical.p05Turns,
      p95Turns: analytical.p95Turns,
      numTransientStates: analytical.numTransientStates,
      winCoinProbs: analytical.winCoinProbs.slice(0, 12),
      pmf: analytical.pmf,
      cdf: analytical.cdf,
    },
    exactKernelAndEmpiricalLumped: simBundle
      ? {
          nGames: simBundle.exactKernel.nGames,
          expectedActiveTurns: simBundle.exactKernel.expectedActiveTurns,
          seActiveTurns: simBundle.exactKernel.seActiveTurns,
          stdActiveTurns: simBundle.exactKernel.stdActiveTurns,
          medianActiveTurns: simBundle.exactKernel.medianActiveTurns,
          p05ActiveTurns: simBundle.exactKernel.p05ActiveTurns,
          p95ActiveTurns: simBundle.exactKernel.p95ActiveTurns,
          expectedSeatTurns: simBundle.exactKernel.expectedSeatTurns,
          expectedRounds: simBundle.exactKernel.expectedRounds,
          expectedWinCoins: simBundle.exactKernel.expectedWinCoins,
          chiSquareStat: simBundle.exactKernel.chiSquareStat,
          chiSquarePValue: simBundle.exactKernel.chiSquarePValue,
          seatSpreadPct: simBundle.exactKernel.seatSpreadPct,
          seatStats: simBundle.exactKernel.seatStats,
          empiricalLumpedExpectedTurns: simBundle.empiricalLumped.expectedTurns,
          empiricalLumpedStdTurns: simBundle.empiricalLumped.stdTurns,
          winCoinProbs: simBundle.exactKernel.winCoinProbs.slice(0, 12),
        }
      : null,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  triggerDownload(
    blob,
    `lcr_markov_N${config.numPlayers}_c${config.coinsPerPlayer}_r${config.maxRolls}.json`
  );
}

export function exportSeatCsv(config: LCRConfig, simBundle: SimulationBundle): void {
  const header = "seat,wins,win_prob,ci95_low,ci95_high,rel_vs_uniform_pct";
  const lines = simBundle.exactKernel.seatStats.map(
    (s) =>
      `${s.seat},${s.wins},${s.winProb.toFixed(6)},${s.ci95Low.toFixed(6)},${s.ci95High.toFixed(6)},${s.relVsUniformPct.toFixed(2)}`
  );
  const blob = new Blob([[header, ...lines].join("\n") + "\n"], {
    type: "text/csv;charset=utf-8",
  });
  triggerDownload(
    blob,
    `lcr_seat_probs_N${config.numPlayers}_c${config.coinsPerPlayer}.csv`
  );
}
