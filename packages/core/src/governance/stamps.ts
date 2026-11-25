import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  IntegrationPlan,
  IntegrationRecordV2,
  IntegrationStamp,
  PlanStamp,
  Stamp,
} from '@agent-team/shared';
import { canonicalJson, sha256Hex } from './canonical-json.js';

export type StampVerificationCode =
  | 'OK'
  | 'MISSING_STAMP'
  | 'MISSING_PLAN'
  | 'MISSING_RECORD'
  | 'MISSING_PRODUCER'
  | 'MISSING_REVIEWER'
  | 'MISSING_PLAN_EVIDENCE'
  | 'MISSING_RECORD_EVIDENCE'
  | 'MISSING_INPUT_STAMPS'
  | 'MISSING_INTEGRATION_PLAN'
  | 'MISSING_OUTPUT_ARTIFACT'
  | 'TASK_SCOPE_MISMATCH'
  | 'INPUT_STAMP_MISSING'
  | 'INPUT_STAMP_INVALID'
  | 'STAMP_NOT_ISSUED'
  | 'STAMP_REVOKED'
  | 'STAMP_INVALIDATED'
  | 'CRITERIA_NOT_PASSED'
  | 'WRONG_STAMP_TYPE'
  | 'WRONG_TARGET_TYPE'
  | 'REVIEWER_IS_PRODUCER'
  | 'TARGET_ID_MISMATCH'
  | 'ATTEMPT_MISMATCH'
  | 'PRODUCER_MISMATCH'
  | 'PLAN_STAMP_HAS_RECORD'
  | 'PLAN_HASH_MISMATCH'
  | 'ARTIFACT_HASH_MISMATCH'
  | 'RECORD_HASH_MISMATCH'
  | 'CRITERIA_HASH_MISMATCH'
  | 'RECORD_SCOPE_MISMATCH'
  | 'RECORD_NOT_COMPLETED'
  | 'INTEGRATION_HASH_MISMATCH'
  | 'SOURCE_HASH_MISMATCH'
  | 'INTEGRATION_NOT_COMPLETED'
  | 'REVIEW_STAMP_MISMATCH'
  | 'STAMP_SIGNATURE_MISSING'
  | 'STAMP_SIGNATURE_INVALID'
  | 'CONTRACT_HASH_MISMATCH'
  | 'WORKFLOW_MISMATCH';

export interface StampVerification {
  valid: boolean;
  code: StampVerificationCode;
  reason: string;
}

export interface StampVerificationOptions {
  verifySignature?: (stamp: Stamp) => boolean;
}

function verifyStampSignature(
  stamp: Stamp,
  options: StampVerificationOptions,
): StampVerification | null {
  if (!stamp.issuerKeyId || !stamp.signature) {
    return fail('STAMP_SIGNATURE_MISSING', 'stamp is missing issuerKeyId/signature');
  }
  if (!options.verifySignature) {
    return fail('STAMP_SIGNATURE_INVALID', 'no trusted stamp verifier was supplied');
  }
  if (!options.verifySignature(stamp)) {
    return fail('STAMP_SIGNATURE_INVALID', 'stamp signature is invalid or from an untrusted issuer');
  }
  return null;
}

export interface IntegrationSourceEvidence {
  stamp: Stamp;
  plan?: ConstructionPlan | IntegrationPlan;
  record?: ConstructionRecord;
  artifact?: Artifact;
  planStamp?: PlanStamp;
  integration?: IntegrationRecordV2;
  integrationPlan?: IntegrationPlan;
  outputArtifact?: Artifact;
  inputStamps?: readonly Stamp[];
  sourceEvidence?: readonly IntegrationSourceEvidence[];
}

export interface IntegrationVerificationInputs {
  integration: IntegrationRecordV2;
  plan: IntegrationPlan;
  outputArtifact: Artifact;
  planStamp: PlanStamp;
  stamp: IntegrationStamp;
  inputStamps: readonly Stamp[];
  sourceEvidence?: readonly IntegrationSourceEvidence[];
}

const ok = (reason = 'stamp and evidence are valid'): StampVerification => ({
  valid: true,
  code: 'OK',
  reason,
});

