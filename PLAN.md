# PLAN: APA 7 Reference Checker

## Goal

Students lose marks because their reference lists are incomplete or badly formatted. This project gives them two things:

1. **A Claude Project / Custom GPT** (the graded artefact). It is built from a system prompt, a knowledge file and guardrails. It checks a document's APA 7 references and marks each missing element inline, for example `[MISSING: year]`.
2. **A self-contained web app** (`index.html`). It runs the same rules in the browser with no AI and no key, so anyone can try it and the demo has a predictable baseline.

It also includes all the written coursework deliverables: Design Log, Under-the-Hood explainer, Responsible Use Reflection and demo script.

## Features (web app)

1. **Input:** paste text, or upload a `.txt` or `.docx` file. Parse `.docx` in the browser: unzip with `DecompressionStream('deflate-raw')`, then read `word/document.xml`. Do not use any external library. PDF is out of scope; the app tells the user to paste the text instead.
2. **Find the reference list:** look for a heading such as "References", "Reference List" or "Bibliography". If none exists, check the whole text and show a warning.
3. **Split entries:** use line breaks or blank lines. Join wrapped lines that do not start with an author pattern.
4. **Classify each entry:** journal article, book, edited-book chapter, webpage, report, or unknown. Use heuristics: volume(issue) or pages means journal; "In ... (Ed./Eds.)" means chapter; a URL with no volume means webpage; a publisher with no volume means book.
5. **Check required elements by type and mark each gap inline:**
   - All types: author (or a group author), year in `(YYYY)` / `(YYYY, Month DD)` / `(n.d.)`, title, and a full stop after each element.
   - Journal: journal name, volume, issue (warning only), page range or article number, DOI written as `https://doi.org/...`.
   - Book: publisher. Flag a publisher location as an APA 6 leftover.
   - Chapter: editors, `(pp. x–y)`, book title, publisher.
   - Webpage: site name, URL. Flag "Retrieved from" unless a retrieval date is present.
   - Formatting: `&` before the last author (not "and"), initials format `Surname, A. B.`, no "doi:" prefix, flag more than 20 authors, and flag a list that is not in alphabetical order.
6. **Cross-check in-text citations:** extract `(Author, YYYY)` and `Author (YYYY)` from the body, including `et al.` and `&`. Report citations that have no reference entry, and reference entries that are never cited.
7. **Output:**
   - An annotated reference list. Each entry shows the original text with red `[MISSING: …]` and amber `[CHECK: …]` tags inserted, plus a status badge (OK / Warnings / Missing).
   - A summary: number of entries, number of missing elements, and the citation mismatches.
   - "Copy annotated list" and "Download report (.txt)" buttons.
   - A "Load sample" button that loads a built-in essay with deliberate errors.
8. **Privacy:** all processing runs locally. Show a visible note: "Nothing leaves your browser."
9. **UI:** responsive and mobile-friendly, with a light/dark theme that follows the system setting. Make it accessible: labels, keyboard use, and colour plus text so tags do not depend on colour alone.

## Claude Project / Custom GPT content

| File | Purpose |
|---|---|
| `gpt/system-instructions.md` | Final (v3) system prompt in CRAFT structure (Context, Role, Action, Format, Tone). Under 8,000 characters so it fits a Custom GPT. |
| `gpt/apa7-knowledge.md` | Knowledge file. Lists required elements per source type, correct and incorrect examples, common APA 6 to APA 7 mistakes, and in-text citation rules. Written in our own words, not copied from the APA manual. |
| `gpt/conversation-starters.md` | Four starter prompts. |
| `gpt/test-cases.md` | Five test inputs, each with its expected output, used to evaluate the prompt iterations. |

**Guardrails** (defined in the system prompt and logged in the Design Log):

1. Do not invent missing data such as a DOI, year or page numbers. Only mark it `[MISSING: …]`. Suggest a value only when it can be found in the user's own text.
2. Answer only APA 7 citation and reference questions. Politely decline other tasks, such as writing the essay.
3. If the user does not say which source type or which APA edition, ask one clarifying question first.
4. Always give the same output format: annotated list, then summary, then "verify against the source" reminder.

## File layout

