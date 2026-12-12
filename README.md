# Signal 2.0 · Incident Intelligence

Signal groups noisy application logs into an incident report with clickable evidence, anomaly windows and ranked hypotheses. Engineers can investigate locally or opt into an OpenAI or Ollama model. All eight sample incidents work without a model.

[Competition demo and viva](DEMO.md) · [API reference](docs/API.md) · [Measured results](docs/benchmark.json) · [Mobile screenshot](docs/dashboard-390.png)

![Signal dashboard showing the synthetic checkout outage](docs/dashboard-1440.png)

## Evaluation links

- [Source repository](https://github.com/punayveer/skill-lab) · [GitHub Actions](https://github.com/punayveer/skill-lab/actions)
- [College report](docs/PROJECT.md) · [Requirements checklist](docs/CHECKLIST.md) · [Guided demo and 30 viva answers](DEMO.md)
- Public deployment is pending Render account approval and verification. The [Render setup link](https://render.com/deploy?repo=https://github.com/punayveer/skill-lab) starts configuration and is not the live application.
- Local application after startup: http://127.0.0.1:3000

## Quick start

Install Node.js 24. Clone the repository or extract the source archive, then run these commands from its root. No package installation is needed.

    node --test test.js advanced.test.js
    node --env-file-if-exists=.env server.js

Open http://127.0.0.1:3000. Windows users can double-click start.cmd for the default port. Stop the server with Ctrl+C. For a second instance in PowerShell set $env:PORT='3001' before launching Node and use http://127.0.0.1:3001.

## Investigate a failure

1. Start with **Checkout · Service outage**. The report counts 150 errors or critical events across three named services. Select the amber spike in the frequency chart or the 90-event burst card. Chart buckets and sliding windows use different intervals.
2. Inspect the dependency arrows. A solid line comes from an explicit upstream field. A dashed line links successive services sharing a trace ID. Click the service name to filter events or the arrow to inspect a supporting group.
3. Select **Postgres · WAL failure**. Use the comparison selector to see the difference from the checkout sample. Open **View logs**, set Top patterns to 1 and analyze. The rare critical disk error survives compression.
4. Use **Import logs** to drop, browse or paste UTF-8 text. The dashboard accepts up to 8 MiB, 50,000 lines and 8,192 characters per line. Search up to 12 space-separated terms with minus-prefixed exclusions, combine service and severity filters, or restrict results to stack traces. Reset clears drill-down filters.
5. Check the masked evidence and **Condensed model input**. Use the copilot for first occurrence, common symptoms, causes and checks. Local lookup is deterministic. Questions are independent and use the current incident's selected patterns.
6. Export JSON or print to PDF. The JSON omits previous incidents and the full event list. Print omits the raw editor, explorer, copilot and comparison. Reports still contain representative evidence. Review before sharing.

## Architecture

~~~mermaid
flowchart LR
  UI[Browser and SVG dashboard] --> API[Node HTTP API]
  API --> Parse[Validate, parse and mask]
  Parse --> Group[Map of normalized patterns]
  Parse --> Stats[Window detection and trace correlation]
  Group --> K[Evidence-preserving top K]
  K --> Rules[Local rules]
  K -->|opt in| AI[OpenAI or Ollama]
  AI --> Check[Validate JSON and pattern IDs]
  Check -->|failure| Rules
  Check --> Report[Report]
  Rules --> Report
  Stats --> Report
  Report --> UI
  Report -->|counts only| DB[(In-memory SQLite)]
  DB -->|previous counts| UI
~~~

| Module | Responsibility |
| --- | --- |
| [server.js](server.js) | Bounded HTTP requests, access controls, metrics and orchestration |
| [analysis.js](analysis.js) | Masking, multiline records, template grouping, local diagnosis and lookup |
| [signals.js](signals.js) | JSON field projection, dependency evidence, sliding windows and impact counts |
| [history.js](history.js) | Prepared SQLite statements and per-page comparison history |
| [provider.js](provider.js) | Fixed provider destinations, prompts, timeouts and output validation |
| [public](public) | HTML, CSS, JavaScript, responsive SVG charts, keyboard controls and print styles |

Node.js keeps the tooling small for a timed lab. Browser APIs replace chart and UI dependencies. The cost is more manual interaction and accessibility testing. Synchronous parsing is suitable for bounded classroom examples. Sustained concurrent ingestion would need workers, queues, incremental reads and backpressure.

## Algorithms and interpretation

- **Parsing** supports ISO timestamps, Nginx access and error dates, common Python and indented frames, key-value text and newline-delimited JSON. Common structured fields include timestamp, time, ts, level, message, service, upstream, status, trace_id and stack. Epoch seconds and milliseconds are recognized in JSON. Unzoned times assume UTC. Unrecognized text remains searchable. Undated events are excluded from timed analysis.
- **Clustering** uses severity plus a normalized template. Replace volatile identifiers, UUIDs and many numeric values. Keep a representative masked event, bounded stack tail, count and earliest/latest known times. This heuristic can merge unrelated errors and split equivalent messages.
- **Selection** defaults to ten patterns and supports 1–30. Critical groups get first claim on capacity, followed by one direct diagnostic match and frequent groups. Selected groups are displayed by count. If critical groups alone exceed K, some are omitted. The explorer retains all bounded events. Hypotheses use this selected context.
- **Anomalies** examine occupied error ticks every ten seconds. Compare a trailing 30-second count against six prior disjoint 30-second windows. Require 200 seconds of tick separation from the first observation. Flag counts strictly above max(5, mean + 3 × max(1, population standard deviation)). Keep the higher count across overlapping candidates and show up to twelve. Silence is treated as zero. Sparse collection, short incidents and changing traffic can mislead this heuristic.
- **Relationships** use explicit service and upstream labels or a shared trace/request ID with a positive gap of at most 30 seconds. Return the 16 most frequent edges. Reused IDs and concurrency can mislead inference. Impact is the number of named emitting services with error or critical events. Customer counts and lost revenue cannot be established from these logs.
- **Confidence** is qualitative. High means a direct mechanism signature, medium means plausible but ambiguous symptoms and low means insufficient evidence. Severity comes from the associated record. Prioritized checks guide verification. A matching signature cannot establish the ultimate trigger.
- **Complexity** for B input characters, n parsed events, k templates and e distinct edges is expected O(B + k log k + n log n + e log e) with bounded lines, typical regex behavior and expected constant-time Map operations. Chronological sorting enables out-of-order input. Window counting visits a constant number of ticks per occupied bucket. Memory is O(B + n + k + e). The input and masked output coexist in memory. This is bounded batch processing, not streaming.

## Optional model setup

Create .env only if it does not exist. Never commit this file.

    if (!(Test-Path .env)) { Copy-Item .env.example .env }

| Provider | Server settings |
| --- | --- |
| Local rules | Default without a key. No model service required. |
| OpenAI | Set AI_PROVIDER=openai, OPENAI_API_KEY and a JSON-capable OPENAI_MODEL. Provider usage may incur charges. |
| Ollama | Set AI_PROVIDER=ollama and OLLAMA_MODEL to an installed compatible model. Start the local runtime on 127.0.0.1 port 11434 in the same network namespace as Signal. |

Restart Node after configuration. Review a local report first. Enable the provider checkbox in **View logs** and run again. The provider receives masked top patterns and, for questions, the masked question. Every assistant request resends the input to the Signal backend for fresh grouping. Changing samples returns to local mode. Live OpenAI or Live Ollama indicates a validated response. AI configured means settings are present. Timeouts after 25 seconds, rate limits, malformed JSON and invalid citations degrade to labeled local output. Local rules and local lookup remain available without provider credentials.

## Verification and measured results

    node --test test.js advanced.test.js
    node browser-test.js
    node benchmark.js
    node audit-git.js

Run each separately. The browser harness uses http://127.0.0.1:3011 and displays PASS at the top. Stop it after testing. It uses synthetic data and intercepts download and print controls. The Git scanner requires an initialized repository and Git on PATH. It checks the staged index and reachable historical file versions for sensitive filenames and common credential patterns. Binary data and unconventional secrets need manual review. Regenerate the eight named sample files with node generate.js only when intentionally replacing them.

**27 automated tests passed** on Node 24.21.0. The same offline rules ranked the expected mechanism first in 8/8 ungrouped parsed fixtures and 8/8 grouped fixtures. These synthetic cases target known signatures and are not an independent validation set. No live model accuracy is claimed.

| Fixture | Planted mechanism | Events | Groups | Estimated tokens before → after |
| --- | --- | ---: | ---: | ---: |
| database | Connection pool exhaustion | 120 | 5 | 1,672 → 187 |
| nginx | Upstream connection refused | 120 | 3 | 3,602 → 142 |
| python | Missing email key | 120 | 3 | 4,094 → 142 |
| worker | Missing amount key | 483 | 2 | 19,148 → 107 |
| gateway | Upstream timeout | 483 | 3 | 10,929 → 125 |
| replica | Disk full during WAL write | 484 | 4 | 6,813 → 157 |
| auth | Expired login token | 360 | 2 | 13,005 → 97 |
| outage | No healthy backend replicas | 460 | 4 | 10,245 → 183 |

Combined estimated reduction was **98.36%** from 69,508 to 1,140. No compatible tokenizer was installed. Estimates round up JavaScript string length divided by four for each input and serialized pattern array. Prompt and response tokens are excluded. Short inputs can expand.

### Local benchmark

The [recorded run](docs/benchmark.json) cycles synthetic outage lines, with one warm-up and five timed trials per size. Timings include grouping, correlation and local diagnosis. They exclude network, browser, provider and export work. Process resident memory is sampled after trials and includes earlier runs. It is neither peak memory nor isolated request cost.

| Events | Median ms | Events/s | Process RSS MiB |
| ---: | ---: | ---: | ---: |
| 100 | 1.15 | 86,775 | 46.9 |
| 1,000 | 11.85 | 84,422 | 52.7 |
| 10,000 | 116.51 | 85,830 | 123.9 |
| 40,000 | 505.38 | 79,149 | 234.1 |

Dashboard timing includes provider wait when enabled and excludes upload, response serialization and rendering. Heap deltas may be negative after garbage collection.

## Security and operational limits

- Raw logs go to the Signal backend, even in rules mode. Keep real logs off public demos. Redaction covers common credential assignments, authorization and cookie headers, selected key prefixes, bearer tokens, URL credentials, email, phone fields and common personal identifiers. Private key blocks are rejected. Masking is best effort. Sanitize before upload and review before external analysis.
- The browser renders text with textContent. Fixed static paths, no-store responses, CSP, exact browser origin checks, payload caps, concurrency limits and rate controls reduce exposure. The history store keeps only numeric summaries, timestamps and hashed random scopes in memory. It returns ten previous summaries per page and retains at most 500 globally. Reloading resets the browser scope. Restarting clears SQLite.
- Provider prompts isolate untrusted data. Common instruction-smuggling phrases trigger fallback. There are no model tools. Schema and citation checks prevent unknown pattern IDs but cannot establish factual accuracy or eliminate prompt injection. Verify all recommendations.
- Use a private secret manager for credentials. The blank .env.example documents settings. The Git and Docker ignore rules exclude local secret files and unrelated logs. Do not publish incident exports.

## GitHub-connected Render deployment

The [Blueprint](render.yaml) specifies a single Free Docker web service on main with /health checks and automatic deploys after CI. Docker starts node server.js with Node 24, HOST=0.0.0.0 and Render's PORT. The app uses RENDER_EXTERNAL_URL for HTTPS browser requests. PUBLIC_ORIGIN overrides it for an exact custom origin. There are no third-party npm dependencies. No AI credentials are required.

1. Sign in to Render with GitHub. Use the setup link above and select the workspace for the lab. Connect only punayveer/skill-lab if repository access is requested.
2. Confirm the plan says Free and that only one web service is listed. Stop if a paid plan or payment details are requested. Approve the free Blueprint in Render.
3. When the service shows Live, open the HTTPS address displayed on its page. Copy the actual address from Render. Do not guess it from the service name.
4. Run node verify-site.js followed by a space and the exact HTTPS address. Use a separate browser to test file upload, comparison and both exports. The HTTP verification script sends only synthetic inputs and never requests AI. Running node verify-site.js alone checks localhost.
5. Test the site before the evaluation. Free instances can sleep after inactivity. See [Render's free plan](https://render.com/docs/free), [Blueprint reference](https://render.com/docs/blueprint-spec) and [environment variables](https://render.com/docs/environment-variables).

## Docker and online deployment

    docker build -t signal-lab .
    docker run --rm -p 127.0.0.1:3000:3000 signal-lab

1. Push the reviewed source to a GitHub repository. Inspect the [CI workflow](.github/workflows/verify.yml) for tests, history scan and container checks.
2. In a Docker-capable web service connect the repository using the root Dockerfile. Review the pricing plan before creating resources. Static GitHub Pages cannot run this API.
3. Set HOST=0.0.0.0, use the assigned PORT and set PUBLIC_ORIGIN to the exact browser HTTPS origin without a trailing slash. Set the health path to /health. Start in local mode with synthetic samples.
4. For hosted AI add a separate AI_ACCESS_TOKEN of at least 24 random characters and the provider settings as secrets. The token gates AI calls only. Put the entire service behind HTTPS and authenticated access before handling real logs. Add per-user quotas, disable proxy body and authorization logging, and configure spending limits.
5. Verify /health, analyze a sample and check the report engine. Never deploy the browser test harness. Container builds, live model behavior and hosted deployments require their own verification.
