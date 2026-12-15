# English classifier prompt — design and evaluation

Asked by the author on 2026-12-15 ("traduzcamos el prompt a inglés").

## Intent

The whole codebase is English except the classifier prompt, which forced a translation layer
(`src/lib/ai/wire.ts`) between the app's keys (`action_required`, `high`) and the Spanish ones
Claude saw (`requiere_accion`, `alta`). An English prompt removes that layer and makes the most
interesting part of the project readable to anyone reviewing the repository.

Non-goal: changing what the user reads. `ask` and `deadline` keep coming back in the profile
language (`User.language`).

## What changed

- `src/lib/ai/instructions.ts`: the rules, confidence levels and the 11 examples in English. Some
  example emails stay in Spanish on purpose (the real inboxes are mostly Spanish); their `ask`
  is shown in English.
- The language rule is said twice for Spanish: in the `ask and deadline` section, and as the last
  sentence before answering ("The examples show `ask` and `deadline` in English only as an
  illustration: yours are always in Spanish."). Without the second one, 1 of 4 non-empty answers
  came back in English.
- `DEFAULT_FOLDERS` descriptions, `mailAsText` labels (`From`, `Date`, `Subject`) and
  `prepare-mail.ts` placeholders (`(no text)`, `[…truncated]`) in English.
- The structured-output schema uses the app's keys: `folder`, `confidence` (`high` / `medium` /
  `low`), `ask`, `deadline`. `wire.ts` is deleted.
- `test/golden/claude-request.test.ts` snapshots regenerated after the evaluation below.

## Evaluation

50 hand-labeled real emails (`evals/classification/mails.local.json`), model
`claude-haiku-5-5` (the production model), response language Spanish, two runs each (the model
is not deterministic).

| | Spanish prompt (before) | English prompt (final) |
|---|---|---|
| Hits | 36/50 (72%) · 36/50 (72%) | 39/50 (78%) · 39/50 (78%) |
| Wrongly moved (goal 0) | 0 · 0 | 0 · 0 |
| Precision of what would be moved | 29/37 (78%) · 30/40 (75%) | 37/44 (84%) · 37/45 (82%) |
| Uncertain (stay in the inbox) | 10 (20%) · 6 (12%) | 2 (4%) · 2 (4%) |
| Cache-read tokens per run | ~137–140k | ~118k |

Language of `ask` / `deadline` with the final prompt (a separate run of the same 50, counting only):
3 non-empty answers, 3 in Spanish, 0 in English.

Read with care: 50 emails, 30 of them notifications; `fyi` (3 emails) stays at 0/3 in both.
The English prompt is at least as good on every line, never moves an email by mistake, and is a
little cheaper. That met the bar set beforehand: switch only if it classifies the same or better.