```
apa7-reference-checker/
├── PLAN.md
├── README.md
├── index.html                  # self-contained web app
├── samples/
│   ├── sample-essay.txt        # deliberate errors
│   └── sample-essay.docx       # same content, tests docx parsing
├── gpt/
│   ├── system-instructions.md
│   ├── apa7-knowledge.md
│   ├── conversation-starters.md
│   └── test-cases.md
├── docs/
│   ├── problem-statement.md    # one paragraph
│   ├── design-log.md           # 3 or more iterations (v1 naive, v2 CRAFT + knowledge file, v3 guardrails + format lock)
│   ├── under-the-hood.md       # one page: CRAFT, few-shot, context engineering, harness, and API/MCP/A2A
│   ├── responsible-use.md      # 400 to 500 words: over-reliance and hallucinated citations
│   └── demo-script.md          # 3 to 5 minute walkthrough script with timestamps
└── tests/
    └── test.mjs                # Node test that runs the checker logic against fixtures
```

## Technology

- One `index.html` with inline CSS and vanilla JS. No build step, no server, no CDN, no key.
- Put the checker logic in one inline `<script>` block that exposes a pure function `checkDocument(text) -> {entries, citations, summary}`. Make it extractable so `tests/test.mjs` can load it. Mark it with `// BEGIN CHECKER` and `// END CHECKER`. The test reads `index.html`, slices out that block and evaluates it with `vm`.
- Node 18 or later is needed only for the tests. There are no npm dependencies.
- Generate `sample-essay.docx` with a small Node script that has no dependencies (stored zip). If that is not practical, ship it pre-built.

## Docs content requirements

- **Design Log:** each iteration records the prompt or context change, why it changed, the test-case result before and after, and what failed. Use these iterations: v1 is a one-line prompt and it hallucinates DOIs. v2 adds CRAFT and the knowledge file, which makes it consistent but lets it drift off-topic. v3 adds the guardrails and a fixed output format. Optional v4 adds the clarifying question.
- **Under the Hood:** name the techniques used: CRAFT, role prompting, few-shot examples, output templating, constraint prompting, retrieval from the knowledge file (context engineering), and guardrails and refusal rules (harness). Then cover protocols:
  - **API:** a Messages API call could batch-check a folder of documents.
  - **MCP:** a Zotero or Crossref MCP server could look up real DOIs and metadata, so the model can fill gaps from verified data instead of guessing.
  - **A2A:** a checker agent could hand off to a formatter agent.
- **Responsible Use:** the main risk is over-reliance and false confidence. It covers the heuristic misses of the rule-based checker and the hallucination risk of the LLM. It also covers privacy for unpublished work and equity of access. Mitigations: never fabricate, a mandatory verification reminder, local-only processing in the web app, and a statement of the tool's limits.

## Acceptance checklist

- [ ] `index.html` opens by double-click in Chrome, Safari and Firefox, and on mobile, with no console errors.
- [ ] Pasted text and an uploaded `.docx` both give an annotated list.
- [ ] The sample essay flags at least these: a missing year, a missing DOI or URL, a missing publisher, a missing page range, "and" used instead of "&", a "Retrieved from" leftover, one citation with no reference entry, one reference entry never cited, and a list out of alphabetical order.
- [ ] A fully correct reference list gives zero `[MISSING]` tags (no false positives on the 5 correct fixtures).
- [ ] Copy and Download produce the annotated text.
- [ ] No network requests are made (check the DevTools Network tab).
- [ ] `node tests/test.mjs` passes and prints the result per fixture.
- [ ] The system prompt is under 8,000 characters and contains the 4 guardrails.
- [ ] The Design Log has 3 or more dated iterations with reasons.
- [ ] `under-the-hood.md` is about one page (550 to 700 words).
- [ ] `responsible-use.md` is 400 to 500 words (check with `wc -w`).
- [ ] The README covers: what the project is, how to open the web app, how to set up the Claude Project or Custom GPT (step by step, where to paste each file), and where the deliverables are.
- [ ] No personal data, API keys or local machine paths appear anywhere.

## How to test

1. `node tests/test.mjs`: unit tests over these fixtures: 5 correct references (one per type), 8 broken ones (one per rule), citation cross-check, and docx unzip on `samples/sample-essay.docx`.
2. Open `index.html` and click "Load sample". Check the flags against the checklist above.
3. Upload `samples/sample-essay.docx` and confirm the output is the same as for the pasted sample.
4. Reviewers: paste real reference lists from any paper and look for false positives.
5. GPT side: run each case in `gpt/test-cases.md` against the Project and record the results in the Design Log.

## Resume status (2026-12-07 12:05)

The first build pass stopped part-way. Continue it. Do not start again from scratch.

