# Signal 2.0 · Incident Intelligence

Undergraduate Skill Lab | Project report | 12 December 2026

[GitHub repository](https://github.com/punayveer/skill-lab) · [Automated checks](https://github.com/punayveer/skill-lab/actions)

**Live website** · [https://skill-lab-tl4g.onrender.com/](https://skill-lab-tl4g.onrender.com/)

Open the public link in a browser without installing Node.js. For an offline demo, launch the server and open http://127.0.0.1:3000 on that computer.

## Abstract

Signal turns application and server logs into an incident report. It groups similar messages, finds unusual bursts, orders events by time and proposes causes with supporting evidence. Local rules work without a paid API. Optional model adapters accept a reduced set of masked messages. On eight synthetic incidents, the top local hypothesis matched the planted mechanism in each case. The estimated combined summary size was 98.36% smaller than the input. These measurements apply to the supplied fixtures.

## Problem statement

An engineer responding to an outage may see hundreds of repeated symptoms. The earliest useful clue may appear once. For example, repeated database write failures can follow a single message stating that the disk has no free space. The engineer needs to distinguish reports of failure from the explanation for the failure.

## Objectives and scope

Accept pasted text or uploaded logs, group repeated failures, preserve critical evidence, reduce the size of model input and make the reasoning easy to inspect. Support a classroom demonstration on a laptop without a model subscription. The system analyzes a bounded batch. It does not monitor infrastructure continuously, repair services or measure real customer impact.

## Existing and proposed systems

With a manual workflow, an engineer searches a file and counts repeated errors by hand. Sending the entire log to a model can disclose private data and repeat the same message thousands of times. Signal first processes the file on its server. It shows counts, time ranges, candidate explanations and links to supporting logs. An engineer decides which checks to perform. The optional model receives selected patterns only after opt-in.

## Technologies and architecture

Node.js 24 supplies HTTP, testing, cryptography and SQLite. HTML, CSS, JavaScript and SVG implement the browser interface. A single service serves both the website and its API. This simplifies local startup and keeps provider keys on the server. The Dockerfile packages the same code for hosting. GitHub Actions checks the source and container.

![Architecture](architecture.svg)

## Methodology and implementation

1. Create synthetic cases covering database, Python, proxy, authentication and service failures. Record the intended cause before checking the ranked output.
2. Read UTF-8 text. Validate input size and reject binary controls or recognized private key blocks. Parse dates, project JSON fields, attach stack frames and mask common sensitive values.
3. Normalize changing identifiers and count equivalent records. Keep one example and the earliest and latest times for each group.
4. Order dated events. Count failures over time, look for spikes and build service links from upstream fields or shared request identifiers.
5. Protect important groups and select a bounded summary. Run local rules, or request structured model output after explicit opt-in. Validate the response and fall back if necessary.
6. Display clickable evidence, ranked hypotheses, checks and estimates. Export JSON or a printable report. Store only numeric comparison snapshots in memory.

![Workflow](workflow.svg)

## Algorithms and data structures

A Map associates a message template with a group. Looking up an existing group usually takes constant time. Arrays hold records and sorted results. Sets remove repeated service names. A second Map tracks the previous service and time for a trace. SQLite keeps ten previous comparisons per page scope, subject to a global 500-snapshot cap.

Selection reserves places for critical evidence and one direct signature, then uses frequency. K is the maximum group count. The default is ten. If too many critical groups compete for a small K, some are omitted from the summary. Full bounded records remain searchable.

A sliding window counts errors and critical events over 30 seconds at occupied ten-second ticks. It compares that count with six preceding 30-second windows. A spike must exceed both five events and the baseline mean plus three times the larger of one and the baseline standard deviation. This avoids treating every small change as an incident.

A declared service link comes from an upstream field. An inferred link connects consecutive services sharing an ID within 30 seconds. A shared trace is evidence of order, not proof of causation.

For B input characters, n events, k templates and e different edges, expected time is O(B + n log n + k log k + e log e), assuming typical regular expression matching and Map access. Memory is O(B + n + k + e). Sorting supports out-of-order records but limits scale.

## Functional requirements

- Paste or upload text, choose samples and select the maximum number of patterns.
- Detect severity, extract timestamps and stack traces, group repeated events and show first and last observations.
- Display a collapsible timeline, frequency chart, anomaly windows, severity chart and service graph. Support evidence search, comparisons and filters.
- Explain likely causes and checks. Identify the answering engine and provide a local fallback.
- Produce JSON and printable reports.

## Non-functional requirements

The interface should work at desktop and phone widths. The server should reject invalid inputs clearly, constrain resource use, protect secrets, and continue operating without an external model. Public demos should use synthetic data. A hosted instance needs HTTPS and an origin matching the deployed website. The lab measurements below are observations, not guaranteed response times.

## Input and output example

The default synthetic checkout incident contains 460 events. Signal counts 150 errors or critical events across three emitting services. A 30-second window contains 90 failures against a previous average of 2.5. The checkout-to-payments link is inferred. The payments message reports no healthy upstream. The local hypothesis is that backend replicas were unavailable. Check readiness and recent rollout information before drawing a conclusion.

## Testing and results

### Public deployment on Render

On 12 December 2026, node verify-site.js https://skill-lab-tl4g.onrender.com/ passed over HTTPS. The hosted service returned the expected first-ranked diagnosis for all eight synthetic incidents. The script also verified dashboard assets, health, severity totals, token estimates, the 90-event burst, service correlation, history, local copilot answers, duplicate grouping, masking and invalid input handling.

Headless Edge tested the public dashboard at 1,440 and 390 pixels. Both runs passed, including sample switching, comparison, search, severity filters, simulated file drop, masked JSON export and the print control. A separate PDF capture saved the public incident report. The narrow viewport simulated a phone. No live AI provider was configured.

### Local tests and benchmark

All 27 Node tests passed on Node 24.21.0. Headless Edge checks passed at requested widths of 1,440 and 390 pixels. Browser checks covered the graph, burst, comparisons, filtering, local answers, Python evidence, simulated file drop, redacted export and print control. A separate browser run produced a real incident PDF. HTTP tests verified the eight sample endpoints, custom duplicate records, validation, masking, history, offline answers and a 30,000-event batch. The second server was a local production-mode simulation using a different port and an HTTPS Origin header. It did not test external TLS.

| Input events | Median processing time | Events per second | Process RSS |
| ---: | ---: | ---: | ---: |
| 100 | 1.15 ms | 86,775 | 46.9 MiB |
| 1,000 | 11.85 ms | 84,422 | 52.7 MiB |
| 10,000 | 116.51 ms | 85,830 | 123.9 MiB |
| 40,000 | 505.38 ms | 79,149 | 234.1 MiB |

Each size used one warm-up and five timed runs. The benchmark cycles the outage fixture and measures parsing, correlation and local diagnosis. It excludes network, rendering and model calls. RSS measures the running process after trials, not peak memory for a single request.

All eight first-ranked local causes matched the expected mechanisms with the full parsed events and with grouped patterns. Across fixtures the estimated input fell from 69,508 to 1,140 tokens. Divide character length by four and round up for each input. Prompt and response overhead are excluded. No live AI accuracy or production reliability is inferred from these figures.

## Security and safeguards

The server restricts file routes, request size, concurrency, origins and request rates. Masking covers common passwords, tokens and personal fields. The browser renders log text without executing it. Provider answers must cite selected IDs. The model has no permission to execute commands. The Git scanner checks text patterns and sensitive filenames in reachable history. The package declares zero third-party npm dependencies. These controls cannot rule out all secret formats, prompt injection or runtime vulnerabilities.

## Advantages, limitations and future scope

Grouping reduces repetition, evidence links support review and local rules keep the demo usable offline. Limits include temporary history, heuristic matching, a bounded input size and limited synthetic validation. A larger deployment needs authenticated access, tenant isolation, retention controls, worker queues, independent fixtures and better secret detection. A compatible tokenizer could replace approximate token counts.

## Conclusion

Signal demonstrates how preprocessing can preserve a rare diagnostic clue while reducing repeated input. The eight supplied incidents demonstrate the local method. The public Render deployment passed the HTTP and browser checks using local rules. Live model validation remains outside these results.

## References

- Official Skill Lab question 1, Incident log analyzer for on-call engineers, and Evaluation Rubrics.pdf, supplied by the student.
- [Signal source and tests](https://github.com/punayveer/skill-lab)
- [Node.js 24 documentation](https://nodejs.org/docs/latest-v24.x/api/) and [SQLite](https://sqlite.org/docs.html)
- [Render free services](https://render.com/docs/free) and [Blueprint reference](https://render.com/docs/blueprint-spec)
- [GitHub Actions](https://docs.github.com/en/actions) and [Docker documentation](https://docs.docker.com/)