const fail = (
  code: Exclude<StampVerificationCode, 'OK'>,
  reason: string,
): StampVerification => ({
  valid: false,
  code,
  reason,
});

function normalizeHash(value: string): string {
  const trimmed = value.trim().toLowerCase();
  return trimmed.startsWith('sha256:') ? trimmed.slice('sha256:'.length) : trimmed;
}

function hashesEqual(left: string | null | undefined, right: string): boolean {
  return typeof left === 'string' && normalizeHash(left) === normalizeHash(right);
}

function sameHashes(
  left: readonly string[] | null | undefined,
  right: readonly string[] | null | undefined,
): boolean {
  if (!left || !right || left.length !== right.length) {
    return false;
  }
  return left.every((value, index) => hashesEqual(value, right[index] ?? ''));
}

function sameStrings(
  left: readonly string[] | null | undefined,
  right: readonly string[] | null | undefined,
): boolean {
  if (!left || !right || left.length !== right.length) {
    return false;
  }
  return left.every((value, index) => value === right[index]);
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasProducer(stamp: {
  producerAgentIds: readonly string[];
  reviewerAgentId: string;
}, producerAgentId?: string): StampVerification | null {
  if (stamp.producerAgentIds.length === 0) {
    return fail('MISSING_PRODUCER', 'stamp must name at least one producer');
  }
  if (!hasText(stamp.reviewerAgentId)) {
    return fail('MISSING_REVIEWER', 'stamp must name its reviewer');
  }
  if (stamp.producerAgentIds.includes(stamp.reviewerAgentId)) {
    return fail('REVIEWER_IS_PRODUCER', 'reviewer cannot also be a producer');
  }
  if (producerAgentId && !stamp.producerAgentIds.includes(producerAgentId)) {
    return fail(
      'PRODUCER_MISMATCH',
      `stamp producers do not include the evidence producer: ${producerAgentId}`,
    );
  }
  return null;
}

function verifyIssuedStamp(
  stamp: {
    status: 'issued' | 'revoked' | 'invalidated';
    revokedAt?: string | null | undefined;
    invalidatedReason?: string | null | undefined;
    criteriaPassed: boolean;
  },
): StampVerification | null {
  if (stamp.status === 'revoked' || stamp.revokedAt) {
    return fail('STAMP_REVOKED', 'stamp has been revoked');
  }
  if (stamp.status === 'invalidated' || stamp.invalidatedReason) {
    return fail('STAMP_INVALIDATED', `stamp has been invalidated: ${stamp.invalidatedReason ?? 'no reason supplied'}`);
  }
  if (stamp.status !== 'issued') {
    return fail('STAMP_NOT_ISSUED', `stamp status is ${stamp.status}`);
  }
  if (!stamp.criteriaPassed) {
    return fail('CRITERIA_NOT_PASSED', 'stamp requires every review criterion to pass');
  }
  return null;
}


export function verifyPlanStamp(
  plan: ConstructionPlan | IntegrationPlan,
  stamp: PlanStamp,
  options: StampVerificationOptions = {},
): StampVerification {
  if (!plan) {
    return fail('MISSING_PLAN', 'plan evidence is required');
  }
  if (!stamp) {
    return fail('MISSING_STAMP', 'plan stamp is required');
  }
  if (stamp.stampType !== 'PlanStamp') {
    return fail('WRONG_STAMP_TYPE', 'plan review requires a PlanStamp');
  }
  if (stamp.targetType !== 'plan') {
    return fail('WRONG_TARGET_TYPE', 'PlanStamp targetType must be plan');
  }

  const issued = verifyIssuedStamp(stamp);
  if (issued) {
    return issued;
  }
  const signature = verifyStampSignature(stamp, options);
  if (signature) {
    return signature;
  }

  const producer = hasProducer(stamp, plan.agentId);
  if (producer) {
    return producer;
  }

  if (!hasText(plan.planId) || !hasText(plan.agentId)) {
    return fail('MISSING_PLAN', 'plan must identify itself and its production agent');
  }
  if (stamp.workflowId !== plan.workflowId) {
    return fail('WORKFLOW_MISMATCH', 'stamp workflowId does not match plan workflowId');
  }
  const expectedTaskScope = 'level' in plan
    ? 'task'
    : plan.scope === 'department'
      ? 'department_integration'
      : 'project_integration';
  if (stamp.taskScope !== expectedTaskScope) {
    return fail('TASK_SCOPE_MISMATCH', 'stamp taskScope does not match plan scope');
  }
  const expectedReviewScope = 'level' in plan
    ? plan.level === 'commander'
      ? 'commander'
      : plan.level === 'department'
        ? 'department'
        : 'team'
    : expectedTaskScope;
  if (stamp.reviewScope !== expectedReviewScope) {
    return fail('TASK_SCOPE_MISMATCH', 'stamp reviewScope does not match plan level/scope');
  }
  if (stamp.taskId !== plan.taskId) {
    return fail('TASK_SCOPE_MISMATCH', 'stamp taskId does not match plan taskId');
  }
  if (stamp.attempt !== plan.attempt) {
    return fail(
      'ATTEMPT_MISMATCH',
      `stamp attempt ${stamp.attempt} does not match plan attempt ${plan.attempt}`,
    );
  }
  if (stamp.targetId !== plan.planId) {
    return fail('TARGET_ID_MISMATCH', `stamp target ${stamp.targetId} is not plan ${plan.planId}`);
  }
  if (stamp.recordHash != null) {
    return fail('PLAN_STAMP_HAS_RECORD', 'PlanStamp must be issued before a record exists');
  }
  if (!hashesEqual(plan.criteriaHash, `sha256:${sha256Hex(plan.criteria)}`)) {
    return fail('CRITERIA_HASH_MISMATCH', 'plan criteriaHash does not match its structured criteria');
  }
  if (!hashesEqual(stamp.criteriaHash, plan.criteriaHash)) {
    return fail('CRITERIA_HASH_MISMATCH', 'stamp criteria hash does not match the plan');
  }

  const planHash = sha256Hex(plan);
  if (!hashesEqual(stamp.planHash, planHash) || !hashesEqual(stamp.targetHash, planHash)) {
    return fail('PLAN_HASH_MISMATCH', 'plan content changed after the stamp was issued');
  }

  return ok('plan stamp, attempt, producer and hashes are valid');
}

export function verifyArtifactStamp(
  artifact: Artifact,
  plan: ConstructionPlan,
  record: ConstructionRecord,
  stamp: ArtifactStamp,
  planStamp: PlanStamp,
  options: StampVerificationOptions = {},
): StampVerification {
  if (!artifact) {
    return fail('MISSING_RECORD', 'artifact evidence is required');
  }
  if (!plan) {
    return fail('MISSING_PLAN', 'plan evidence is required');
  }
  if (!record) {
    return fail('MISSING_RECORD', 'construction record evidence is required');
  }
  if (!stamp) {
    return fail('MISSING_STAMP', 'artifact stamp is required');
  }
  if (!planStamp) {
    return fail('MISSING_PLAN_EVIDENCE', 'ArtifactStamp requires its PlanStamp evidence');
  }

  const planVerification = verifyPlanStamp(plan, planStamp, options);
  if (!planVerification.valid) {
    return planVerification;
  }

  if (stamp.stampType !== 'ArtifactStamp') {
    return fail('WRONG_STAMP_TYPE', 'artifact review requires an ArtifactStamp');
  }
  if (stamp.targetType !== 'artifact') {
    return fail('WRONG_TARGET_TYPE', 'ArtifactStamp targetType must be artifact');
  }

  const issued = verifyIssuedStamp(stamp);
  if (issued) {
    return issued;
  }
  const signature = verifyStampSignature(stamp, options);
  if (signature) {
    return signature;
  }

  const producer = hasProducer(stamp, artifact.producerAgentId);
  if (producer) {
    return producer;
  }
  if (
    stamp.workflowId !== plan.workflowId ||
    planStamp.workflowId !== plan.workflowId
  ) {
    return fail('WORKFLOW_MISMATCH', 'artifact stamp and PlanStamp workflowId must match plan workflowId');
  }

  if (!hasText(artifact.planStampId) || !hasText(artifact.planRef)) {
    return fail('MISSING_PLAN_EVIDENCE', 'artifact must reference the approved plan and PlanStamp');
  }
  if (!hasText(artifact.recordRef)) {
    return fail('MISSING_RECORD_EVIDENCE', 'artifact must reference its construction record');
  }

  const sharedTaskId = plan.taskId;
  if (
    artifact.taskId !== sharedTaskId ||
    record.taskId !== sharedTaskId ||
    stamp.taskId !== sharedTaskId ||
    planStamp.taskId !== sharedTaskId
  ) {
    return fail('TASK_SCOPE_MISMATCH', 'plan, record, artifact and stamps must share taskId');
  }
  if (
    plan.attempt !== artifact.attempt ||
    record.attempt !== artifact.attempt ||
    stamp.attempt !== artifact.attempt ||
    planStamp.attempt !== artifact.attempt
  ) {
    return fail('ATTEMPT_MISMATCH', 'plan, record, artifact and stamps must share attempt');
  }
  if (
    artifact.planStampId !== planStamp.stampId ||
    stamp.planStampId !== planStamp.stampId
  ) {
    return fail('MISSING_PLAN_EVIDENCE', 'artifact and ArtifactStamp must reference the verified PlanStamp');
  }
  if (planStamp.taskScope !== 'task' || stamp.taskScope !== 'task') {
    return fail('TASK_SCOPE_MISMATCH', 'production artifact stamps require task scope');
  }
  if (
    plan.agentId !== artifact.producerAgentId ||
    plan.department !== artifact.department ||
    plan.team !== artifact.team
  ) {
    return fail('RECORD_SCOPE_MISMATCH', 'plan does not belong to the artifact producer scope');
  }
  if (
    record.planId !== plan.planId ||
    record.agentId !== artifact.producerAgentId ||
    record.status !== 'completed'
  ) {
    return fail('RECORD_NOT_COMPLETED', 'record must be completed for the artifact plan and producer');
  }

  const artifactHash = sha256Hex(artifact.content);
  const planHash = sha256Hex(plan);
  const recordHash = sha256Hex(record);

  if (!hashesEqual(artifact.contentHash, artifactHash)) {
    return fail('ARTIFACT_HASH_MISMATCH', 'artifact content changed after hashing');
  }
  if (!hashesEqual(artifact.planHash, planHash)) {
    return fail('PLAN_HASH_MISMATCH', 'artifact binds a stale plan hash');
  }
  if (!hashesEqual(artifact.recordHash, recordHash)) {
    return fail('RECORD_HASH_MISMATCH', 'artifact binds a stale record hash');
  }
  if (!hashesEqual(artifact.criteriaHash, plan.criteriaHash)) {
    return fail('CRITERIA_HASH_MISMATCH', 'artifact criteria hash differs from the plan');
  }
  if (!hashesEqual(stamp.targetHash, artifactHash)) {
    return fail('ARTIFACT_HASH_MISMATCH', 'stamp target hash does not match artifact content');
  }
  if (!hashesEqual(stamp.planHash, planHash)) {
    return fail('PLAN_HASH_MISMATCH', 'stamp plan hash does not match current plan content');
  }
  if (!hashesEqual(stamp.recordHash, recordHash)) {
    return fail('RECORD_HASH_MISMATCH', 'stamp record hash does not match current record content');
  }
  if (!hashesEqual(stamp.criteriaHash, plan.criteriaHash)) {
    return fail('CRITERIA_HASH_MISMATCH', 'stamp criteria hash does not match the plan');
  }

  return ok('artifact stamp, plan stamp, attempt, task scope, evidence and hashes are valid');
}
function isConstructionPlan(plan: ConstructionPlan | IntegrationPlan): plan is ConstructionPlan {
  return 'level' in plan;
}

function verifySourceEvidence(
  evidence: IntegrationSourceEvidence,
  visited: Set<string>,
  options: StampVerificationOptions,
): StampVerification {
  if (visited.has(evidence.stamp.stampId)) {
    return fail('INPUT_STAMP_INVALID', `cyclic integration source stamp: ${evidence.stamp.stampId}`);
  }
  visited.add(evidence.stamp.stampId);
  try {
    if (evidence.stamp.stampType === 'PlanStamp') {
      return evidence.plan
        ? verifyPlanStamp(evidence.plan, evidence.stamp, options)
        : fail('MISSING_PLAN', 'integration source PlanStamp requires plan evidence');
    }

    if (evidence.stamp.stampType === 'ArtifactStamp') {
      if (!evidence.plan || !isConstructionPlan(evidence.plan)) {
        return fail('MISSING_PLAN', 'integration source ArtifactStamp requires construction plan evidence');
      }
      if (!evidence.record || !evidence.artifact || !evidence.planStamp) {
        return fail(
          'INPUT_STAMP_INVALID',
          'integration source ArtifactStamp requires artifact, record and PlanStamp evidence',
        );
      }
      return verifyArtifactStamp(
        evidence.artifact,
        evidence.plan,
        evidence.record,
        evidence.stamp,
        evidence.planStamp,
        options,
      );
    }

    if (
      !evidence.integration ||
      !evidence.integrationPlan ||
      !evidence.outputArtifact ||
      !evidence.planStamp ||
      !evidence.inputStamps
    ) {
      return fail(
        'INPUT_STAMP_INVALID',
        'integration source IntegrationStamp requires its full plan, record, artifact and input evidence',
      );
    }
    return verifyIntegrationInputsInternal(
      {
        integration: evidence.integration,
        plan: evidence.integrationPlan,
        outputArtifact: evidence.outputArtifact,
        planStamp: evidence.planStamp,
        stamp: evidence.stamp,
        inputStamps: evidence.inputStamps,
        ...(evidence.sourceEvidence
          ? { sourceEvidence: evidence.sourceEvidence }
          : {}),
      },
      visited,
      options,
    );
  } finally {
    visited.delete(evidence.stamp.stampId);
  }
}

export function verifyIntegrationInputs(
  inputs: IntegrationVerificationInputs,
  options: StampVerificationOptions = {},
): StampVerification {
  return verifyIntegrationInputsInternal(inputs, new Set<string>(), options);
}
function verifyIntegrationInputsInternal(
  inputs: IntegrationVerificationInputs,
  visited: Set<string>,
  options: StampVerificationOptions,
): StampVerification {
  const { integration, plan, outputArtifact, planStamp, stamp, inputStamps } = inputs;
  if (!integration) {
    return fail('INTEGRATION_NOT_COMPLETED', 'integration record is required');
  }
  if (integration.status !== 'completed') {
    return fail('INTEGRATION_NOT_COMPLETED', `integration status is ${integration.status}`);
  }
  if (!plan) {
    return fail('MISSING_INTEGRATION_PLAN', 'integration plan evidence is required');
  }
  if (!outputArtifact) {
    return fail('MISSING_OUTPUT_ARTIFACT', 'integration output artifact evidence is required');
  }
  if (!planStamp) {
    return fail('MISSING_PLAN_EVIDENCE', 'integration PlanStamp evidence is required');
  }
  if (!stamp) {
    return fail('MISSING_STAMP', 'integration stamp is required');
  }
  if (!inputStamps || inputStamps.length === 0 || integration.inputStamps.length === 0) {
    return fail('MISSING_INPUT_STAMPS', 'integration requires at least one input stamp');
  }
  if (stamp.stampType !== 'IntegrationStamp') {
    return fail('WRONG_STAMP_TYPE', 'integration review requires an IntegrationStamp');
  }
  const issued = verifyIssuedStamp(stamp);
  if (issued) {
    return issued;
  }
  const signature = verifyStampSignature(stamp, options);
  if (signature) {
    return signature;
  }

  const planVerification = verifyPlanStamp(plan, planStamp, options);
  if (!planVerification.valid) {
    return planVerification;
  }

  const expectedTargetType =
    integration.scope === 'department' ? 'department_integration' : 'project_integration';
  if (stamp.targetType !== expectedTargetType || stamp.taskScope !== expectedTargetType) {
    return fail('WRONG_TARGET_TYPE', `IntegrationStamp target/scope must be ${expectedTargetType}`);
  }
  if (plan.scope !== integration.scope || plan.targetId !== integration.targetId) {
    return fail('TASK_SCOPE_MISMATCH', 'integration plan scope/target does not match the integration record');
  }
  if (
    plan.integrationId !== integration.integrationId ||
    plan.planId !== integration.planId ||
    plan.taskId !== integration.taskId ||
    plan.workflowId !== integration.workflowId ||
    plan.agentId !== integration.integratorAgentId ||
    plan.taskAttempt !== integration.taskAttempt ||
    plan.attempt !== integration.integrationAttempt
  ) {
    return fail('TASK_SCOPE_MISMATCH', 'integration plan identity does not match the integration record');
  }
  if (
    planStamp.taskId !== integration.taskId ||
    planStamp.taskScope !== expectedTargetType ||
    planStamp.reviewScope !== expectedTargetType ||
    !hashesEqual(planStamp.planHash, integration.planHash) ||
    integration.planStampId !== planStamp.stampId
  ) {
    return fail('MISSING_PLAN_EVIDENCE', 'integration record does not reference the verified integration PlanStamp');
  }
  if (!sameStrings(plan.inputStampIds, integration.inputStamps)) {
    return fail('SOURCE_HASH_MISMATCH', 'integration plan input stamps differ from the integration record');
  }
  if (!sameHashes(plan.sourceHashes, integration.sourceHashes)) {
    return fail('SOURCE_HASH_MISMATCH', 'integration plan source hashes differ from the integration record');
  }

  const producer = hasProducer(stamp, integration.integratorAgentId);
  if (producer) {
    return producer;
  }
  if (
    stamp.workflowId !== integration.workflowId ||
    plan.workflowId !== integration.workflowId ||
    planStamp.workflowId !== integration.workflowId
  ) {
    return fail('WORKFLOW_MISMATCH', 'integration plan, stamp and evidence must share workflowId');
  }
  if (
    stamp.attempt !== integration.integrationAttempt ||
    stamp.taskId !== integration.taskId ||
    stamp.taskScope !== expectedTargetType ||
    stamp.reviewScope !== expectedTargetType ||
    stamp.planStampId !== planStamp.stampId
  ) {
    return fail('ATTEMPT_MISMATCH', 'integration stamp task/attempt/plan binding is inconsistent');
  }
  if (stamp.targetId !== integration.outputArtifactId) {
    return fail('TARGET_ID_MISMATCH', `stamp target ${stamp.targetId} is not integration output ${integration.outputArtifactId}`);
  }
  if (integration.reviewStampId !== stamp.stampId) {
    return fail('REVIEW_STAMP_MISMATCH', 'integration record does not reference this review stamp');
  }
  if (!sameStrings(stamp.inputStampIds, integration.inputStamps)) {
    return fail('INPUT_STAMP_MISSING', 'integration stamp does not bind the exact input stamp sequence');
  }

  const suppliedById = new Map<string, Stamp>();
  for (const supplied of inputStamps) {
    if (suppliedById.has(supplied.stampId)) {
      return fail('INPUT_STAMP_INVALID', `duplicate integration input stamp: ${supplied.stampId}`);
    }
    suppliedById.set(supplied.stampId, supplied);
  }
  for (const inputStampId of integration.inputStamps) {
    if (!suppliedById.has(inputStampId)) {
      return fail('INPUT_STAMP_MISSING', `missing integration input stamp: ${inputStampId}`);
    }
  }
  if (suppliedById.size !== integration.inputStamps.length) {
    return fail('INPUT_STAMP_MISSING', 'integration received extra input stamps outside the exact source set');
  }

  const evidenceById = new Map<string, IntegrationSourceEvidence>();
  for (const evidence of inputs.sourceEvidence ?? []) {
    if (evidenceById.has(evidence.stamp.stampId)) {
      return fail('INPUT_STAMP_INVALID', `duplicate integration source evidence: ${evidence.stamp.stampId}`);
    }
    evidenceById.set(evidence.stamp.stampId, evidence);
  }
  for (const inputStampId of integration.inputStamps) {
    const supplied = suppliedById.get(inputStampId)!;
    const evidence = evidenceById.get(inputStampId);
    if (!evidence) {
      return fail('INPUT_STAMP_INVALID', `missing actual evidence for integration input ${inputStampId}`);
    }
    if (canonicalJson(supplied) !== canonicalJson(evidence.stamp)) {
      return fail(
        'INPUT_STAMP_INVALID',
        `supplied integration input ${inputStampId} is not the exact sourceEvidence object`,
      );
    }
    const sourceVerification = verifySourceEvidence(evidence, visited, options);
    if (!sourceVerification.valid) {
      return fail(
        'INPUT_STAMP_INVALID',
        `integration source ${evidence.stamp.stampId} is invalid: ${sourceVerification.reason}`,
      );
    }
  }
  if (evidenceById.size !== integration.inputStamps.length) {
    return fail('INPUT_STAMP_INVALID', 'integration source evidence contains extra stamps');
  }

  const orderedInputHashes = integration.inputStamps.map(
    (inputStampId) => suppliedById.get(inputStampId)!.targetHash,
  );
  if (!sameHashes(integration.sourceHashes, orderedInputHashes)) {
    return fail('SOURCE_HASH_MISMATCH', 'integration source hashes do not match current input stamps');
  }
  if (!sameHashes(stamp.sourceHashes, orderedInputHashes)) {
    return fail('SOURCE_HASH_MISMATCH', 'integration stamp source hashes do not match input stamps');
  }
  if (!sameHashes(stamp.sourceHashes, integration.sourceHashes)) {
    return fail('SOURCE_HASH_MISMATCH', 'integration stamp and record bind different source hashes');
  }

  if (
    outputArtifact.artifactId !== integration.outputArtifactId ||
    outputArtifact.taskId !== integration.taskId ||
    outputArtifact.producerAgentId !== integration.integratorAgentId ||
    outputArtifact.attempt !== integration.integrationAttempt
  ) {
    return fail('TASK_SCOPE_MISMATCH', 'output artifact identity does not match the integration execution');
  }

  let outputArtifactHash: string;
  let integrationPlanHash: string;
  let integrationRecordHash: string;
  try {
    outputArtifactHash = sha256Hex(outputArtifact.content);
    integrationPlanHash = sha256Hex(plan);
    integrationRecordHash = sha256Hex(integration);
  } catch {
    return fail('INTEGRATION_HASH_MISMATCH', 'integration evidence is not strictly JSON serializable');
  }

  if (
    !hashesEqual(outputArtifact.contentHash, outputArtifactHash) ||
    !hashesEqual(integration.integrationHash, outputArtifactHash) ||
    !hashesEqual(stamp.targetHash, outputArtifactHash)
  ) {
    return fail('INTEGRATION_HASH_MISMATCH', 'integration output hash is not derived from the actual output artifact');
  }
  if (
    !hashesEqual(outputArtifact.planHash, integrationPlanHash) ||
    !hashesEqual(integration.planHash, integrationPlanHash) ||
    !hashesEqual(stamp.planHash, integrationPlanHash)
  ) {
    return fail('PLAN_HASH_MISMATCH', 'integration plan hash is not derived from the actual integration plan');
  }
  if (
    !hashesEqual(plan.criteriaHash, `sha256:${sha256Hex(plan.criteria)}`) ||
    !hashesEqual(outputArtifact.criteriaHash, plan.criteriaHash) ||
    !hashesEqual(integration.criteriaHash, plan.criteriaHash) ||
    !hashesEqual(stamp.criteriaHash, plan.criteriaHash)
  ) {
    return fail('CRITERIA_HASH_MISMATCH', 'integration criteria hash is not derived from the actual integration plan');
  }
  if (!hashesEqual(outputArtifact.recordHash, integrationRecordHash)) {
    return fail('RECORD_HASH_MISMATCH', 'output artifact binds a stale integration record hash');
  }
  if (!hashesEqual(stamp.recordHash, integrationRecordHash)) {
    return fail('RECORD_HASH_MISMATCH', 'integration stamp record hash does not match the actual record');
  }
  if (outputArtifact.planStampId !== planStamp.stampId) {
    return fail('MISSING_PLAN_EVIDENCE', 'output artifact does not reference the verified integration PlanStamp');
  }
  if (
    !sameStrings(plan.contractIds, integration.contractIds) ||
    !sameHashes(plan.contractVersionHashes, integration.contractVersionHashes)
  ) {
    return fail('CONTRACT_HASH_MISMATCH', 'integration contract IDs/version hashes do not match the plan');
  }

  return ok('integration plan, contracts, output artifact, record, source hashes and stamps are all bound to actual evidence');
}
