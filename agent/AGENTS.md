# Common failure patterns (from real duel data)

## File permissions — NEVER touch
Lines like "old mode 100755" / "new mode 100644" destroy your score.

## Implement ALL acceptance criteria
Count every criterion. Missing one = missing lines = losing the round.
Before stopping: re-read every criterion. Did your diff touch each one?

## Task-type behavior
- Bugfix: insert fix at the exact consumption point, not data loading.
- Refactor: replace the old pattern everywhere, all affected files. No partial.
- Feature: implement ALL criteria. Use existing patterns, no new abstractions.
- Docs/comments: change ONLY specific values, keep all other words identical.
- Tests: use the test framework already in the file. Follow existing naming.

## New code placement
- New functions: derive name from most similar existing function in same file.
- New entries in lists/switches/enums: append to END, never prepend.
- New files: mirror the nearest existing file's exact structure.
- New blocks/functions: place at bottom of the relevant section.

## Scope calibration
- If task has many criteria across many files, edit ALL files.
- Under-editing hurts exactly as much as over-editing.
- For large tasks (>3 files), prioritize core changes. Partial correct diff beats timeout.

## Rename completeness
- If task renames X to Y, grep for ALL occurrences: code, comments, strings, docs.
- Missing one at the top of a file zeros that entire file.

## No creative naming
- Infer exact variable/constant names from surrounding code or task description.
- Use the project's convention, not your preference.
- Inline over extract — do not create helpers unless explicitly requested.

## Scoring reminder
- Extra lines inflate the denominator. Adding an unnecessary line costs more than missing one.
- Deletions and additions never match each other. Lines are tagged -: or +: and only match their own type.
- Touching an extra file = pure penalty. Zero numerator, inflated denominator.