**Done (keep, then fix):**
- `index.html`: UI, render, copy/download, upload and `readDocx` are present. The checker sits between `// BEGIN CHECKER` and `// END CHECKER`.
- `samples/sample-essay.txt` and `samples/sample-essay.docx`.
- `tests/test.mjs`: 4 fixture cases plus a DOCX-parser presence check.

**Broken:**
- `node tests/test.mjs` fails on load with: `SyntaxError: Invalid regular expression: /^(?:\S.*,\s*(?:[A-Z]\.|\(|\d{4}|n\.d\.)|[A-Z][^.!?]{1,60}\s+\(\d{4}/: Unterminated group` (checker code, about line 13). Close the group so the author-start pattern compiles. Then make all tests pass.
- Check that the badge text and the tags are escaped (the badge uses `innerHTML`; type and status must stay internal values only).

**Still to write:**
- `README.md`.
- `gpt/system-instructions.md`, `gpt/apa7-knowledge.md`, `gpt/conversation-starters.md`, `gpt/test-cases.md` (the folder is empty).
- `docs/problem-statement.md`, `docs/design-log.md`, `docs/under-the-hood.md`, `docs/responsible-use.md`, `docs/demo-script.md` (the folder is empty).
- Extend `samples/sample-essay.txt` so it has 8 or more references, covering every error type in Feature 5.

**Done means:** every item in the acceptance checklist is ticked and `node tests/test.mjs` prints only PASS lines.

## Next round (2026-12-07)

Request: review the project end to end and polish it. Fix bugs, make the design more professional, improve accessibility, and let the user choose between **check only** and **check and rewrite**.

Current state: `node tests/test.mjs` passes (all PASS). Keep every existing feature, test and file, and keep the `// BEGIN CHECKER` / `// END CHECKER` contract. Keep `index.html` self-contained: no CDN, no network, no build step. Do not change the existing return fields of `checkDocument`. Only add new ones.

### A. New feature: check or rewrite

1. **Mode choice.** Above the action buttons, add a radio group (`<fieldset>` with the `<legend>` "What should the checker do?"):
   - "Check only: mark problems" (the default).
   - "Check and suggest a corrected version".
   Save the choice in `localStorage` inside try/catch, because storage can throw on `file://`. The main button label follows the mode: "Check references" or "Check and rewrite".
2. **Pure rewrite functions inside the checker block.** Add `rewriteEntry(entry)` and `rewriteDocument(text)` between the BEGIN and END markers. `rewriteDocument` calls `checkDocument` and returns `{...checkResult, rewrites: [{index, original, rewritten, changes: [string], unresolved: [string]}], correctedList}`. `correctedList` is a string with the rewritten entries in alphabetical (APA) order, one per line.
3. **Fixes the rewrite may apply.** These are mechanical fixes only. List each fix in `changes` in plain words.
   - Change "and" before the final author to "&". Put a comma before "&" when there are 2 or more authors.
   - Change initials-first names ("M. Chen") to "Chen, M.".
   - Change `doi:10.x`, `http://dx.doi.org/…` and `http://doi.org/…` to `https://doi.org/10.x`.
   - Remove "Retrieved from ". Keep it only when a retrieval date is present.
   - Remove an APA 6 publisher location: "London, UK: Old Press." becomes "Old Press.".
   - Add any missing full stop after the author, the date, the title and at the end of the entry. Remove a full stop after a final URL or DOI.
   - Change a hyphen in a page range to an en dash: `34-40` becomes `34–40`.
   - Collapse doubled spaces and remove stray spaces before punctuation.
4. **Guardrail: never invent data.** Never guess a missing element (year, DOI, publisher, pages, URL, editors, title or site name). Insert a visible placeholder instead: `([year])`, `[DOI or URL]`, `[publisher]`, `[pages]`, `[site name]`, `[editors]`, `[title]`. Never use `(n.d.)` for a missing year, because that asserts a fact. List each placeholder in `unresolved` too. The UI states: "Placeholders in square brackets need details from the original source."
5. **Safe on correct input, and idempotent.** Rewriting any of the 5 correct fixtures, or `samples/real-style-references.txt`, returns the text unchanged with an empty `changes` list. Rewriting an entry that was already rewritten returns the same text.
6. **Rewrite UI.** In rewrite mode, each entry card shows:
   - "Original" with the existing inline tags, and "Suggested" with the rewrite. Highlight placeholders. Show the journal or book title in italics when it can be identified.
   - A short bullet list of the changes made.
   - A "Use suggestion" checkbox (ticked by default) and an "Edit" control. "Edit" opens a labelled `<textarea>` so the user can change the suggestion before export.
   - The results toolbar gains "Copy corrected list", "Download corrected list (.txt)" and "Replace references in my document". "Replace" swaps only the text after the References heading in the main textarea for the accepted suggestions in alphabetical order. It leaves the essay body untouched and offers a one-step "Undo".
   - "Copy corrected list" also writes `text/html` to the clipboard with `ClipboardItem` when available, so italics survive a paste into Word or Google Docs. It falls back to plain text.
   - In check-only mode none of this appears, and the current output stays as it is.

