# Filesure — Company Search

A lightweight company-search app built around the supplied set of 600 fictional Indian company records. Search by current registered name, former name or company identification number (CIN); narrow the results by state and company status; inspect company details; and export matching records to CSV.

The dataset is fictional and is only used for this exercise. It is not an official MCA record source.

## Run locally

Use a local web server because the page fetches `companies.csv` and browsers normally block that request when `index.html` is opened directly from disk.

```bash
python -m http.server 8000
```

Then open <http://localhost:8000> in a browser. To run the automated checks, use Node.js:

```bash
node test.js
```

## What's in the project

- `index.html` and `style.css` – page structure and responsive styling.
- `app.js` – browser interaction, result rendering, detail panel, filters and download action.
- `search.js` – CSV parsing, name/CIN matching, ranking and CSV generation. The search functions are kept separate from the DOM so they can be tested with Node.js.
- `companies.csv` – the supplied 600-row dataset.
- `test.js` – dataset-wide checks and the main search scenarios.
- `INTERVIEW_NOTES.md` – technical notes for explaining the search implementation.
- `TESTING.md` – automated test coverage and representative search results.
- `ai-chats/` – references to the project development conversations.

## Project discussion links

The following conversations provide additional context about the project and its development:

- [Claude conversation](https://claude.ai/share/817d5624-e1f0-49aa-8f46-45e981df4ef6)
- [ChatGPT conversation](https://chatgpt.com/share/6b368093-56c4-83ee-a890-3a619886f4d2)

## Dataset notes

The file has 600 records and 600 unique CINs. There are 424 distinct registered company names; 132 of those name values occur in more than one record, accounting for 176 additional records with a repeated name. There are 90 non-empty former names and 510 blank former-name values. The other fields in the supplied rows are populated.

The ten states are Delhi, Gujarat, Karnataka, Kerala, Maharashtra, Rajasthan, Tamil Nadu, Telangana, Uttar Pradesh and West Bengal. The four statuses are Active, Amalgamated, Strike Off and Under Liquidation.

CIN is used as the unique record identifier. Records with the same registered name are kept separate.

## How search works

1. The input is trimmed and capped at 100 characters. Names are lowercased, punctuation is normalised, `&` is treated as `and`, and common suffixes such as `Pvt` and `Ltd` are expanded.
2. The name normaliser keeps both the full legal name and a comparison form with `Private` and `Limited` removed. This lets people search either with or without the common legal suffixes.
3. CIN-like queries are checked against company numbers. Exact CIN is scored 100, a partial contained CIN 90, and a near-complete CIN with one character error 80.
4. Company-name matches are ranked in tiers: exact full name (95), name without legal suffixes (92), prefix (85), word-prefix match (78), contained text (70), fuzzy word match (65 minus 5 per edit), and fuzzy joined-up match (55 minus 5 per edit).
5. Former-name matches are scored three points below the equivalent current-name match. The result UI labels a result as `Matched previous name` when the former name is the reason it matched.
6. If a strong match (score 67 or higher) exists, weaker typo guesses are hidden. This reduces unrelated suggestions when a direct result is available.
7. The typo allowance is conservative: no typo correction for words shorter than four letters, one edit for words of four to seven letters, and two edits for words of eight or more letters.

`distanceWithin()` is a bounded edit-distance implementation. The search only needs to know whether a candidate is within the small typo allowance, so it can stop early instead of calculating a full edit-distance matrix for every distant word. This keeps repeated searches responsive and makes the automated dataset-wide test complete quickly.

## Search behavior

- Initials-only inputs (for example, `ML` for Manthan Logistics) are not treated as company abbreviations. Search with a distinctive part of the registered or former name.
- Typo correction is intentionally conservative for short words to reduce unrelated suggestions.
- When a strong direct match is available, weaker fuzzy suggestions are deprioritised.

## CSV export

The export button downloads every record in the current result set, including records beyond the 25 results initially shown. It respects the active search, state and status filters. The CSV writer escapes commas, quotes and line breaks, includes a UTF-8 BOM for spreadsheet compatibility, and prefixes formula-like cell values to reduce spreadsheet formula-injection risk.

## Deploy on GitHub Pages

1. Create a **public** GitHub repository.
2. Upload the contents of this folder to the repository root. `index.html` must be at the root, not inside another nested directory.
3. Open **Settings → Pages**.
4. Under build and deployment, choose **Deploy from a branch**, select `main` and `/(root)`, then save.
5. Open the published URL after the GitHub Pages deployment is complete.
 
No backend, account or API key is required.
