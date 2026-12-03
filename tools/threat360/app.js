
"use strict";

/* ==========================================
   NANOBRICKS THREAT360 FREE
   Version: 1.0.0
   Vulnerability Intelligence Engine
========================================== */

const NVD_API =
  "https://services.nvd.nist.gov/rest/json/cves/2.0";

const EPSS_API =
  "https://api.first.org/data/v1/epss";

const APP_VERSION = "1.0.0";

const CACHE_DURATION = 5 * 60 * 1000;

const REQUEST_INTERVAL = 6500;

const cache = new Map();

let currentReport = null;

let searchInProgress = false;

let lastRequestTime = 0;

const $ = (id) => document.getElementById(id);

const searchForm = $("searchForm");

const cveInput = $("cveInput");

const searchBtn = $("searchBtn");

const statusMessage = $("statusMessage");

const resultsSection = $("resultsSection");

const exportBtn = $("exportBtn");


/* ==========================================
   STATUS MESSAGES
========================================== */

function showStatus(message, type = "loading") {

  statusMessage.hidden = false;

  statusMessage.className =
    `status-message status-${type}`;

  statusMessage.textContent = message;

}

function setText(id, value) {

  const element = $(id);

  if (!element) return;

  element.textContent =
    value === null ||
    value === undefined ||
    value === ""
      ? "Not available"
      : String(value);

}


/* ==========================================
   CVE VALIDATION
========================================== */

function normalizeCVE(value) {

  return value.trim().toUpperCase();

}

function isValidCVE(value) {

  return /^CVE-\d{4}-\d{4,19}$/.test(value);

}


/* ==========================================
   HTTP REQUESTS
========================================== */

async function fetchJSON(url, timeout = 20000) {

  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    timeout
  );

  try {

    const response = await fetch(url, {

      method: "GET",

      signal: controller.signal,

      credentials: "omit",

      referrerPolicy: "no-referrer",

      headers: {
        "Accept": "application/json"
      }

    });

    if (response.status === 429) {

      throw new Error(
        "The intelligence provider is rate limiting requests. Please retry later."
      );

    }

    if (!response.ok) {

      throw new Error(
        `Intelligence provider returned HTTP ${response.status}.`
      );

    }

    return await response.json();

  } catch (error) {

    if (error.name === "AbortError") {

      throw new Error(
        "The intelligence provider did not respond in time."
      );

    }

    if (error instanceof TypeError) {

      throw new Error(
        "Unable to connect to the intelligence provider. Check your connection or use the official source link."
      );

    }

    throw error;

  } finally {

    clearTimeout(timer);

  }

}


/* ==========================================
   NVD INTELLIGENCE
========================================== */

async function fetchNVD(cveId) {

  const url =
    `${NVD_API}?cveId=${encodeURIComponent(cveId)}`;

  const response = await fetchJSON(url);

  const cve = response.vulnerabilities?.find(

    item => item.cve?.id === cveId

  )?.cve;

  if (!cve) {

    throw new Error(
      "No matching CVE record was returned by NIST NVD."
    );

  }

  return cve;

}


/* ==========================================
   EPSS INTELLIGENCE
========================================== */

async function fetchEPSS(cveId) {

  const url =
    `${EPSS_API}?cve=${encodeURIComponent(cveId)}`;

  const response = await fetchJSON(url);

  const item = response.data?.find(

    record => record.cve === cveId

  );

  if (!item) {

    return null;

  }

  const probability = Number(item.epss);

  const percentile = Number(item.percentile);

  return {

    probability:
      item.epss != null &&
      item.epss !== "" &&
      Number.isFinite(probability) &&
      probability >= 0 &&
      probability <= 1
        ? probability
        : null,

    percentile:
      item.percentile != null &&
      item.percentile !== "" &&
      Number.isFinite(percentile) &&
      percentile >= 0 &&
      percentile <= 1
        ? percentile
        : null,

    date: item.date || null

  };

}


/* ==========================================
   CVSS METRIC EXTRACTION
========================================== */

