# Design log

## 2026-12-07 — v1: one-line instruction
**Context change:** Start with “Check these references for APA 7.”
**Reason:** Establish a minimal baseline.
**Before:** No repeatable test cases; behaviour depended heavily on wording.
**After:** The prompt could identify obvious formatting gaps, but gave inconsistent output and sometimes supplied plausible-looking DOIs that were not in the input.
**Failure:** No source-type guide, uncertainty handling, or explicit prohibition on invented metadata.

## 2026-12-07 — v2: CRAFT and knowledge file
**Context change:** Organise instructions as Context, Role, Action, Format and Tone, and add `apa7-knowledge.md` with source-type guidance and examples.
**Reason:** Separate task behaviour from reference facts and make output more consistent.
**Before:** The prompt hallucinated details and mixed commentary with corrections.
**After:** Test cases 1 and 2 become more predictable; known conventions are easier to retrieve from the knowledge file.
**Failure:** Case 3 exposed topic drift: the assistant might comply with an unrelated essay-writing request. Case 4 showed it guessed an edition or source type.

## 2026-12-07 — v3: guardrails and format lock
**Context change:** Add no-fabrication, scope refusal, one-question clarification, and fixed annotated-list/summary/reminder output rules.
**Reason:** Reduce false confidence and give reviewers a stable output to assess.
**Before:** Off-topic requests could be answered, and uncertain details were sometimes silently normalised.
**After:** Cases 2–5 now have explicit expected behaviours; annotations preserve the user's original wording and separate missing elements from checks.
**Failure/limit:** The browser checker remains heuristic. It can miss unusual author forms, punctuation, and references wrapped across lines. It cannot verify that a DOI or source is genuine.

## 2026-12-07 — v4: evaluation and local baseline
**Context change:** Add five prompt test cases and a local deterministic web checker with sample input.
**Reason:** Make the demo reproducible without a model key or network connection.
**Before:** Prompt-only checks were difficult to compare and did not demonstrate privacy.
**After:** The local app provides visible tags, citation matching, copy/download and DOCX text extraction. Automated fixtures catch common regressions.
**Failure/limit:** Browser compression support varies; DOCX support is deliberately limited to ordinary stored/deflated Word documents.

## 2026-12-07 — v5: review fixes (default edition, DOI rule, checker accuracy)
**Context change:** The prompt now assumes APA 7 and asks a clarifying question only when an entry's source type cannot be inferred or another edition is requested. The knowledge file and the web app now agree on DOIs: a journal article without one gets `[MISSING: DOI]` with a note to confirm whether one was assigned. Test cases 1, 4 and 5 were rewritten to match.
**Reason:** Peer review found that the v3 rule ("ask when the edition is unstated") meant cases 1 and 5 always produced a question instead of the expected annotations, and that the knowledge file and the app disagreed about DOIs.
**Before:** In the web app, group authors were merged into the entry above, a missing year made the title look missing, a volume without an issue was reported as a missing volume, article numbers were not accepted, reports were never classified, `doi:` produced duplicate tags, `(Nguyen & Patel, 2022)` citations were ignored, and the Load sample button used a shorter essay than the sample files.
**After:** All of these have regression tests. Five correct fixtures, a real-style reference list and the correct variants give zero `[MISSING]` tags; thirteen broken fixtures each trigger their rule; the sample button, `.txt` and `.docx` samples are identical.
**Failure/limit:** Source-type detection is still heuristic. A book chapter without "In ... (Ed.)" is read as a book, and a webpage with no URL and no date detail is read as a book.
