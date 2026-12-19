/// <reference lib="webworker" />

import { runExactKernelAndEmpiricalLumped } from "./simulationEngine";
import type { LCRConfig, SimulationBundle } from "./types";

export interface WorkerRequest {
  requestId: number;
  config: LCRConfig;
}

export type WorkerResponse =
  | { type: "progress"; requestId: number; completed: number; total: number }
  | { type: "done"; requestId: number; bundle: SimulationBundle }
  | { type: "error"; requestId: number; message: string };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { requestId, config } = event.data;
  try {
    const bundle = runExactKernelAndEmpiricalLumped(config, (completed, total) => {
      const msg: WorkerResponse = { type: "progress", requestId, completed, total };
      self.postMessage(msg);
    });
    const done: WorkerResponse = { type: "done", requestId, bundle };
    self.postMessage(done);
  } catch (err) {
    const errMsg: WorkerResponse = {
      type: "error",
      requestId,
      message: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(errMsg);
  }
};
