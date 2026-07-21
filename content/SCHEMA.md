# Question schema

One question = one object. Batches are JSON arrays in `content/questions/`.

## Fields

| Field | Type | Notes |
|---|---|---|
| `id` | string | Stable, unique. `fermi-001`, `binary-014`. Never reused. |
| `type` | `"fermi"` \| `"binary"` | Determines the scoring function. |
| `tier` | 1 \| 2 \| 3 | Difficulty. 1 = accessible, 3 = hard. For morale/matchmaking, not fairness. |
| `prompt` | string | The question as the player sees it. Must be unambiguous about units and scope. |
| `unit` | string | Fermi only. The unit the player answers in. Shown next to the input. |
| `answer` | number | Fermi only. Accepted central value. |
| `accept_range` | [number, number] | Fermi only. Defensible band. Full credit inside it. |
| `answer_bool` | boolean | Binary only. The correct yes/no. |
| `reasoning` | string | Shown after the round. The *method*, not just the number. |
| `source_note` | string | Where/how to verify. Written before the URL is confirmed. |
| `source_url` | string \| null | Must be a real, checked URL before `verified` can be true. |
| `verified` | boolean | A human checked the source and agrees with the value. |
| `status` | `"draft"` \| `"approved"` \| `"rejected"` | Set by the review tool. |
| `tags` | string[] | Loose topical grouping. |
| `review_note` | string? | Added by reviewer on reject/edit. Feeds back into generation. |

## Rules

1. **No question enters the ranked pool without `verified: true` and a real `source_url`.**
   Draft questions may be used in casual/unranked play only.
2. **Fermi answers are a value plus a band**, never a bare number. If you cannot defend a
   band, the question is not ready.
3. **Reasoning beats knowledge.** If the only path to the answer is recall, it belongs in the
   (later) common-knowledge mode, not the rationality ladder. Reject on `review_note: "trivia"`.
4. **Un-Google-able is the target.** If the exact phrasing returns the answer as a search
   snippet, it's weak. Compound questions (two facts combined) resist this well.
5. **Scope must be airtight.** "A Boeing 747" is ambiguous; "the main-deck passenger cabin of
   a Boeing 747-400" is not. Ambiguity is where fairness disputes come from.

## Scoring (implemented in Phase 2, no AI involved)

- **Fermi** — log-scale error. `err = |log10(guess) - log10(answer)|`. Inside `accept_range`
  = full marks; score decays with orders of magnitude off. Handles answers spanning 1 to 10^16
  on one fair scale.
- **Binary** — Brier score on the stated confidence. `(confidence - outcome)²`. A *proper*
  scoring rule: mathematically, the way to maximize your score is to report your true belief.
  It cannot be gamed, which is exactly why it's safe for a ranked ladder.
