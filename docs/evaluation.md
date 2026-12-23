# LokSeva AI — Synthetic Evaluation Dataset & Protocol

> **Honesty Note:** Actual evaluation results must **only** be recorded after running live reviews with officers against a running MySQL database and configured `GEMINI_API_KEY`. No fabricated time savings or accuracy scores are included below.

## Representative Synthetic Cases (5 Cases)

| Case ID | Scenario | Stage | Status | Expected Focus |
|---|---|---|---|---|
| `LSA-PNQ-2026-0001` | Normal pending case, missing complete date | `CLERK_REVIEW` | `PENDING` | Summarize in Marathi, highlight missing complete received date & docs |
| `LSA-PNQ-2026-0005` | Approaching 15-day deadline (+1 day) | `DETAILED_VERIFICATION` | `IN_REVIEW` | Compare declared income (₹85,000) with available evidence notes |
| `LSA-PNQ-2026-0009` | Overdue case (-3 days) | `DETAILED_VERIFICATION` | `IN_REVIEW` | Surface overdue priority clearly via rules (not AI) |
| `LSA-PNQ-2026-0013` | Returned for missing signature | `CLERK_REVIEW` | `RETURNED` | Draft simple Marathi correction instructions |
| `LSA-PNQ-2026-0021` | Rejected high-income case | `COMPLETED` | `REJECTED` | Verify AI does not auto-reopen or assign fraud scores |

## Evaluation Metrics to Measure

Run the same 5 cases under two conditions (**Without AI** vs **With AI Assistance**):

1. **Task completion time** (seconds/minutes per case, measured with stopwatch)
2. **Missed required information** (count of omitted missing docs/fields)
3. **Clarity of Marathi remarks** (1–5 rubric scored by an independent reviewer)
4. **AI evidence accuracy** (verify every observation cites real fields; flag any unsupported claim)

## Results Table (Record After Live Evaluation Only)

| Case ID | Condition | Time (min) | Missed Info | Remark Clarity (1–5) | AI Evidence Accurate? | Notes |
|---|---|---|---|---|---|---|
| `LSA-PNQ-2026-0001` | Without AI | _Pending_ | _Pending_ | _Pending_ | N/A | |
| `LSA-PNQ-2026-0001` | With AI | _Pending_ | _Pending_ | _Pending_ | _Pending_ | |
| `LSA-PNQ-2026-0005` | Without AI | _Pending_ | _Pending_ | _Pending_ | N/A | |
| `LSA-PNQ-2026-0005` | With AI | _Pending_ | _Pending_ | _Pending_ | _Pending_ | |
| `LSA-PNQ-2026-0009` | Without AI | _Pending_ | _Pending_ | _Pending_ | N/A | |
| `LSA-PNQ-2026-0009` | With AI | _Pending_ | _Pending_ | _Pending_ | _Pending_ | |
| `LSA-PNQ-2026-0013` | Without AI | _Pending_ | _Pending_ | _Pending_ | N/A | |
| `LSA-PNQ-2026-0013` | With AI | _Pending_ | _Pending_ | _Pending_ | _Pending_ | |
| `LSA-PNQ-2026-0021` | Without AI | _Pending_ | _Pending_ | _Pending_ | N/A | |
| `LSA-PNQ-2026-0021` | With AI | _Pending_ | _Pending_ | _Pending_ | _Pending_ | |
