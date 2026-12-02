/**
 * How our example website builds its SQL queries, and how the page colours them.
 *
 * The same file runs in the browser (window.LoginQuery) and in Node (module.exports),
 * so the tests check exactly the code the page uses.
 */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.LoginQuery = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** The rows of the example database. All of it is fictional. */
  const COLUMNS = ["id", "username", "password", "email", "phone"];
  const USERS = [
    [1, "admin", "S3cure!Admin", "admin@shop.test", "0491 570 156"],
    [2, "alice", "secret123", "alice@shop.test", "0491 570 157"],
    [3, "bob", "hunter2", "bob@shop.test", "0491 570 158"],
  ];

  /** One value written as SQL: a number as it is, a text in quotes with each quote inside written twice. */
  function sqlValue(value) {
    return typeof value === "number" ? String(value) : "'" + value.replace(/'/g, "''") + "'";
  }

  /** SQL that builds the example database. */
  function schemaSql() {
    const columns = COLUMNS.map((name) => name + (name === "id" ? " INTEGER" : " TEXT"));
    const rows = USERS.map((row) => "(" + row.map(sqlValue).join(", ") + ")");
    return (
      "CREATE TABLE users (" +
      columns.join(", ") +
      ");\n" +
      "INSERT INTO users VALUES " +
      rows.join(", ") +
      ";"
    );
  }

  // A query is a list of parts. "sql" is written by the website; "input" is copied from the user unchanged.

  /** The login query: the username and the password are texts, so the website puts them inside quotes. */
  function loginParts(username, password) {
    return [
      { text: "SELECT * FROM users WHERE username = '", kind: "sql" },
      { text: username, kind: "input" },
      { text: "' AND password = '", kind: "sql" },
      { text: password, kind: "input" },
      { text: "';", kind: "sql" },
    ];
  }

  /** The query that finds a user by id: the id is a number, so there are no quotes. */
  function findParts(id) {
    return [
      { text: "SELECT * FROM users WHERE id = ", kind: "sql" },
      { text: id, kind: "input" },
      { text: ";", kind: "sql" },
    ];
  }

  function queryText(parts) {
    return parts.map((part) => part.text).join("");
  }

  /** Where a comment starts: two dashes outside a quoted text. -1 when there is none. */
  function commentStart(text) {
    let insideText = false;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "'") {
        insideText = !insideText;
      } else if (!insideText && text[i] === "-" && text[i + 1] === "-") {
        return i;
      }
    }
    return -1;
  }

  /**
   * The pieces to show on the page.
   * shown: the whole query, the part after a comment marked "ignored".
   * read:  the query without the ignored part, or null when nothing is ignored.
   */
  function colour(parts) {
    const cut = commentStart(queryText(parts));
    if (cut < 0) {
      return { shown: parts.filter((part) => part.text), read: null };
    }
    const shown = [];
    const read = [];
    let position = 0;
    for (const part of parts) {
      const start = position;
      position += part.text.length;
      const kept = part.text.slice(0, Math.max(0, cut - start));
      const ignored = part.text.slice(kept.length);
      if (kept) {
        shown.push({ text: kept, kind: part.kind });
        read.push({ text: kept, kind: part.kind });
      }
      if (ignored) {
        shown.push({ text: ignored, kind: "ignored" });
      }
    }
    if (read.length) {
      const last = read[read.length - 1];
      last.text = last.text.replace(/\s+$/, "");
    }
    return { shown, read: read.filter((part) => part.text) };
  }

  /**
   * What the website does with the answer of the database.
   * rows are whole rows of the users table; error is the database error, or null.
   * Returns {outcome: "error" | "none" | "found", text, username}.
   */
  function decide(page, rows, error) {
    if (error) {
      return { outcome: "error", text: "Shows the database error", username: null };
    }
    if (rows.length === 0) {
      return { outcome: "none", text: page === "login" ? "Login denied" : "No user found", username: null };
    }
    if (page === "login") {
      // the website takes the first row returned
      const username = String(rows[0][COLUMNS.indexOf("username")]);
      return { outcome: "found", text: "Login allowed, as " + username, username };
    }
    return {
      outcome: "found",
      text: "Shows " + (rows.length === 1 ? "1 user" : rows.length + " users"),
      username: null,
    };
  }

  return { USERS, COLUMNS, schemaSql, loginParts, findParts, queryText, commentStart, colour, decide };
});
