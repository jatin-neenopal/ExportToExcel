/*
 * The marketplace page: picks the edition, loads its export engine, and adds what is around it.
 *
 *   edition   "free" or "pro". Until licences exist the .trex address decides (index.html?edition=pro),
 *             else ETE_CONFIG.edition. Later the licence check replaces pickEdition() and nothing else.
 *   engine    free.js or pro.js (built from one source by build.mjs). Free contains no chart or
 *             workbook code at all, so a Free page cannot be switched to Pro in the browser.
 *   sign-in   the first export asks for the emailed access code (as the free version does today);
 *             later exports go straight through.
 *   showcase  the "Enterprise" link opens Free / Pro / Enterprise compared, with the contact form.
 */
(function () {
  "use strict";

  var CFG = window.ETE_CONFIG;
  var S = window.ETEShowcase;
  var I = window.ETEIdentity;
  var EDITIONS = { free: "Free", pro: "Pro" };

  var edition = pickEdition();
  var env = { context: "", tableauVersion: "" };
  var tableauReady = false;
  var dialogOpen = false;

  function pickEdition() {
    var asked = "";
    try { asked = new URLSearchParams(window.location.search).get("edition") || ""; } catch (e) { asked = ""; }
    asked = asked.toLowerCase();
    if (EDITIONS[asked]) return asked;
    return EDITIONS[CFG.edition] ? CFG.edition : "free";
  }
  window.ETE_EDITION = edition;

  /* ── the page for this edition, then its engine ─────────────────────── */
  var badge = document.getElementById("edition_badge");
  badge.textContent = EDITIONS[edition];
  badge.classList.toggle("pro", edition === "pro");
  document.getElementById("workbook_section").hidden = edition !== "pro";

  var teaser = document.getElementById("pro_teaser");
  if (edition === "free" && CFG.proTeaser) {
    teaser.innerHTML = "";
    var txt = document.createElement("span");
    txt.className = "up-text";
    txt.textContent = CFG.proTeaser;
    teaser.appendChild(txt);
    teaser.appendChild(linkButton(CFG.proTeaserLink || "Upgrade", openShowcase));
    teaser.hidden = false;
  }

  var engine = document.createElement("script");
  engine.src = "./" + edition + ".js?v=" + encodeURIComponent(CFG.build || "dev");
  engine.onerror = function () {
    showStatus("error", "The export could not be loaded. Reload the dashboard and try again.");
  };
  document.body.appendChild(engine);

  /* ── sign-in before the first export ────────────────────────────────────
     Capture phase on the document: runs before the engine's click handler on the button. */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest("#export_button")) return;
    if (!CFG.signIn || !CFG.signIn.required || I.isSignedIn()) { I.track("export"); return; }
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    openSignIn();
  }, true);

  document.getElementById("enterprise_button").addEventListener("click", function () { openShowcase(); });

  /* ── plain-word panel ─────────────────────────────────────────────────────
     The engine writes detailed text into #twb_file_label and #export_status (kept, but hidden). The panel shows
     the same state in a few plain words: a workbook card (Pro) and one status line under Export. */
  var ICONS = {
    ok: '<svg viewBox="0 0 12 12"><path d="M2.5 6.3l2.2 2.2L9.5 3.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    warn: '<svg viewBox="0 0 12 12"><path d="M6 2.5v4.2M6 9.1v.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    error: '<svg viewBox="0 0 12 12"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  var exportBtn = document.getElementById("export_button");
  var rawStatus = document.getElementById("export_status");
  var statusView = document.getElementById("status_view");
  var rawLabel = document.getElementById("twb_file_label");
  var loadBtn = document.getElementById("load_workbook_btn");
  var loadBtnHtml = loadBtn.innerHTML;
  var lastFile = "";

  function showStatus(kind, text) {
    if (!text) { statusView.hidden = true; return; }
    statusView.setAttribute("data-kind", kind);
    statusView.querySelector(".st-icon").innerHTML = ICONS[kind] || "";
    document.getElementById("status_text").textContent = text;
    statusView.hidden = false;
  }

  /* the engine's status text → one line: what happened, without the details */
  function readStatus() {
    var t = (rawStatus.textContent || "").trim();
    if (!t) { showStatus("", ""); return; }
    var saved = t.match(/downloaded as ([^\n·]+?\.xlsx)/);
    if (saved) { lastFile = saved[1].trim(); showStatus("ok", "Saved as " + lastFile); return; }
    if (/click 💾 Save Excel file/.test(t)) { showStatus("ok", "Your Excel file is ready: click Save"); return; }
    var failed = t.match(/Export failed:\s*([^\n]+)/);
    if (failed) { showStatus("error", "Export failed: " + failed[1]); return; }
    if (/^Export stopped/.test(t)) { showStatus("warn", edition === "pro" ? "Load the workbook first, then export again" : t.split("\n")[0]); return; }
    var line = t.split("\n")[0].replace(/^[⚠️✅⏳⛔ℹ️\s]+/u, "");
    showStatus(exportBtn.disabled ? "busy" : "warn", line);
  }
  new MutationObserver(readStatus).observe(rawStatus, { childList: true, characterData: true, subtree: true });

  /* the engine's workbook label → the workbook card (Pro) */
  function setCard(state, title, sub, button) {
    var card = document.getElementById("workbook_section");
    card.setAttribute("data-state", state);
    card.querySelector(".wb-icon").innerHTML = state === "ready" ? ICONS.ok : (state === "missing" || state === "warn") ? ICONS.warn : "";
    document.getElementById("wb_title").textContent = title;
    document.getElementById("wb_sub").textContent = sub;
    var want = loadBtnHtml.replace(/>[^<]*<\/span>\s*$/, ">" + button + "</span>");
    if (loadBtn.innerHTML !== want) loadBtn.innerHTML = want;
  }
  function readWorkbook() {
    if (edition !== "pro") return;
    if (loadBtn.disabled) { setCard("busy", "Loading the workbook…", "Reading its charts, colours and fonts", "Loading…"); return; }
    var t = (rawLabel.textContent || "").trim();
    var warn = rawLabel.classList.contains("status-warning");
    var first = t.split("\n")[0], second = t.split("\n")[1] || "";
    var file = (first.match(/^(?:✅\s*)?(.+?\.twbx?)\b/i) || [])[1] || "";
    if (/^No workbook loaded/.test(t) || !t || /^Connecting/.test(t)) { setCard("checking", "Checking for your workbook…", "One moment", "Load workbook"); return; }
    if (/No workbook loaded/.test(t)) {
      setCard("missing", "Workbook not loaded", "Load the .twb or .twbx once to get Tableau's charts and colours", "Load workbook"); return;
    }
    if (/formatting not available after reload/.test(t)) {
      setCard("warn", file || "Workbook", "Load it again to get charts and colours", "Load workbook"); return;
    }
    if (file && !warn) { setCard("ready", file, "Tableau formatting ready", "Change workbook"); return; }
    if (file && warn) {
      setCard("warn", file, /Wrong workbook|not in this workbook|worksheets found/i.test(second)
        ? "This file doesn't match this dashboard. Choose the right workbook."
        : shorten(second.replace(/^[⚠️\s]+/u, "") || "This file may not match this dashboard"), "Change workbook");
      return;
    }
    setCard(warn ? "warn" : "checking", shorten(first.replace(/^[⚠️✅⏳⛔\s]+/u, "")), "", "Load workbook");
  }
  function shorten(s) { return s.length > 110 ? s.slice(0, 107) + "…" : s; }
  new MutationObserver(readWorkbook).observe(rawLabel, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  new MutationObserver(function () {
    // the engine writes its own words on the button while loading; put ours back
    readWorkbook();
  }).observe(loadBtn, { attributes: true, attributeFilter: ["disabled"], childList: true });
  readWorkbook();

  /* ── after an export: the Enterprise note (once the button is free again) ── */
  var note = document.getElementById("enterprise_note");
  var wasBusy = false;
  new MutationObserver(function () {
    var busy = exportBtn.disabled;
    if (busy) showStatus("busy", "Exporting…");
    else readStatus();
    if (wasBusy && !busy && CFG.enterpriseNote && exportedOk()) {
      note.innerHTML = "";
      note.appendChild(document.createTextNode(CFG.enterpriseNote + " "));
      note.appendChild(linkButton(CFG.enterpriseNoteLink || "See Enterprise", openShowcase));
      note.hidden = false;
    }
    wasBusy = busy;
  }).observe(exportBtn, { attributes: true, attributeFilter: ["disabled"] });

  function exportedOk() {
    var t = rawStatus.textContent || "";
    return /downloaded as|Save Excel file/.test(t) && !/fail|stopped/i.test(t);
  }

  /* ── Tableau ready (the engine calls initializeAsync; wait for it instead of initializing twice) ── */
  waitForTableau().then(function (e) {
    tableauReady = true;
    env.context = e && e.context ? e.context : "";
    env.tableauVersion = e && e.tableauVersion ? e.tableauVersion : "";
    I.checkSession(env);
    maybeAutoOpen();
  }, function () { /* opened outside Tableau */ });

  function waitForTableau() {
    return new Promise(function (resolve, reject) {
      if (!window.tableau || !tableau.extensions) { reject(); return; }
      var start = Date.now();
      (function poll() {
        var e = null;
        try { e = tableau.extensions.environment; } catch (x) { e = null; }
        if (e) { resolve(e); return; }
        if (Date.now() - start > 30000) { reject(); return; }
        setTimeout(poll, 150);
      })();
    });
  }

  /* Free only: the showcase opens by itself now and then (ETE_CONFIG.autoOpen), never in Pro. */
  function maybeAutoOpen() {
    if (edition !== "free" || !S.autoOpenDue()) return;
    setTimeout(function () {
      if (dialogOpen) return;
      S.markAutoOpened();
      openShowcase();
    }, CFG.autoOpen.delayMs);
  }

  /* ── dialogs ──────────────────────────────────────────────────────────── */
  function openSignIn() {
    if (!tableauReady || !tableau.extensions.ui) { window.open(pageUrl("signin.html"), "_blank"); return; }
    if (dialogOpen) return;
    dialogOpen = true;
    var size = CFG.signIn.dialog;
    tableau.extensions.ui
      .displayDialogAsync(pageUrl("signin.html"), JSON.stringify(env), { width: size.width, height: size.height })
      .then(function (payload) {
        var p = parsePayload(payload);
        if (p && "session" in p) I.adopt(p.session);
        after();
      }, function (err) { logDialogError(err); after(); });
    function after() {
      dialogOpen = false;
      if (I.isSignedIn()) exportBtn.click();             // straight on to the export
    }
  }

  function openShowcase() {
    if (!tableauReady || !tableau.extensions.ui) { window.open(pageUrl("showcase.html"), "_blank"); return; }
    if (dialogOpen) return;
    dialogOpen = true;
    tableau.extensions.ui
      .displayDialogAsync(pageUrl("showcase.html"), JSON.stringify({
        context: env.context, tableauVersion: env.tableauVersion, edition: edition,
        session: I.getSession(), optOut: S.isOptedOut()
      }), { width: CFG.dialog.width, height: CFG.dialog.height })
      .then(function (payload) {
        var p = parsePayload(payload);
        if (p) {
          if ("session" in p) I.adopt(p.session);
          if (typeof p.optOut === "boolean") S.setOptOut(p.optOut);
        }
        dialogOpen = false;
      }, function (err) { logDialogError(err); dialogOpen = false; });
  }

  function linkButton(text, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "link-btn";
    b.textContent = text;
    b.addEventListener("click", onClick);
    return b;
  }

  function pageUrl(page) {
    var u = new URL(page, window.location.href);
    if (env.context) u.searchParams.set("context", env.context);
    u.searchParams.set("edition", edition);
    return u.toString();
  }

  function parsePayload(payload) {
    try { var p = JSON.parse(payload || "null"); return p && typeof p === "object" ? p : null; } catch (e) { return null; }
  }

  function logDialogError(err) {
    var closedByUser = window.tableau && tableau.ErrorCodes && err && err.errorCode === tableau.ErrorCodes.DialogClosedByUser;
    if (!closedByUser) console.warn("[Export to Excel] Popup error:", err);
  }
})();
