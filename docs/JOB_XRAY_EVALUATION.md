# Job X-Ray evaluation

The golden dataset contains eight fixed synthetic vacancies and three public URL checks. It covers English and Polish, technical and non-technical roles, B2B and UoP, remote, hybrid and on-site work, four pay periods, ranges, missing pay and contradictory terms. The golden labels live separately from the Worker unit-test fixtures in [cases.ts](../eval/job-xray/cases.ts).

## Run the evaluation

Use Node 22 or later. To test the deployed API and the live URL sources, run:

```bash
JOB_XRAY_EVAL_ENDPOINT=https://approxmate.me/api/job-analysis pnpm eval:job-xray
```

Without an endpoint override, the evaluator targets the local Worker at `http://127.0.0.1:8787/api/job-analysis`. API requests are paced at 16 seconds by default to stay within the Job X-Ray quota. Public vacancies may change, expire or return blocked responses. Review any failed URL before updating its label or replacing it with a freshly verified listing.

To measure the model directly, set `OPENAI_API_KEY` in the shell and run:

```bash
JOB_XRAY_EVAL_MODE=model pnpm eval:job-xray
```

Model mode uses the production adapter on the eight text cases. It reads usage from the provider response and reports estimated costs for GPT-5.4 mini using [standard input, cached input and output rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini). Use `OPENAI_JOB_XRAY_MODEL` to compare another model. An unpriced model still reports measured token usage. Provider usage and cost estimates are available in model mode. Neither mode prints source text, evidence excerpts or API keys.

Set `JOB_XRAY_EVAL_OUTPUT` to write a Markdown report. Reports show failed gates by default and return a failing exit code if the endpoint yields zero successful requests. Set `JOB_XRAY_EVAL_ENFORCE=1` to fail on any quality gate. Live requests only run via the explicit evaluation command.

## How the report is scored

| Measure | Method |
| --- | --- |
| Schema | Every case needs HTTP 200 and the expanded `JobAnalysis` shape. An unreadable URL counts as a failed case. |
| Compensation | Compare salary status, exact quoted numeric amounts, currency, pay period and gross or invoice basis where labelled. |
| Critical fields | Aggregate compensation, contract, location and work-mode checks where labels exist. The report also shows accuracy for HTTP 200 responses so source availability is visible separately. |
| URL availability | Share of URLs returning HTTP 200 with a valid expanded analysis. A second row tracks just the URLs expected to be readable (Lever and Greenhouse). |
| Source outcome | Only HTTP 422 with `JOB_SOURCE_RESTRICTED` on the labelled Pracuj case is an expected restriction. It still counts against overall availability and release gates. If access returns, review the extracted fields against the existing labels. |
| Seniority and experience | Check the status and expected wording for each labelled field. |
| Requirements and benefits | Precision is the share of returned snippets matching a labelled concept. Recall is the share of labelled concepts found. Required and preferred use separate labels. |
| Contradictions | Compare the set of fields marked as conflicting against the labelled set. |
| Evidence | For text inputs, check all returned excerpts independently against the exact supplied text after whitespace and Unicode normalization. Public URL checks validate handoff to the source and require evidence for asserted critical fields. They use current public pages and do not independently compare every quote to a captured copy. |
| Latency | Report nearest-rank p50 and p95 across HTTP 200 responses. Failed requests retain their individual timings. |

The quality gates require 100% schema validity, 100% exact compensation on fixed text cases, at least 95% accuracy on critical fields overall, and zero unsupported critical facts or non-verbatim text quotes. Source grounding checks whether a quote appears in the source. Label accuracy checks the meaning of the selected quote for the fixture. The result describes this small labelled sample.

## Production evaluation on 2026-12-15

