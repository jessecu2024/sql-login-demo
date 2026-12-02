/**
 * The page has two parts.
 *   Website:  what the user sees. Log in, or find a user; no SQL and no table of the database.
 *   Database: the SQL query the website sends, and the rows the database returns.
 * Each click on a button of the website builds the query, runs it on a fresh copy of the example
 * database in the browser, and shows the answer in both parts.
 */
(function () {
  "use strict";

  const { USERS, COLUMNS, schemaSql, loginParts, findParts, queryText, colour, decide } = window.LoginQuery;
  const SPAN_CLASS = { sql: "sql", input: "inp", ignored: "ign" };

  // For each page of the website: its form, the query it builds, and the columns the database part shows.
  const PAGES = {
    login: { form: "login-form", parts: loginParts, columns: ["username", "password"] },
    find: { form: "find-form", parts: findParts, columns: ["id", "username"] },
  };

  const byId = (id) => document.getElementById(id);
  let engine = null; // SQLite, once it has started
  let engineFailed = false;
  let queries = 0;

  // ---------------------------------------------------------------- small helpers
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /** Only the named columns of each row. */
  function pick(rows, columns) {
    const places = columns.map((name) => COLUMNS.indexOf(name));
    return rows.map((row) => places.map((place) => row[place]));
  }

  const sameRow = (a, b) => a.length === b.length && a.every((cell, i) => String(cell) === String(b[i]));

  /** A table; the rows that are also in `returned` are marked. */
  function table(columns, rows, returned) {
    const wrap = element("div", "scroll");
    const tableNode = element("table");
    const head = element("thead");
    const headRow = element("tr");
    const body = element("tbody");
    for (const name of columns) headRow.appendChild(element("th", "", name));
    for (const row of rows) {
      const tr = element("tr", returned.some((other) => sameRow(row, other)) ? "returned" : "");
      for (const cell of row) tr.appendChild(element("td", "", cell === null ? "" : String(cell)));
      body.appendChild(tr);
    }
    head.appendChild(headRow);
    tableNode.append(head, body);
    wrap.appendChild(tableNode);
    return wrap;
  }

  function message(title, detail) {
    const box = element("p", "message", title);
    box.appendChild(element("small", "", detail));
    return box;
  }

  /** Run the query on a fresh database. Returns {rows, error}. */
  function runOnDatabase(sql) {
    const database = new engine.Database();
    try {
      database.run(schemaSql());
      const result = database.exec(sql);
      return { rows: result.length ? result[0].values : [], error: null };
    } catch (error) {
      return { rows: [], error: error && error.message ? error.message : String(error) };
    } finally {
      database.close();
    }
  }

  // ---------------------------------------------------------------- the website
  /** Show one page of the website: "login", "find" or "welcome". */
  function showSitePage(name) {
    for (const page of ["login", "find", "welcome"]) {
      byId("site-" + page).hidden = page !== name;
    }
    const tab = name === "find" ? "find" : "login";
    for (const page of ["login", "find"]) {
      if (page === tab) byId("go-" + page).setAttribute("aria-current", "page");
      else byId("go-" + page).removeAttribute("aria-current");
    }
  }

  function showLoginAnswer(answer, error) {
    if (answer.outcome === "found") {
      byId("welcome-name").textContent = answer.username;
      byId("welcome-name-again").textContent = answer.username;
      byId("login-message").replaceChildren();
      showSitePage("welcome");
    } else if (answer.outcome === "none") {
      byId("login-message").replaceChildren(message("Login denied", "Wrong username or password."));
    } else {
      byId("login-message").replaceChildren(message("Database error", error));
    }
  }

  function showFindAnswer(answer, rows, error) {
    const result = byId("find-result");
    if (answer.outcome === "found") {
      const found = pick(rows, PAGES.find.columns);
      const count = element(
        "p",
        "found",
        found.length === 1 ? "1 user found" : found.length + " users found",
      );
      result.replaceChildren(count, table(PAGES.find.columns, found, []));
    } else if (answer.outcome === "none") {
      result.replaceChildren(element("p", "found", "No user found."));
    } else {
      result.replaceChildren(message("Database error", error));
    }
  }

  /** The database could not be asked: say so where the answer would be. */
  function showNoDatabase(page) {
    const text = engineFailed
      ? "The database could not be started on this page."
      : "The database is still starting. Try again in a moment.";
    byId(page === "login" ? "login-message" : "find-result").replaceChildren(message("No answer", text));
  }

  // ---------------------------------------------------------------- the database part
  function fillQuery(box, pieces) {
    box.replaceChildren(...pieces.map((piece) => element("span", SPAN_CLASS[piece.kind], piece.text)));
  }

  function showExchange(page, parts, rows, error, answer) {
    const columns = PAGES[page].columns;
    const { shown, read } = colour(parts);
    const returned = pick(rows, columns);
    queries += 1;
    byId("count").textContent = "Query " + queries;
    byId("database-waiting").hidden = true;
    fillQuery(byId("query"), shown);
    byId("read-block").hidden = read === null;
    fillQuery(byId("read"), read || []);
    byId("stored").replaceChildren(table(columns, pick(USERS, columns), returned));
    if (error) {
      const box = element("p", "empty bad", "Database error");
      box.appendChild(element("small", "", error));
      byId("returned").replaceChildren(box);
    } else if (returned.length === 0) {
      byId("returned").replaceChildren(element("p", "empty bad", "No matching row"));
    } else {
      byId("returned").replaceChildren(table(columns, returned, returned));
    }
    byId("decision").textContent = answer.text;
    const block = byId("exchange");
    block.hidden = false;
    block.classList.remove("new");
    void block.offsetWidth; // start the highlight again
    block.classList.add("new");
  }

  // ---------------------------------------------------------------- one click on the website
  function send(page) {
    if (!engine) {
      showNoDatabase(page);
      return;
    }
    const inputs = [...byId(PAGES[page].form).querySelectorAll("input")];
    const parts = PAGES[page].parts(...inputs.map((input) => input.value));
    const { rows, error } = runOnDatabase(queryText(parts));
    const answer = decide(page, rows, error);
    if (page === "login") showLoginAnswer(answer, error);
    else showFindAnswer(answer, rows, error);
    showExchange(page, parts, rows, error, answer);
  }

  function start() {
    const headings = COLUMNS.map((name) => (name === "password" ? "password*" : name));
    byId("all-users").replaceChildren(table(headings, USERS, []));
    for (const page of Object.keys(PAGES)) {
      byId(PAGES[page].form).addEventListener("submit", (event) => {
        event.preventDefault();
        send(page);
      });
      byId("go-" + page).addEventListener("click", () => showSitePage(page));
    }
    byId("log-out").addEventListener("click", () => showSitePage("login"));
    for (const button of document.querySelectorAll(".fill button")) {
      button.addEventListener("click", () => {
        const page = button.dataset.page;
        const values = JSON.parse(button.dataset.values);
        showSitePage(page);
        byId(PAGES[page].form)
          .querySelectorAll("input")
          .forEach((input, i) => (input.value = values[i]));
      });
    }
    showSitePage(location.hash === "#find" ? "find" : "login");
    if (typeof window.initSqlJs !== "function") {
      engineFailed = true;
      return;
    }
    window.initSqlJs().then(
      (sqlite) => (engine = sqlite),
      () => (engineFailed = true),
    );
  }

  start();
})();
