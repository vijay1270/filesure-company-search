# Search implementation: quick notes for the demo

This is a set of technical reminders, not a video script. Be ready to explain the code in your own words.

## What happens to a query

`search()` trims the input, applies the active state/status filters, and decides whether the query looks like a CIN or a company name. A CIN query is checked against `company_number`. A name query is normalised and compared with both the registered name (`n`) and former name (`o`). Each record keeps its own CIN, so two companies with the same name remain separate results.

## What `scoreName()` does

`scoreName()` returns a number that represents how closely the query matches one prepared company name. It checks stronger, cheaper matches first:

- `95`: exact full legal name.
- `92`: same core name after ignoring `Private` and `Limited`.
- `85`: query is the beginning of the core name.
- `78`: each typed word starts one of the company's core words.
- `70`: the joined query occurs inside the joined company name.
- `65` minus five per edit: every query word has a close fuzzy match.
- `55` minus five per edit: a joined-up query is close to the start of the joined company name.

A former-name score is reduced by three points. `search()` records whether the match came from the current or former name, and the page displays the `Matched previous name` label for the latter.

## Why there is a bounded edit-distance function

The app only allows a small number of spelling errors. It does not need the exact distance between two very different words. `distanceWithin()` stops once a comparison cannot fit the typo allowance. The transposition rule treats swapping adjacent letters as one edit. This reduces work during live typing and during the automated test that searches all 600 records.

## Automated test coverage

The Node.js test suite checks the supplied dataset and representative search scenarios, including exact CIN lookup, registered-name lookup, former-name lookup, common legal-suffix variations, typo handling, filters and CSV output. See [TESTING.md](TESTING.md) for the command and the recorded results.
