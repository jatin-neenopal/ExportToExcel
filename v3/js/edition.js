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
    teaser.appendChild(document.createTextNode(CFG.proTeaser + " "));
    teaser.appendChild(linkButton(CFG.proTeaserLink || "Compare", openShowcase));
    teaser.hidden = false;
  }

  var engine = document.createElement("script");
  engine.src = "./" + edition + ".js?v=" + encodeURIComponent(CFG.build || "dev");
  engine.onerror = function () {
    var st = document.getElementById("export_status");
    if (st) st.textContent = "⚠ The export could not be loaded (" + edition + ".js). Reload the dashboard and try again.";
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

  /* ── after an export: the Enterprise note (once the button is free again) ── */
  var exportBtn = document.getElementById("export_button");
  var note = document.getElementById("enterprise_note");
  var wasBusy = false;
  new MutationObserver(function () {
    var busy = exportBtn.disabled;
    if (wasBusy && !busy && CFG.enterpriseNote && exportedOk()) {
      note.innerHTML = "";
      note.appendChild(document.createTextNode(CFG.enterpriseNote + " "));
      note.appendChild(linkButton(CFG.enterpriseNoteLink || "See Enterprise", openShowcase));
      note.hidden = false;
    }
    wasBusy = busy;
  }).observe(exportBtn, { attributes: true, attributeFilter: ["disabled"] });

  function exportedOk() {
    var st = document.getElementById("export_status");
    return !!(st && st.textContent && !st.classList.contains("status-warning") && !/fail|stopped/i.test(st.textContent));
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
