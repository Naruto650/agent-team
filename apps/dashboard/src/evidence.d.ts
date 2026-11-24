export type EvidenceKind = 'changed-files' | 'evidence' | 'trace';

export interface EvidenceTask {
  id: string;
  handoff?: {
    summary?: string;
    changedFiles?: readonly string[];
    evidence?: readonly string[];
    decisions?: readonly string[];
    risks?: readonly string[];
    agentArts?: {
      traceId?: string;
      runtimeId?: string;
      model?: string;
      usage?: Record<string, number>;
    };
  };
}

export interface EvidenceRow {
  task: string;
  kind: EvidenceKind;
  value: string;
}

export interface EvidenceView {
  rows: EvidenceRow[];
  traceCount: number;
  evidenceCount: number;
  summary: string;
  markup: string;
}

export interface EvidenceElements {
  evidenceList: { innerHTML: string };
  traceSummary: { textContent: string };
}

export interface RenderAllRenderers {
  renderHeader(): void;
  renderStats(): void;
  renderOrg(): void;
  renderTaskBoard(): void;
  renderTaskDetail(): void;
  renderGates(): void;
  renderEvents(): void;
  renderEvidence(): void;
}

export function escapeHtml(value: unknown): string;
export function buildEvidenceView(tasks: readonly EvidenceTask[]): EvidenceView;
export function renderEvidenceView(elements: EvidenceElements, tasks: readonly EvidenceTask[]): EvidenceView;
export function createRenderAll(renderers: RenderAllRenderers): () => void;
