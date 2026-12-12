# Signal 2.0 HTTP API

Run from the repository root. The default origin is http://127.0.0.1:3000. Requests and responses use UTF-8. POST requests require the exact Content-Type application/json. Browser requests must match the configured PUBLIC_ORIGIN, otherwise the Render-provided RENDER_EXTERNAL_URL, otherwise the local HTTP host. No cross-origin access is enabled.

| Route | Purpose |
| --- | --- |
| GET /health | Process liveness with status and version |
| GET /status | Provider name, enabled configuration flag and access-token requirement |
| GET /database, /python, /nginx, /replica, /worker, /gateway, /auth, /outage | Synthetic plaintext logs |
| POST /analyze | Parse, group, correlate and diagnose |
| POST /ask | Answer one question from a fresh grouping of the supplied logs |

## PowerShell walkthrough

    $base = 'http://127.0.0.1:3000'
    $inputLogs = Get-Content -Raw -Encoding UTF8 samples/outage.log
    $request = @{logs=$inputLogs; top=10; ai=$false}
    $headers = @{'X-Signal-Session'=[guid]::NewGuid().ToString('N')}
    $report = Invoke-RestMethod "$base/analyze" -Method Post -Headers $headers -ContentType 'application/json' -Body ($request | ConvertTo-Json)
    $report.hypotheses
    $report.anomalies
    $request.question = 'What should I check next?'
    Invoke-RestMethod "$base/ask" -Method Post -ContentType 'application/json' -Body ($request | ConvertTo-Json)

## Request fields

| Field | Type | Meaning |
| --- | --- | --- |
| logs | string | Required nonempty text. No binary controls or recognized private key blocks |
| top | integer | 1–30 patterns, default 10 |
| ai | boolean | Default false. Opt in to the configured model |
| large | boolean | Default false caps text at 1 MiB. True raises the cap to 8 MiB. Both modes allow 50,000 lines, each at most 8,192 characters |
| question | string | Required only for /ask, 1–500 characters with non-whitespace content |

The total JSON body limit is 18 MiB. X-Signal-Session is an optional 32-character lowercase random hex value. Reuse it for aggregate comparisons. X-Signal-Token is required for enabled protected AI calls. Keep it out of logs and public examples. Never put an OpenAI API key in either header.

## Responses

An analysis returns events, lines, errors, levels, unique, patterns, records, rescued pattern IDs, timeline, hypotheses with evidence and rationale, steps, links, services, impact, anomalies, previous numeric snapshots, mode and generated UTC time. Pattern IDs are local to one analysis. The records array contains masked event text, truncated stack context and nullable timestamps. Anomaly start and exclusive end are Unix milliseconds. Pattern timestamps are ISO UTC strings.

Metrics include raw and compact token estimates, savings in percent, ratio, processingMs, eventsPerSecond, heapDeltaBytes and rssBytes. Memory describes the server process. A question returns mode, answer and ids. Local answers may contain inline P-number references with an empty ids array. Treat text as untrusted.

## Failure semantics

Error responses have an HTTP status and a JSON object such as {"error":"Invalid UTF-8 JSON request.","status":400,"code":"BAD_REQUEST"}.

| HTTP | Typical cause |
| --- | --- |
| 400 | Invalid body, empty text, unsupported input, out-of-range options or invalid question |
| 403 | Unexpected origin, content type or hosted AI access token |
| 404 | Unknown method or route |
| 413 | JSON body exceeds the transport cap |
| 429 | Per-address 60 or global 120 POST attempts per fixed minute. Retry-After is 60 seconds |
| 503 | Three analysis or question requests already active |
| 500 | Unexpected analysis failure |

AI calls have a shared budget of 12 attempts per minute. Timeouts, provider quota exhaustion, missing configuration, rejected prompts or invalid output return HTTP 200 with a labeled local fallback. Check mode on every response. The rate limiter sees the socket address, so a reverse proxy can share one budget across its users.
