/**
 * High-speed Exact-Kernel LCR Markov Chain Engine + Empirical Lumped Chain Aggregator.
 *
 * Implements the exact transition rules of `LeftCenterRight.next_states` using
 * TypedArrays and a fast xorshift32 PRNG, simultaneously aggregating micro-state
 * transitions into the (k, m) Empirical Lumped Absorbing Markov Chain.
 */

import {
  buildMacroIndex,
  solveBlockTriangularChain,
  type SparseRowTransition,
} from "./analyticalLumped";
import { chiSquareUpperPValue } from "./combinatorics";
import type {
  ExactKernelSummary,
  LCRConfig,
  SampleTrajectory,
  SampleTrajectoryStep,
  SeatStat,
  SimulationBundle,
} from "./types";

function makeRng(seed: number): () => number {
  let x = (seed | 0) || 123456789;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return x >>> 0;
  };
}

export function runExactKernelAndEmpiricalLumped(
  config: LCRConfig,
  onProgress?: (completed: number, total: number) => void
): SimulationBundle {
  const t0 = performance.now();
  const { numPlayers: N, coinsPerPlayer: c0, maxRolls, numSimulations: nGames, seed } = config;
  const C = N * c0;

  const index = buildMacroIndex(N, C);
  const { S, statesK, statesM, idxMap } = index;

  // Transition bins: dk in 0..maxRolls (stride 4), dmBin = (mNew - m) + 1 in 0..3 -> 16 bins
  const transCounts = new Float64Array(S * 16);
  const absorbCounts = new Float64Array(S * 4);
  const visitCounts = new Float64Array(S);

  const winCounts = new Uint32Array(N);
  const winCoinCounts = new Uint32Array(C + 1);
  const activeTurnsAll = new Int32Array(nGames);
  const seatTurnsAll = new Int32Array(nGames);

  const coins = new Int16Array(N);
  const nextRand = makeRng(seed);

  let sumActive = 0;
  let sumActiveSq = 0;
  let sumSeat = 0;
  let sumSeatSq = 0;
  let sumWinCoins = 0;
  let minActive = 1_000_000_000;
  let maxActive = 0;

  const progressChunk = Math.max(5000, Math.floor(nGames / 12));

  for (let g = 0; g < nGames; g++) {
    coins.fill(c0);
    let totalCoins = C;
    let activeCnt = N;
    let turn = 0;
    let activeTurns = 0;
    let seatTurns = 0;

    while (true) {
      const cCur = coins[turn];
      if (cCur === totalCoins) {
        winCounts[turn]++;
        winCoinCounts[totalCoins]++;
        activeTurnsAll[g] = activeTurns;
        seatTurnsAll[g] = seatTurns;
        sumActive += activeTurns;
        sumActiveSq += activeTurns * activeTurns;
        sumSeat += seatTurns;
        sumSeatSq += seatTurns * seatTurns;
        sumWinCoins += totalCoins;
        if (activeTurns < minActive) minActive = activeTurns;
        if (activeTurns > maxActive) maxActive = activeTurns;
        break;
      }

      seatTurns++;
      if (cCur > 0) {
        activeTurns++;
        const kOld = totalCoins;
        const mOld = activeCnt;
        const sOld = idxMap[kOld * (N + 1) + mOld];

        const nDice = cCur < maxRolls ? cCur : maxRolls;
        let nL = 0;
        let nC = 0;
        let nR = 0;
        // Roll up to 3 dice using 32-bit xorshift outputs (modulo 6)
        for (let d = 0; d < nDice; d++) {
          const face = nextRand() % 6;
          if (face === 0) nL++;
          else if (face === 1) nC++;
          else if (face === 2) nR++;
        }

        const leftP = turn === 0 ? N - 1 : turn - 1;
        const rightP = turn === N - 1 ? 0 : turn + 1;
        const cLeftOld = coins[leftP];
        const cRightOld = coins[rightP];

        const lost = nL + nC + nR;
        const cSelfNew = cCur - lost;
        coins[turn] = cSelfNew;
        coins[leftP] += nL;
        coins[rightP] += nR;
        totalCoins -= nC;

        let dm = cSelfNew === 0 ? -1 : 0;
        if (N === 2) {
          if (cLeftOld === 0 && nL + nR > 0) dm += 1;
        } else {
          if (cLeftOld === 0 && nL > 0) dm += 1;
          if (cRightOld === 0 && nR > 0) dm += 1;
        }
        activeCnt += dm;

        visitCounts[sOld] += 1;
        if (activeCnt <= 1 || totalCoins <= 1) {
          absorbCounts[sOld * 4 + nC] += 1;
        } else {
          const dmBin = dm + 1; // 0..3
          transCounts[sOld * 16 + nC * 4 + dmBin] += 1;
        }
      }

      turn = turn === N - 1 ? 0 : turn + 1;
    }

    if (onProgress && (g + 1) % progressChunk === 0 && g + 1 < nGames) {
      onProgress(g + 1, nGames);
    }
  }

  // Build sparse Empirical Lumped Absorbing Markov Chain (Q_emp, R_emp)
  const rows: SparseRowTransition[] = new Array(S);
  let visitedStates = 0;

  for (let s = 0; s < S; s++) {
    const tot = visitCounts[s];
    if (tot <= 0) {
      rows[s] = { qCols: [], qProbs: [], rCoins: [], rProbs: [], rTotal: 0, active: false };
      continue;
    }
    visitedStates++;
    const k = statesK[s];
    const m = statesM[s];
    const invTot = 1 / tot;
    const qCols: number[] = [];
    const qProbs: number[] = [];
    const rCoins: number[] = [];
    const rProbs: number[] = [];
    let rTotal = 0;

    for (let dk = 0; dk < 4; dk++) {
      const aCnt = absorbCounts[s * 4 + dk];
      if (aCnt > 0) {
        const p = aCnt * invTot;
        rCoins.push(k - dk);
        rProbs.push(p);
        rTotal += p;
      }
      for (let dmBin = 0; dmBin < 4; dmBin++) {
        const tCnt = transCounts[s * 16 + dk * 4 + dmBin];
        if (tCnt > 0) {
          const k2 = k - dk;
          const m2 = m + (dmBin - 1);
          const s2 = idxMap[k2 * (N + 1) + m2];
          qCols.push(s2);
          qProbs.push(tCnt * invTot);
        }
      }
    }
    rows[s] = { qCols, qProbs, rCoins, rProbs, rTotal, active: true };
  }

  const empiricalLumped = solveBlockTriangularChain(index, rows, visitedStates);

  // Summary statistics for Exact-Kernel Ensemble
  const meanActive = sumActive / nGames;
  const varActive = Math.max(0, (sumActiveSq - nGames * meanActive * meanActive) / Math.max(1, nGames - 1));
  const stdActive = Math.sqrt(varActive);
  const seActive = stdActive / Math.sqrt(nGames);

  const meanSeat = sumSeat / nGames;
  const varSeat = Math.max(0, (sumSeatSq - nGames * meanSeat * meanSeat) / Math.max(1, nGames - 1));
  const stdSeat = Math.sqrt(varSeat);

  // Empirical PMF & CDF + exact percentiles from histogram
  const pmfLen = Math.min(2000, maxActive + 2);
  const pmfCounts = new Uint32Array(pmfLen);
  for (let g = 0; g < nGames; g++) {
    const tVal = activeTurnsAll[g];
    if (tVal < pmfLen) pmfCounts[tVal]++;
  }
  const pmf = new Array<number>(pmfLen);
  const cdf = new Array<number>(pmfLen);
  let runCum = 0;
  for (let i = 0; i < pmfLen; i++) {
    const p = pmfCounts[i] / nGames;
    pmf[i] = p;
    runCum += p;
    cdf[i] = Math.min(1, runCum);
  }

  const quantile = (q: number): number => {
    for (let i = 0; i < cdf.length; i++) {
      if (cdf[i] >= q) return i;
    }
    return maxActive;
  };

  // Median seat turns (via sorted copy only if needed — fast radix/typed sort)
  seatTurnsAll.sort();
  const medianSeatTurns = seatTurnsAll[Math.floor(nGames * 0.5)];

  // Seat win probabilities & chi-square uniformity test
  const uniform = 1 / N;
  const expectedWins = nGames / N;
  let chi2 = 0;
  const seatStats: SeatStat[] = [];
  for (let i = 0; i < N; i++) {
    const wins = winCounts[i];
    const p = wins / nGames;
    const se = Math.sqrt((p * (1 - p)) / nGames);
    const diff = wins - expectedWins;
    chi2 += (diff * diff) / expectedWins;
    seatStats.push({
      seat: i,
      wins,
      winProb: p,
      se,
      ci95Low: Math.max(0, p - 1.96 * se),
      ci95High: Math.min(1, p + 1.96 * se),
      relVsUniformPct: ((p - uniform) / uniform) * 100,
    });
  }

  let minSeat = seatStats[0];
  let maxSeat = seatStats[0];
  for (let i = 1; i < N; i++) {
    if (seatStats[i].winProb < minSeat.winProb) minSeat = seatStats[i];
    if (seatStats[i].winProb > maxSeat.winProb) maxSeat = seatStats[i];
  }

  const winCoinProbs = new Array<number>(C);
  for (let k = 1; k <= C; k++) {
    winCoinProbs[k - 1] = winCoinCounts[k] / nGames;
  }

  const exactKernel: ExactKernelSummary = {
    nGames,
    expectedActiveTurns: meanActive,
    seActiveTurns: seActive,
    stdActiveTurns: stdActive,
    medianActiveTurns: quantile(0.5),
    p05ActiveTurns: quantile(0.05),
    p25ActiveTurns: quantile(0.25),
    p75ActiveTurns: quantile(0.75),
    p95ActiveTurns: quantile(0.95),
    p99ActiveTurns: quantile(0.99),
    minActiveTurns: minActive,
    maxActiveTurns: maxActive,
    expectedSeatTurns: meanSeat,
    stdSeatTurns: stdSeat,
    expectedRounds: meanSeat / N,
    stdRounds: stdSeat / N,
    medianRounds: medianSeatTurns / N,
    expectedWinCoins: sumWinCoins / nGames,
    pmf,
    cdf,
    winCoinProbs,
    seatStats,
    chiSquareStat: chi2,
    chiSquarePValue: chiSquareUpperPValue(chi2, N - 1),
    seatSpreadPct: ((maxSeat.winProb - minSeat.winProb) / uniform) * 100,
    minSeat,
    maxSeat,
  };

  if (onProgress) onProgress(nGames, nGames);

  return {
    config,
    exactKernel,
    empiricalLumped,
    elapsedMs: performance.now() - t0,
  };
}

