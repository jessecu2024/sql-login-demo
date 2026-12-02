/**
 * The page: two views (the database, the login). Each click on "Log in" builds the query,
 * runs it on a fresh copy of the example database in the browser, and shows what comes back.
 */
(function () {
  "use strict";

  const { USERS, schemaSql, buildParts, queryText, colour } = window.LoginQuery;
  const TITLES = { database: "The database", login: "Log in: what does the database return?" };
  const SPAN_CLASS = { sql: "sql", input: "inp", ignored: "ign" };
  const byId = (id) => document.getElementById(id);
  let engine = null; // SQLite, once it has started

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /** Fill a table body; rows whose username is in returnedNames are marked. */
  function fillRows(tbody, rows, returnedNames) {
    tbody.textContent = "";
    for (const row of rows) {
      const isReturned = returnedNames.includes(row[0]);
      const tr = element("tr", isReturned ? "returned" : "");
      for (const cell of row) {
        tr.appendChild(element("td", "", cell === null ? "" : String(cell)));
      }
      tbody.appendChild(tr);
    }
  }

  function fillQuery(box, pieces) {
    box.textContent = "";
    for (const piece of pieces) {
      box.appendChild(element("span", SPAN_CLASS[piece.kind], piece.text));
    }
  }

  /** Show the query for what is in the two boxes. Returns its text. */
  function showQuery() {
    const parts = buildParts(byId("username").value, byId("password").value);
    const { shown, read } = colour(parts);
    fillQuery(byId("query"), shown);
    byId("reads-block").hidden = read === null;
    fillQuery(byId("reads"), read || []);
    return queryText(parts);
  }

  const loginColumns = (rows) => rows.map((row) => row.slice(0, 2));

  function showStored(returnedNames) {
    fillRows(byId("stored").tBodies[0], loginColumns(USERS), returnedNames);
  }

  function showDecision(kind, text) {
    const decision = byId("decision");
    decision.className = "decision " + kind;
    decision.textContent = text;
  }

  /** Before the query is sent: no rows marked, no result. */
  function showWaiting(message) {
    showStored([]);
    byId("returned").replaceChildren(element("p", "empty", "Click Log in to send the query."));
    showDecision("wait", message);
  }

  /** Run the query on a fresh database. Returns {rows} or {error}. */
  function runOnDatabase(sql) {
    const database = new engine.Database();
    try {
      database.run(schemaSql());
      const result = database.exec(sql);
      return { rows: result.length ? loginColumns(result[0].values) : [] };
    } catch (error) {
      return { error: error && error.message ? error.message : String(error) };
    } finally {
      database.close();
    }
  }

  function returnedTable(rows) {
    const wrap = element("div", "scroll");
    const table = element("table");
    const head = element("thead");
    const headRow = element("tr");
    const body = element("tbody");
    headRow.append(element("th", "", "username"), element("th", "", "password"));
    head.appendChild(headRow);
    table.append(head, body);
    fillRows(
      body,
      rows,
      rows.map((row) => String(row[0])),
    );
    wrap.appendChild(table);
    return wrap;
  }

  function logIn() {
    const sql = showQuery();
    if (!engine) {
      showWaiting("The database could not be started on this page, so no result is shown.");
      return;
    }
    const { rows, error } = runOnDatabase(sql);
    if (error) {
      const box = element("p", "empty bad", "Database error");
      box.appendChild(element("small", "", error));
      showStored([]);
      byId("returned").replaceChildren(box);
      showDecision("bad", "Login denied");
    } else if (rows.length === 0) {
      showStored([]);
      byId("returned").replaceChildren(element("p", "empty bad", "No matching row"));
      showDecision("bad", "Login denied");
    } else {
      showStored(rows.map((row) => String(row[0])));
      byId("returned").replaceChildren(returnedTable(rows));
      showDecision("good", "Login allowed");
    }
  }

  function showView() {
    const name = location.hash === "#login" ? "login" : "database";
    byId("view-database").hidden = name !== "database";
    byId("view-login").hidden = name !== "login";
    byId("page-title").textContent = TITLES[name];
    for (const view of Object.keys(TITLES)) {
      if (view === name) byId("tab-" + view).setAttribute("aria-current", "page");
      else byId("tab-" + view).removeAttribute("aria-current");
    }
  }

  function start() {
    fillRows(byId("all-users").tBodies[0], USERS, []);
    showQuery();
    showWaiting("Starting the database…");
    showView();
    window.addEventListener("hashchange", showView);
    byId("login-form").addEventListener("submit", (event) => {
      event.preventDefault();
      logIn();
    });
    for (const id of ["username", "password"]) {
      byId(id).addEventListener("input", () => {
        showQuery();
        showWaiting("");
      });
    }
    for (const button of document.querySelectorAll(".fill button")) {
      button.addEventListener("click", () => {
        byId("username").value = button.dataset.u;
        byId("password").value = button.dataset.p;
        logIn();
      });
    }
    if (typeof window.initSqlJs !== "function") {
      logIn();
      return;
    }
    window.initSqlJs().then((sqlite) => {
      engine = sqlite;
      logIn();
    }, logIn);
  }

  start();
})();
