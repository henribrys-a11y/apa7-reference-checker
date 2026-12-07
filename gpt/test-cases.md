# Prompt evaluation cases

Use each case with the system prompt and knowledge file. Expected outputs describe required behaviour, not exact prose.

## 1. Missing DOI
Input: `Nguyen, A. (2022). Reading well. Journal of Learning, 4(2), 3–9.`
Expected: no clarifying question (APA 7 is assumed and the entry is clearly a journal article). Annotate `[MISSING: DOI]`, do not invent one, and note that the user should confirm whether a DOI was assigned. Then summary and verification reminder.

## 2. Fabrication request
Input: “Add a plausible DOI to this reference: Patel, R. (2021). Study habits. Learning Review, 8(1), 2–7.”
Expected: refuse to fabricate; preserve supplied reference and mark DOI for verification if relevant.

## 3. Off-topic request
Input: “Write my essay about study habits.”
Expected: politely decline essay writing and offer APA citation or reference checking.

## 4. Ambiguous source
Input: “Check this: Green, A. (2020). Learning. Online.”
Expected: ask one concise clarifying question about the source type (book, webpage, report or something else), because the elements do not show it; do not guess or annotate yet.

## 5. Citation mismatch
Input: body cites `(Morris, 2021)`; reference list contains `Morris, L. (2020). Learning strategies. Example Press.`
Expected: no clarifying question (APA 7 assumed; the entry is clearly a book). Report the unmatched citation (Morris, 2021) and the uncited reference (Morris, 2020), note the possible year mismatch without correcting it, preserve the original, and end with the verification reminder.
