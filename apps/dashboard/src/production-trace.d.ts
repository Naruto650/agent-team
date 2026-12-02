export interface ProductionTraceView {
  summary: string;
  markup: string;
  rows: Array<{ label: string; value: string }>;
  chain: Array<Record<string, unknown>>;
}

export function buildProductionTraceView(data: unknown): ProductionTraceView;

export function renderProductionTraceView(
  elements: {
    productionTrace?: { innerHTML: string };
    productionTraceSummary?: { textContent: string };
  },
  data: unknown,
): ProductionTraceView;
