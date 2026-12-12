# Signal 2.0 · Skill Lab presentation

**Live demonstration** · [https://skill-lab-tl4g.onrender.com/](https://skill-lab-tl4g.onrender.com/)

## One-minute introduction

“Good morning. My project is Signal 2.0, an incident log analyzer for engineers who respond to service failures. A log is a record of what happened inside a program. During an outage, hundreds of repeated messages can hide the first important clue.

Signal takes a text file or pasted logs, masks common secrets, groups similar errors and shows when each problem occurred. It highlights sudden increases and shows which services may be connected. Each proposed cause links back to evidence so an engineer can check it.

The current demonstration uses local rules and needs no paid key. An optional model can review selected patterns when configured. I will show how a single disk-space failure can remain visible even when hundreds of later errors repeat.”

## Before the examiner arrives

1. Open [Signal on Render](https://skill-lab-tl4g.onrender.com/) before the session. For a backup, extract the source ZIP and double-click start.cmd on Windows with Node.js 24 installed.
2. Confirm the title says Incident overview and the sample shows 460 events. Keep the samples folder open in File Explorer.
3. Keep the submission PDF, browser screenshots and test output available offline. Show [the actual repository](https://github.com/punayveer/skill-lab) for the code criterion. If the public site is unavailable, open http://127.0.0.1:3000 on the lab computer and explain that the backup is local.

## Two-minute demonstration

**0:00–0:20 · Establish impact**

Open the default Checkout service outage. “In 460 events we have 150 error or critical records across three named services. These are observations. The logs cannot tell us how many customers were affected.” Point to Local rules.

**0:20–0:40 · Investigate the spike**

Select the amber burst card. “This 30-second window has 90 errors. The previous six windows averaged 2.5. We use a threshold with a noise floor to avoid alerting on every small fluctuation.” Show the 90 matching events.

**0:40–1:00 · Separate observations from inference**

Return to Signals. “Edge explicitly names checkout as an upstream. The dashed checkout-to-payments link comes from shared trace IDs and time ordering.” Click the inferred arrow. Show the no-healthy-upstream evidence. “I would check replica readiness before attributing the incident to a deployment.”

**1:00–1:25 · Demonstrate compression**

Choose Postgres WAL failure. Select the previous incident in the comparison menu. “The counts changed, but these are different samples, not a production trend.” Open View logs, set Top patterns to 1, and analyze. “Frequency alone would hide the single critical disk failure behind 302 repeated errors. This version protects the critical pattern.”

**1:25–1:45 · Demonstrate the copilot**

Select the Python traceback sample, expand the frame and ask what to check next. “The exception identifies the missing email key. Local lookup uses deterministic rules. With an enabled model, only masked groups and the question enter the model request. We validate cited IDs and show any fallback.”

**1:45–2:00 · Present verification**

Show Print / PDF and the test summary. “All 27 tests passed. Both grouped and ungrouped local analysis found the expected mechanism in eight known fixtures. Estimated input shrank 98.36%. Live model accuracy remains unmeasured.”

## Before and after

| Dimension | Checkpoint 8ee4562 | Signal 2.0 upgrade |
| --- | --- | --- |
| Samples | Six fixtures | Eight including structured auth and traced outage |
| Selection | Frequency only | Critical and direct evidence reservations |
| Analysis | Group counts and timeline | Sliding windows, impact counts and service links |
| Input | 1 MiB text | 8 MiB bounded mode, JSON Lines projection and multiformat text |
| Investigation | Search and severity | Service and trace filters, exclusions and SQLite comparison |
| Providers | OpenAI and local rules | OpenAI, loopback Ollama and local fallback |
| Verification | 16 tests | 27 tests, four benchmark sizes and Git history checks |

## Website walkthrough

| Control | What to do and what it means |
| --- | --- |
| Overview, Signals, Log explorer, Copilot | Jump between the report, links and bursts, individual logs and questions. |
| Moon or sun | Change the color theme. The browser remembers the preference. |
| Sample selector | Choose a known incident. The eight samples cover a pool limit, disk failure, two missing Python fields, an Nginx refusal, an upstream delay, an expired token and a service outage. |
| View logs | Inspect the current input. Change Top patterns to choose the maximum number of groups in the summary. |
| Import logs | Drag samples/nginx.log onto the page or browse for it. You can also paste text. Clear empties the editor. Click Analyze incident to replace the report. |
| Model checkbox | Only available with provider settings. Review masked groups first. A separate access token may be required for hosted AI. Never enter a provider key in the browser. |
| Metrics | Compare total events, error plus critical count, unique templates and estimated token savings. The small text shows the source and timing. |
| Comparison | After two analyses, choose an earlier snapshot to see current minus earlier counts. Refreshing starts a new history scope. |
| Frequency and severity | Select a time interval or severity to filter the explorer. Amber shading marks a detected burst. Color and text identify each severity. |
| Dependencies | Select a named service or an arrow for evidence. A solid edge is declared in the log. A dashed edge is inferred from timing and a shared ID. |
| Bursts | Select a highlighted window to review its errors. No result may mean the time span was too short. |
| Hypotheses and checks | Click an evidence snippet to inspect its group. Tick suggested checks as you verify them. Ticks do not change the service. |
| Timeline and repeated patterns | Expand or collapse the timeline and Python stack frames. Select a count bar to see repeated messages. Times use UTC. |
| Explorer | Search for several terms, exclude a word with a leading minus, filter by service or severity, or enable Stack traces. Expand groups, request more records and use Reset to clear filters. |
| Condensed model input | Review the small set of masked groups that would go to a model. A person must still check for private information. |
| Copilot | Select a suggested question or type your own. Each answer uses the current summary independently. Read the engine label before interpreting the answer. |
| JSON and Print / PDF | JSON saves a structured report. In the print dialog choose Save as PDF, then Save. Review exports before sharing them. |
| Footer | Read the creation time, events per second, server memory and token estimation method. These figures vary by machine. |

## Explain the code from the beginning

The **frontend** is what you see. HTML creates the controls, CSS styles them and JavaScript reacts to clicks. The **backend** is a Node.js program. It receives a request, checks the input, groups the logs and sends a result back as JSON, a text format for named values. The browser draws the charts from those values. One server supplies both halves.

| File | Job |
| --- | --- |
| public/index.html | Names the sections, buttons, input fields and report areas. |
| public/style.css | Controls colors, phone layouts, keyboard focus and the printable view. |
| public/app.js | Reads uploads, calls the server, draws charts, filters records and exports the report. |
| server.js | Starts the web server, validates requests, serves approved paths and assembles the result. |
| analysis.js | Handles timestamps, masking, grouping, ranking, hypotheses and local questions. |
| signals.js | Reads structured fields, checks time windows and builds service links. |
| history.js | Keeps recent numeric snapshots in a temporary SQLite database. |
| provider.js | Contacts an optional model, checks the returned format and verifies evidence IDs. |
| generate.js and samples/ | Create and store synthetic cases with known failures. |
| test.js and advanced.test.js | Check expected behavior and error cases automatically. |
| browser-test.js and verify-site.js | Exercise browser interactions and test a running HTTP service respectively. |
| benchmark.js and audit-git.js | Measure local analysis and check Git files for common exposed credentials. |
| package.json and start.cmd | Describe runtime commands and launch the app on Windows. |
| .env.example and .gitignore | Show settings without credentials and keep local secret files out of Git. |
| Dockerfile and .dockerignore | Define the runtime container and restrict which files can enter it. |
| render.yaml and .github/workflows/verify.yml | Describe the hosting service and the automatic GitHub checks. |

### Algorithms without jargon

- An **array** is an ordered list. Signal uses lists for events, groups and chart intervals.
- A **Map** is like a notebook with one page per label. When a new log has a known label, the program adds one to that page's count. A hash helps it find the page quickly.
- A **template** replaces changeable parts. For example, request_id=17 and request_id=19 can share request_id=#. Keep the first and last times even when counting them together.
- **Sorting** arranges items, for example from earliest to latest. **Top K** means keep at most K groups. A critical group gets priority, even if it is rare.
- A **Set** keeps each value once. It helps count distinct services without counting a service twice.
- A **window** is a short slice of time. Signal compares a 30-second error count with the average of six earlier slices. Standard deviation measures how much those counts typically differ from the average.
- A **graph** uses points and connections. Services are points. Arrows show declared or suspected links. Similar timing alone cannot prove what caused an outage.
- A **rule** checks for a known clue, such as KeyError. A model can suggest a hypothesis from the same evidence. Both can be wrong. Inspect the cited event.

## If something fails

| Symptom | Response |
| --- | --- |
| Public page slow or unavailable | A free service may be waking. Wait for the service dashboard to show Live. If unavailable, use the local URL. Introduce it honestly as a local demonstration. |
| Page opens but analysis fails | Open the [health check](https://skill-lab-tl4g.onrender.com/health) and look for status ok. Return to the exact assigned HTTPS origin. An incorrect PUBLIC_ORIGIN can lead to 403. |
| Port already in use | Try the existing localhost link first. For a separate instance enter $env:PORT='3001' in PowerShell, then node server.js and open http://127.0.0.1:3001. |
| A file is rejected | Use a nonempty UTF-8 text file within 8 MiB and 50,000 lines. Each line is limited to 8,192 characters. Choose a supplied sample if needed. |
| AI unavailable or no key | Use Local rules and Local lookup. Show the labeled fallback. Do not claim that a model generated those results. |
| Rate limit or service busy | Wait one minute before resubmitting. Avoid repeated clicks. |
| Network or computer failure | Present the saved incident report, screenshots and test record. Clearly identify them as saved evidence. |

## Thirty expected viva questions

1. **What problem does Signal solve?** It shortens the path from raw logs to a testable hypothesis by grouping duplicates, ordering events and linking conclusions to evidence. Actual improvement in mean time to resolution would require measuring real incidents.
2. **Why Node.js?** The lab has Node 24. Built-in HTTP, fetch and testing support allow the same language on both sides with no package installation. Heavy parsing can block the event loop.
3. **Why keep the backend?** It validates input, performs consistent grouping and keeps the provider key outside the browser. The browser handles interaction and rendering.
4. **How does deduplication work?** A normalized message and severity form a Map key. Matching events increment a counter. One representative message is retained in the summary, while masked occurrences remain searchable.
5. **Why normalize IDs?** Two requests may hit the same failure with different IDs. Replacing those IDs groups the failures. Over-normalization can merge unrelated cases, so preserve status codes and inspect evidence.
6. **How do you process stack traces?** The parser attaches common traceback headers, indented frames and final exception lines to the current event. It retains a bounded trace tail containing the exception.
7. **What if logs arrive out of order?** The parser converts recognized times to UTC and updates the minimum and maximum for each group. Missing timestamps stay unknown. Input order alone cannot establish causality.
8. **What is the time complexity?** With bounded lines, typical matches and expected constant-time Map access, parsing scans B characters and sorts k patterns in O(B + k log k). A heap could reduce ranking cost for large k and small N.
9. **Why use top N?** It bounds model context and removes frequent repetition. Signal reserves capacity for critical groups first. If there are more critical groups than slots, some remain outside the selection.
10. **What is the difference between severity and confidence?** Severity describes the supporting log level. Confidence describes the strength of the proposed mechanism. A high-confidence hypothesis can come from a warning.
11. **How are confidence labels assigned?** Specific local signatures receive high, compatible symptoms receive medium, and unmatched suspicious events receive low. The model receives these definitions. The labels are qualitative and have no calibrated probability.
12. **How do the charts work?** The browser counts severity across all events and bins dated errors and critical events into equal time intervals. Clicking a bucket passes its start and exclusive end to the explorer.
13. **What does the model receive?** A fixed instruction and masked top patterns containing IDs, counts, levels, representative messages, times and optional traces. Assistant requests also include the masked question.
14. **How do you prevent fabricated evidence?** The server checks the JSON structure and verifies that referenced IDs exist. It rejects invalid responses. A model can still misinterpret valid evidence, so the engineer reviews the source.
15. **What happens without internet?** Local parsing, charts, search, rules, exports and deterministic lookup continue on the local server. Model failures are labeled explicitly. External fonts and chart libraries are unnecessary.
16. **Where are secrets stored?** Local environment variables or a hosted secret manager. The provider key stays on the server. The optional hosted access token is separate. Ignore files and an explicit Docker build allowlist reduce accidental publication.
17. **Can redaction guarantee privacy?** No. It masks common formats and rejects private key blocks. Novel credentials and private business data may survive. Sanitize before upload and inspect the condensed input before enabling AI.
18. **How did you test the project?** Eight synthetic fixtures check planted mechanisms. Other tests cover grouping, time zones, invalid input, masking, assistant citations, HTTP controls and fallback. Browser checks exercise interaction and safe rendering. Live provider accuracy remains unmeasured.
19. **Which AI-assisted implementation decisions can you justify?** Disclose AI assistance. Walk through condense, local and validate. Explain the request-ID regression, the Bearer masking regression and why provider failure returns labeled local output. Describe your own contributions accurately.
20. **What would you change before production?** Add authenticated tenant isolation, quotas, TLS, streaming ingestion, worker queues, stronger secret scanning, monitoring and evaluation on unseen incident sets. Measure latency, cost and diagnostic accuracy separately.


21. **What is a sliding window?** A 30-second interval evaluated at successive ten-second ticks with errors. Adjacent intervals overlap. The implementation compares each with six preceding, disjoint baseline intervals.
22. **Why a minimum threshold?** A zero-variance baseline makes a tiny change appear extreme. The detector requires more than five events and uses a standard deviation floor of one. This can miss small incidents.
23. **What does a dashed arrow mean?** Two named services emitted events with the same trace ID in sequence within 30 seconds. It suggests a relationship. Confirm it with actual spans or service configuration.
24. **How do you measure impact safely?** Count named services emitting error or critical events. User impact requires request outcomes or business metrics unavailable in these logs.
25. **How does incident comparison protect privacy?** A random page scope is hashed on the server. Prepared SQLite statements store timestamped counts only. The ten most recent summaries are returned per scope. Restart clears all history.
26. **How do you benchmark fairly?** Use identical input generation and pipeline stages, perform a warm-up and report the median of five trials. Record the runtime, size, throughput and process memory. Compare rules on ungrouped and selected evidence separately.
27. **What is the complexity of correlation?** Sorting n events takes O(n log n). The trace map and fixed-size window lookups take expected linear time after sorting. Ranking e edges adds O(e log e).
28. **Why support a local LLM?** It can keep model traffic on the same host when a compatible runtime and model are installed. Local rules require neither a model nor a provider. Live Ollama was not exercised in the lab.
29. **What happens when the AI provider rate-limits you?** The request falls back to labeled local results. Signal also has its own HTTP request limits. A client hitting those receives a 429 with Retry-After.
30. **Where is the scaling bottleneck?** CPU-bound parsing, sorting and serialization run on one event loop and retain the batch. For larger workloads move parsing to workers, stream records and persist authorized summaries with retention policies.

## Rubric checklist

| Area | Evidence to show |
| --- | --- |
| Working code · 25 | Running URL, sample upload, report, passing tests and public GitHub repository and Render demo |
| Engineering decisions · 25 | Node choice, dependency-free charts, bounded payloads and cost trade-offs |
| Logical thinking · 25 | Trace grouping, rare-event experiment, severity versus confidence, test failures caught during development |
| Security and safety · 25 | .env.example, .gitignore, masking tests, opt-in model boundary, fallback and hosted access controls |
