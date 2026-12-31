# Testing notes

These checks were run against the `companies.csv` file included in this project.

## Automated checks

Command:

```bash
node test.js
```

Result: **all assertions passed**. The test checks all 600 records for exact CIN lookup, registered-name lookup, common `Pvt Ltd`/spacing variations and former-name lookup. It also checks a dropped-letter typo in the first word for every record: **0 misses out of 600**.

Additional checks cover blank and whitespace-only input, no-result input, punctuation/special-character input, long input, combined filters, CSV quoting and CSV round-tripping.

## Demo searches checked

| Query | Observed result |
|---|---|
| `manthanlogistics` | 7 records |
| `manthn logistcs` | 7 records |
| `Manthan Logistics` | 7 records |
| `Everline Foods` | 1 former-name match; result metadata is `previous name` |
| `U63241` | 1 partial CIN match |
| `U63241UP2023PTC100000` | 1 exact CIN match |
| `U63241UP2023PTC10000O` | 1 one-character CIN typo match |
| `qwxz-company-not-found` | 0 records |
| Karnataka + Active | 35 records |

The app renders the text `Matched previous name:` when the search result's match source is `previous name`.

## Search implementation regression check

A representative set of 170 queries (including normal names, former names and deliberately misspelled queries) was run through both the original and optimized search implementations. The ordered result identifiers, scores and match-source labels were identical for all 170 queries.

## Not tested in this environment

- A real phone or tablet.
- Safari or Firefox.
- Screen-reader behaviour.
- The live GitHub Pages deployment.

Please verify these manually after deploying. Do not describe these environments as tested until you have checked them yourself.