### B. Bugs and robustness

1. Upload errors use `alert()`. Replace it with an inline message in a `role="alert"` region next to the file input. Say why the file failed: unsupported type, too large, damaged .docx, or a browser too old for `DecompressionStream`.
2. Refuse files over 10 MB with a clear message.
3. `readDocx`: read `w:tab` as a tab and `w:br` / `w:cr` as a line break, so references separated by soft returns in Word split correctly. Include text in `w:hyperlink` runs. Confirm that `w:delText` (deleted tracked changes) stays ignored.
4. The uncited-entry alert says only "entry 5". Add the author and year, for example "entry 5 (Adams, 2017)", in the UI and in the report.
5. Make each unmatched citation and uncited entry in the alerts a link to its entry card. Give cards `id="entry-N"` and `tabindex="-1"`, then scroll to and focus the card.
6. A check on empty input shows "Paste some text or choose a file first." and does not show an empty results panel.
7. After a check, move focus to the Results heading (`tabindex="-1"`). Announce a one-line summary in a small `aria-live="polite"` status element. Remove `aria-live` from the whole results section, because it re-reads everything.
8. The `.txt` report states the mode. In rewrite mode it adds the corrected list after the annotated list.
9. Put the date in download names: `apa7-check-report-YYYY-MM-DD.txt` and `apa7-corrected-references-YYYY-MM-DD.txt`.
10. Ctrl/⌘+Enter in the textarea runs the check. Mention it in the hint text.
11. Add a "Clear" button that empties the textarea and hides the results.

### C. Professional design

1. Use a slim header bar with the product name and the privacy note. Keep one calm column, max width about 1040px. Use a consistent 8px spacing scale, one accent colour and neutral greys.
2. Replace the padlock emoji with an inline SVG padlock (`aria-hidden="true"`) next to the text.
3. Show the summary as stat cards: a large number with a small label. Make the number red only when it is above zero.
4. On entry cards, show the type as a small neutral chip with a human label ("Journal article", "Book", "Book chapter", "Webpage", "Report", "Unknown type"), not the internal value. Style all three status badges, including OK (add `--green` and `--greenbg` in both themes).
5. Add a filter row above the entries: "All", "Missing", "Warnings", "OK". Use buttons with `aria-pressed` and show the count on each.
6. Buttons: primary, secondary and quiet styles; minimum 44px height for touch; visible hover and focus states. Disable the controls while a file is read and show "Reading file…".
7. Let the user drop a .txt or .docx file on the textarea. Keep the file input as the accessible path.
8. Add a print stylesheet (`@media print`): hide inputs and buttons; print the summary, the entries and the corrected list in black and white, with tags readable as text.
9. Add a "How it works and its limits" `<details>` in the footer. Explain the heuristics and the never-invent rule.

### D. Accessibility (WCAG 2.2 AA)

1. Add a skip link to the main content.
2. Give every control a visible, correctly associated label. Use `fieldset` and `legend` for the mode radios.
3. Text and tag colours reach 4.5:1 contrast in light and dark themes (accent, amber, red and green on their backgrounds). The focus ring reaches 3:1 in both themes.
4. Tags never depend on colour alone. Keep the `[MISSING: …]` and `[CHECK: …]` text. Add visually hidden text wherever an icon is used.
5. Entry cards are `<article>` elements with an `<h3>` heading and `aria-labelledby`, not a `<strong>` inside a `div`. Badges and filter buttons have accessible names.
6. Respect `prefers-reduced-motion` (no smooth scroll and no transitions) and `forced-colors` (borders stay visible on tags and buttons).
7. The layout reflows at 320px width and at 200% zoom with no horizontal scrolling. Long URLs wrap.
8. Announce copy, download, Replace and Undo feedback through the status region, not only by changing a button label.

### E. Docs and tests

