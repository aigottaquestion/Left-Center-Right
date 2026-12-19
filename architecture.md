# LCR Markov Chain Lab — Architecture & Visual Design

## System Architecture

### Runtime & Stack
- **Deployment Target**: Static frontend application (`pnpm dev:static` on port 3000 in development; `pnpm build:static` producing `dist/public` for production). No backend server or database is required because all Markov chain linear algebra and exact-kernel trajectory sampling execute deterministically in the browser with sub-second latency.
- **Core Stack**: React 19, TypeScript 5.9, Vite 7, Tailwind CSS 4, Recharts 2.15, Lucide icons, Vitest 4.
- **Computational Engine (`client/src/lib/lcr/`)**:
  - `combinatorics.ts`: Exact stars-and-bars `rankWeakComposition`, `unrankWeakComposition`, log-binomial helpers (`logChoose`), and exact state-space size formatting (handling numbers up to $10^{100}$ cleanly via `log10`).
  - `analyticalLumped.ts`: Closed-form absorbing Markov chain solver over macro-states $(k, m)$ with $k \in \{2 \dots C\}$, $m \in \{2 \dots \min(k, N)\}$ and absorbing states $(k, 1)$. Exploits the strict upper-triangular block structure in $k$ (since center rolls only decrease $k$) to solve $(I - Q)t = \mathbf{1}$, $(I - Q)x = t$ (for $\mathrm{Var}(T) = 2x - t - t^2$), $(I - Q)^\top n_0 = e_{s_0}$ (fundamental-matrix occupancy), absorption probabilities $B = n_0 R$, and full PMF/CDF $P(T = n) = e_{s_0}^\top Q^{n-1} R \mathbf{1}$ via dense per-layer Gaussian elimination in $< 5\text{ ms}$.
  - `exactSymmetric.ts`: Browser-side rotationally symmetric exact micro-state solver (`ExactSymmetricLCR`) for small configurations ($\binom{C+N-1}{N-1} \le 4000$) and the exact 20-player endgame ($k = 1 \dots 4$), directly mirroring the original Python `LeftCenterRight` sparse linear system.
  - `simulationEngine.ts`: High-speed typed-array (`Int16Array`, `Float64Array`, xorshift32 PRNG) exact-kernel LCR engine implementing `LeftCenterRight.next_states` rules. Simultaneously collects per-player win counts, active/seat turn histograms, winning coin counts, sample full-game trajectories for interactive replay, and exact macro-state transition counts to solve the Empirical Lumped Absorbing Markov Chain $(Q_{\text{emp}}, R_{\text{emp}})$.
  - `lcrWorker.ts`: Dedicated Vite module Web Worker executing ensemble runs off the main thread so slider interactions remain 60 fps and stream progress cleanly.
  - `benchmarks.ts`: Precomputed exact Python `LeftCenterRight` validation baselines ($N = 2 \dots 6$ exact $E[T]$ and seat probabilities; $N = 20$ exact endgame $k = 1 \dots 5$).
  - `exportUtils.ts`: Client-side JSON and CSV download utilities for active model outputs.

### Project Structure
```text
client/
  public/
    manus-routes.json
  src/
    lib/lcr/
      types.ts
      combinatorics.ts
      analyticalLumped.ts
      exactSymmetric.ts
      simulationEngine.ts
      lcrWorker.ts
      benchmarks.ts
      exportUtils.ts
      markov.test.ts
    components/lcr/
      BrandMark.tsx
      ControlRail.tsx
      KpiStrip.tsx
      GameLengthPanel.tsx
      SeatWavePanel.tsx
      RingDiagram.tsx
      StateTrajectoryPanel.tsx
      ValidationPanel.tsx
    pages/
      Home.tsx
```

---

## Visual Design System

Candidate styles evaluated:
1. *Swiss Quantitative Monograph* (p = 0.06): Crisp light-mode technical instrument inspired by Tufte graphics, Dieter Rams precision hardware, and interactive computational notebooks.
2. *Nocturnal Observatory Console* (p = 0.05): Deep obsidian plotting grid with phosphor cyan and amber oscilloscope traces.
3. *Warm Editorial Almanac* (p = 0.04): Cream parchment stock with serif mathematical typography and etched woodcut borders.

