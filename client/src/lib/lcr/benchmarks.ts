import type { LCRConfig } from "./types";

export interface ExactSmallNBenchmark {
  N: number;
  totalCoins: number;
  exactMicroStatesAllLayers: string;
  lumpedTransientStates: number;
  exactEV: number;
  analyticalMultinomialEV: number;
  empiricalLumpedEV: number;
  exactSeatMin: number;
  exactSeatMax: number;
}

/** Verified exact sparse-linear results from the Python `LeftCenterRight` solver (c0=3, maxRolls=3). */
export const EXACT_SMALL_N_BENCHMARKS: ExactSmallNBenchmark[] = [
  {
    N: 2,
    totalCoins: 6,
    exactMicroStatesAllLayers: "54",
    lumpedTransientStates: 5,
    exactEV: 5.8099,
    analyticalMultinomialEV: 4.8833,
    empiricalLumpedEV: 5.8152,
    exactSeatMin: 0.3821,
    exactSeatMax: 0.6179,
  },
  {
    N: 3,
    totalCoins: 9,
    exactMicroStatesAllLayers: "657",
    lumpedTransientStates: 15,
    exactEV: 17.5159,
    analyticalMultinomialEV: 17.2756,
    empiricalLumpedEV: 17.5261,
    exactSeatMin: 0.3068,
    exactSeatMax: 0.3651,
  },
  {
    N: 4,
    totalCoins: 12,
    exactMicroStatesAllLayers: "7,276",
    lumpedTransientStates: 30,
    exactEV: 28.9454,
    analyticalMultinomialEV: 28.9707,
    empiricalLumpedEV: 28.9883,
    exactSeatMin: 0.2393,
    exactSeatMax: 0.2622,
  },
  {
    N: 5,
    totalCoins: 15,
    exactMicroStatesAllLayers: "77,515",
    lumpedTransientStates: 50,
    exactEV: 39.7020,
    analyticalMultinomialEV: 39.9463,
    empiricalLumpedEV: 39.7460,
    exactSeatMin: 0.1937,
    exactSeatMax: 0.2063,
  },
  {
    N: 6,
    totalCoins: 18,
    exactMicroStatesAllLayers: "807,294",
    lumpedTransientStates: 75,
    exactEV: 50.0634,
    analyticalMultinomialEV: 50.5239,
    empiricalLumpedEV: 50.0989,
    exactSeatMin: 0.1605,
    exactSeatMax: 0.1719,
  },
];

export interface Endgame20Benchmark {
  k: number;
  symmetricStates: number;
  fullStates: number;
  adjacentSinglesEV: number;
  evenlySpreadEV: number;
  topologyPremiumPct: number;
}

/** Exact micro-state 20-player endgame layers (k=1..5) from `ExactSymmetricLCR`. */
export const EXACT_20P_ENDGAME_BENCHMARKS: Endgame20Benchmark[] = [
  {
    k: 1,
    symmetricStates: 20,
    fullStates: 400,
    adjacentSinglesEV: 0.0,
    evenlySpreadEV: 0.0,
    topologyPremiumPct: 0.0,
  },
  {
    k: 2,
    symmetricStates: 210,
    fullStates: 4200,
    adjacentSinglesEV: 3.7082,
    evenlySpreadEV: 5.9992,
    topologyPremiumPct: 61.8,
  },
  {
    k: 3,
    symmetricStates: 1540,
    fullStates: 30800,
    adjacentSinglesEV: 8.7641,
    evenlySpreadEV: 11.9729,
    topologyPremiumPct: 36.6,
  },
  {
    k: 4,
    symmetricStates: 8855,
    fullStates: 177100,
    adjacentSinglesEV: 13.9747,
    evenlySpreadEV: 17.8707,
    topologyPremiumPct: 27.9,
  },
  {
    k: 5,
    symmetricStates: 42504,
    fullStates: 850080,
    adjacentSinglesEV: 19.1720,
    evenlySpreadEV: 23.6578,
    topologyPremiumPct: 23.4,
  },
];

export interface PresetConfig {
  id: string;
  label: string;
  subtitle: string;
  patch: Partial<LCRConfig>;
}

export const LCR_PRESETS: PresetConfig[] = [
  {
    id: "classic20",
    label: "20-Player Classic",
    subtitle: "20 × 3 coins (C=60)",
    patch: { numPlayers: 20, coinsPerPlayer: 3, maxRolls: 3 },
  },
  {
    id: "exact5",
    label: "Small Exact (N=5)",
    subtitle: "5 × 3 coins · live exact check",
    patch: { numPlayers: 5, coinsPerPlayer: 3, maxRolls: 3 },
  },
  {
    id: "highstakes20",
    label: "High Stakes 20",
    subtitle: "20 × 5 coins (C=100)",
    patch: { numPlayers: 20, coinsPerPlayer: 5, maxRolls: 3 },
  },
  {
    id: "trio3",
    label: "Classic Trio",
    subtitle: "3 × 3 coins · strong bias",
    patch: { numPlayers: 3, coinsPerPlayer: 3, maxRolls: 3 },
  },
  {
    id: "mega30",
    label: "Mega Ring 30",
    subtitle: "30 × 3 coins (C=90)",
    patch: { numPlayers: 30, coinsPerPlayer: 3, maxRolls: 3 },
  },
];