Measured against the deployed API at [`26643b8`](https://github.com/si13n/approx-mate/commit/26643b8f6460a4743d9a95d71ad42210d20663d1). Added a [public Polish warehouse posting](https://job-boards.greenhouse.io/maxcessinternational/jobs/5491859008) on Greenhouse. The source returned HTTP 200 on a direct request. The API matched the three labels for location, employment contract and ambiguous compensation with no quoted amount. The other fixtures and all quality gates stayed the same.

All eight fixed EN/PL text cases passed, with 24/24 exact compensation checks and 113/113 verbatim quotes. Both Greenhouse and Lever returned analysis. The Pracuj case still returned `JOB_SOURCE_RESTRICTED`. Critical-field accuracy was 61/61 on successful responses and 61/69 across the entire suite. Overall schema and critical-field gates remain below threshold because they include the restricted source.

| Case | Input | Language | Sector | HTTP | Time (ms) | Outcome |
| --- | --- | --- | --- | ---: | ---: | --- |
| en-tech-hybrid | text | EN | tech | 200 | 11730 | All checks passed |
| en-nontech-day-rate | text | EN | non-tech | 200 | 9647 | All checks passed |
| en-nontech-salary-omitted | text | EN | non-tech | 200 | 10302 | All checks passed |
| en-tech-conflicting-annual-pay | text | EN | tech | 200 | 8836 | All checks passed |
| pl-tech-hourly-invoice | text | PL | tech | 200 | 9230 | All checks passed |
| pl-nontech-monthly-gross | text | PL | non-tech | 200 | 9218 | All checks passed |
| pl-tech-ambiguous-pay | text | PL | tech | 200 | 9188 | All checks passed |
| pl-nontech-conflicting-location-mode | text | PL | non-tech | 200 | 10779 | All checks passed |
| en-lever | url | EN | tech | 200 | 11202 | All checks passed |
| pl-greenhouse-warehouse | url | PL | non-tech | 200 | 11083 | All checks passed |
| pl-pracuj | url | PL | tech | 422 | 7014 | JOB_SOURCE_RESTRICTED |

| Metric | Result |
| --- | ---: |
| URL analysis availability | 2/3 (66.7%) |
| Critical-field accuracy on HTTP 200 responses | 61/61 (100.0%) |
| Schema | 10/11 (90.9%) |
| Contract | 9/10 (90.0%) |
| Location | 10/11 (90.9%) |
| Work mode | 9/10 (90.0%) |
| Seniority | 8/9 (88.9%) |
| Experience | 8/8 (100.0%) |
| Salary status | 9/10 (90.0%) |
| Salary amounts | 6/7 (85.7%) |
| Salary currency | 6/7 (85.7%) |
| Salary period | 6/7 (85.7%) |
| Salary basis | 6/7 (85.7%) |
| Contradictions | 8/8 (100.0%) |
| required recall | 11/11 (100.0%) |
| required precision | 11/11 (100.0%) |
| preferred recall | 5/5 (100.0%) |
| preferred precision | 5/5 (100.0%) |
| benefits recall | 6/6 (100.0%) |
| benefits precision | 6/6 (100.0%) |
| risks recall | 1/1 (100.0%) |
| risks precision | 1/1 (100.0%) |
| Verbatim quotes | 113/113 (100.0%) |
| Critical facts with evidence | 36/36 (100.0%) |
| preferred absence | 3/3 (100.0%) |
| benefits absence | 2/2 (100.0%) |
| Source link | 2/3 (66.7%) |

Successful-response latency (n=10): p50 9647 ms, p95 11730 ms.

OpenAI cost: unavailable for this run.

| Quality gate | Status | Result |
| --- | --- | --- |
| 100% valid responses | Fail | 10/11 (90.9%) |
| 100% exact compensation terms on text fixtures | Pass | 24/24 (100.0%) |
| At least 95% critical-field accuracy | Fail | 61/69 (88.4%) |
| No unsupported critical facts or non-verbatim text quotes | Pass | 0 unsupported, 113/113 (100.0%) text quotes verified |

## Production evaluation on 2026-12-11

Measured against the deployed `/api/job-analysis` on `main` at [`486e833`](https://github.com/si13n/approx-mate/commit/486e8338ec2c4881fbe09f28a76d9dd34e5bd2b8), using the same fixtures and quality gates as December 5. The first attempt returned no HTTP status on four cases during an interruption in the evaluation environment. The table below uses a complete rerun of all ten cases.

All eight fixed EN/PL text cases passed. Exact compensation was 24/24, all 111 checked text quotes were verbatim, and the Polish reception case passed the experience check. The nine successful responses, including the Lever vacancy, passed 58/58 critical-field checks.

One of the two public URLs returned analysis. The Pracuj case returned HTTP 422 with `JOB_SOURCE_RESTRICTED`. A direct request from the evaluation environment returned HTTP 403 with a browser challenge. The Lever page returned HTTP 200. The existing gates count unavailable cases against schema validity and labelled critical fields, which leaves the aggregate at 9/10 valid responses and 58/66 critical checks.

Keep this restricted-source regression case. Add a separately labelled, accessible Polish listing to exercise successful PL URL extraction. The current evidence overview already presents key facts and risks. The structured summary in [#29](https://github.com/si13n/approx-mate/issues/29) still needs evidence-backed strengths and explicit unknowns. Reuse the existing recruiter questions.

| Case | Input | Language | Sector | HTTP | Time (ms) | Outcome |
| --- | --- | --- | --- | ---: | ---: | --- |
| en-tech-hybrid | text | EN | tech | 200 | 6161 | All checks passed |
| en-nontech-day-rate | text | EN | non-tech | 200 | 6050 | All checks passed |
| en-nontech-salary-omitted | text | EN | non-tech | 200 | 5834 | All checks passed |
| en-tech-conflicting-annual-pay | text | EN | tech | 200 | 6480 | All checks passed |
| pl-tech-hourly-invoice | text | PL | tech | 200 | 5957 | All checks passed |
| pl-nontech-monthly-gross | text | PL | non-tech | 200 | 5555 | All checks passed |
| pl-tech-ambiguous-pay | text | PL | tech | 200 | 7043 | All checks passed |
| pl-nontech-conflicting-location-mode | text | PL | non-tech | 200 | 5896 | All checks passed |
| en-lever | url | EN | tech | 200 | 7916 | All checks passed |
| pl-pracuj | url | PL | tech | 422 | 5053 | JOB_SOURCE_RESTRICTED |

| Metric | Result |
| --- | ---: |
| URL analysis availability | 1/2 (50.0%) |
| Critical-field accuracy on HTTP 200 responses | 58/58 (100.0%) |
| Schema | 9/10 (90.0%) |
| Contract | 8/9 (88.9%) |
| Location | 9/10 (90.0%) |
| Work mode | 9/10 (90.0%) |
| Seniority | 8/9 (88.9%) |
| Experience | 8/8 (100.0%) |
| Salary status | 8/9 (88.9%) |
| Salary amounts | 6/7 (85.7%) |
| Salary currency | 6/7 (85.7%) |
| Salary period | 6/7 (85.7%) |
| Salary basis | 6/7 (85.7%) |
| Contradictions | 8/8 (100.0%) |
| required recall | 11/11 (100.0%) |
| required precision | 11/11 (100.0%) |
| preferred recall | 5/5 (100.0%) |
| preferred precision | 5/5 (100.0%) |
| benefits recall | 6/6 (100.0%) |
| benefits precision | 6/6 (100.0%) |
| risks recall | 1/1 (100.0%) |
| risks precision | 1/1 (100.0%) |
| Verbatim quotes | 111/111 (100.0%) |
| Critical facts with evidence | 33/33 (100.0%) |
| preferred absence | 3/3 (100.0%) |
| benefits absence | 2/2 (100.0%) |
| Source link | 1/2 (50.0%) |

Successful-response latency (n=9): p50 6050 ms, p95 7916 ms.

OpenAI cost: unavailable for this run.

| Quality gate | Status | Result |
| --- | --- | --- |
| 100% valid responses | Fail | 9/10 (90.0%) |
| 100% exact compensation terms on text fixtures | Pass | 24/24 (100.0%) |
| At least 95% critical-field accuracy | Fail | 58/66 (87.9%) |
| No unsupported critical facts or non-verbatim text quotes | Pass | 0 unsupported, 111/111 (100.0%) text quotes verified |

## Production baseline on 2026-12-05

Measured against the deployed `/api/job-analysis` at commit `2a0da4f`, before the experience fix in this change. All eight text responses passed the required compensation checks. The Polish reception vacancy exposed a language-level classification error: the model treated `angielski B2` as an experience duration. The Worker now filters experience evidence for a duration and a deterministic regression test covers this case.

The Lever vacancy succeeded. The Pracuj vacancy returned `JOB_SOURCE_UNREADABLE`. A separate direct request to that listing from the evaluation environment returned HTTP 403. This single URL failure counts against the schema and critical-field gates. The test remains in the dataset so the result reflects the failure.

| Case | Input | Language | Sector | HTTP | Time (ms) | Outcome |
| --- | --- | --- | --- | ---: | ---: | --- |
| en-tech-hybrid | text | EN | tech | 200 | 5312 | All checks passed |
| en-nontech-day-rate | text | EN | non-tech | 200 | 4169 | All checks passed |
| en-nontech-salary-omitted | text | EN | non-tech | 200 | 4365 | All checks passed |
| en-tech-conflicting-annual-pay | text | EN | tech | 200 | 4061 | All checks passed |
| pl-tech-hourly-invoice | text | PL | tech | 200 | 3927 | All checks passed |
| pl-nontech-monthly-gross | text | PL | non-tech | 200 | 4149 | Experience |
| pl-tech-ambiguous-pay | text | PL | tech | 200 | 4166 | All checks passed |
| pl-nontech-conflicting-location-mode | text | PL | non-tech | 200 | 4268 | All checks passed |
| en-lever | url | EN | tech | 200 | 7118 | All checks passed |
| pl-pracuj | url | PL | tech | 422 | 2529 | JOB_SOURCE_UNREADABLE |

| Metric | Result |
| --- | ---: |
| Schema | 9/10 (90.0%) |
| Contract | 8/9 (88.9%) |
| Location | 9/10 (90.0%) |
| Work mode | 9/10 (90.0%) |
| Seniority | 8/9 (88.9%) |
| Experience | 7/8 (87.5%) |
| Salary status | 8/9 (88.9%) |
| Salary amounts | 6/7 (85.7%) |
| Salary currency | 6/7 (85.7%) |
| Salary period | 6/7 (85.7%) |
| Salary basis | 6/7 (85.7%) |
| Contradictions | 8/8 (100.0%) |
| required recall | 11/11 (100.0%) |
| required precision | 11/11 (100.0%) |
| preferred recall | 5/5 (100.0%) |
| preferred precision | 5/5 (100.0%) |
| benefits recall | 6/6 (100.0%) |
| benefits precision | 6/6 (100.0%) |
| risks recall | 1/1 (100.0%) |
| risks precision | 1/1 (100.0%) |
| Verbatim quotes | 108/108 (100.0%) |
| Critical facts with evidence | 32/32 (100.0%) |
| preferred absence | 3/3 (100.0%) |
| benefits absence | 2/2 (100.0%) |
| Source link | 1/2 (50.0%) |

Successful-response latency (n=9): p50 4169 ms, p95 7118 ms.

OpenAI cost: unavailable for this run.

| Quality gate | Status | Result |
| --- | --- | --- |
| 100% valid responses | Fail | 9/10 (90.0%) |
| 100% exact compensation terms on text fixtures | Pass | 24/24 (100.0%) |
| At least 95% critical-field accuracy | Fail | 58/66 (87.9%) |
| No unsupported critical facts or non-verbatim text quotes | Pass | 0 unsupported, 108/108 (100.0%) text quotes verified |
