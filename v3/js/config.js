/*
 * Export to Excel (marketplace: Free and Pro): settings.
 * Plain data only; change links, video or wording here without touching code.
 */
window.ETE_CONFIG = {
  enterpriseName: "Export to Excel Enterprise",

  /* Which edition this page runs: "free" or "pro".
     Until licences exist, the .trex address picks it: index.html?edition=pro runs Pro
     (see manifest/ExportToExcel-Pro-test.trex). Without it, this default is used. */
  edition: "free",
  /* the version of free.js / pro.js (set by build.mjs; makes browsers load a new release) */
  build: "3.0.0-2026-12-08",

  /* Where the API lives (no trailing slash, ends with /api).
     - Now: the Lambda Function URL. Its CORS settings must allow this site
       (allow origin, methods POST/GET/OPTIONS, header content-type).
     - If CloudFront later serves the site and routes /api/* to the Lambda,
       change this back to "/api" (then CORS is not needed). */
  apiBase: "https://ttgb35mrx7bug3teizbbyuzcgu0kjzyb.lambda-url.ap-south-1.on.aws/api",

  privacyUrl: "https://www.neenopal.com/privacy-policy",

  /* Sign-in with an emailed access code. */
  signIn: {
    required: true,
    // false = any real email can sign in; true = work emails only.
    // Must match the RequireWorkEmailForSignIn setting on AWS.
    requireWorkEmail: false,
    codeLength: 6,
    dialog: { width: 460, height: 460 }
  },

  /* "Contact us about Enterprise": a form inside the extension. Requests are
     saved in our database (and emailed to sales if that is set up on AWS). */
  contact: {
    title: "Talk to us about Enterprise",
    lead: "Tell us a little about your team and we'll reply by email.",
    teamSizes: ["1-10", "11-50", "51-200", "201-1000", "1000+"],
    messagePlaceholder: "For example: how many dashboards you export, and how often",
    note: "By submitting, you agree that NeenOpal may contact you about your request."
  },

  /* Showcase video. Plays muted and loops. WebM first: Tableau Desktop's
     built-in browser may not play MP4 (H.264). When you replace the video,
     use new file names (v2, v3...) so browsers don't show a cached copy. */
  video: {
    webm: "assets/showcase-v2.webm",
    mp4: "assets/showcase-v2.mp4",
    poster: "assets/showcase-v2-poster.jpg"
  },

  /* In small zones the showcase opens in a Tableau popup on its own,
     at most once per cooldown period per browser. */
  autoOpen: { enabled: true, cooldownDays: 7, delayMs: 1200 },
  dialog: { width: 860, height: 640 },

  /* Zones at least this big show the showcase inside the zone. */
  inlineMinSize: { width: 640, height: 420 },

  intro:
    "Enterprise turns whole workbooks into finished Excel files. Charts stay " +
    "charts, every dashboard gets its own sheet, and the formatting matches " +
    "what you see in Tableau. It runs on your own server, and the workbook is " +
    "loaded for you from Tableau Cloud.",

  formulaText: "Everything in Pro, plus every dashboard in one file, the workbook loaded for you, on your own server",

  /* Free vs Pro vs Enterprise. true = included, false = not included, text = shown as written. */
  comparison: [
    { feature: "Export the dashboard you are on", free: true, pro: true, enterprise: true },
    { feature: "Charts as native, editable Excel charts", free: "As tables", pro: true, enterprise: true },
    { feature: "Tableau colours and conditional formatting", free: false, pro: true, enterprise: true },
    { feature: "Every dashboard in one file, one sheet each", free: false, pro: false, enterprise: true },
    { feature: "Workbook loaded for you from Tableau Cloud", free: false, pro: false, enterprise: true },
    { feature: "Hosted on your own server, with an SLA", free: false, pro: false, enterprise: true }
  ],

  /* The line under the Export button in Free. */
  proTeaser: "Free exports every visual as a table. Pro exports native Excel charts with Tableau's colours.",
  proTeaserLink: "Compare Free, Pro and Enterprise",
  /* Shown after an export, in Free and Pro. */
  enterpriseNote: "Need every dashboard of the workbook in one file?",
  enterpriseNoteLink: "See Enterprise"
};
