import json

EXPECTED_DEPARTMENTS = ['beautification', 'development', 'quality', 'maintenance']
EXPECTED_PROJECT_STAMP = 'PIS-FOUR-DEPT-DEMO-1'
EXPECTED_PROJECT_ARTIFACT_STAMP = 'PI-FOUR-DEPT-DEMO-1'
ALLOWED_RUNTIME = {'not_run', 'passed'}
ALLOWED_ARTIFACT = {'not_provided', 'passed'}
ALLOWED_EXECUTION = {'not_run', 'executed'}


def parse_payload(value):
    if isinstance(value, dict):
        return value
    if not isinstance(value, str) or not value.strip():
        raise ValueError('empty input')
    text = value.strip()
    mark = chr(96) * 3
    if text.startswith(mark):
        lines = text.splitlines()
        if lines and lines[-1].strip() == mark:
            lines = lines[1:-1]
        else:
            lines = lines[1:]
        text = '\n'.join(lines).strip()
    start = text.find('{')
    if start < 0:
        raise ValueError('json object not found')
    item, _ = json.JSONDecoder().raw_decode(text[start:])
    if not isinstance(item, dict):
        raise ValueError('json root must be object')
    return item


def valid_artifact_hash(value):
    if not isinstance(value, str):
        return False
    if not value.startswith('sha256:') or len(value) != 71:
        return False
    return all(character in '0123456789abcdef' for character in value[7:])


def parse_acceptance(value):
    """Return (acceptance_dict_or_none, provided_bool)."""
    if not isinstance(value, str) or not value.strip():
        return None, False
    try:
        item = parse_payload(value)
    except Exception:
        return None, True
    nested = item.get('artifact_acceptance')
    if isinstance(nested, dict):
        return nested, True
    if isinstance(nested, str):
        try:
            parsed = parse_payload(nested)
        except Exception:
            return None, True
        return parsed, True
    if 'final_artifact_hash' in item and 'runtime_validation' in item:
        return item, True
    return None, True


def blocked(reasons):
    payload = {
        'stage': 'project_assembly_final_validation',
        'decision': '__GATE_BLOCKED__',
        'reasons': reasons,
        'runtime_validation': 'not_run',
        'artifact_validation': 'not_provided',
        'final_artifact_hash': 'not_provided',
        'execution_status': 'not_run',
        'validation_source': 'none',
    }
    return {
        'decision': '__GATE_BLOCKED__',
        'final_output': json.dumps(payload, ensure_ascii=False),
        'diagnostics': json.dumps(reasons, ensure_ascii=False),
    }