function extractCVSS(cve) {

  const metrics = cve.metrics || {};

  const metricTypes = [

    ["cvssMetricV40", "4.0"],

    ["cvssMetricV31", "3.1"],

    ["cvssMetricV30", "3.0"],

    ["cvssMetricV2", "2.0"]

  ];

  for (const [key, version] of metricTypes) {

    const entries = metrics[key];

    if (!Array.isArray(entries) || !entries.length) {

      continue;

    }

    const validEntries = entries.filter(item =>

      item.cvssData &&
      Number.isFinite(item.cvssData.baseScore) &&
      item.cvssData.baseScore >= 0 &&
      item.cvssData.baseScore <= 10

    );

    const entry =

      validEntries.find(
        item => item.type === "Primary"
      ) ||

      validEntries[0];

    if (!entry) continue;

    const data = entry.cvssData;

    return {

      version,

      score: data.baseScore,

      severity:

        data.baseSeverity ||

        entry.baseSeverity ||

        "Unknown",

      vector: data.vectorString || null,

      source: entry.source || null,

      type: entry.type || null

    };

  }

  return {

    version: null,

    score: null,

    severity: "Unknown",

    vector: null,

    source: null,

    type: null

  };

}


/* ==========================================
   KNOWN EXPLOITED VULNERABILITY
========================================== */

function extractKEV(cve) {

  const listed = Boolean(

    cve.cisaExploitAdd ||

    cve.cisaActionDue ||

    cve.cisaRequiredAction

  );

  return {

    status:
      listed
        ? "Listed"
        : "Not indicated",

    dateAdded: cve.cisaExploitAdd || null,

    dueDate: cve.cisaActionDue || null,

    requiredAction: cve.cisaRequiredAction || null,

    vulnerabilityName: cve.cisaVulnerabilityName || null,

    source: "CISA KEV information via NVD"

  };

}


/* ==========================================
   DATE FORMATTING
========================================== */

function formatDate(value) {

  if (!value) {

    return "Not available";

  }

  const raw = String(value);

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {

    return raw;

  }

  const utcValue =
    /^\d{4}-\d{2}-\d{2}T/.test(raw) &&
    !/(Z|[+-]\d{2}:\d{2})$/i.test(raw)
      ? raw + "Z"
      : raw;

  const date = new Date(utcValue);

  if (Number.isNaN(date.getTime())) {

    return raw;

  }

  return new Intl.DateTimeFormat("en-IN", {

    dateStyle: "medium",

    timeStyle: "short"

  }).format(date);

}

function formatPercent(value) {

  return Number.isFinite(value)

    ? `${(value * 100).toFixed(2)}%`

    : "Not available";

}


/* ==========================================
   GENERAL RISK TRIAGE
========================================== */

function getRecommendation(report) {

  if (report.recordStatus === "Rejected") {

    return (
      "This CVE record has been rejected. Review the official " +
      "record for the reason and any replacement identifier " +
      "before taking action."
    );

  }

  if (report.kev.status === "Listed") {

    return (

      "Urgent review recommended. This vulnerability is " +

      "identified as known exploited in the available NVD " +

      "record. Verify affected products, versions and actual " +

      "exposure, then follow vendor mitigation guidance."

    );

  }

  if (

    report.cvss.score !== null &&

    report.cvss.score >= 9

  ) {

    return (

      "High-priority review recommended due to the published " +

      "technical severity. Confirm applicability to your " +

      "environment and review vendor security updates."

    );

  }

  if (

    report.epss?.probability != null &&

    report.epss.probability >= 0.10

  ) {

    return (

      "Elevated exploitation probability under the Threat360 " +

      "illustrative triage threshold. Assess exposure and " +

      "prioritize remediation using your organization's risk policy."

    );

  }

  if (

    report.cvss.score !== null &&

    report.cvss.score >= 7

  ) {

    return (

      "Prioritized review recommended. Validate affected " +

      "software versions, exposure and available remediation."

    );

  }

  if (

    report.cvss.score === null ||

    report.epss?.probability == null

  ) {

    return (

      "Intelligence coverage is incomplete. Review vendor " +

      "advisories and available evidence before assigning " +

      "a remediation priority."

    );

  }

  return (

    "Review this vulnerability under your normal vulnerability " +

    "management process. Published scores do not replace " +

    "asset-specific exposure and business impact assessment."

  );

}


/* ==========================================
   BUILD INTELLIGENCE REPORT
========================================== */

