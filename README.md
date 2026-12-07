# APA 7 Reference Checker

A shareable, first-pass checker for common APA 7 reference and citation problems. It has two parts:

1. **A web app** (`index.html`): one self-contained file that runs entirely in the browser. No install, server, account, key or internet connection is needed, and nothing leaves your browser.
2. **A Claude Project / Custom GPT** (`gpt/`): a system prompt and knowledge file that make a language model do the same check, with guardrails against invented citation details.

The coursework write-ups are in `docs/`.

## Open the web app (for anyone you send it to)

1. Download or unzip the folder (or just the `index.html` file).
2. Double-click `index.html`. It opens in your default browser: Chrome, Edge, Safari or Firefox, on a computer, phone or tablet.
3. Paste your essay and reference list (or choose or drop a `.txt` or `.docx` file up to 10 MB), pick a mode, then select the main button. Press Ctrl+Enter (⌘+Enter on a Mac) in the text box as a shortcut. Select **Load sample** to see an example with deliberate errors.

### The two modes

- **Check only: mark problems** (default). Each entry is shown with red `[MISSING: …]` and amber `[CHECK: …]` tags.
- **Check and suggest a corrected version.** Each entry also shows a suggested rewrite, with the journal or book title in italics and a list of what changed. The app remembers your choice.
  - It makes mechanical fixes only: "&" before the last author, `Surname, A.` initials, DOIs written as `https://doi.org/…`, "Retrieved from" removed, APA 6 publisher locations removed, missing full stops added, en dashes in page ranges, and tidy spacing.
  - It never invents details. A missing year, DOI, URL, publisher, page range, editors, title or site name becomes a highlighted placeholder such as `([year])`, `[DOI or URL]` or `[publisher]`. Fill these in from the original source.
  - Untick **Use suggestion** to keep an entry's original text. Select **Edit** to change a suggestion yourself.
  - **Copy corrected list** keeps italics when pasted into Word or Google Docs (where the browser allows it). **Download corrected list** saves a `.txt` file.
  - **Replace references in my document** swaps only the text after the References heading for the accepted entries in alphabetical order. The essay itself is left alone. **Undo** restores the exact previous text.

On a phone, save `index.html` to your Files app (or receive it by email or AirDrop) and open it from there. PDF files are not supported; copy and paste their text instead. Reading `.docx` files needs a browser from 2023 or later.

### What it checks

- Each entry is classified as a journal article, book, edited-book chapter, webpage or report. Its required elements are checked: author, date, title, journal name, volume, issue, pages or article number, DOI, publisher, editors, chapter pages, site name and URL.
- Missing elements are marked in red as `[MISSING: …]`. Possible problems are marked in amber as `[CHECK: …]`. Examples are "and" instead of "&", `Surname, Initials` format, a `doi:` prefix, "Retrieved from", an APA 6 publisher location, more than 20 authors, and a list that is not alphabetical.
- In-text citations such as `(Nguyen & Patel, 2022)`, `Nguyen et al. (2022)` and `(Group, n.d.)` are matched against the list. The app reports citations with no reference entry and references that are never cited.
- **Copy annotated list** and **Download report (.txt)** export the results. If your browser blocks copying from a local file, open **Plain-text report** and copy the text from there.

The checks are heuristic. The app can miss errors and can flag valid but unusual references. It never verifies that a source or DOI is real. Always check the details against the original source.

## Set up the Claude Project or Custom GPT

1. **Claude:** create a new Project. **ChatGPT:** select Explore GPTs, then Create, then Configure.
2. Paste the full contents of `gpt/system-instructions.md` into **Project instructions** (Claude) or **Instructions** (GPT).
3. Upload `gpt/apa7-knowledge.md` to **Project knowledge** (Claude) or **Knowledge** (GPT).
4. For a GPT, add the four prompts in `gpt/conversation-starters.md` as **Conversation starters**.
5. Run each case in `gpt/test-cases.md` and compare the answers with the expected behaviour. Record the results in `docs/design-log.md`.

The prompt is under 8,000 characters and needs no API key. Menu names on these platforms can change.

## Files

- `index.html`: the web app.
- `samples/sample-essay.txt` and `samples/sample-essay.docx`: the essay with deliberate errors. It is the same text as the Load sample button.
- `samples/real-style-references.txt`: correctly formatted references used to check for false positives.
- `gpt/`: system instructions, knowledge file, conversation starters and test cases.
- `docs/`: problem statement, design log, under-the-hood explainer, responsible-use reflection and demo script.
- `tests/`: Node tests and helper scripts.

## For developers

Requires Node.js 18 or later. No npm install is needed. Run these commands from this folder:

```sh
node tests/test.mjs                 # all checker, sample, DOCX and document tests
node tests/show.mjs [file.txt]      # print the annotations for any text file
node tests/make-docx.mjs            # rebuild the sample .docx after editing sample-essay.txt
```

If you edit `samples/sample-essay.txt`, paste the same text into the `sample-text` block in `index.html`. The tests check that both copies match.

`tests/browser-smoke.html` runs both modes, the suggestion controls, Replace and Undo, and the DOCX reader in a real browser. Serve the folder first (`python3 -m http.server`), then open `http://localhost:8000/tests/browser-smoke.html`.

The checker, rewrite and DOCX-text functions sit between `// BEGIN CHECKER` and `// END CHECKER` in `index.html`, so the Node tests can load them without a browser.
