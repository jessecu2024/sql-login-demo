/**
 * The page: three views (the database, the login, find a user). In the two views with a form, each click
 * on the button builds the query, runs it on a fresh copy of the example database in the browser, and
 * shows what comes back.
 */
(function () {
  "use strict";

  const { USERS, COLUMNS, schemaSql, loginParts, findParts, queryText, colour } = window.LoginQuery;
  const SPAN_CLASS = { sql: "sql", input: "inp", ignored: "ign" };

  // For each view with a form: its title, the query it builds, the columns it shows, and its two decisions.
  const PANELS = {
    login: {
      title: "Log in: what does the database return?",
      parts: loginParts,
      columns: ["username", "password"],
      found: "Login allowed",
      none: "Login denied",
    },
    find: {
      title: "Find a user: what does the database return?",
      parts: findParts,
      columns: ["id", "username"],
      found: "User found",
      none: "No user found",
    },
  };
  const TITLES = { database: "The database", login: PANELS.login.title, find: PANELS.find.title };

  const byId = (id) => document.getElementById(id);
  let engine = null; // SQLite, once it has started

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

  /** Fill a table body; the rows that are also in `returned` are marked. */
  function fillRows(tbody, rows, returned) {
    tbody.textContent = "";
    for (const row of rows) {
      const isReturned = returned.some((other) => sameRow(row, other));
      const tr = element("tr", isReturned ? "returned" : "");
      for (const cell of row) {
        tr.appendChild(element("td", "", cell === null ? "" : String(cell)));
      }
      tbody.appendChild(tr);
    }
  }

  function table(columns, rows, returned) {
    const wrap = element("div", "scroll");
    const tableNode = element("table");
    const head = element("thead");
    const headRow = element("tr");
    const body = element("tbody");
    for (const name of columns) headRow.appendChild(element("th", "", name));
    head.appendChild(headRow);
    tableNode.append(head, body);
    fillRows(body, rows, returned);
    wrap.appendChild(tableNode);
    return wrap;
  }

  function fillQuery(box, pieces) {
    box.textContent = "";
    for (const piece of pieces) {
      box.appendChild(element("span", SPAN_CLASS[piece.kind], piece.text));
    }
  }

  /** Run the query on a fresh database. Returns {rows} or {error}. */
  function runOnDatabase(sql) {
    const database = new engine.Database();
    try {
      database.run(schemaSql());
      const result = database.exec(sql);
      return { rows: result.length ? result[0].values : [] };
    } catch (error) {
      return { error: error && error.message ? error.message : String(error) };
    } finally {
      database.close();
    }
  }

  /** Wire one view with a form. Returns the function that sends its query. */
  function setUpPanel(name) {
    const panel = PANELS[name];
    const view = byId("view-" + name);
    const find = (selector) => view.querySelector(selector);
    const inputs = [...view.querySelectorAll("form input")];
    const stored = pick(USERS, panel.columns);

    function showQuery() {
      const parts = panel.parts(...inputs.map((input) => input.value));
      const { shown, read } = colour(parts);
      fillQuery(find(".js-query"), shown);
      find(".js-reads-block").hidden = read === null;
      fillQuery(find(".js-reads"), read || []);
      return queryText(parts);
    }

    function show(returned, answer, kind, decision) {
      find(".js-stored").replaceChildren(table(panel.columns, stored, returned));
      find(".js-returned").replaceChildren(answer);
      const line = find(".js-decision");
      line.className = "decision js-decision " + kind;
      line.textContent = decision;
    }

    function showWaiting(message) {
      show([], element("p", "empty", "Click the button to send the query."), "wait", message);
    }

    function send() {
      const sql = showQuery();
      if (!engine) {
        showWaiting("The database could not be started on this page, so no result is shown.");
        return;
      }
      const { rows, error } = runOnDatabase(sql);
      if (error) {
        const box = element("p", "empty bad", "Database error");
        box.appendChild(element("small", "", error));
        show([], box, "bad", panel.none);
      } else if (rows.length === 0) {
        show([], element("p", "empty bad", "No matching row"), "bad", panel.none);
      } else {
        const returned = pick(rows, panel.columns);
        show(returned, table(panel.columns, returned, returned), "good", panel.found);
      }
    }

    find("form").addEventListener("submit", (event) => {
      event.preventDefault();
      send();
    });
    for (const input of inputs) {
      input.addEventListener("input", () => {
        showQuery();
        showWaiting("");
      });
    }
    for (const button of view.querySelectorAll(".fill button")) {
      button.addEventListener("click", () => {
        const values = JSON.parse(button.dataset.values);
        inputs.forEach((input, i) => (input.value = values[i]));
        send();
      });
    }
    showQuery();
    showWaiting("Starting the database…");
    return send;
  }

  function showView() {
    const wanted = location.hash.slice(1);
    const name = wanted in TITLES ? wanted : "database";
    for (const view of Object.keys(TITLES)) {
      byId("view-" + view).hidden = view !== name;
      if (view === name) byId("tab-" + view).setAttribute("aria-current", "page");
      else byId("tab-" + view).removeAttribute("aria-current");
    }
    byId("page-title").textContent = TITLES[name];
  }

  function start() {
    byId("all-users").replaceChildren(
      table(
        COLUMNS.map((name) => (name === "password" ? "password*" : name)),
        USERS,
        [],
      ),
    );
    const senders = Object.keys(PANELS).map(setUpPanel);
    const sendAll = () => senders.forEach((send) => send());
    showView();
    window.addEventListener("hashchange", showView);
    if (typeof window.initSqlJs !== "function") {
      sendAll();
      return;
    }
    window.initSqlJs().then((sqlite) => {
      engine = sqlite;
      sendAll();
    }, sendAll);
  }

  start();
})();