/**
 * Sample a single full exact-kernel LCR game trajectory for interactive path replay
 * on the (k, m) occupancy heatmap.
 */
export function sampleSingleGameTrajectory(
  numPlayers: number,
  coinsPerPlayer: number,
  maxRolls: number,
  seed: number
): SampleTrajectory {
  const N = numPlayers;
  const C = N * coinsPerPlayer;
  const coins = new Array<number>(N).fill(coinsPerPlayer);
  let totalCoins = C;
  let activeCnt = N;
  let turn = 0;
  let activeStep = 0;
  let seatTurn = 0;
  const nextRand = makeRng(seed);

  const steps: SampleTrajectoryStep[] = [
    {
      activeStep: 0,
      seatTurn: 0,
      roller: -1,
      diceRolled: 0,
      nL: 0,
      nC: 0,
      nR: 0,
      k: totalCoins,
      m: activeCnt,
    },
  ];

  while (true) {
    const cCur = coins[turn];
    if (cCur === totalCoins) {
      return {
        seed,
        winner: turn,
        finalCoins: totalCoins,
        totalActiveTurns: activeStep,
        totalSeatTurns: seatTurn,
        steps,
        finalCoinDistribution: coins.slice(),
      };
    }

    seatTurn++;
    if (cCur > 0) {
      activeStep++;
      const nDice = Math.min(cCur, maxRolls);
      let nL = 0;
      let nC = 0;
      let nR = 0;
      for (let d = 0; d < nDice; d++) {
        const f = nextRand() % 6;
        if (f === 0) nL++;
        else if (f === 1) nC++;
        else if (f === 2) nR++;
      }

      const leftP = turn === 0 ? N - 1 : turn - 1;
      const rightP = turn === N - 1 ? 0 : turn + 1;
      const cLeftOld = coins[leftP];
      const cRightOld = coins[rightP];

      coins[turn] -= nL + nC + nR;
      coins[leftP] += nL;
      coins[rightP] += nR;
      totalCoins -= nC;

      let dm = coins[turn] === 0 ? -1 : 0;
      if (N === 2) {
        if (cLeftOld === 0 && nL + nR > 0) dm += 1;
      } else {
        if (cLeftOld === 0 && nL > 0) dm += 1;
        if (cRightOld === 0 && nR > 0) dm += 1;
      }
      activeCnt += dm;

      steps.push({
        activeStep,
        seatTurn,
        roller: turn,
        diceRolled: nDice,
        nL,
        nC,
        nR,
        k: totalCoins,
        m: activeCnt,
      });
    }

    turn = turn === N - 1 ? 0 : turn + 1;
  }
}
