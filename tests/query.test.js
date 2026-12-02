"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { version } = require("../package.json");
const {
  USERS,
  schemaSql,
  loginParts,
  idLoginParts,
  queryText,
  commentStart,
  colour,
  decide,
} = require("../src/js/query.js");

/** Run a query on a fresh example database; return the usernames that come back. */
function usernames(parts) {
  const database = new DatabaseSync(":memory:");
  try {
    database.exec(schemaSql());
    return database
      .prepare(queryText(parts))
      .all()
      .map((row) => row.username);
  } finally {
    database.close();
  }
}

/** Run a query on a fresh example database; return what the website then does. */
function website(parts) {
  const database = new DatabaseSync(":memory:");
  try {
    database.exec(schemaSql());
    const rows = database.prepare(queryText(parts)).all();
    return decide(
      rows.map((row) => Object.values(row)),
      null,
    ).text;
  } finally {
    database.close();
  }
}

const logIn = (username, password) => usernames(loginParts(username, password));
const logInWithId = (id, password) => usernames(idLoginParts(id, password));
const text = (pieces) => pieces.map((piece) => piece.text).join("");

test("the login query is the SQL instructions with the user input copied in", () => {
  assert.equal(
    queryText(loginParts("alice", "happy111")),
    "SELECT * FROM users WHERE username = 'alice' AND password = 'happy111';",
  );
});

test("the login query with a user id has no quotes around the id", () => {
  assert.equal(
    queryText(idLoginParts("2", "happy111")),
    "SELECT * FROM users WHERE id = 2 AND password = 'happy111';",
  );
});

test("the example database holds the three users, each with a number id", () => {
  const database = new DatabaseSync(":memory:");
  database.exec(schemaSql());
  const rows = database.prepare("SELECT id, username, typeof(id) AS kind FROM users").all();
  database.close();
  assert.deepEqual(
    rows.map((row) => [row.id, row.username, row.kind]),
    USERS.map((row) => [row[0], row[1], "integer"]),
  );
});

test("correct password: the row for alice is returned", () => {
  assert.deepEqual(logIn("alice", "happy111"), ["alice"]);
});

test("wrong password: no row is returned", () => {
  assert.deepEqual(logIn("alice", "happy222"), []);
});

test("Example 1: the comment removes the password test", () => {
  assert.deepEqual(logIn("alice' --", "anything"), ["alice"]);
});

test("Example 3: OR '1'='1' returns every row", () => {
  assert.deepEqual(logIn("alice", "happy222' OR '1'='1"), ["admin", "alice", "bob"]);
});

test("a single quote in the input causes a database error", () => {
  assert.throws(() => logIn("O'Brien", "anything"), /syntax error/);
});

test("a user id with its password: the row for that user is returned", () => {
  assert.deepEqual(logInWithId("2", "happy111"), ["alice"]);
  assert.deepEqual(logInWithId("2", "happy222"), []);
  assert.deepEqual(logInWithId("9", "happy111"), []);
});

test("Example 2: two dashes after the user id remove the password test, with no quote in the input", () => {
  assert.deepEqual(logInWithId("2 --", "anything"), ["alice"]);
});

test("two dashes start a comment only outside a quoted text", () => {
  assert.equal(commentStart("SELECT 1 -- rest"), 9);
  assert.equal(commentStart("SELECT 'a -- b'"), -1);
  assert.equal(commentStart("SELECT 1 - 2"), -1);
});

test("Example 1 on the page: the ignored part is marked and left out of what the database reads", () => {
  const { shown, read } = colour(loginParts("alice' --", "anything"));
  assert.equal(text(shown), "SELECT * FROM users WHERE username = 'alice' --' AND password = 'anything';");
  assert.equal(text(shown.filter((piece) => piece.kind === "ignored")), "--' AND password = 'anything';");
  assert.equal(text(read), "SELECT * FROM users WHERE username = 'alice'");
  assert.equal(text(shown.filter((piece) => piece.kind === "input")), "alice' ");
});

test("without a comment nothing is ignored", () => {
  const { shown, read } = colour(loginParts("alice", "happy222' OR '1'='1"));
  assert.equal(read, null);
  assert.equal(text(shown.filter((piece) => piece.kind === "input")), "alicehappy222' OR '1'='1");
});

test("Example 2 on the page: the ignored part is marked and left out of what the database reads", () => {
  const { shown, read } = colour(idLoginParts("2 --", "anything"));
  assert.equal(text(shown), "SELECT * FROM users WHERE id = 2 -- AND password = 'anything';");
  assert.equal(text(shown.filter((piece) => piece.kind === "ignored")), "-- AND password = 'anything';");
  assert.equal(text(read), "SELECT * FROM users WHERE id = 2");
});

test("the page loads its own style and scripts with the version of this release", () => {
  const page = fs.readFileSync(path.join(__dirname, "../src/index.html"), "utf8");
  const local = [...page.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(
    local,
    ["css/style.css", "js/query.js", "js/app.js"].map((file) => file + "?v=" + version),
  );
});

test("the website lets the user in as the first row returned", () => {
  assert.equal(website(loginParts("alice", "happy111")), "Login allowed, as alice");
  assert.equal(website(loginParts("alice", "happy222")), "Login denied");
  assert.equal(website(loginParts("alice' --", "anything")), "Login allowed, as alice");
  assert.equal(website(loginParts("alice", "happy222' OR '1'='1")), "Login allowed, as admin");
});

test("the login page with a user id lets the user in as the row returned", () => {
  assert.equal(website(idLoginParts("2", "happy111")), "Login allowed, as alice");
  assert.equal(website(idLoginParts("2", "happy222")), "Login denied");
  assert.equal(website(idLoginParts("2 --", "anything")), "Login allowed, as alice");
});

test("a database error is shown by the website", () => {
  assert.deepEqual(decide([], 'near "Brien": syntax error'), {
    outcome: "error",
    text: "Shows the database error",
    username: null,
  });
});
