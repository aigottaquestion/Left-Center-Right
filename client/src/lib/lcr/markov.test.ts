import { describe, expect, it } from "vitest";
import { solveAnalyticalLumped } from "./analyticalLumped";
import {
  chiSquareUpperPValue,
  combInt,
  countLumpedTransientStates,
  rankWeakComposition,
  unrankWeakComposition,
} from "./combinatorics";
import { solveExactSymmetricEV, trySolveExactMicro } from "./exactSymmetric";
import {
  runExactKernelAndEmpiricalLumped,
  sampleSingleGameTrajectory,
} from "./simulationEngine";

describe("Combinatorics & Weak Composition Bijection", () => {
  it("ranks and unranks all weak compositions bijectively for k=4, n=5", () => {
    const total = combInt(5 + 4 - 1, 4 - 1);
    expect(total).toBe(56);
    const seen = new Set<string>();
    for (let r = 0; r < total; r++) {
      const c = unrankWeakComposition(r, 4, 5);
      expect(c).toHaveLength(4);
      expect(c.reduce((a, b) => a + b, 0)).toBe(5);
      expect(rankWeakComposition(c)).toBe(r);
      seen.add(c.join(","));
    }
    expect(seen.size).toBe(total);
  });

  it("computes exact lumped state counts for N=20, C=60", () => {
    expect(countLumpedTransientStates(20, 60)).toBe(950);
  });

  it("computes accurate chi-square upper-tail p-values", () => {
    expect(chiSquareUpperPValue(3.841459, 1)).toBeCloseTo(0.05, 3);
    expect(chiSquareUpperPValue(1928.5, 19)).toBeLessThan(1e-100);
  });
});

describe("Exact Rotationally Symmetric Micro-State Solver", () => {
  it("matches Python exact LeftCenterRight E(# active turns) for N=2, 3, 4", () => {
    expect(trySolveExactMicro(2, 3, 3).expectedTurns).toBeCloseTo(5.809886, 4);
    expect(trySolveExactMicro(3, 3, 3).expectedTurns).toBeCloseTo(17.515886, 4);
    expect(trySolveExactMicro(4, 3, 3).expectedTurns).toBeCloseTo(28.945426, 4);
  });

  it("matches exact 20-player endgame layer k=2 (adjacent vs opposite)", () => {
    const { values } = solveExactSymmetricEV(20, 2, 3);
    const arr = values.get(2)!;
    const adj = new Array(20).fill(0);
    adj[0] = 1;
    adj[1] = 1;
    const opp = new Array(20).fill(0);
    opp[0] = 1;
    opp[10] = 1;
    expect(arr[rankWeakComposition(adj)]).toBeCloseTo(3.7082, 3);
    expect(arr[rankWeakComposition(opp)]).toBeCloseTo(5.9992, 3);
  });
});

describe("Analytical Lumped Absorbing Markov Chain", () => {
  it("matches Python AnalyticalLumpedLCR for N=20, c0=3 (Multinomial & Bose-Einstein)", () => {
    const mn = solveAnalyticalLumped(20, 3, 3, "multinomial");
    expect(mn.numTransientStates).toBe(950);
    expect(mn.expectedTurns).toBeCloseTo(191.0003, 3);
    expect(mn.stdTurns).toBeCloseTo(24.96, 1);
    const sumWinCoins = mn.winCoinProbs.reduce((a, b) => a + b, 0);
    expect(sumWinCoins).toBeCloseTo(1.0, 5);
    expect(mn.winCoinProbs[0]).toBeCloseTo(0.81925, 3);

    const be = solveAnalyticalLumped(20, 3, 3, "bose_einstein");
    expect(be.expectedTurns).toBeCloseTo(198.9157, 3);
    expect(be.stdTurns).toBeCloseTo(25.79, 1);
  });

  it("handles N=2 and varying maxRolls cleanly", () => {
    const n2 = solveAnalyticalLumped(2, 3, 3, "multinomial");
    expect(n2.expectedTurns).toBeCloseTo(4.8833, 3);
    const r1 = solveAnalyticalLumped(10, 3, 1, "multinomial");
    expect(r1.expectedTurns).toBeGreaterThan(100);
    expect(r1.winCoinProbs.reduce((a, b) => a + b, 0)).toBeCloseTo(1.0, 5);
  });
});

describe("Exact-Kernel Simulation & Empirical Lumped Chain", () => {
  it("preserves exact flow-conservation identity between empirical lumped E[T] and exact-kernel mean", () => {
    const bundle = runExactKernelAndEmpiricalLumped({
      numPlayers: 20,
      coinsPerPlayer: 3,
      maxRolls: 3,
      numSimulations: 15_000,
      occupancyModel: "multinomial",
      seed: 2026,
    });

    // Exact mathematical identity of occupation-weighted lumping
    expect(bundle.empiricalLumped.expectedTurns).toBeCloseTo(
      bundle.exactKernel.expectedActiveTurns,
      5
    );
    // Sanity bounds around true 20-player mean (~188.0)
    expect(bundle.exactKernel.expectedActiveTurns).toBeGreaterThan(185);
    expect(bundle.exactKernel.expectedActiveTurns).toBeLessThan(191);
    // Win probabilities sum to 1
    const sumSeatP = bundle.exactKernel.seatStats.reduce((a, s) => a + s.winProb, 0);
    expect(sumSeatP).toBeCloseTo(1.0, 6);
    // Absorption probs sum to 1
    const sumAbs = bundle.empiricalLumped.winCoinProbs.reduce((a, b) => a + b, 0);
    expect(sumAbs).toBeCloseTo(1.0, 5);
  });

  it("samples valid single-game trajectories ending at m=1", () => {
    const traj = sampleSingleGameTrajectory(20, 3, 3, 999);
    expect(traj.steps[0].k).toBe(60);
    expect(traj.steps[0].m).toBe(20);
    expect(traj.steps[traj.steps.length - 1].m).toBe(1);
    expect(traj.steps[traj.steps.length - 1].k).toBe(traj.finalCoins);
    expect(traj.finalCoinDistribution[traj.winner]).toBe(traj.finalCoins);
  });
});
