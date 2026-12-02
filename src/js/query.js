/**
 * How our example website builds its login query, and how the page colours it.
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
  const USERS = [
    ["admin", "S3cure!Admin", "admin@shop.test", "0491 570 156"],
    ["alice", "secret123", "alice@shop.test", "0491 570 157"],
    ["bob", "hunter2", "bob@shop.test", "0491 570 158"],
  ];
  const COLUMNS = ["username", "password", "email", "phone"];

  // The SQL instructions written by the website. The user input goes between them.
  const BEFORE_USERNAME = "SELECT * FROM users WHERE username = '";
  const BEFORE_PASSWORD = "' AND password = '";
  const AFTER_PASSWORD = "';";

  /** SQL that builds the example database. A quote inside a text is written twice. */
  function schemaSql() {
    const rows = USERS.map(
      (row) => "(" + row.map((cell) => "'" + cell.replace(/'/g, "''") + "'").join(", ") + ")",
    );
    return (
      "CREATE TABLE users (" +
      COLUMNS.map((name) => name + " TEXT").join(", ") +
      ");\n" +
      "INSERT INTO users VALUES " +
      rows.join(", ") +
      ";"
    );
  }

  /**
   * The login query as the website builds it: the user input is copied into the SQL text unchanged.
   * @returns {{text: string, kind: "sql" | "input"}[]}
   */
  function buildParts(username, password) {
    return [
      { text: BEFORE_USERNAME, kind: "sql" },
      { text: username, kind: "input" },
      { text: BEFORE_PASSWORD, kind: "sql" },
      { text: password, kind: "input" },
      { text: AFTER_PASSWORD, kind: "sql" },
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

  return { USERS, COLUMNS, schemaSql, buildParts, queryText, commentStart, colour };
});
