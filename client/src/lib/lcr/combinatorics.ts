/**
 * Combinatorial and statistical helpers for LCR Markov chain analysis.
 * Mirrors Python `unrank.py` and provides overflow-safe log-binomial math.
 */

const MAX_FACT = 2048;
const LOG_FACT = new Float64Array(MAX_FACT + 1);
for (let i = 1; i <= MAX_FACT; i++) {
  LOG_FACT[i] = LOG_FACT[i - 1] + Math.log(i);
}

const LN10 = Math.LN10;

export function logFactorial(n: number): number {
  if (n <= 1) return 0;
  if (n <= MAX_FACT) return LOG_FACT[n];
  // Stirling approximation for n > MAX_FACT
  return n * Math.log(n) - n + 0.5 * Math.log(2 * Math.PI * n) + 1 / (12 * n);
}

export function logChoose(n: number, k: number): number {
  if (k < 0 || k > n) return -Infinity;
  if (k === 0 || k === n) return 0;
  return logFactorial(n) - logFactorial(k) - logFactorial(n - k);
}

export function log10Choose(n: number, k: number): number {
  return logChoose(n, k) / LN10;
}

/** Exact integer C(n, k) for safe integer ranges (<= 2^53 - 1). */
export function combInt(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const kk = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= kk; i++) {
    res = Math.round((res * (n - kk + i)) / i);
  }
  return res;
}

/** Overflow-safe Binomial PMF: P(Bin(n, p) = k). */
export function binomPmf(k: number, n: number, p: number): number {
  if (k < 0 || k > n) return 0;
  if (n === 0) return k === 0 ? 1 : 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/** Format large numbers given their log10 value cleanly (e.g., "7.07 × 10¹⁹" or "77,515"). */
export function formatLargeCountFromLog10(log10Val: number, exactBelow1e7?: number): string {
  if (exactBelow1e7 !== undefined && exactBelow1e7 < 1e7) {
    return Math.round(exactBelow1e7).toLocaleString("en-US");
  }
  if (!Number.isFinite(log10Val) || log10Val < 0) return "0";
  if (log10Val < 7) {
    return Math.round(Math.pow(10, log10Val)).toLocaleString("en-US");
  }
  const exp = Math.floor(log10Val);
  const mantissa = Math.pow(10, log10Val - exp);
  return `${mantissa.toFixed(2)}e+${exp}`;
}

/** Exact full micro-state count across all layers k=1..C: N * (C(C + N, N) - 1). */
export function exactTotalMicroStatesLog10(numPlayers: number, totalCoins: number): number {
  const log10Comb = log10Choose(totalCoins + numPlayers, numPlayers);
  if (log10Comb < 12) {
    const exact = numPlayers * (Math.pow(10, log10Comb) - 1);
    return Math.log10(Math.max(1, exact));
  }
  return Math.log10(numPlayers) + log10Comb;
}

/** Exact micro-state count at top layer k=C (with turn index): N * C(C + N - 1, N - 1). */
export function exactLayerMicroStatesLog10(numPlayers: number, totalCoins: number): number {
  return Math.log10(numPlayers) + log10Choose(totalCoins + numPlayers - 1, numPlayers - 1);
}

/** Number of transient macro-states (k, m) for k=2..C, m=2..min(k, N). */
export function countLumpedTransientStates(numPlayers: number, totalCoins: number): number {
  let count = 0;
  for (let k = 2; k <= totalCoins; k++) {
    count += Math.min(k, numPlayers) - 1;
  }
  return count;
}

/**
 * Combinadic ranking of a weak composition (x_0, ..., x_{k-1}) into [0, C(n+k-1, k-1)-1].
 * Matches Python `unrank.rank_weak_composition`.
 */
export function rankWeakComposition(comp: readonly number[]): number {
  const k = comp.length;
  let rank = 0;
  let bar = -1;
  for (let i = 0; i < k - 1; i++) {
    bar += comp[i] + 1;
    rank += combInt(bar, i + 1);
  }
  return rank;
}

/**
 * Invert `rankWeakComposition` for k parts summing to n.
 * Matches Python `unrank.unrank_weak_composition`.
 */
export function unrankWeakComposition(rank: number, k: number, n: number): number[] {
  if (k === 1) return [n];
  const bars = new Array<number>(k - 1);
  let rem = rank;
  let upper = n + k - 2;
  for (let i = k - 2; i >= 0; i--) {
    let lo = i;
    let hi = upper;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (combInt(mid, i + 1) <= rem) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    bars[i] = lo;
    rem -= combInt(lo, i + 1);
    upper = lo - 1;
  }
  const comp = new Array<number>(k);
  let prev = -1;
  for (let i = 0; i < k - 1; i++) {
    comp[i] = bars[i] - prev - 1;
    prev = bars[i];
  }
  comp[k - 1] = n + k - 2 - prev;
  return comp;
}

// ---------------------------------------------------------------------------
// Upper-tail Chi-Square p-value via regularized upper incomplete gamma Q(df/2, x/2)
// ---------------------------------------------------------------------------

function logGamma(z: number): number {
  const p = [
    676.5203681218851,
    -1259.1392167224028,
    771.3234287776531,
    -176.6150291621406,
    12.507343278686905,
    -0.13857109526572012,
    9.984369578019572e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zm = z - 1;
  let x = 0.9999999999998099;
  for (let i = 0; i < p.length; i++) {
    x += p[i] / (zm + i + 1);
  }
  const t = zm + p.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

function regularizedGammaQ(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) {
    // Series representation for P(a, x), return 1 - P
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 200; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-13) break;
    }
    const pVal = sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
    return Math.max(0, Math.min(1, 1 - pVal));
  }
  // Lentz continued fraction for Q(a, x)
  let b = x + 1 - a;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-13) break;
  }
  return Math.max(0, Math.min(1, Math.exp(-x + a * Math.log(x) - logGamma(a)) * h));
}

export function chiSquareUpperPValue(chi2: number, df: number): number {
  if (df <= 0 || chi2 <= 0) return 1;
  return regularizedGammaQ(df / 2, chi2 / 2);
}
