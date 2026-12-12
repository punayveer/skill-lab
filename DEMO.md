# Signal · Skill Lab presentation

## Two minutes at the keyboard

**0:00–0:15 · State the problem**

“During an outage, hundreds of repeated messages can hide the first useful clue. Signal groups the logs and lets an engineer check the evidence behind a diagnosis.” Show the default Postgres incident. Point out the Local rules label.

**0:15–0:35 · Follow the evidence**

“Here we have 484 events and four patterns. There are 302 errors, but only one critical event.” Select Critical beside the severity ring. Expand the log. “Postgres could not write its write-ahead log because the device had no space. The first checks are disk capacity and available inodes.” Explain that the logs do not tell you what filled the disk.

**0:35–0:55 · Show engineering judgment**

Open View logs. Set Top patterns to 1 and analyze. “The summary now keeps the repeated WAL flush error and loses the rare disk message. The full chart and explorer still preserve that critical event.” Restore 10. Explain the trade-off between input size and diagnostic recall.

**0:55–1:15 · Show another incident**

Choose Profile · Python traceback. Expand View trace in the timeline. “A traceback spans several lines but belongs to one event. The final KeyError names the missing email field. The HTTP 500 is a symptom.” Click the pattern to view examples.

**1:15–1:35 · Explain the assistant**

Click What should I check next? “This label tells us which engine answered. Local lookup matches rules and keywords. When configured and selected, OpenAI receives the masked top patterns and question. We validate the cited IDs and fall back if the provider fails.” Only claim a live response when its label confirms it.

**1:35–2:00 · Close with results**

Show JSON and Print / PDF. Run node test.js. “The first local hypothesis matched all six planted examples. The estimated input fell from 46,258 to 860 tokens across those fixtures. This is a four-character estimate. It excludes prompt overhead and does not establish live AI accuracy.” Show the public repository URL if you have published it.

## Twenty expected viva questions

1. **What problem does Signal solve?** It shortens the path from raw logs to a testable hypothesis by grouping duplicates, ordering events and linking conclusions to evidence. Actual improvement in mean time to resolution would require measuring real incidents.
2. **Why Node.js?** The lab has Node 24. Built-in HTTP, fetch and testing support allow the same language on both sides with no package installation. Heavy parsing can block the event loop.
3. **Why keep the backend?** It validates input, performs consistent grouping and keeps the provider key outside the browser. The browser handles interaction and rendering.
4. **How does deduplication work?** A normalized message and severity form a Map key. Matching events increment a counter. One representative message is retained in the summary, while masked occurrences remain searchable.
5. **Why normalize IDs?** Two requests may hit the same failure with different IDs. Replacing those IDs groups the failures. Over-normalization can merge unrelated cases, so preserve status codes and inspect evidence.
6. **How do you process stack traces?** The parser attaches common traceback headers, indented frames and final exception lines to the current event. It retains a bounded trace tail containing the exception.
7. **What if logs arrive out of order?** The parser converts recognized times to UTC and updates the minimum and maximum for each group. Missing timestamps stay unknown. Input order alone cannot establish causality.
8. **What is the time complexity?** With bounded lines, typical matches and expected constant-time Map access, parsing scans B characters and sorts k patterns in O(B + k log k). A heap could reduce ranking cost for large k and small N.
9. **Why use top N?** It bounds model context and removes frequent repetition. A rare fatal event can fall outside the selection. A future improvement would reserve slots for first critical events.
10. **What is the difference between severity and confidence?** Severity describes the supporting log level. Confidence describes the strength of the proposed mechanism. A high-confidence hypothesis can come from a warning.
11. **How are confidence labels assigned?** Specific local signatures receive high, compatible symptoms receive medium, and unmatched suspicious events receive low. The model receives these definitions. The labels are qualitative and have no calibrated probability.
12. **How do the charts work?** The browser counts severity across all events and bins dated errors and critical events into equal time intervals. Clicking a bucket passes its start and exclusive end to the explorer.
13. **What does the model receive?** A fixed instruction and masked top patterns containing IDs, counts, levels, representative messages, times and optional traces. Assistant requests also include the masked question.
14. **How do you prevent fabricated evidence?** The server checks the JSON structure and verifies that referenced IDs exist. It rejects invalid responses. A model can still misinterpret valid evidence, so the engineer reviews the source.
15. **What happens without internet?** Local parsing, charts, search, rules, exports and deterministic lookup continue on the local server. Model failures are labeled explicitly. External fonts and chart libraries are unnecessary.
16. **Where are secrets stored?** Local environment variables or a hosted secret manager. The provider key stays on the server. The optional hosted access token is separate. Ignore files and an explicit Docker build allowlist reduce accidental publication.
17. **Can redaction guarantee privacy?** No. It masks common formats and rejects private key blocks. Novel credentials and private business data may survive. Sanitize before upload and inspect the condensed input before enabling AI.
18. **How did you test the project?** Six synthetic fixtures check planted mechanisms. Other tests cover grouping, time zones, invalid input, masking, assistant citations, HTTP controls and fallback. Browser checks exercise interaction and safe rendering. Live provider accuracy remains unmeasured.
19. **Which AI-assisted implementation decisions can you justify?** Disclose AI assistance. Walk through condense, local and validate. Explain the request-ID regression, the Bearer masking regression and why provider failure returns labeled local output. Only claim work you personally performed.
20. **What would you change before production?** Add authenticated tenant isolation, quotas, TLS, streaming ingestion, worker queues, stronger secret scanning, monitoring and evaluation on unseen incident sets. Measure latency, cost and diagnostic accuracy separately.

## Rubric checklist

| Area | Evidence to show |
| --- | --- |
| Working code · 25 | Running URL, sample upload, report, passing tests and verified public GitHub URL after publication |
| Engineering decisions · 25 | Node choice, dependency-free charts, bounded payloads and cost trade-offs |
| Logical thinking · 25 | Trace grouping, rare-event experiment, severity versus confidence, test failures caught during development |
| Security and safety · 25 | .env.example, .gitignore, masking tests, opt-in model boundary, fallback and hosted access controls |
