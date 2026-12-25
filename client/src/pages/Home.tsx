import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/lcr/BrandMark";
import { ControlRail } from "@/components/lcr/ControlRail";
import { GameLengthPanel } from "@/components/lcr/GameLengthPanel";
import { KpiStrip } from "@/components/lcr/KpiStrip";
import { SeatWavePanel } from "@/components/lcr/SeatWavePanel";
import { StateTrajectoryPanel } from "@/components/lcr/StateTrajectoryPanel";
import { ValidationPanel } from "@/components/lcr/ValidationPanel";
import { solveAnalyticalLumped } from "@/lib/lcr/analyticalLumped";
import { trySolveExactMicro } from "@/lib/lcr/exactSymmetric";
import { exportModelJson, exportSeatCsv } from "@/lib/lcr/exportUtils";
import type { WorkerRequest, WorkerResponse } from "@/lib/lcr/lcrWorker";
import { runExactKernelAndEmpiricalLumped } from "@/lib/lcr/simulationEngine";
import type { LCRConfig, SimulationBundle } from "@/lib/lcr/types";

type WorkbenchTab = "all" | "length" | "seats" | "trajectories" | "validation";

const DEFAULT_CONFIG: LCRConfig = {
  numPlayers: 20,
  coinsPerPlayer: 3,
  maxRolls: 3,
  numSimulations: 100_000,
  occupancyModel: "multinomial",
  seed: 2026,
};

