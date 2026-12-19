/**
 * Block-Triangular Absorbing Markov Chain Solver on macro-states (k, m):
 *   k in {2, ..., C}: total coins remaining in play
 *   m in {2, ..., min(k, N)}: active players holding >= 1 coin
 *   Absorbing states: (k, 1) for k in {1, ..., C}
 *
 * Exploits strict non-increasing total coins k (k' <= k) to solve:
 *   - Expected active turns:        (I - Q) t = 1
 *   - Variance of active turns:     (I - Q) x = t,  Var(T) = 2x - t - t^2
 *   - Start-state occupancy row:    (I - Q)^T n_0 = e_{start}
 *   - Winning coin absorption:      b_0 = n_0 R
 *   - Exact turn-count PMF & CDF:   P(T = n) = (e_{start}^T Q^{n-1}) R 1
 *
 * Solving layer-by-layer (each layer has size <= N - 1 <= 29) runs in < 5 ms!
 */

import { binomPmf, logChoose } from "./combinatorics";
import type { AbsorbingChainAnalytics, OccupancyModel } from "./types";

export interface RollOutcome {
  nL: number;
  nC: number;
  nR: number;
  prob: number;
}

const ROLL_CACHE = new Map<number, RollOutcome[]>();

/** Exact dice roll outcomes for r dice with faces {L, C, R, D, D, D}. */
export function getRollOutcomes(r: number): RollOutcome[] {
  const cached = ROLL_CACHE.get(r);
  if (cached) return cached;

  const counts = new Map<string, [number, number, number, number]>();
  const faces = [0, 1, 2, 3, 3, 3]; // 0=L, 1=C, 2=R, 3=Dot

  const walk = (depth: number, nL: number, nC: number, nR: number) => {
    if (depth === r) {
      const key = `${nL},${nC},${nR}`;
      const cur = counts.get(key);
      if (cur) cur[3] += 1;
      else counts.set(key, [nL, nC, nR, 1]);
      return;
    }
    for (let i = 0; i < 6; i++) {
      const f = faces[i];
      walk(
        depth + 1,
        nL + (f === 0 ? 1 : 0),
        nC + (f === 1 ? 1 : 0),
        nR + (f === 2 ? 1 : 0)
      );
    }
  };
  walk(0, 0, 0, 0);

  const total = Math.pow(6, r);
  const list: RollOutcome[] = [];
  counts.forEach(([nL, nC, nR, cnt]) => {
    list.push({ nL, nC, nR, prob: cnt / total });
  });
  ROLL_CACHE.set(r, list);
  return list;
}

export interface MacroChainIndex {
  N: number;
  C: number;
  S: number;
  statesK: Int16Array;
  statesM: Int16Array;
  idxMap: Int32Array; // idxMap[k * (N + 1) + m] -> state index or -1
  layerStart: Int32Array; // starting state index for layer k (k=2..C)
  layerSize: Int32Array; // number of states in layer k
}

export function buildMacroIndex(N: number, C: number): MacroChainIndex {
  const idxMap = new Int32Array((C + 1) * (N + 1));
  idxMap.fill(-1);
  const layerStart = new Int32Array(C + 1);
  const layerSize = new Int32Array(C + 1);

  let S = 0;
  for (let k = 2; k <= C; k++) {
    layerStart[k] = S;
    const sz = Math.min(k, N) - 1;
    layerSize[k] = sz;
    S += sz;
  }

  const statesK = new Int16Array(S);
  const statesM = new Int16Array(S);
  let cursor = 0;
  for (let k = 2; k <= C; k++) {
    const mMax = Math.min(k, N);
    for (let m = 2; m <= mMax; m++) {
      idxMap[k * (N + 1) + m] = cursor;
      statesK[cursor] = k;
      statesM[cursor] = m;
      cursor++;
    }
  }

  return { N, C, S, statesK, statesM, idxMap, layerStart, layerSize };
}

