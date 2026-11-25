import type {
  Artifact,
  ArtifactStamp,
  ConstructionPlan,
  ConstructionRecord,
  IntegrationRecordV2,
  IntegrationStamp,
  PlanStamp,
  Stamp,
} from '@agent-team/shared';
import { sha256Hex } from './canonical-json.js';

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
  | 'REVIEW_STAMP_MISMATCH';

export interface StampVerification {
  valid: boolean;
  code: StampVerificationCode;
  reason: string;
}

export interface IntegrationSourceEvidence {
  stamp: Stamp;
  plan?: ConstructionPlan;
  record?: ConstructionRecord;
  artifact?: Artifact;
}

export interface IntegrationVerificationInputs {
  integration: IntegrationRecordV2;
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

function verifyAnyInputStamp(stamp: Stamp): StampVerification | null {
  const issued = verifyIssuedStamp(stamp);
  if (issued) {
    return issued;
  }

  return hasProducer(stamp);
}

export function verifyPlanStamp(
  plan: ConstructionPlan,
  stamp: PlanStamp,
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

  const producer = hasProducer(stamp, plan.agentId);
  if (producer) {
    return producer;
  }

  if (!hasText(plan.planId) || !hasText(plan.agentId)) {
    return fail('MISSING_PLAN', 'plan must identify itself and its production agent');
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

  const producer = hasProducer(stamp, artifact.producerAgentId);
  if (producer) {
    return producer;
  }

  if (!hasText(artifact.planStampId) || !hasText(artifact.planRef)) {
    return fail('MISSING_PLAN_EVIDENCE', 'artifact must reference the approved plan and PlanStamp');
  }
  if (!hasText(artifact.recordRef)) {
    return fail('MISSING_RECORD_EVIDENCE', 'artifact must reference its construction record');
  }
  if (
    plan.taskId !== artifact.taskId ||
    plan.agentId !== artifact.producerAgentId ||
    plan.attempt !== artifact.attempt
  ) {
    return fail('RECORD_SCOPE_MISMATCH', 'plan does not belong to the artifact task, producer and attempt');
  }
  if (
    record.planId !== plan.planId ||
    record.taskId !== artifact.taskId ||
    record.agentId !== artifact.producerAgentId ||
    record.attempt !== artifact.attempt
  ) {
    return fail('RECORD_SCOPE_MISMATCH', 'record does not belong to the artifact plan, task, producer and attempt');
  }
  if (record.status !== 'completed') {
    return fail('RECORD_NOT_COMPLETED', `construction record status is ${record.status}`);
  }
  if (stamp.attempt !== artifact.attempt) {
    return fail(
      'ATTEMPT_MISMATCH',
      `stamp attempt ${stamp.attempt} does not match artifact attempt ${artifact.attempt}`,
    );
  }
  if (stamp.targetId !== artifact.artifactId) {
    return fail(
      'TARGET_ID_MISMATCH',
      `stamp target ${stamp.targetId} is not artifact ${artifact.artifactId}`,
    );
  }
  if (stamp.planStampId && stamp.planStampId !== artifact.planStampId) {
    return fail('MISSING_PLAN_EVIDENCE', 'artifact stamp refers to a different PlanStamp');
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

  return ok('artifact stamp, attempt, producer, plan, record and hashes are valid');
}

function verifySourceEvidence(evidence: IntegrationSourceEvidence): StampVerification {
  if (evidence.stamp.stampType === 'PlanStamp') {
    return evidence.plan
      ? verifyPlanStamp(evidence.plan, evidence.stamp)
      : fail('MISSING_PLAN', 'integration source PlanStamp requires plan evidence');
  }
  if (evidence.stamp.stampType === 'ArtifactStamp') {
    return evidence.plan && evidence.record && evidence.artifact
      ? verifyArtifactStamp(evidence.artifact, evidence.plan, evidence.record, evidence.stamp)
      : fail('INPUT_STAMP_INVALID', 'integration source ArtifactStamp requires artifact, plan and record evidence');
  }
  return verifyAnyInputStamp(evidence.stamp) ?? ok('integration source stamp is valid');
}

export function verifyIntegrationInputs(
  inputs: IntegrationVerificationInputs,
): StampVerification {
  const { integration, stamp, inputStamps } = inputs;
  if (!integration) {
    return fail('INTEGRATION_NOT_COMPLETED', 'integration record is required');
  }
  if (integration.status !== 'completed') {
    return fail('INTEGRATION_NOT_COMPLETED', `integration status is ${integration.status}`);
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

  const expectedTargetType =
    integration.scope === 'department' ? 'department_integration' : 'project_integration';
  if (stamp.targetType !== expectedTargetType) {
    return fail('WRONG_TARGET_TYPE', `IntegrationStamp targetType must be ${expectedTargetType}`);
  }

  const issued = verifyIssuedStamp(stamp);
  if (issued) {
    return issued;
  }

  const producer = hasProducer(stamp, integration.integratorAgentId);
  if (producer) {
    return producer;
  }

  if (stamp.attempt !== integration.integrationAttempt) {
    return fail(
      'ATTEMPT_MISMATCH',
      `stamp attempt ${stamp.attempt} does not match integration attempt ${integration.integrationAttempt}`,
    );
  }
  if (stamp.targetId !== integration.outputArtifactId) {
    return fail(
      'TARGET_ID_MISMATCH',
      `stamp target ${stamp.targetId} is not integration output ${integration.outputArtifactId}`,
    );
  }
  if (integration.reviewStampId !== stamp.stampId) {
    return fail('REVIEW_STAMP_MISMATCH', 'integration record does not reference this review stamp');
  }
  if (!stamp.inputStampIds || !sameStrings(stamp.inputStampIds, integration.inputStamps)) {
    return fail('INPUT_STAMP_MISSING', 'integration stamp does not bind every input stamp id');
  }

  const suppliedById = new Map(inputStamps.map((input) => [input.stampId, input]));
  for (const inputStampId of integration.inputStamps) {
    const inputStamp = suppliedById.get(inputStampId);
    if (!inputStamp) {
      return fail('INPUT_STAMP_MISSING', `missing integration input stamp: ${inputStampId}`);
    }
    const inputVerification = verifyAnyInputStamp(inputStamp);
    if (inputVerification) {
      return fail(
        'INPUT_STAMP_INVALID',
        `integration input ${inputStampId} is invalid: ${inputVerification.reason}`,
      );
    }
  }

  for (const evidence of inputs.sourceEvidence ?? []) {
    const sourceVerification = verifySourceEvidence(evidence);
    if (!sourceVerification.valid) {
      return fail(
        'INPUT_STAMP_INVALID',
        `integration source ${evidence.stamp.stampId} is invalid: ${sourceVerification.reason}`,
      );
    }
  }

  const orderedInputHashes = integration.inputStamps.flatMap((inputStampId) => {
    const inputStamp = suppliedById.get(inputStampId);
    return inputStamp ? [inputStamp.targetHash] : [];
  });
  if (integration.sourceHashes && !sameHashes(integration.sourceHashes, orderedInputHashes)) {
    return fail('SOURCE_HASH_MISMATCH', 'integration source hashes do not match current input stamps');
  }
  if (stamp.sourceHashes && !sameHashes(stamp.sourceHashes, orderedInputHashes)) {
    return fail('SOURCE_HASH_MISMATCH', 'integration stamp source hashes do not match input stamps');
  }
  if (
    integration.sourceHashes &&
    stamp.sourceHashes &&
    !sameHashes(stamp.sourceHashes, integration.sourceHashes)
  ) {
    return fail('SOURCE_HASH_MISMATCH', 'integration stamp and record bind different source hashes');
  }
  if (!hasText(integration.integrationHash)) {
    return fail('INTEGRATION_HASH_MISMATCH', 'integration record must carry its output hash');
  }
  if (!hashesEqual(stamp.targetHash, integration.integrationHash)) {
    return fail('INTEGRATION_HASH_MISMATCH', 'integration stamp target hash does not match integration output');
  }
  if (!hasText(integration.planHash) || !hashesEqual(stamp.planHash, integration.planHash)) {
    return fail('PLAN_HASH_MISMATCH', 'integration stamp plan hash does not match the integration plan');
  }
  if (
    !hasText(integration.criteriaHash) ||
    !hashesEqual(stamp.criteriaHash, integration.criteriaHash)
  ) {
    return fail('CRITERIA_HASH_MISMATCH', 'integration stamp criteria hash does not match the integration record');
  }

  return ok('integration inputs, source hashes, attempt, producer and output hashes are valid');
}


