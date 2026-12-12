# Signal Incident Intelligence

Signal helps an on-call engineer move from repeated application logs to an evidence-backed incident report. Paste logs, drop one text file or choose one of six synthetic incidents. Inspect the severity chart, jump from an error spike to its underlying events, review likely causes, and export a report.

**Quick links** · [Two-minute demonstration and 20 viva answers](DEMO.md) · [Analysis pipeline](analysis.js) · [HTTP and model boundary](server.js) · [Automated tests](test.js)

## Features

- **Incident triage** — group repeated failures, compare first and last occurrences, and drill into severity, frequency, timeline and pattern charts.
- **Evidence review** — search masked logs, filter by severity and inspect stack traces behind ranked hypotheses.
- **Local and optional AI analysis** — start with deterministic rules, inspect the condensed input and opt into OpenAI analysis or incident questions.
- **Reporting** — compare estimated input sizes and server time, export structured JSON or print a PDF from the browser.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Dashboard | HTML, CSS, JavaScript and interactive SVG |
| Server | Node.js 24 with built-in HTTP, crypto and fetch |
| Analysis | JavaScript Map, regular expressions and optional OpenAI Chat Completions |
| Verification and packaging | Node test runner, browser smoke tests, GitHub Actions and Docker |

## Installation

Install Node.js 24. Clone this repository or download and extract its source archive. Open a terminal in the project root. Local analysis works offline without third-party packages, a database or an API key.

    node test.js
    node --env-file-if-exists=.env server.js

Open http://127.0.0.1:3000. Windows users can also launch start.cmd for the default port. Refresh if the browser opens before the server starts. Use Ctrl+C in the server terminal to stop it. If another process owns port 3000, use a new PowerShell terminal.

    $env:PORT='3001'
    node --env-file-if-exists=.env server.js

Open http://127.0.0.1:3001. An existing server must be restarted or a new port used for changes to backend code or environment variables.

## Investigate an incident

1. The default Postgres sample loads using local rules. **View logs** opens the input and top-N settings. **Import logs** accepts paste, browse or drop. Dropping one file on the dashboard also opens the editor. Use UTF-8 text, up to 1 MiB, 50,000 lines and 8,192 characters per line.
2. Select a frequency interval, severity, timeline event, evidence snippet or repeated pattern. The explorer filters matching records. Reset filters before starting an unrelated search. Search checks masked text, timestamps and pattern IDs. Expand groups to inspect pages of 50 events.
3. The report retains the most frequent 1–30 groups, default 10. All parsed events still contribute to the metrics and explorer. The timeline shows first and last observations for the selected patterns in UTC. Undated events remain in the explorer and severity distribution.
4. **Incident assistant** uses the same selected patterns. Local lookup handles common questions and keyword matching. Only a response explicitly labeled **Live OpenAI** came from the provider. Assistant calls are independent. Switching samples returns to local mode.
5. **JSON** exports the report including masked representative evidence, excluding the full searchable record set. **Print / PDF** uses the browser print dialog and omits the raw input, chat, explorer and controls. Treat every export as potentially sensitive.

## Optional live analysis

In PowerShell, if no local file exists, run the following.

    if (!(Test-Path .env)) { Copy-Item .env.example .env }

Edit .env locally. Put your own key in OPENAI_API_KEY. Keep OPENAI_MODEL at gpt-4o-mini or set a compatible Chat Completions model that supports JSON mode. Do not paste the provider key into the dashboard, GitHub, a screenshot or a chat. A provider account with access and available billing is required. The key remains on the server. Provider usage may incur charges.

Restart the server. First run local analysis and inspect **Condensed model input**. Open **View logs**, enable the OpenAI checkbox and click **Analyze incident**. The checkbox opts in for the report and subsequent assistant questions for that report. Changing input text or importing a file clears the checkbox. If the server requires an access token, enter the separate Signal token. Verify the engine label on each result. AI configured only indicates the presence of settings.

The server sends a fixed instruction and masked patterns. An assistant request also sends a masked question. The app requests store=false. Provider handling is outside this app's control. A 25-second timeout, invalid JSON, invalid citations, quota limits or provider errors trigger a labeled local fallback. Wrong hosted credentials return HTTP 403. Troubleshoot by checking environment names, server restart, model access, billing and connectivity. Provider errors are deliberately hidden from the browser.

## Architecture and rationale

    Browser  →  POST /analyze  →  validate → mask → group → top N
       ↑                                        │           │
       │                               masked events        ├─ local signatures
       │                               for charts/search    └─ optional OpenAI → validate
       └────────────────────────────── report + evidence ←───────────────┘
    Browser  →  POST /ask      →  recompute selected groups → AI or lookup

