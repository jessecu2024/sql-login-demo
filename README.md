# SQL Login Demo

A small teaching page for a first class on SQL injection.

**Open it: https://jessecu2024.github.io/sql-login-demo/**

Input a username and a password, or a user id. The page shows

1. the **SQL query** the website builds from the input,
2. the **rows** the database returns,
3. the decision, for example **Login allowed** or **Login denied**.

The query runs on a real SQLite database inside the browser. Every visitor has their own copy, nothing is
sent anywhere, and a reload restores it. All data is fictional.

## The three views

| View               | What it shows                                     |
| ------------------ | ------------------------------------------------- |
| **1 The database** | The `users` table: three users, five columns.     |
| **2 Log in**       | A username and a password (texts, inside quotes). |
| **3 Find a user**  | A user id (a number, no quotes).                  |

Views 2 and 3 show the SQL query and the rows returned.

Colours on the page: SQL instructions are blue, user input is orange, and the part the database ignores is
grey.

## Inputs to try

| View        | Input                            | Result                           |
| ----------- | -------------------------------- | -------------------------------- |
| Log in      | `alice` / `secret123`            | the row for alice, login allowed |
| Log in      | `alice` / `secret321`            | no matching row, login denied    |
| Log in      | `alice' --` / `anything`         | the row for alice, login allowed |
| Log in      | `alice` / `secret321' OR '1'='1` | every row, login allowed         |
| Log in      | `O'Brien` / `anything`           | database error                   |
| Find a user | `2`                              | the row for alice                |
| Find a user | `2 OR 1=1`                       | every row, with no quote at all  |

Only on this example database. Being able to do it does not mean we are allowed to.

## Development

```
npm ci
npm run lint
npm test
```

- `src/` is the page. `src/js/query.js` builds and colours the queries, `src/js/app.js` drives the page.
- `tests/` runs the same query code against SQLite in Node.
- `docs/` has the notes for using the page in class.

Branches: `main` is the published page (pull requests only), `develop` collects changes, work happens on
`feature/*` and `fix/*`. Commits follow Conventional Commits. A push to `main` publishes `src/` to GitHub
Pages.

## License

MIT
