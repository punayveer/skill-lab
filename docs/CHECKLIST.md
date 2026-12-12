# Signal 2.0 · Requirements and evidence

The supplied question paper describes the incident log analyzer. The evaluation sheet assigns 25 marks to each of four categories. The following is an evidence map, not a score prediction.

| Rubric category | Evidence to show | Remaining responsibility |
| --- | --- | --- |
| Code · 25 | Working local service, [public GitHub repository](https://github.com/punayveer/skill-lab), CI and 27 automated tests | Demonstrate the running app. Public hosting is pending. |
| Engineering decisions · 25 | Node 24, built-in SQLite, browser SVG, bounded inputs, protected pattern selection | Explain why a single server and temporary storage fit the lab. |
| Logical thinking · 25 | Critical event at K=1, trace evidence and anomaly baseline, known fixture comparisons | Explain the code and AI assistance honestly. Show an edge case. |
| Security and safety · 25 | Blank environment template, ignore files, masking tests, Docker allowlist, history scan, origin checks | Keep keys private. Explain remaining redaction and access-control limits. |

## Question-paper deliverables

| Requirement | Status | Evidence |
| --- | --- | --- |
| Realistic logs with known causes | Verified locally | Eight fixtures in samples, including Nginx, Python and database timeouts |
| Paste and upload | Verified locally | Custom input, simulated file drop, browser editor and analysis endpoint |
| Preprocess, cluster, count and retain first and last times | Verified locally | analysis.js and tests for timestamps, normalization and critical selection |
| Low input usage and top patterns | Verified estimate | 69,508 to 1,140 estimated tokens, 98.36% combined reduction |
| Structured AI timeline, ranked causes and next checks | Partially verified | provider.js and mocked validation tests. No successful live provider call verified. |
| Collapsible timeline and severity colors | Verified locally | Browser walkthrough and screenshots |
| Test planted incidents and record results | Verified locally | 8/8 known mechanisms ranked first by rules before and after grouping |
| Deployment | Partial | Local service and Docker CI pass. Render Blueprint committed. Public URL and external feature checks pending. |

## Additional readiness checks

- [x] Printable report and masked JSON export checks.
- [x] Production-mode simulation with a separate port and trusted HTTPS origin.
- [x] Desktop and mobile-width browser checks. No physical phone was used.
- [x] GitHub Actions and repository evidence. See [CI history](https://github.com/punayveer/skill-lab/actions).
- [x] Benchmark, architecture, workflow, beginner demo and 30 viva answers.
- [ ] Confirm Render account access and the Free plan.
- [ ] Obtain the actual assigned HTTPS URL and run the HTTP suite and manual browser walkthrough there.
- [ ] Add the verified live URL to the report and README after deployment.
- [ ] Verify a live model if required by the evaluator. Keep the fallback label visible until verified.