function buildReport(cve, epss, epssStatus) {

  const description = cve.descriptions?.find(

    entry => entry.lang === "en"

  )?.value ||

  cve.descriptions?.[0]?.value ||

  "No vulnerability description available.";

  const report = {

    product: "Nanobricks Threat360 Free",

    version: APP_VERSION,

    retrievedAt: new Date().toISOString(),

    cveId: cve.id,

    recordStatus: cve.vulnStatus || "Unknown",

    description,

    published: cve.published || null,

    lastModified: cve.lastModified || null,

    cvss: extractCVSS(cve),

    epss,

    epssStatus,

    kev: extractKEV(cve),

    references: Array.isArray(cve.references)

      ? cve.references.map(item => ({

          url: item.url,

          source: item.source || null,

          tags: item.tags || []

        }))

      : [],

    sources: {

      vulnerability: "NIST NVD API",

      exploitationProbability: "FIRST EPSS API",

      knownExploitation: "CISA KEV information via NVD"

    },

    disclaimer:

      "Informational intelligence only. Not proof of " +

      "asset exposure or absence of exploitation."

  };

  report.recommendation = getRecommendation(report);

  return report;

}


/* ==========================================
   SAFE REFERENCE LINKS
========================================== */

function renderReferences(references, cveId) {

  const container = $("referencesList");

  container.replaceChildren();

  const officialLink = document.createElement("a");

  officialLink.href =

    `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cveId)}`;

  officialLink.textContent =

    "View official NIST NVD vulnerability record";

  officialLink.target = "_blank";

  officialLink.rel = "noopener noreferrer";

  officialLink.className = "reference-link";

  container.appendChild(officialLink);

  const seen = new Set([officialLink.href]);

  for (const reference of references.slice(0, 30)) {

    try {

      const url = new URL(reference.url);

      if (!["https:", "http:"].includes(url.protocol)) {

        continue;

      }

      if (seen.has(url.href)) {

        continue;

      }

      seen.add(url.href);

      const link = document.createElement("a");

      link.href = url.href;

      link.textContent = url.href;

      link.target = "_blank";

      link.rel = "noopener noreferrer";

      link.className = "reference-link";

      container.appendChild(link);

    } catch {

      continue;

    }

  }

}


/* ==========================================
   RENDER DASHBOARD
========================================== */

function renderReport(report) {

  currentReport = report;

  setText("cveTitle", report.cveId);

  setText(

    "recordStatus",

    `NVD Record Status: ${report.recordStatus}`

  );

  setText(

    "cvssScore",

    report.cvss.score === null

      ? "N/A"

      : `${report.cvss.score.toFixed(1)} / 10`

  );

  setText(

    "cvssVersion",

    report.cvss.version

      ? `CVSS v${report.cvss.version}`

      : "No published score available"

  );

  const severityElement = $("severityValue");

  const severity = String(report.cvss.severity).toUpperCase();

  severityElement.textContent = severity;

  severityElement.className = "";

  const allowedSeverities = [

    "CRITICAL",

    "HIGH",

    "MEDIUM",

    "LOW",

    "NONE"

  ];

  if (allowedSeverities.includes(severity)) {

    severityElement.classList.add(

      `severity-${severity.toLowerCase()}`

    );

  }

  setText(

    "epssValue",

    formatPercent(report.epss?.probability)

  );

  setText(

    "kevValue",

    report.kev.status

  );

  $("kevValue").className =

    report.kev.status === "Listed"

      ? "severity-high"

      : "";

  setText("descriptionValue", report.description);

  setText("publishedValue", formatDate(report.published));

  setText("modifiedValue", formatDate(report.lastModified));

  setText("cvssSource", report.cvss.source);

  setText("vectorValue", report.cvss.vector);

  setText(

    "percentileValue",

    formatPercent(report.epss?.percentile)

  );

  setText("epssDate", report.epss?.date);

  setText("kevDate", formatDate(report.kev.dateAdded));

  setText("kevDueDate", formatDate(report.kev.dueDate));

  setText("kevAction", report.kev.requiredAction);

  setText("riskRecommendation", report.recommendation);

  setText(

    "retrievedValue",

    `Retrieved: ${formatDate(report.retrievedAt)} | EPSS: ${report.epssStatus}`

  );

  renderReferences(

    report.references,

    report.cveId

  );

  resultsSection.hidden = false;

}