- **Node.js and vanilla JavaScript** share a language between browser and server. Built-in HTTP, fetch, crypto and test modules minimize installation problems during a timed lab. SVG charts, HTML details and print styles work without a CDN. The trade-off is manual validation, accessibility and chart code.
- **analysis.js** joins common Python and indented stack frames. It parses ISO and Nginx timestamps, assumes UTC for missing zones, masks common credentials and assigns severity. A normalized signature removes volatile IDs, IPs and many numbers. Each Map entry retains a count, first/last observed time and a representative masked message. Numeric masking can merge distinct incidents. Timestamp parsing and trace recognition are heuristic.
- **server.js** serves only named resources. POST /analyze accepts JSON with logs, top and ai. POST /ask also requires question, up to 500 characters. GET /status reports configuration flags. The server recomputes context for each question, avoiding stored sessions at the cost of sending the input to the Signal backend again.
- **public/app.js** builds charts from records, groups the filtered results and renders user text using textContent. Frequency uses up to 24 equal time bins with second granularity for error and critical events. The checklist is temporary. Only the theme preference is persisted locally.
- **Cost** for B input characters, n events and k unique patterns is expected O(B + k log k) time with bounded lines, typical regex matches and expected Map operations. Space is O(B + n + k) including masked records. A search scans the records and sorts matching groups. Parsing and serialization run on the Node event loop. A larger deployment should use worker threads, streaming ingestion, backpressure and indexed search.
- **Confidence** is qualitative. High indicates a direct signature such as KeyError or a refused connection. Medium indicates symptoms with alternatives, such as HTTP 504. Low indicates insufficient evidence. Local rules check specific signatures before broad symptoms. AI receives the same definitions. Severity describes the supporting log event. Neither field proves business impact or a causal chain.

## Evidence and reproducibility

Run node test.js for the 16 server and pipeline tests. Run node browser-test.js separately and visit http://127.0.0.1:3011 to exercise the isolated browser harness. Look for PASS in the output at the top. Stop that process after testing. The harness uses synthetic logs, intercepts download and print actions and never needs a live provider. Run node generate.js only to regenerate the six named fixtures, which it overwrites.

| Synthetic fixture | Planted mechanism | Events | Groups | Estimated tokens before → after |
| --- | --- | ---: | ---: | ---: |
| database | Connection pool exhausted | 120 | 5 | 1,672 → 187 |
| python | Missing email dictionary key | 120 | 3 | 4,094 → 142 |
| nginx | Refused upstream connection | 120 | 3 | 3,602 → 142 |
| replica | No space for Postgres WAL | 484 | 4 | 6,813 → 157 |
| worker | Missing amount dictionary key | 483 | 2 | 19,148 → 107 |
| gateway | Upstream latency and 504 | 483 | 3 | 10,929 → 125 |

On Node 24.21.0 with the default selection, local rules ranked the planted mechanism first in 6 of 6 fixtures. These are known synthetic examples, including related failure types. They do not measure generalization or live model accuracy. Provider tests use mocks. Two Edge headless viewport checks passed and a PDF was generated from the local report.

Estimated summary reduction across all fixtures was 98.14%, calculated as 100 × (1 − 860 / 46,258). The estimate rounds up JavaScript string length divided by four separately for the input and serialized patterns. The ratio is raw divided by compact. Short logs may expand. Prompt overhead, assistant calls and output tokens are excluded. Timing uses performance.now on the server from preprocessing through report creation, including provider wait, excluding upload, serialization and rendering. No fixed speed target is claimed.

## Security and deployment

- Raw logs go to the Signal server even in local rules mode. No application database, uploaded files or request bodies are written to disk by the app. Browser memory contains the original input. Use sanitized samples on shared systems. Masking covers common credential assignments, authorization/cookie headers, bearer/basic values, selected key prefixes, JWTs, URL credentials, emails and IPv4. Private key blocks are rejected. Unusual formats, split values, identifiers and personal data can remain.
- Treat logs and model output as untrusted. There is no model tool execution. The server validates response structure, confidence vocabulary and cited IDs. Valid citations cannot guarantee factual accuracy. Prompt injection remains possible. Check the original logs before acting.
- Payload sizes, a fixed file allowlist, exact origin checks for browser POSTs, CSP, text-only rendering and no-store responses limit exposure. Process-wide fixed windows cap POSTs at 120 and provider attempts at 12 per minute. These shared counters reset on restart and can deny service to other users.
- Keep defaults for local development. For managed Docker hosting use the Dockerfile, expose the platform PORT, set HOST=0.0.0.0 and set PUBLIC_ORIGIN to the exact HTTPS origin without a trailing slash. Configure health checks at /status. The container runs as the node user. For a local Docker smoke test use the commands below.

      docker build -t signal-lab .
      docker run --rm -p 127.0.0.1:3000:3000 signal-lab

- On hosted services keep AI off by default. To enable it set OPENAI_API_KEY and a separate AI_ACCESS_TOKEN of at least 24 random characters in a secret manager. Generate one locally with the command below. Distribute it privately to approved users only.

      node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

- The shared token protects AI calls only. Public local-rule endpoints still accept uploads. Before handling real logs, place the whole service behind HTTPS, authenticated access, request limits and per-user quotas. Disable body/header capture in proxies and tracing systems. Set provider spend caps. Never deploy the browser test harness. A static-only host cannot run the Node API.
- The [verification workflow](.github/workflows/verify.yml) checks browser script syntax, runs the Node suite and smoke-tests the Docker image. Live provider calls and public hosting require separate verification.