def main(args: dict) -> dict:
    reasons = []
    if args.get('department_gate_token') != '__GATE_PASS__':
        reasons.append('department_gate_not_pass')

    try:
        review = parse_payload(args.get('project_review_output'))
    except Exception:
        review = None
        reasons.append('invalid_project_review_json')
    try:
        commander = parse_payload(args.get('commander_output'))
    except Exception:
        commander = None
        reasons.append('invalid_commander_json')

    acceptance, acceptance_provided = parse_acceptance(
        args.get('artifact_acceptance'),
    )
    if acceptance_provided and acceptance is None:
        reasons.append('invalid_artifact_acceptance')

    if review is None:
        return blocked(reasons)
    if review.get('stage') != 'project_assembly_final_validation':
        reasons.append('wrong_review_stage')
    if review.get('reviewer_id') != 'review.project.integration':
        reasons.append('wrong_project_reviewer')
    if review.get('decision') != '__GATE_PASS__' or review.get('criteria_all_passed') is not True:
        reasons.append('project_review_not_pass')
    if review.get('project_integration_stamp_id') != EXPECTED_PROJECT_STAMP:
        reasons.append('wrong_project_integration_stamp')
    if review.get('input_project_artifact_stamp_id') != EXPECTED_PROJECT_ARTIFACT_STAMP:
        reasons.append('wrong_project_artifact_stamp')
    if review.get('execution_status') != 'not_run':
        reasons.append('unexpected_review_execution')

    if commander is None:
        return blocked(reasons)
    if commander.get('stage') != 'commander_final_validation':
        reasons.append('wrong_commander_stage')
    if commander.get('commander_id') != 'commander':
        reasons.append('wrong_commander')
    if commander.get('decision') != '__GATE_PASS__':
        reasons.append('commander_not_pass')
    if commander.get('reviewed_project_integration_stamp_id') != EXPECTED_PROJECT_STAMP:
        reasons.append('wrong_reviewed_project_stamp')
    departments = commander.get('validated_departments')
    if not isinstance(departments, list) or sorted(departments) != sorted(EXPECTED_DEPARTMENTS):
        reasons.append('wrong_validated_departments')
    if commander.get('topology_validation') != 'passed':
        reasons.append('topology_not_passed')
    if not isinstance(commander.get('verification_backlog'), (list, dict)):
        reasons.append('invalid_verification_backlog')
    if not isinstance(commander.get('unresolved_risks'), (list, dict)):
        reasons.append('invalid_unresolved_risks')

    validation_source = 'commander_design_level'
    if acceptance_provided and acceptance is not None:
        validation_source = 'artifact_acceptance'
        runtime = acceptance.get('runtime_validation')
        artifact = acceptance.get('artifact_validation')
        execution = acceptance.get('execution_status')
        artifact_hash = acceptance.get('final_artifact_hash')

        if runtime not in ALLOWED_RUNTIME:
            reasons.append('invalid_acceptance_runtime_validation')
        if artifact not in ALLOWED_ARTIFACT:
            reasons.append('invalid_acceptance_artifact_validation')
        if execution not in ALLOWED_EXECUTION:
            reasons.append('invalid_acceptance_execution_status')
        if not isinstance(artifact_hash, str) or not artifact_hash.strip():
            reasons.append('missing_acceptance_artifact_hash')
            artifact_hash = 'not_provided'
        else:
            artifact_hash = artifact_hash.strip()
            if artifact_hash == 'not_provided':
                if artifact != 'not_provided':
                    reasons.append('acceptance_artifact_validation_without_hash')
            elif not valid_artifact_hash(artifact_hash):
                reasons.append('invalid_acceptance_artifact_hash')
            elif artifact != 'passed':
                reasons.append('acceptance_artifact_hash_without_validation')
    else:
        runtime = commander.get('runtime_validation', 'not_run')
        artifact = commander.get('artifact_validation', 'not_provided')
        execution = commander.get('execution_status', 'not_run')
        artifact_hash = commander.get('final_artifact_hash')

        if runtime not in ALLOWED_RUNTIME:
            reasons.append('invalid_runtime_validation')
        if artifact not in ALLOWED_ARTIFACT:
            reasons.append('invalid_artifact_validation')
        if execution not in ALLOWED_EXECUTION:
            reasons.append('invalid_final_execution')
        if runtime == 'passed' and execution != 'executed':
            reasons.append('runtime_passed_without_execution')
        if runtime == 'not_run' and execution != 'not_run':
            reasons.append('execution_without_runtime_validation')

        if not isinstance(artifact_hash, str) or not artifact_hash.strip():
            reasons.append('missing_final_artifact_hash')
            artifact_hash = 'not_provided'
        else:
            artifact_hash = artifact_hash.strip()
            if artifact_hash == 'not_provided':
                if artifact != 'not_provided':
                    reasons.append('artifact_validation_without_hash')
            elif not valid_artifact_hash(artifact_hash):
                reasons.append('invalid_final_artifact_hash')
            elif artifact != 'passed':
                reasons.append('artifact_hash_without_validation')

    if reasons:
        return blocked(reasons)

    payload = {
        'stage': 'project_assembly_final_validation',
        'decision': '__GATE_PASS__',
        'commander_id': commander.get('commander_id'),
        'reviewed_project_integration_stamp_id': EXPECTED_PROJECT_STAMP,
        'validated_departments': EXPECTED_DEPARTMENTS,
        'topology_validation': 'passed',
        'runtime_validation': runtime,
        'artifact_validation': artifact,
        'final_artifact_hash': artifact_hash,
        'verification_backlog': commander.get('verification_backlog'),
        'unresolved_risks': commander.get('unresolved_risks'),
        'execution_status': execution,
        'validation_source': validation_source,
    }
    return {
        'decision': '__GATE_PASS__',
        'final_output': json.dumps(payload, ensure_ascii=False),
        'diagnostics': '[]',
    }