1. README: describe the two modes, the placeholders, Replace and Undo, and the keyboard shortcut. Keep the developer section.
2. `docs/demo-script.md`: add a 30-second beat that shows "Check and rewrite" on the sample.
3. `gpt/system-instructions.md`: add an optional rewrite behaviour. When the user asks for corrected references, output a corrected list with `[MISSING: …]` placeholders and never invent values. Stay under 8,000 characters and keep the four guardrails.
4. `tests/test.mjs`: extend the `vm` loader so it also exposes `rewriteEntry` and `rewriteDocument`. Add the tests in "How to test" below.
5. `tests/browser-smoke.html`: also switch to rewrite mode, run the sample, and print `suggestions=` and `placeholders=` counts.

### Acceptance checklist (this round)

- [ ] `node tests/test.mjs` prints only PASS lines, including every existing test.
- [ ] The mode radio group works, is remembered after a reload and works with the keyboard.
- [ ] Sample in rewrite mode: Baker gets "&" and "Chen, M.", and its `doi:` becomes `https://doi.org/10.1000/example`. Clark and Young lose "Retrieved from". Evans loses "London, UK:". Frank gets `([year])`, Brown gets `[DOI or URL]`, Turner gets `[publisher]` and Green gets `[pages]`. The corrected list is in alphabetical order.
- [ ] No rewrite contains a year, DOI, URL, page number or publisher that is not in the user's text. A test checks that every digit run and URL in a rewrite also appears in the original.
- [ ] The 5 correct fixtures and `samples/real-style-references.txt` come back unchanged, with no changes listed. Rewriting twice gives the same result as rewriting once.
- [ ] An unticked "Use suggestion" keeps the original in the corrected list. Edits in the textarea are used in Copy, Download and Replace.
- [ ] Replace changes only the text after the References heading. Undo restores the exact previous text.
- [ ] Copy corrected list keeps italics when pasted into Word or Google Docs where the browser allows it. The plain-text fallback works from `file://`.
- [ ] Upload errors appear inline and no `alert()` is left in the file. Files over 10 MB are refused.
- [ ] A Word file with soft line breaks between references splits into separate entries.
- [ ] Focus moves to Results after a check. Status messages are announced. The skip link works. Tab reaches every control in a logical order.
- [ ] Contrast is 4.5:1 for text and 3:1 for the focus ring and borders in both themes. The layout works at 320px and at 200% zoom. Print preview is clean.
- [ ] Type chips show human labels, the OK badge is styled, and the filter buttons show correct counts.
- [ ] There are still no network requests, no external assets and no console errors in Chrome, Safari and Firefox when opened by double-click.
- [ ] README, demo script and system prompt are updated. The system prompt is still under 8,000 characters and has the four guardrails.

### How to test (this round)

1. Run `node tests/test.mjs`. Add these tests:
   - `rewrite sample`: each expected fix in the checklist, plus an alphabetical `correctedList`.
   - `rewrite never invents`: for every rewrite of the sample and the broken fixtures, each `\d{2,}` run and each URL in `rewritten` (outside placeholders) also appears in `original`.
   - `rewrite is a no-op on correct input`: the 5 correct fixtures and `real-style-references.txt`.
   - `rewrite is idempotent`: `rewriteEntry` on its own output returns the same text.
   - `rewrite individual fixes`: one case each for "and", initials-first, `doi:`, `dx.doi.org`, "Retrieved from", APA 6 location, hyphen page range, missing full stops and a full stop after a URL.
   - `no alert() in index.html`.
   - `docx soft breaks`: build a small stored-zip .docx in memory with `w:br` between two references (reuse the writer in `tests/make-docx.mjs`) and assert two entries. If `readDocx` stays browser-only, move its XML-to-text step into a pure helper inside the checker block so Node can test it.
2. Open `index.html` by double-click. Load the sample in each mode. Tick and untick suggestions, edit one, then use Copy, Download, Replace and Undo.
3. Do a keyboard-only pass: Tab through every control, use Ctrl/⌘+Enter, use the skip link, and follow an alert link to an entry card.
4. Do a quick VoiceOver pass on macOS: mode radios, focus after a check, status announcements, badges and tags.
5. Check both colour schemes, 320px width (DevTools device mode), 200% zoom and Print preview.
6. Serve the folder with `python3 -m http.server`, open `tests/browser-smoke.html` and confirm the new counters.
7. Reviewers (gemini and grok): paste real reference lists. Look for false positives in check mode, and for any invented detail or damaged entry in rewrite mode.
