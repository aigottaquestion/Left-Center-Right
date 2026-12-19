# LCR Markov Chain Lab — Product Requirements

## Purpose
Provide an interactive web laboratory for modeling the Left-Center-Right (LCR) dice game using an absorbing Markov chain framework, allowing users to adjust player count, starting coins, dice cap, and ensemble size to inspect game-length distributions, per-player seat win-probability waves, macro-state trajectories, and exact micro-state validation benchmarks.

## Core Functional Requirements

1. **Interactive Parameter Controls**
   - Player count $N$: adjustable from `2` to `30` (default `20`).
   - Starting coins per player $c_0$: adjustable from `1` to `6` (default `3`, yielding $C = 60$ total coins at default $N = 20$).
   - Maximum dice rolled per turn $r_{\max}$: adjustable from `1` to `3` (default `3`).
   - Simulation ensemble size $M$: selectable (`10,000`, `50,000`, `100,000`, `250,000`; default `100,000`) with a manual reseed/rerun trigger.
   - Analytical within-state occupancy model toggle: `Multinomial (Binomial)` (default) vs. `Bose-Einstein (Uniform)`.
   - One-click presets covering key regimes (`20-Player Classic 20×3`, `Small Exact 5×3`, `High Stakes 20×5`, `Quick Trio 3×3`, `Large Ring 30×3`).

2. **Real-Time KPI Summary Strip**
   - Expected active turns $E[T]$ (comparing Exact-Kernel Ensemble, Empirical Lumped Chain, and Analytical Lumped Chain).
   - Standard deviation $\mathrm{SD}[T]$, median, and 90% game-length interval `[P05, P95]`.
   - Expected full rounds ($\text{seat turns} / N$) and expected total seat turns (including skipped 0-coin turns).
   - Expected winner's final coin count and probability of winning with a single coin $P(k_{\text{final}} = 1)$.
   - Seat advantage spread `(Max - Min) / (1/N)` identifying the strongest and weakest seats.
   - Exact micro-state count vs. lumped transient macro-state count and compression ratio.

3. **Game-Length Distribution Visualizations (PMF & CDF)**
   - Interactive Probability Mass Function $P(T = t)$ and Cumulative Distribution Function $P(T \le t)$ with toggle between side-by-side, PMF focus, and CDF focus.
   - Overlays Exact-Kernel Ensemble, Empirical Lumped Absorbing Chain, and Analytical Lumped Absorbing Chain.
   - Marks mean, median, P05, and P95 quantiles with interactive tooltips.

4. **Seat Win-Probability Wave & Circular Table Ring**
   - Per-player win probability bar chart across all $N$ seats (`0` to `N-1`) with 95% confidence intervals, uniform `1/N` baseline, highlighted trough and peak seats, and chi-square uniformity statistic ($\chi^2$ and $p$-value).
   - Interactive circular table ring SVG showing all $N$ seats arranged clockwise, color-encoded by relative edge vs. fair share, bidirectionally linked on hover with the bar chart.

5. **Macro-State Trajectory & Absorption Explorer**
   - Interactive fundamental-matrix occupancy heatmap $N_{\text{start},(k,m)}$ in `(total coins k, active players m)` space with game flow left-to-right ($k = C \to 2$), overlaid mean trajectory $E[m \mid k]$, and interactive cell hover readout showing expected visits and remaining turns $t(k, m)$.
   - Toggle between Empirical Lumped Chain occupancy and Analytical Multinomial Chain occupancy.
   - Interactive single-game sample path replay: sample and animate a live exact-kernel LCR game trajectory across the $(k, m)$ heatmap with play/pause/step/new-game controls and current turn telemetry.
   - Absorption probability bar chart $B = (I - Q)^{-1}R$ showing the winner's final coin-count distribution ($k_{\text{final}} = 1, 2, 3, \dots$).

6. **Cross-Model Validation & Combinatorial Scaling**
   - Exact micro-state verification table comparing `LeftCenterRight` exact benchmarks ($N = 2 \dots 6$) and exact 20-player endgame ($k = 1 \dots 5$, adjacent vs. evenly spread coins) against the lumped approximations.
   - Live browser exact solver (`ExactSymmetricLCR`) automatically computed whenever the chosen $(N, c_0)$ has $\binom{C+N-1}{N-1} \le 4{,}000$.
   - Combinatorial state-space explosion chart ($\log_{10}$ states from $N = 2$ to $30$) highlighting the current $N$.

7. **Data Export & Responsiveness**
   - One-click export of the active configuration's full probability outputs as JSON and per-seat win probabilities as CSV.
   - Responsive layout supporting desktop and mobile viewports (collapsible parameter drawer on small screens).
