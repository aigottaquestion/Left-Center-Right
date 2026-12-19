/**
 * Browser-side Rotationally Symmetric Exact Micro-State Solver (`ExactSymmetricLCR`).
 *
 * Directly mirrors the exact `LeftCenterRight` Markov chain equations:
 *   v(s) = 0                               if s[0] == k   (active player holds all coins)
 *   v(s) = v(rotateLeft(s))                if s[0] == 0   (skip without rolling)
 *   v(s) = 1 + sum_{roll} p(roll) v(next)  if s[0] > 0    (active roll)
 *
 * Runs automatically for configurations where C(C + N - 1, N - 1) <= 4,000
 * (e.g., N=2..5 with 3 coins, or exact 20-player endgame k=1..3).
 */

import { getRollOutcomes } from "./analyticalLumped";
import { combInt, log10Choose, rankWeakComposition, unrankWeakComposition } from "./combinatorics";
import type { ExactMicroResult } from "./types";

export const EXACT_STATE_LIMIT = 4000;

export function solveExactSymmetricEV(
  numPlayers: number,
  maxCoins: number,
  maxRolls: number = 3
): { values: Map<number, Float64Array>; elapsedMs: number } {
  const t0 = performance.now();
  const N = numPlayers;
  const values = new Map<number, Float64Array>();

  for (let k = 1; k <= maxCoins; k++) {
    const nStates = combInt(k + N - 1, N - 1);
    const rhs = new Float64Array(nStates);
    const diagInv = new Float64Array(nStates);
    const rowCols: number[][] = new Array(nStates);
    const rowProbs: number[][] = new Array(nStates);
    const isAbsorbing = new Uint8Array(nStates);

    for (let row = 0; row < nStates; row++) {
      const state = unrankWeakComposition(row, N, k);
      const c0 = state[0];
      if (c0 === k) {
        isAbsorbing[row] = 1;
        rhs[row] = 0;
        diagInv[row] = 1;
        rowCols[row] = [];
        rowProbs[row] = [];
        continue;
      }
      if (c0 === 0) {
        const rot = state.slice(1);
        rot.push(0);
        const col = rankWeakComposition(rot);
        rhs[row] = 0;
        diagInv[row] = 1;
        rowCols[row] = [col];
        rowProbs[row] = [1.0];
        continue;
      }

      let val = 1.0;
      const r = Math.min(c0, maxRolls);
      const outcomes = getRollOutcomes(r);
      const sameLayer = new Map<number, number>();

      for (let oi = 0; oi < outcomes.length; oi++) {
        const { nL, nC, nR, prob } = outcomes[oi];
        const ns = state.slice();
        ns[0] -= nL + nC + nR;
        ns[N - 1] += nL;
        ns[1 % N] += nR;
        // Rotate left by 1 so next active player is index 0
        const rot = ns.slice(1);
        rot.push(ns[0]);
        const k2 = k - nC;
        if (rot[0] === k2) continue; // absorbed immediately
        const rk2 = rankWeakComposition(rot);
        if (k2 < k) {
          val += prob * values.get(k2)![rk2];
        } else {
          sameLayer.set(rk2, (sameLayer.get(rk2) ?? 0) + prob);
        }
      }

      const selfLoop = sameLayer.get(row) ?? 0;
      sameLayer.delete(row);
      const cols: number[] = [];
      const probs: number[] = [];
      sameLayer.forEach((p, c) => {
        cols.push(c);
        probs.push(p);
      });
      rhs[row] = val;
      diagInv[row] = 1 / (1 - selfLoop);
      rowCols[row] = cols;
      rowProbs[row] = probs;
    }

    // Gauss-Seidel iteration on (I - Q_{k,k}) x = rhs
    const x = new Float64Array(nStates);
    for (let iter = 0; iter < 1200; iter++) {
      let maxDiff = 0;
      for (let row = 0; row < nStates; row++) {
        if (isAbsorbing[row]) continue;
        let sum = rhs[row];
        const cols = rowCols[row];
        const probs = rowProbs[row];
        for (let j = 0; j < cols.length; j++) {
          sum += probs[j] * x[cols[j]];
        }
        const xNew = sum * diagInv[row];
        const diff = Math.abs(xNew - x[row]);
        if (diff > maxDiff) maxDiff = diff;
        x[row] = xNew;
      }
      if (maxDiff < 1e-10) break;
    }

    values.set(k, x);
  }

  return { values, elapsedMs: performance.now() - t0 };
}

/** Attempt exact micro-state solve if state count is within interactive browser budget. */
export function trySolveExactMicro(
  numPlayers: number,
  coinsPerPlayer: number,
  maxRolls: number
): ExactMicroResult {
  const C = numPlayers * coinsPerPlayer;
  const log10Layer = log10Choose(C + numPlayers - 1, numPlayers - 1);
  if (log10Layer > 6) {
    return { feasible: false, layerStates: Infinity };
  }
  const layerStates = combInt(C + numPlayers - 1, numPlayers - 1);
  if (layerStates > EXACT_STATE_LIMIT) {
    return { feasible: false, layerStates };
  }
  const { values, elapsedMs } = solveExactSymmetricEV(numPlayers, C, maxRolls);
  const startRank = rankWeakComposition(new Array<number>(numPlayers).fill(coinsPerPlayer));
  const expectedTurns = values.get(C)![startRank];
  return {
    feasible: true,
    layerStates,
    expectedTurns,
    elapsedMs,
  };
}
