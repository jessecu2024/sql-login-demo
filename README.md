# SQL Login Demo

A small teaching page for a first class on SQL injection.

**Open it: https://jessecu2024.github.io/sql-login-demo/**

The page has two parts, side by side.

| Part         | What it shows                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------- |
| **Website**  | What the user sees: log in, or find a user. No SQL and no table of the database.                |
| **Database** | The SQL query the website sends, the rows the database returns, and what the website then does. |

Use the website on the left, then read the database part on the right.

The query runs on a real SQLite database inside the browser. Every visitor has their own copy, nothing is
sent anywhere, and a reload restores it. All data is fictional.

Colours in the database part: SQL instructions are blue, user input is orange, and the part the database
ignores is grey.

## Inputs to try

| Website page | Input                            | The website    | Returned by the database        |
| ------------ | -------------------------------- | -------------- | ------------------------------- |
| Log in       | `alice` / `secret123`            | Welcome, alice | the row for alice               |
| Log in       | `alice` / `secret321`            | Login denied   | no matching row                 |
| Log in       | `alice' --` / `anything`         | Welcome, alice | the row for alice               |
| Log in       | `alice` / `secret321' OR '1'='1` | Welcome, admin | every row                       |
| Log in       | `O'Brien` / `anything`           | Database error | database error                  |
| Find a user  | `2`                              | 1 user found   | the row for alice               |
| Find a user  | `2 OR 1=1`                       | 3 users found  | every row, with no quote at all |

The website lets the user in as the first row returned, so Example 2 opens the account of admin.

Only on this example website. Being able to do it does not mean we are allowed to.

## Development

```
npm ci
npm run lint
npm test
```

- `src/` is the page. `src/js/query.js` builds and colours the queries and decides what the website does,
  `src/js/app.js` drives the page.
- `tests/` runs the same query code against SQLite in Node.
- `docs/` has the notes for using the page in class.

Branches: `main` is the published page (pull requests only), `develop` collects changes, work happens on
`feature/*` and `fix/*`. Commits follow Conventional Commits. A push to `main` publishes `src/` to GitHub
Pages.

## License

MIT
