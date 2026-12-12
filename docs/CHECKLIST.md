# Signal 2.0 · Requirements and evidence

**Verified public website** · [https://skill-lab-tl4g.onrender.com/](https://skill-lab-tl4g.onrender.com/) · 12 December 2026

The supplied question paper describes the incident log analyzer. The evaluation sheet assigns 25 marks to each of four categories. The following is an evidence map, not a score prediction.

| Rubric category | Evidence to show | Remaining responsibility |
| --- | --- | --- |
| Code · 25 | Working local service, [public GitHub repository](https://github.com/punayveer/skill-lab), CI and 27 automated tests | Open the live demo and show the selected log evidence. |
| Engineering decisions · 25 | Node 24, built-in SQLite, browser SVG, bounded inputs, protected pattern selection | Explain why a single server and temporary storage fit the lab. |
| Logical thinking · 25 | Critical event at K=1, trace evidence and anomaly baseline, known fixture comparisons | Explain the code and AI assistance honestly. Show an edge case. |
| Security and safety · 25 | Blank environment template, ignore files, masking tests, Docker allowlist, history scan, origin checks | Keep keys private. Explain remaining redaction and access-control limits. |

## Question-paper deliverables

| Requirement | Status | Evidence |
| --- | --- | --- |
| Realistic logs with known causes | Verified locally and on Render | Eight fixtures in samples, including Nginx, Python and database timeouts |
| Paste and upload | Verified locally and on Render | Custom input, simulated file drop, browser editor and analysis endpoint |
| Preprocess, cluster, count and retain first and last times | Verified locally and on Render | analysis.js and tests for timestamps, normalization and critical selection |
| Low input usage and top patterns | Verified estimate | 69,508 to 1,140 estimated tokens, 98.36% combined reduction |
| Structured AI timeline, ranked causes and next checks | Partially verified | provider.js and mocked validation tests. No successful live provider call verified. |
| Collapsible timeline and severity colors | Verified locally and on Render | Browser walkthrough and screenshots |
| Test planted incidents and record results | Verified locally and on Render | 8/8 grouped cases passed on Render. Local tests also checked ungrouped cases. |
| Deployment | Verified | GitHub Docker checks, public HTTPS verification script and hosted browser tests passed. |

## Additional readiness checks

- [x] Printable report and masked JSON export checks.
- [x] Production-mode simulation with a separate port and trusted HTTPS origin.
- [x] Desktop and mobile-width browser checks. No physical phone was used.
- [x] GitHub Actions and repository evidence. See [CI history](https://github.com/punayveer/skill-lab/actions).
- [x] Benchmark, architecture, workflow, beginner demo and 30 viva answers.
- [x] Verify the Render HTTPS address with node verify-site.js and the browser harness at two widths.
- [x] Include the live URL in the README, report and demo materials.
- [ ] Verify a live model if required by the evaluator. Keep the fallback label visible until verified.