**Selected Style**: **Swiss Quantitative Monograph**

- **Design Movement**: Swiss International Typographic Style fused with modern scientific notebook instrumentation (Distill.pub / Tufte quantitative clarity).
- **Core Principles**:
  1. *High Data-Ink Ratio*: Every border, tint, and label earns its place by encoding statistical meaning; zero decorative chrome.
  2. *Tabular Precision*: Every number uses fixed-width tabular numerals (`JetBrains Mono`) so live parameter updates never cause layout jitter.
  3. *Multi-Model Contrast*: Distinct, colorblind-safe visual signatures separate Exact-Kernel Ensemble (solid Prussian Ink), Empirical Lumped Chain (dashed Stochastic Teal), and Analytical Multinomial Chain (dash-dot Signal Amber).
  4. *Direct Manipulation*: Sliders immediately recompute the analytical Markov chain in $< 5\text{ ms}$ while dispatching a non-blocking Web Worker for the exact-kernel ensemble.
- **Color Philosophy**:
  - Canvas: Warm Alabaster Paper (`#F6F7FA`) with crisp Pure White (`#FFFFFF`) instrument cards and Hairline Slate borders (`#E2E6EE`), ensuring effortless reading of dense probability charts.
  - Signature Brand Color: **Prussian Ink (`#1B365D`)** — authoritative, scientific, unmistakably quantitative.
  - Semantic Series Colors: **Stochastic Teal (`#0E7C7B`)** for empirical/above-fair advantage, **Signal Vermilion (`#C84B31`)** for depletion troughs, focal callouts, and mean trajectory curves, **Analytical Amber (`#D97706`)** for closed-form mean-field overlays.
- **Layout Paradigm**: Asymmetric fixed-width Left Control Rail (`308px` on desktop, collapsible slide-over/drawer on mobile) paired with a spacious multi-panel Analytical Workbench on the right, anchored by a compact top instrument bar with live timing telemetry and export controls.
- **Signature Elements**:
  1. Custom SVG circular-ring logotype depicting directional clockwise passing around an absorbing center pot.
  2. Interactive bidirectional Seat Wave bar chart linked to a live Circular Table Ring SVG showing the spatial coin-depletion wave.
  3. Interactive Canvas fundamental-matrix occupancy heatmap in $(k, m)$ space with live animated single-game trajectory replay.
- **Interaction Philosophy**: Instantaneous analytical feedback on every drag step, progressive non-blocking Web Worker convergence for stochastic ensembles, bidirectional hover cross-highlighting between charts and table seats, and one-click presets for canonical regimes.
- **Animation**: Purposeful, restrained motion—smooth `180ms` state transitions on controls, subtle animated progress indicator during Web Worker batches, and optional play/pause stepping for single-game trajectory replay in $(k, m)$ space.
- **Typography System**:
  - Display & Section Titles: `Space Grotesk` (weights 600, 700), tight tracking (`-0.02em`).
  - UI Labels & Body Prose: `Inter` (weights 400, 500, 600).
  - Numerical Readouts, Equations & Tables: `JetBrains Mono` (weights 400, 500, 600) with `tabular-nums`.
- **Brand Essence**: A real-time computational probability laboratory for stochastic mathematicians, data scientists, and curious players who want to see how exact Markov chain theory scales from 2 to 30 players. *Rigorous, tactile, transparent.*
- **Brand Voice**: Concise, quantitative, and insightful—never generic filler.
  - Example 1: *"950 macro-states replacing $7.07 \times 10^{19}$ micro-states — solved in 2.4 ms."*
  - Example 2: *"Seat 16 leads the 20-player ring at 5.34% (+6.7% over fair share), buffered from the early-turn depletion trough at Seat 2."*
- **Wordmark & Logo**: A minimal circular ring mark of orbiting player nodes around a central absorbing core (`LCR`), paired with `LCR · MARKOV LAB` in `Space Grotesk` small-caps weight 700.
- **Signature Brand Color**: Prussian Ink `#1B365D`.
