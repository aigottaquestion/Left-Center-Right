export type OccupancyModel = "multinomial" | "bose_einstein";

export interface LCRConfig {
  numPlayers: number; // 2..30
  coinsPerPlayer: number; // 1..6
  maxRolls: number; // 1..3
  numSimulations: number; // 10_000 .. 250_000
  occupancyModel: OccupancyModel;
  seed: number;
}

export interface AbsorbingChainAnalytics {
  expectedTurns: number;
  stdTurns: number;
  medianTurns: number;
  p05Turns: number;
  p25Turns: number;
  p75Turns: number;
  p95Turns: number;
  p99Turns: number;
  pmf: number[];
  cdf: number[];
  /** Flattened occupancy grid: occupancyGrid[k * (N + 1) + m] */
  occupancyGrid: number[];
  /** Flattened expected remaining turns grid: expectedRemainingGrid[k * (N + 1) + m] */
  expectedRemainingGrid: number[];
  /** Mean active players E[m | k] for k = 0..C (NaN where unvisited) */
  meanActiveByCoins: number[];
  /** Probability winner finishes with k coins, index 0 => k=1 */
  winCoinProbs: number[];
  numTransientStates: number;
  numAbsorbingStates: number;
  visitedStates?: number;
  elapsedMs: number;
}

export interface SeatStat {
  seat: number;
  wins: number;
  winProb: number;
  se: number;
  ci95Low: number;
  ci95High: number;
  relVsUniformPct: number;
}

export interface ExactKernelSummary {
  nGames: number;
  expectedActiveTurns: number;
  seActiveTurns: number;
  stdActiveTurns: number;
  medianActiveTurns: number;
  p05ActiveTurns: number;
  p25ActiveTurns: number;
  p75ActiveTurns: number;
  p95ActiveTurns: number;
  p99ActiveTurns: number;
  minActiveTurns: number;
  maxActiveTurns: number;
  expectedSeatTurns: number;
  stdSeatTurns: number;
  expectedRounds: number;
  stdRounds: number;
  medianRounds: number;
  expectedWinCoins: number;
  pmf: number[];
  cdf: number[];
  winCoinProbs: number[];
  seatStats: SeatStat[];
  chiSquareStat: number;
  chiSquarePValue: number;
  seatSpreadPct: number;
  minSeat: SeatStat;
  maxSeat: SeatStat;
}

export interface SimulationBundle {
  config: LCRConfig;
  exactKernel: ExactKernelSummary;
  empiricalLumped: AbsorbingChainAnalytics;
  elapsedMs: number;
}

export interface SampleTrajectoryStep {
  activeStep: number;
  seatTurn: number;
  roller: number;
  diceRolled: number;
  nL: number;
  nC: number;
  nR: number;
  k: number;
  m: number;
}

export interface SampleTrajectory {
  seed: number;
  winner: number;
  finalCoins: number;
  totalActiveTurns: number;
  totalSeatTurns: number;
  steps: SampleTrajectoryStep[];
  finalCoinDistribution: number[];
}

export interface ExactMicroResult {
  feasible: boolean;
  layerStates: number;
  expectedTurns?: number;
  elapsedMs?: number;
}