/** Dense linear solver Ax = b via Gaussian elimination with partial pivoting (n <= 30). */
function solveDenseLinear(A: Float64Array, b: Float64Array, n: number): Float64Array {
  // Copy A and b so inputs aren't mutated
  const M = new Float64Array(A);
  const rhs = new Float64Array(b);

  for (let col = 0; col < n; col++) {
    // Pivot search
    let pivotRow = col;
    let pivotAbs = Math.abs(M[col * n + col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r * n + col]);
      if (val > pivotAbs) {
        pivotAbs = val;
        pivotRow = r;
      }
    }
    if (pivotAbs < 1e-15) {
      // Degenerate / unvisited state row: leave as identity fallback
      continue;
    }
    if (pivotRow !== col) {
      for (let c = col; c < n; c++) {
        const tmp = M[col * n + c];
        M[col * n + c] = M[pivotRow * n + c];
        M[pivotRow * n + c] = tmp;
      }
      const tmpB = rhs[col];
      rhs[col] = rhs[pivotRow];
      rhs[pivotRow] = tmpB;
    }

    const diag = M[col * n + col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r * n + col] / diag;
      if (factor === 0) continue;
      M[r * n + col] = 0;
      for (let c = col + 1; c < n; c++) {
        M[r * n + c] -= factor * M[col * n + c];
      }
      rhs[r] -= factor * rhs[col];
    }
  }

  // Back-substitution
  const x = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let sum = rhs[r];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r * n + c] * x[c];
    }
    const diag = M[r * n + r];
    x[r] = Math.abs(diag) > 1e-15 ? sum / diag : 0;
  }
  return x;
}

export interface SparseRowTransition {
  /** Destination transient state indices */
  qCols: number[];
  /** Destination transient probabilities */
  qProbs: number[];
  /** Destination absorbing coin counts (1..C) */
  rCoins: number[];
  /** Destination absorbing probabilities */
  rProbs: number[];
  /** Total probability of absorbing on this step */
  rTotal: number;
  /** Whether state has outgoing mass (false for unvisited empirical states) */
  active: boolean;
}

/**
 * Shared exact block-triangular solver given row-wise sparse (Q, R) transitions
 * where every transient transition satisfies k_dest <= k_src.
 */
