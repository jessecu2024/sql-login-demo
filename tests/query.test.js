"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { USERS, schemaSql, buildParts, queryText, commentStart, colour } = require("../src/js/query.js");

/** Run the login query for this input on a fresh example database; return the usernames that come back. */
function logIn(username, password) {
  const database = new DatabaseSync(":memory:");
  try {
    database.exec(schemaSql());
    const rows = database.prepare(queryText(buildParts(username, password))).all();
    return rows.map((row) => row.username);
  } finally {
    database.close();
  }
}

const text = (pieces) => pieces.map((piece) => piece.text).join("");

test("the query is the SQL instructions with the user input copied in", () => {
  assert.equal(
    queryText(buildParts("alice", "secret123")),
    "SELECT * FROM users WHERE username = 'alice' AND password = 'secret123';",
  );
});

test("the example database holds the three users", () => {
  const database = new DatabaseSync(":memory:");
  database.exec(schemaSql());
  const rows = database.prepare("SELECT username FROM users").all();
  database.close();
  assert.deepEqual(
    rows.map((row) => row.username),
    USERS.map((row) => row[0]),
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

test("two dashes start a comment only outside a quoted text", () => {
  assert.equal(commentStart("SELECT 1 -- rest"), 9);
  assert.equal(commentStart("SELECT 'a -- b'"), -1);
  assert.equal(commentStart("SELECT 1 - 2"), -1);
});

test("Example 1 on the page: the ignored part is marked and left out of what the database reads", () => {
  const { shown, read } = colour(buildParts("alice' --", "anything"));
  assert.equal(text(shown), "SELECT * FROM users WHERE username = 'alice' --' AND password = 'anything';");
  assert.equal(text(shown.filter((piece) => piece.kind === "ignored")), "--' AND password = 'anything';");
  assert.equal(text(read), "SELECT * FROM users WHERE username = 'alice'");
  assert.equal(text(shown.filter((piece) => piece.kind === "input")), "alice' ");
});

test("without a comment nothing is ignored", () => {
  const { shown, read } = colour(buildParts("alice", "secret321' OR '1'='1"));
  assert.equal(read, null);
  assert.equal(text(shown.filter((piece) => piece.kind === "input")), "alicesecret321' OR '1'='1");
});
