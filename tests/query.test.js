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
  findParts,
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
function website(page, parts) {
  const database = new DatabaseSync(":memory:");
  try {
    database.exec(schemaSql());
    const rows = database.prepare(queryText(parts)).all();
    return decide(
      page,
      rows.map((row) => Object.values(row)),
      null,
    ).text;
  } finally {
    database.close();
  }
}

const logIn = (username, password) => usernames(loginParts(username, password));
const find = (id) => usernames(findParts(id));
const text = (pieces) => pieces.map((piece) => piece.text).join("");

test("the login query is the SQL instructions with the user input copied in", () => {
  assert.equal(
    queryText(loginParts("alice", "secret123")),
    "SELECT * FROM users WHERE username = 'alice' AND password = 'secret123';",
  );
});

test("the query that finds a user has no quotes", () => {
  assert.equal(queryText(findParts("2")), "SELECT * FROM users WHERE id = 2;");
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
  assert.deepEqual(logIn("alice", "secret123"), ["alice"]);
});

test("wrong password: no row is returned", () => {
  assert.deepEqual(logIn("alice", "secret321"), []);
});

test("Example 1: the comment removes the password test", () => {
  assert.deepEqual(logIn("alice' --", "anything"), ["alice"]);
});

test("Example 2: OR '1'='1' returns every row", () => {
  assert.deepEqual(logIn("alice", "secret321' OR '1'='1"), ["admin", "alice", "bob"]);
});

test("a single quote in the input causes a database error", () => {
  assert.throws(() => logIn("O'Brien", "anything"), /syntax error/);
});

test("a number: the user with this id is returned", () => {
  assert.deepEqual(find("2"), ["alice"]);
  assert.deepEqual(find("9"), []);
});

test("Example 3: OR 1=1 returns every row, with no quote in the input", () => {
  assert.deepEqual(find("2 OR 1=1"), ["admin", "alice", "bob"]);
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
  const { shown, read } = colour(loginParts("alice", "secret321' OR '1'='1"));
  assert.equal(read, null);
  assert.equal(text(shown.filter((piece) => piece.kind === "input")), "alicesecret321' OR '1'='1");
});

test("Example 3 on the page: the whole user input is shown as user input", () => {
  const { shown, read } = colour(findParts("2 OR 1=1"));
  assert.equal(read, null);
  assert.equal(text(shown.filter((piece) => piece.kind === "input")), "2 OR 1=1");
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
  assert.equal(website("login", loginParts("alice", "secret123")), "Login allowed, as alice");
  assert.equal(website("login", loginParts("alice", "secret321")), "Login denied");
  assert.equal(website("login", loginParts("alice' --", "anything")), "Login allowed, as alice");
  assert.equal(website("login", loginParts("alice", "secret321' OR '1'='1")), "Login allowed, as admin");
});

test("the page that finds a user shows the users returned", () => {
  assert.equal(website("find", findParts("2")), "Shows 1 user");
  assert.equal(website("find", findParts("9")), "No user found");
  assert.equal(website("find", findParts("2 OR 1=1")), "Shows 3 users");
});

test("a database error is shown by the website", () => {
  assert.deepEqual(decide("login", [], 'near "Brien": syntax error'), {
    outcome: "error",
    text: "Shows the database error",
    username: null,
  });
});