export function solveBlockTriangularChain(
  index: MacroChainIndex,
  rows: SparseRowTransition[],
  visitedStates?: number
): AbsorbingChainAnalytics {
  const t0 = performance.now();
  const { N, C, S, statesK, statesM, idxMap, layerStart, layerSize } = index;
  const startIdx = idxMap[C * (N + 1) + N];

  // 1. Solve (I - Q) t = 1 and (I - Q) x = t bottom-up for k = 2..C
  const t = new Float64Array(S);
  const Nt = new Float64Array(S);

  // Store each layer's (I - Q_{k,k}) matrix for reuse in top-down occupancy solve
  const layerMats: Float64Array[] = new Array(C + 1);

  for (let k = 2; k <= C; k++) {
    const start = layerStart[k];
    const sz = layerSize[k];
    const A = new Float64Array(sz * sz);
    const rhsT = new Float64Array(sz);
    const rhsNt = new Float64Array(sz);

    for (let i = 0; i < sz; i++) {
      const s = start + i;
      const row = rows[s];
      A[i * sz + i] = 1.0;
      if (!row.active) {
        rhsT[i] = 0;
        rhsNt[i] = 0;
        continue;
      }
      rhsT[i] = 1.0;
      let lowerT = 0;
      let lowerNt = 0;
      for (let j = 0; j < row.qCols.length; j++) {
        const dest = row.qCols[j];
        const p = row.qProbs[j];
        if (statesK[dest] === k) {
          const colLocal = dest - start;
          A[i * sz + colLocal] -= p;
        } else {
          lowerT += p * t[dest];
          lowerNt += p * Nt[dest];
        }
      }
      rhsT[i] += lowerT;
      rhsNt[i] = lowerNt; // will add t[s] right after solving t_k
    }

    const tLayer = solveDenseLinear(A, rhsT, sz);
    for (let i = 0; i < sz; i++) {
      t[start + i] = tLayer[i];
      if (rows[start + i].active) {
        rhsNt[i] += tLayer[i];
      }
    }
    const ntLayer = solveDenseLinear(A, rhsNt, sz);
    for (let i = 0; i < sz; i++) {
      Nt[start + i] = ntLayer[i];
    }
    layerMats[k] = A;
  }

  // 2. Solve (I - Q)^T n_0 = e_{start} TOP-DOWN for k = C down to 2
  const occupancy = new Float64Array(S);
  const inflow = new Float64Array(S);
  inflow[startIdx] = 1.0;

  for (let k = C; k >= 2; k--) {
    const start = layerStart[k];
    const sz = layerSize[k];
    const A = layerMats[k];
    // Transpose of (I - Q_{k,k})
    const AT = new Float64Array(sz * sz);
    for (let r = 0; r < sz; r++) {
      for (let c = 0; c < sz; c++) {
        AT[r * sz + c] = A[c * sz + r];
      }
    }
    const rhsOcc = new Float64Array(sz);
    for (let i = 0; i < sz; i++) {
      rhsOcc[i] = inflow[start + i];
    }
    const occLayer = solveDenseLinear(AT, rhsOcc, sz);
    for (let i = 0; i < sz; i++) {
      const s = start + i;
      const val = occLayer[i];
      occupancy[s] = val;
      if (val <= 0) continue;
      const row = rows[s];
      for (let j = 0; j < row.qCols.length; j++) {
        const dest = row.qCols[j];
        if (statesK[dest] < k) {
          inflow[dest] += val * row.qProbs[j];
        }
      }
    }
  }

  // 3. Absorption probabilities over winner's final coin count k = 1..C
  const winCoinProbs = new Array<number>(C).fill(0);
  for (let s = 0; s < S; s++) {
    const occ = occupancy[s];
    if (occ <= 0) continue;
    const row = rows[s];
    for (let j = 0; j < row.rCoins.length; j++) {
      const kWin = row.rCoins[j];
      if (kWin >= 1 && kWin <= C) {
        winCoinProbs[kWin - 1] += occ * row.rProbs[j];
      }
    }
  }

  const expectedTurns = t[startIdx];
  const varStart = Math.max(0, 2 * Nt[startIdx] - expectedTurns - expectedTurns * expectedTurns);
  const stdTurns = Math.sqrt(varStart);

  // 4. Exact PMF & CDF via sparse vector-matrix iteration v_{step} = v_{step-1} Q
  const maxSteps = Math.min(1800, Math.max(80, Math.ceil(expectedTurns + 6.5 * Math.max(stdTurns, 5))));
  let v = new Float64Array(S);
  let vNext = new Float64Array(S);
  v[startIdx] = 1.0;

  const pmf: number[] = [0];
  const cdf: number[] = [0];
  let cum = 0;

  for (let step = 1; step <= maxSteps; step++) {
    let pAbs = 0;
    vNext.fill(0);
    for (let s = 0; s < S; s++) {
      const vs = v[s];
      if (vs < 1e-16) continue;
      const row = rows[s];
      pAbs += vs * row.rTotal;
      for (let j = 0; j < row.qCols.length; j++) {
        vNext[row.qCols[j]] += vs * row.qProbs[j];
      }
    }
    pmf.push(pAbs);
    cum += pAbs;
    cdf.push(Math.min(1, cum));

    // Swap buffers
    const tmp = v;
    v = vNext;
    vNext = tmp;

    if (cum > 0.99995 && step > expectedTurns + 2 * stdTurns) {
      break;
    }
  }

  const quantile = (q: number): number => {
    for (let i = 1; i < cdf.length; i++) {
      if (cdf[i] >= q) return i;
    }
    return cdf.length - 1;
  };

  // 5. Build flattened occupancy & expected-remaining grids + mean trajectory E[m | k]
  const gridLen = (C + 1) * (N + 1);
  const occupancyGrid = new Array<number>(gridLen).fill(0);
  const expectedRemainingGrid = new Array<number>(gridLen).fill(0);
  for (let s = 0; s < S; s++) {
    const k = statesK[s];
    const m = statesM[s];
    const pos = k * (N + 1) + m;
    occupancyGrid[pos] = occupancy[s];
    expectedRemainingGrid[pos] = t[s];
  }

  const meanActiveByCoins = new Array<number>(C + 1).fill(NaN);
  for (let k = 2; k <= C; k++) {
    let wSum = 0;
    let mSum = 0;
    const mMax = Math.min(k, N);
    for (let m = 2; m <= mMax; m++) {
      const w = occupancyGrid[k * (N + 1) + m];
      wSum += w;
      mSum += m * w;
    }
    if (wSum > 1e-9) {
      meanActiveByCoins[k] = mSum / wSum;
    }
  }

  return {
    expectedTurns,
    stdTurns,
    medianTurns: quantile(0.5),
    p05Turns: quantile(0.05),
    p25Turns: quantile(0.25),
    p75Turns: quantile(0.75),
    p95Turns: quantile(0.95),
    p99Turns: quantile(0.99),
    pmf,
    cdf,
    occupancyGrid,
    expectedRemainingGrid,
    meanActiveByCoins,
    winCoinProbs,
    numTransientStates: S,
    numAbsorbingStates: C,
    visitedStates,
    elapsedMs: performance.now() - t0,
  };
}

/**
 * Closed-form Analytical Lumped Absorbing Markov Chain solver for arbitrary
 * (N, coinsPerPlayer, maxRolls, occupancyModel).
 */