export default function Home() {
  const [config, setConfig] = useState<LCRConfig>(DEFAULT_CONFIG);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("all");
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);

  const [simBundle, setSimBundle] = useState<SimulationBundle | null>(null);
  const [isSimulating, setIsSimulating] = useState(true);
  const [simProgress, setSimProgress] = useState(0);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  // Instant closed-form analytical lumped Markov chain (< 5 ms)
  const analytical = useMemo(() => {
    return solveAnalyticalLumped(
      config.numPlayers,
      config.coinsPerPlayer,
      config.maxRolls,
      config.occupancyModel
    );
  }, [
    config.numPlayers,
    config.coinsPerPlayer,
    config.maxRolls,
    config.occupancyModel,
  ]);

  // Automatic exact micro-state solver when state space fits interactive budget
  const exactMicro = useMemo(() => {
    return trySolveExactMicro(
      config.numPlayers,
      config.coinsPerPlayer,
      config.maxRolls
    );
  }, [config.numPlayers, config.coinsPerPlayer, config.maxRolls]);

  // Initialize persistent Web Worker
  useEffect(() => {
    if (typeof Worker === "undefined") return;
    const worker = new Worker(
      new URL("../lib/lcr/lcrWorker.ts", import.meta.url),
      { type: "module" }
    );
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.requestId !== requestIdRef.current) return;
      if (msg.type === "progress") {
        setSimProgress(msg.completed / Math.max(1, msg.total));
      } else if (msg.type === "done") {
        setSimBundle(msg.bundle);
        setSimProgress(1);
        setIsSimulating(false);
      } else if (msg.type === "error") {
        setIsSimulating(false);
        toast.error(`Simulation error: ${msg.message}`);
      }
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  // Dispatch exact-kernel + empirical lumped solve whenever simulation parameters change
  useEffect(() => {
    const reqId = ++requestIdRef.current;
    setIsSimulating(true);
    setSimProgress(0);

    const timer = window.setTimeout(() => {
      const worker = workerRef.current;
      if (worker) {
        const req: WorkerRequest = { requestId: reqId, config };
        worker.postMessage(req);
      } else {
        // Fallback when Web Worker is unavailable
        try {
          const bundle = runExactKernelAndEmpiricalLumped(config);
          if (reqId === requestIdRef.current) {
            setSimBundle(bundle);
            setSimProgress(1);
            setIsSimulating(false);
          }
        } catch (err) {
          setIsSimulating(false);
          toast.error(err instanceof Error ? err.message : "Simulation failed");
        }
      }
    }, 90);

    return () => window.clearTimeout(timer);
  }, [
    config.numPlayers,
    config.coinsPerPlayer,
    config.maxRolls,
    config.numSimulations,
    config.seed,
    config.occupancyModel,
  ]);

  const handleConfigChange = useCallback((patch: Partial<LCRConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleReseed = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      seed: ((prev.seed * 1664525 + 1013904223) >>> 0) % 999983 || 7919,
    }));
  }, []);

  const handleExportJson = () => {
    exportModelJson(config, analytical, simBundle);
    toast.success("Exported model JSON report");
  };

  const handleExportCsv = () => {
    if (!simBundle) {
      toast.info("Wait for the current ensemble run to finish before exporting seat CSV");
      return;
    }
    exportSeatCsv(config, simBundle);
    toast.success("Exported seat win probabilities CSV");
  };

  const matchingBundle =
    simBundle &&
    simBundle.config.numPlayers === config.numPlayers &&
    simBundle.config.coinsPerPlayer === config.coinsPerPlayer &&
    simBundle.config.maxRolls === config.maxRolls &&
    simBundle.config.numSimulations === config.numSimulations &&
    simBundle.config.seed === config.seed &&
    simBundle.config.occupancyModel === config.occupancyModel
      ? simBundle
      : null;

  const tabs: { id: WorkbenchTab; label: string }[] = [
    { id: "all", label: "All Visualizations" },
    { id: "length", label: "Game Length" },
    { id: "seats", label: "Seat Wave & Ring" },
    { id: "trajectories", label: "State Trajectories" },
    { id: "validation", label: "Exact Validation" },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7FA] text-[#141C2B] flex flex-col">
      {/* Sticky Top Instrument Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DDE2EC]">
        <div className="max-w-[1520px] mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
          <BrandMark />

          {/* Center Workbench View Switcher */}
          <nav
            aria-label="Workbench sections"
            className="hidden md:flex items-center gap-1 bg-[#F1F4F9] p-1 rounded-lg border border-[#E2E8F0]"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  activeTab === tab.id
                    ? "bg-white text-[#1B365D] shadow-xs"
                    : "text-[#526075] hover:text-[#141C2B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileControlsOpen(true)}
              className="lg:hidden px-2.5 py-1.5 rounded-lg border border-[#D5DCE8] bg-white hover:bg-[#F1F5FA] text-xs font-semibold text-[#1B365D] flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Parameters
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!matchingBundle}
              className="hidden sm:flex px-2.5 py-1.5 rounded-lg border border-[#D5DCE8] bg-white hover:bg-[#F1F5FA] disabled:opacity-50 text-xs font-semibold text-[#1B365D] items-center gap-1.5"
              title="Download per-seat win probabilities as CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0E7C7B]" />
              Seat CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-1.5 rounded-lg bg-[#1B365D] hover:bg-[#142947] text-white text-xs font-semibold flex items-center gap-1.5"
              title="Download full Markov chain model JSON"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="md:hidden border-t border-[#E8ECF4] px-3 py-1.5 flex items-center gap-1 overflow-x-auto bg-[#FAFBFD]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                activeTab === tab.id
                  ? "bg-[#1B365D] text-white"
                  : "text-[#526075] hover:bg-[#EEF2F7]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Mobile Parameter Drawer */}
      {mobileControlsOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#141C2B]/40 backdrop-blur-[1px]"
            onClick={() => setMobileControlsOpen(false)}
          />
          <div className="relative z-10 w-[320px] max-w-[90vw] bg-[#F6F7FA] h-full overflow-y-auto p-3 shadow-2xl">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="font-display font-bold text-sm text-[#1B365D]">
                Adjust Model Parameters
              </span>
              <button
                type="button"
                onClick={() => setMobileControlsOpen(false)}
                className="p-1.5 rounded-md bg-white border border-[#DDE2EC] text-[#526075]"
                aria-label="Close parameters"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ControlRail
              config={config}
              onChange={handleConfigChange}
              onReseed={handleReseed}
              isSimulating={isSimulating}
              simProgress={simProgress}
              analyticalMs={analytical.elapsedMs}
              simMs={matchingBundle?.elapsedMs ?? null}
              exactMicro={exactMicro}
            />
          </div>
        </div>
      )}

      {/* Main Asymmetric Observatory Workspace */}
      <main className="flex-1 max-w-[1520px] w-full mx-auto px-4 lg:px-6 py-5 flex flex-col lg:flex-row gap-5 items-start">
        {/* Desktop Fixed Left Control Rail */}
        <div className="hidden lg:block sticky top-20">
          <ControlRail
            config={config}
            onChange={handleConfigChange}
            onReseed={handleReseed}
            isSimulating={isSimulating}
            simProgress={simProgress}
            analyticalMs={analytical.elapsedMs}
            simMs={matchingBundle?.elapsedMs ?? null}
            exactMicro={exactMicro}
          />
        </div>

        {/* Right Analytical Workbench */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* KPI Summary Strip */}
          <KpiStrip
            config={config}
            analytical={analytical}
            simBundle={matchingBundle}
            exactMicro={exactMicro}
            isSimulating={isSimulating}
          />

          {/* Panel 1: Game-Length Distributions */}
          {(activeTab === "all" || activeTab === "length") && (
            <GameLengthPanel
              config={config}
              analytical={analytical}
              simBundle={matchingBundle}
            />
          )}

          {/* Panel 2: Seat Win-Probability Wave & Circular Table Ring */}
          {(activeTab === "all" || activeTab === "seats") && (
            <SeatWavePanel config={config} simBundle={matchingBundle} />
          )}

          {/* Panel 3: Macro-State Trajectories & Absorption */}
          {(activeTab === "all" || activeTab === "trajectories") && (
            <StateTrajectoryPanel
              config={config}
              analytical={analytical}
              simBundle={matchingBundle}
            />
          )}

          {/* Panel 4: Exact Micro-State Benchmarks & Combinatorial Scaling */}
          {(activeTab === "all" || activeTab === "validation") && (
            <ValidationPanel
              config={config}
              analytical={analytical}
              simBundle={matchingBundle}
              exactMicro={exactMicro}
            />
          )}
        </div>
      </main>
    </div>
  );
}
