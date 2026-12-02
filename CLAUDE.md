# SQL Login Demo

A static teaching page (no build step) published from `src/` to GitHub Pages:
https://jessecu2024.github.io/sql-login-demo/

## Layout

- `src/index.html`, `src/css/style.css`: the page, in two parts. Website: what the user sees, like a real
  website (no SQL, no table of the database). Database: the SQL query sent, the rows returned, what the
  website then does. One light look that matches the teaching slides.
- `src/js/query.js`: pure code that builds and colours the two login queries (with a username, with a user id). Runs in the browser and in Node.
- `src/js/app.js`: the page behaviour. SQLite comes from sql.js (asm build) on cdnjs.
- `tests/query.test.js`: runs the query code against `node:sqlite`.

## Commands

- `npm run lint` (ESLint + Prettier check), `npm run format`, `npm test`

## Rules

- After any change under `src/`, raise `version` in `package.json` and the three `?v=` numbers in
  `src/index.html` to the same value. Browsers keep the old files for ten minutes; the number makes a new page
  load its own script and style. A test checks that the numbers match.

- Wording follows the slides: "user input" (noun) and "input" (verb), "SQL instructions", "SQL grammar",
  "the database reads". No "type", "enter", "syntax" or "vulnerability".
- Colours follow the slides: SQL `#1565c0`, user input `#c55a11`, ignored part `#9299a1`,
  titles `#193c64`. No tint behind user input.
- All data is fictional. No names or contact details of real people in this repository.
- `main` is the published page: change it through pull requests from `develop`.