export function solveAnalyticalLumped(
  numPlayers: number,
  coinsPerPlayer: number,
  maxRolls: number = 3,
  dist: OccupancyModel = "multinomial"
): AbsorbingChainAnalytics {
  const N = numPlayers;
  const C = numPlayers * coinsPerPlayer;
  const index = buildMacroIndex(N, C);
  const { S, statesK, statesM, idxMap } = index;

  const rows: SparseRowTransition[] = new Array(S);

  for (let s = 0; s < S; s++) {
    const k = statesK[s];
    const m = statesM[s];
    const surplus = k - m;

    // Probability that the active player holds c = 1, ..., maxRolls, or > maxRolls
    // cCases: [diceCount, canGoBroke, prob]
    const cCases: Array<[number, boolean, number]> = [];
    let cumP = 0;
    const pBinom = 1 / m;
    const denomLogBE = logChoose(k - 1, m - 1);

    for (let c = 1; c <= maxRolls; c++) {
      let pc = 0;
      if (surplus >= c - 1) {
        if (dist === "multinomial") {
          pc = binomPmf(c - 1, surplus, pBinom);
        } else {
          // Bose-Einstein uniform weak composition: C(k - c - 1, m - 2) / C(k - 1, m - 1)
          if (k - c - 1 >= m - 2) {
            pc = Math.exp(logChoose(k - c - 1, m - 2) - denomLogBE);
          }
        }
      }
      cumP += pc;
      if (pc > 0) cCases.push([c, true, pc]);
    }
    if (surplus >= maxRolls) {
      const pMore = Math.max(0, 1 - cumP);
      if (pMore > 0) cCases.push([maxRolls, false, pMore]);
    }

    // Neighbor occupancy probabilities among N - 1 other seats with m - 1 active players
    const nbrCases: Array<[boolean, boolean, number]> = [];
    if (N === 2) {
      // With m == 2, the single other player MUST be active
      nbrCases.push([false, false, 1.0]);
    } else {
      const logTotN = logChoose(N - 1, m - 1);
      const pZZ = N - 3 >= m - 1 ? Math.exp(logChoose(N - 3, m - 1) - logTotN) : 0;
      const pZA =
        N - 3 >= m - 2 && m - 2 >= 0 ? Math.exp(logChoose(N - 3, m - 2) - logTotN) : 0;
      const pAA =
        N - 3 >= m - 3 && m - 3 >= 0 ? Math.exp(logChoose(N - 3, m - 3) - logTotN) : 0;
      if (pZZ > 0) nbrCases.push([true, true, pZZ]);
      if (pZA > 0) {
        nbrCases.push([true, false, pZA]);
        nbrCases.push([false, true, pZA]);
      }
      if (pAA > 0) nbrCases.push([false, false, pAA]);
    }

    const qMap = new Map<number, number>();
    const rMap = new Map<number, number>();
    let rTotal = 0;

    for (const [rDice, canZero, pc] of cCases) {
      const outcomes = getRollOutcomes(rDice);
      for (let oi = 0; oi < outcomes.length; oi++) {
        const { nL, nC, nR, prob: pr } = outcomes[oi];
        const kNew = k - nC;
        const lostSelf = canZero && nL + nC + nR === rDice ? 1 : 0;
        const pCR = pc * pr;

        for (let ni = 0; ni < nbrCases.length; ni++) {
          const [lz, rz, pn] = nbrCases[ni];
          const gainNbr = (lz && nL > 0 ? 1 : 0) + (rz && nR > 0 ? 1 : 0);
          const mNew = m - lostSelf + gainNbr;
          const prob = pCR * pn;
          if (mNew <= 1 || kNew <= 1) {
            rMap.set(kNew, (rMap.get(kNew) ?? 0) + prob);
            rTotal += prob;
          } else {
            const dest = idxMap[kNew * (N + 1) + mNew];
            qMap.set(dest, (qMap.get(dest) ?? 0) + prob);
          }
        }
      }
    }

    const qCols: number[] = [];
    const qProbs: number[] = [];
    qMap.forEach((p, col) => {
      qCols.push(col);
      qProbs.push(p);
    });
    const rCoins: number[] = [];
    const rProbs: number[] = [];
    rMap.forEach((p, kWin) => {
      rCoins.push(kWin);
      rProbs.push(p);
    });

    rows[s] = { qCols, qProbs, rCoins, rProbs, rTotal, active: true };
  }

  return solveBlockTriangularChain(index, rows, S);
}