/* ==========================================
   CVE SEARCH CONTROLLER
========================================== */

async function searchCVE(rawValue) {

  if (searchInProgress) return;

  const cveId = normalizeCVE(rawValue);

  cveInput.value = cveId;

  currentReport = null;

  resultsSection.hidden = true;

  if (!isValidCVE(cveId)) {

    showStatus(

      "Enter a valid CVE identifier, for example CVE-2021-44228.",

      "error"

    );

    return;

  }

  const cached = cache.get(cveId);

  if (

    cached &&

    Date.now() - cached.timestamp < CACHE_DURATION

  ) {

    renderReport(cached.report);

    showStatus(

      "Showing recently retrieved intelligence from this session.",

      "success"

    );

    return;

  }

  if (

    Date.now() - lastRequestTime < REQUEST_INTERVAL

  ) {

    showStatus(

      "Please allow a few seconds between searches to respect public API limits.",

      "warning"

    );

    return;

  }

  searchInProgress = true;

  searchBtn.disabled = true;

  lastRequestTime = Date.now();

  showStatus(

    `Retrieving vulnerability intelligence for ${cveId}...`,

    "loading"

  );

  try {

    const [nvdResult, epssResult] =

      await Promise.allSettled([

        fetchNVD(cveId),

        fetchEPSS(cveId)

      ]);

    if (nvdResult.status === "rejected") {

      throw nvdResult.reason;

    }

    const epss =

      epssResult.status === "fulfilled"

        ? epssResult.value

        : null;

    const epssStatus =

      epssResult.status === "rejected"

        ? "Provider unavailable"

        : epss?.probability != null

          ? "Retrieved"

          : "No score available";

    const report = buildReport(

      nvdResult.value,

      epss,

      epssStatus

    );

    if (epssResult.status === "fulfilled") {

      cache.set(cveId, {

        timestamp: Date.now(),

        report

      });

      if (cache.size > 50) {

        cache.delete(cache.keys().next().value);

      }

    }

    renderReport(report);

    if (epssResult.status === "rejected") {

      showStatus(

        "CVE intelligence retrieved. EPSS data is temporarily unavailable.",

        "warning"

      );

    } else if (!epss) {

      showStatus(

        "CVE intelligence retrieved. No EPSS record is available.",

        "warning"

      );

    } else {

      showStatus(

        "Vulnerability intelligence retrieved successfully.",

        "success"

      );

    }

    if (typeof window.gtag === "function") {

      window.gtag("event", "threat360_search", {

        event_category: "Nanobricks Tools",

        event_label: "successful_cve_lookup"

      });

    }

  } catch (error) {

    showStatus(

      error.message ||

      "Unable to retrieve vulnerability intelligence.",

      "error"

    );

    const sourceLink = document.createElement("a");

    sourceLink.href =

      `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cveId)}`;

    sourceLink.textContent = " Open official NVD record.";

    sourceLink.target = "_blank";

    sourceLink.rel = "noopener noreferrer";

    statusMessage.appendChild(sourceLink);

  } finally {

    searchInProgress = false;

    searchBtn.disabled = false;

  }

}


/* ==========================================
   EXPORT REPORT
========================================== */

function exportReport() {

  if (!currentReport) {

    return;

  }

  const blob = new Blob(

    [JSON.stringify(currentReport, null, 2)],

    { type: "application/json" }

  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =

    `Nanobricks-Threat360-${currentReport.cveId}.json`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(

    () => URL.revokeObjectURL(url),

    1000

  );

  if (typeof window.gtag === "function") {

    window.gtag("event", "threat360_export", {

      event_category: "Nanobricks Tools",

      event_label: "json_report"

    });

  }

}


/* ==========================================
   EVENT LISTENERS
========================================== */

searchForm.addEventListener("submit", event => {

  event.preventDefault();

  searchCVE(cveInput.value);

});

document.querySelectorAll(".example-btn").forEach(button => {

  button.addEventListener("click", () => {

    if (searchInProgress) return;

    cveInput.value = button.dataset.cve;

    searchCVE(button.dataset.cve);

  });

});

exportBtn.addEventListener("click", exportReport);
