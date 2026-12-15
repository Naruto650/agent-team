import json
import os
import random
import string
import sys
from datetime import datetime
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
SDK_PATH = Path(
    os.environ.get(
        "APIG_SDK_PATH",
        r"C:\Users\Naruto\.codex\tmp\apig-sdk\extract\ApiGateway-python-sdk-2.0.7",
    )
)
sys.path.insert(0, str(SDK_PATH))

from apig_sdk import signer  # noqa: E402

INPUT_PATH = ROOT / (
    "docs/competition/evidence/bounded-stage-execution/four-department-stages/"
    "runs/production-acceptance-input-2026-12-02.json"
)
OUTPUT_DIR = ROOT / "docs/competition/evidence/bounded-stage-execution/four-department-stages/runs"
OUTPUT_BASE = "acceptance-production-2026-12-02"
ENDPOINT = (
    "https://defaultgw-my4gcnzxgf.cn-southwest-2.huaweicloud-agentarts.com/"
    "runtimes/agent-arts-a8f948b2c4f34d2db99eb4a04f671f90/invocations"
)
REGION = "cn-southwest-2"


def random_session_id():
    alphabet = string.ascii_lowercase + string.digits + "-"
    return "atprodaccept-" + "".join(random.choice(alphabet) for _ in range(16))


def main():
    ak = os.environ.get("HUAWEICLOUD_SDK_AK")
    sk = os.environ.get("HUAWEICLOUD_SDK_SK")
    if not ak or not sk:
        raise SystemExit("HUAWEICLOUD_SDK_AK and HUAWEICLOUD_SDK_SK are required")

    payload = json.loads(INPUT_PATH.read_text(encoding="utf-8"))
    session_id = random_session_id()
    body = json.dumps({"query": json.dumps(payload, ensure_ascii=False)}, ensure_ascii=False)

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "X-Sdk-Content-Sha256": "UNSIGNED-PAYLOAD",
        "x-hw-agentarts-session-id": session_id,
    }
    security_token = os.environ.get("HUAWEICLOUD_SDK_SECURITY_TOKEN")
    if security_token:
        headers["X-Security-Token"] = security_token
    request = signer.HttpRequest("POST", ENDPOINT, headers, body)
    signer_v11 = signer.Signer(algorithm=signer.V11_HMAC_SHA256, region_id=REGION)
    signer_v11.Key = ak
    signer_v11.Secret = sk
    signer_v11.Sign(request)

    started_at = datetime.now().astimezone()
    response = requests.post(
        ENDPOINT,
        headers=request.headers,
        data=body.encode("utf-8"),
        stream=True,
        timeout=180,
    )
    ended_at = datetime.now().astimezone()

    sse_path = OUTPUT_DIR / f"{OUTPUT_BASE}.sse.txt"
    sse_lines = []
    with sse_path.open("w", encoding="utf-8") as handle:
        for line in response.iter_lines(decode_unicode=True):
            text = line.decode("utf-8") if isinstance(line, bytes) else line
            sse_lines.append(text)
            handle.write(text + "\n")

    response_headers = {
        key: value
        for key, value in response.headers.items()
        if key.lower() not in {"set-cookie", "authorization"}
    }
    record = {
        "schemaVersion": "agentarts-acceptance-production-run/v1",
        "recordedAt": ended_at.isoformat(),
        "endpoint": ENDPOINT,
        "region": REGION,
        "sessionId": session_id,
        "httpStatus": response.status_code,
        "startedAt": started_at.isoformat(),
        "endedAt": ended_at.isoformat(),
        "durationMs": round((ended_at - started_at).total_seconds() * 1000),
        "requestBytes": len(body.encode("utf-8")),
        "responseHeaders": response_headers,
        "sseFile": str(sse_path.relative_to(ROOT)).replace("\\", "/"),
        "sseLineCount": len(sse_lines),
        "truthBoundary": (
            "This is a real IAM-signed V11-HMAC-SHA256 production invocation of the deployed "
            "AgentArts runtime. The input contains the archived department reviews plus the "
            "P0-1 artifact acceptance record. The response is the runtime SSE stream."
        ),
    }
    (OUTPUT_DIR / f"{OUTPUT_BASE}.json").write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        json.dumps(
            {
                "httpStatus": response.status_code,
                "sessionId": session_id,
                "responseHeaders": response_headers,
                "sseFile": record["sseFile"],
                "sseLineCount": len(sse_lines),
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
