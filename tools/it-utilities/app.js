
"use strict";

/* =========================================
   NANOBRICKS IT UTILITIES
   Version 1.0.0
========================================= */

const $ = id => document.getElementById(id);

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

let activeTool = null;
let activeCategory = "all";
let busy = false;

/* =========================================
   FIELD CONFIGURATION HELPERS
========================================= */

function field(id, label, example = "", type = "text") {

  return { id, label, example, type };

}

function choice(id, label, options, example) {

  return {
    id,
    label,
    type: "select",
    options,
    example
  };

}

/* =========================================
   TOOL CONFIGURATION

   Each tool has:
   - Name and category
   - Description
   - Input fields
   - Processing function
========================================= */

const tools = [

  {
    id: "subnet",
    name: "IPv4 Subnet Calculator",
    category: "network",
    icon: "bi-diagram-3",
    description: "Calculate network, broadcast, subnet mask and usable host addresses.",
    fields: [
      field("ip", "IPv4 address", "192.168.1.45"),
      field("prefix", "CIDR prefix (0–32)", "24", "number")
    ],
    run: v => calculateSubnet(v.ip, v.prefix)
  },

  {
    id: "cidr",
    name: "CIDR Calculator",
    category: "network",
    icon: "bi-calculator",
    description: "Calculate an IPv4 address range using CIDR notation.",
    fields: [
      field("cidr", "IPv4 CIDR", "10.0.0.0/16")
    ],
    run: v => {

      const parts = v.cidr.trim().split("/");

      if (parts.length !== 2) {
        throw new Error("Enter CIDR notation such as 10.0.0.0/16.");
      }

      return calculateSubnet(parts[0], parts[1]);

    }
  },

  {
    id: "ip-check",
    name: "Public / Private IP Checker",
    category: "network",
    icon: "bi-globe",
    description: "Identify private, public-candidate and special-purpose IPv4 addresses.",
    fields: [
      field("ip", "IPv4 address", "192.168.1.10")
    ],
    run: v => classifyIP(v.ip)
  },

  {
    id: "ip-converter",
    name: "IP Address Converter",
    category: "network",
    icon: "bi-arrow-left-right",
    description: "Convert IPv4 addresses into decimal, binary and hexadecimal representations.",
    fields: [
      field("ip", "IPv4 address", "192.168.1.1")
    ],
    run: v => convertIP(v.ip)
  },

  {
    id: "mac",
    name: "MAC Address Validator",
    category: "network",
    icon: "bi-fingerprint",
    description: "Validate and normalize 48-bit MAC addresses.",
    fields: [
      field("mac", "MAC address", "02:1A:2B:3C:4D:5E")
    ],
    run: v => validateMAC(v.mac)
  },

  {
    id: "port",
    name: "Port Reference Lookup",
    category: "network",
    icon: "bi-hdd-network",
    description: "Look up common network service ports.",
    fields: [
      field("port", "Port number (0–65535)", "443", "number")
    ],
    hint: "This is an offline reference, not a live port scanner.",
    run: v => lookupPort(v.port)
  },

  {
    id: "dns",
    name: "DNS Lookup",
    category: "network",
    icon: "bi-search",
    description: "Retrieve public DNS records for a domain.",
    fields: [
      field("domain", "Public domain name", "example.com"),
      choice("type", "Record type",
        ["A", "AAAA", "MX", "TXT", "NS", "CNAME", "SOA", "CAA"],
        "A")
    ],
    hint: "The domain and record type are sent to Google Public DNS. Do not enter confidential internal hostnames.",
    run: v => lookupDNS(v.domain, v.type)
  },

  {
    id: "json-format",
    name: "JSON Formatter",
    category: "developer",
    icon: "bi-braces",
    description: "Format or minify JSON data.",
    fields: [
      field("text", "JSON input", '{"name":"Nanobricks","active":true}', "textarea"),
      choice("mode", "Output format",
        ["Pretty print", "Minify"], "Pretty print")
    ],
    run: v => JSON.stringify(
      JSON.parse(v.text),
      null,
      v.mode === "Minify" ? 0 : 2
    )
  },

  {
    id: "json-validate",
    name: "JSON Validator",
    category: "developer",
    icon: "bi-file-earmark-check",
    description: "Check whether a JSON document has valid syntax.",
    fields: [
      field("text", "JSON input", '{"status":"success"}', "textarea")
    ],
    run: v => validateJSON(v.text)
  },

  {
    id: "xml",
    name: "XML Formatter",
    category: "developer",
    icon: "bi-file-earmark-code",
    description: "Format well-formed XML while preserving mixed text content.",
    fields: [
      field("text", "XML input",
        "<company><name>Nanobricks</name><type>Technology</type></company>",
        "textarea")
    ],
    run: v => formatXML(v.text)
  },

  {
    id: "base64",
    name: "Base64 Encoder / Decoder",
    category: "developer",
    icon: "bi-code-slash",
    description: "Encode UTF-8 text into Base64 or decode Base64 text.",
    fields: [
      field("text", "Input text", "Hello Nanobricks", "textarea"),
      choice("mode", "Operation", ["Encode", "Decode"], "Encode")
    ],
    hint: "Base64 is encoding, not encryption.",
    run: v => v.mode === "Encode"
      ? encodeBase64(v.text)
      : decodeBase64(v.text)
  },

  {
    id: "url",
    name: "URL Encoder / Decoder",
    category: "developer",
    icon: "bi-link-45deg",
    description: "Encode or decode URL components.",
    fields: [
      field("text", "Input text", "hello world@example.com", "textarea"),
      choice("mode", "Operation", ["Encode", "Decode"], "Encode")
    ],
    run: v => v.mode === "Encode"
      ? encodeURIComponent(v.text)
      : decodeURIComponent(v.text)
  },

  {
    id: "jwt",
    name: "JWT Decoder",
    category: "security",
    icon: "bi-key",
    description: "Inspect JWT headers, payloads and timestamp claims.",
    fields: [
      field("token", "JWT token",
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.AA",
        "textarea")
    ],
    hint: "Decoding does not verify a signature, issuer, audience or token validity. The example is an unsigned demonstration value with a placeholder signature.",
    run: v => decodeJWT(v.token)
  },

  {
    id: "hash",
    name: "Hash Generator",
    category: "security",
    icon: "bi-hash",
    description: "Calculate SHA-256, SHA-384 or SHA-512 hashes.",
    fields: [
      field("text", "Input text", "Nanobricks", "textarea"),
      choice("algorithm", "Hash algorithm",
        ["SHA-256", "SHA-384", "SHA-512"], "SHA-256")
    ],
    hint: "Hashes are not reversible encryption. Raw SHA hashes are not recommended for password storage.",
    run: v => generateHash(v.text, v.algorithm)
  },

  {
    id: "password",
    name: "Password Generator",
    category: "security",
    icon: "bi-lock",
    description: "Generate random passwords using browser cryptography.",
    fields: [
      field("length", "Password length (12–128)", "24", "number"),
      field("count", "Number of passwords (1–20)", "3", "number"),
      choice("characters", "Character set",
        ["Letters + numbers + symbols", "Letters + numbers"],
        "Letters + numbers + symbols")
    ],
    hint: "Use unique passwords and store them in a trusted password manager.",
    run: v => generatePasswords(v)
  },

  {
    id: "password-strength",
    name: "Password Strength Checker",
    category: "security",
    icon: "bi-shield-check",
    description: "Estimate password quality using basic local rules.",
    fields: [
      field("password", "Sample password", "ExamplePassword123!", "password")
    ],
    hint: "Use a sample password rather than a real account password. This tool does not check breach databases.",
    run: v => checkPassword(v.password)
  },

  {
    id: "uuid",
    name: "UUID Generator",
    category: "developer",
    icon: "bi-fingerprint",
    description: "Generate cryptographically random UUID version 4 identifiers.",
    fields: [
      field("count", "Number of UUIDs (1–100)", "5", "number")
    ],
    run: v => generateUUIDs(v.count)
  },

  {
    id: "timestamp",
    name: "Unix Timestamp Converter",
    category: "converter",
    icon: "bi-clock",
    description: "Convert Unix timestamps and ISO date strings.",
    fields: [
      choice("mode", "Conversion",
        ["Unix seconds to date", "Unix milliseconds to date",
         "ISO date to Unix", "Current timestamp"],
        "Unix seconds to date"),
      field("value", "Timestamp or ISO date", "1700000000")
    ],
    hint: "For ISO date conversion, include Z or a timezone offset.",
    run: v => convertTimestamp(v.mode, v.value)
  },

  {
    id: "storage",
    name: "Storage Unit Converter",
    category: "converter",
    icon: "bi-device-hdd",
    description: "Convert between decimal and binary storage units.",
    fields: [
      field("value", "Storage amount", "500", "number"),
      choice("from", "From",
        ["B", "KB", "MB", "GB", "TB", "KiB", "MiB", "GiB", "TiB"], "GB"),
      choice("to", "To",
        ["B", "KB", "MB", "GB", "TB", "KiB", "MiB", "GiB", "TiB"], "GiB")
    ],
    run: v => convertStorage(v)
  },

  {
    id: "number-base",
    name: "Number Base Converter",
    category: "converter",
    icon: "bi-123",
    description: "Convert integers between binary, octal, decimal and hexadecimal.",
    fields: [
      field("value", "Number", "255"),
      choice("base", "Input number base",
        ["2", "8", "10", "16"], "10")
    ],
    run: v => convertNumberBase(v.value, v.base)
  }

];

/* =========================================
   GENERAL HELPERS
========================================= */

function integer(value, minimum, maximum, label) {

  const text = String(value).trim();

  const number = Number(text);

  if (
    !/^\d+$/.test(text) ||
    !Number.isSafeInteger(number) ||
    number < minimum ||
    number > maximum
  ) {

    throw new Error(
      `${label} must be an integer from ${minimum} to ${maximum}.`
    );

  }

  return number;

}

function json(value) {

  return JSON.stringify(value, null, 2);

}

function setStatus(message, type = "") {

  $("statusMessage").textContent = message;

  $("statusMessage").className =
    "it-status " + type;

}

/* =========================================
   IPV4 AND SUBNET CALCULATIONS
========================================= */

function ipToNumber(ip) {

  const parts = ip.trim().split(".");

  if (
    parts.length !== 4 ||
    parts.some(part =>
      !/^(0|[1-9]\d{0,2})$/.test(part) ||
      Number(part) > 255
    )
  ) {

    throw new Error("Enter a valid IPv4 address.");

  }

  return parts.reduce(
    (number, part) => number * 256 + Number(part),
    0
  );

}

function numberToIP(number) {

  return [
    (number >>> 24) & 255,
    (number >>> 16) & 255,
    (number >>> 8) & 255,
    number & 255
  ].join(".");

}

function calculateSubnet(ip, prefixValue) {

  const address = ipToNumber(ip);

  const prefix = integer(
    prefixValue, 0, 32, "CIDR prefix"
  );

  const size = 2 ** (32 - prefix);

  const network = Math.floor(address / size) * size;

  const last = network + size - 1;

  const mask = 4294967295 - (size - 1);

  const firstHost = prefix >= 31
    ? network
    : network + 1;

  const lastHost = prefix >= 31
    ? last
    : last - 1;

  return json({

    input: `${numberToIP(address)}/${prefix}`,

    network: `${numberToIP(network)}/${prefix}`,

    subnetMask: numberToIP(mask),

    wildcardMask: numberToIP(size - 1),

    broadcast: prefix >= 31
      ? "Not applicable"
      : numberToIP(last),

    firstHost: numberToIP(firstHost),

    lastHost: numberToIP(lastHost),

    totalAddresses: size,

    usableHosts: prefix >= 31 ? size : size - 2,

    note: prefix === 31
      ? "Both addresses may be used on an RFC 3021 point-to-point link."
      : prefix === 32
        ? "Single host route."
        : "Conventional IPv4 subnet calculation."

  });

}

/* =========================================
   IP CLASSIFICATION
========================================= */

function classifyIP(ip) {

  const number = ipToNumber(ip);

  const ranges = [

    ["0.0.0.0", 8, "This network / special purpose"],
    ["10.0.0.0", 8, "Private — RFC 1918"],
    ["100.64.0.0", 10, "Shared address space — CGNAT"],
    ["127.0.0.0", 8, "Loopback"],
    ["169.254.0.0", 16, "Link-local"],
    ["172.16.0.0", 12, "Private — RFC 1918"],
    ["192.0.0.0", 24, "IETF protocol assignments"],
    ["192.0.2.0", 24, "Documentation"],
    ["192.88.99.0", 24, "Special-purpose / transition"],
    ["192.168.0.0", 16, "Private — RFC 1918"],
    ["198.18.0.0", 15, "Benchmark testing"],
    ["198.51.100.0", 24, "Documentation"],
    ["203.0.113.0", 24, "Documentation"],
    ["224.0.0.0", 4, "Multicast"],
    ["240.0.0.0", 4, "Reserved / special purpose"]

  ];

  let classification = "Public address candidate";

  for (const [base, prefix, label] of ranges) {

    const size = 2 ** (32 - prefix);

    const start = ipToNumber(base);

    if (number >= start && number < start + size) {

      classification = label;
      break;

    }

  }

  if (number === 4294967295) {

    classification = "Limited broadcast";

  }

  return json({

    address: numberToIP(number),

    classification,

    note: "Basic range classification only. Not a complete IANA registry, routing or internet reachability check."

  });

}

function convertIP(ip) {

  const number = ipToNumber(ip);

  const normalized = numberToIP(number);

  return json({

    ipv4: normalized,

    decimal: number,

    binary: normalized.split(".")
      .map(part => Number(part).toString(2).padStart(8, "0"))
      .join("."),

    hexadecimal: "0x" +
      number.toString(16).padStart(8, "0").toUpperCase()

  });

}

/* =========================================
   MAC ADDRESS VALIDATOR
========================================= */

function validateMAC(value) {

  const mac = value.trim();

  const valid =

    /^[0-9a-f]{12}$/i.test(mac) ||

    /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(mac) ||

    /^([0-9a-f]{2}-){5}[0-9a-f]{2}$/i.test(mac) ||

    /^([0-9a-f]{4}\.){2}[0-9a-f]{4}$/i.test(mac);

  if (!valid) {

    throw new Error("Invalid 48-bit MAC address.");

  }

  const clean = mac.replace(/[:.-]/g, "").toUpperCase();

  const first = parseInt(clean.slice(0, 2), 16);

  return json({

    valid: true,

    normalized: clean.match(/.{2}/g).join(":"),

    addressType: clean === "FFFFFFFFFFFF"
      ? "Broadcast"
      : first & 1 ? "Multicast" : "Unicast",

    administration: first & 2
      ? "Locally administered"
      : "Universally administered"

  });

}

/* =========================================
   COMMON PORT REFERENCE
========================================= */

const commonPorts = {

  20: "FTP data — TCP",
  21: "FTP control — TCP",
  22: "SSH / SFTP — TCP",
  23: "Telnet — TCP",
  25: "SMTP — TCP",
  53: "DNS — TCP/UDP",
  67: "DHCP server — UDP",
  68: "DHCP client — UDP",
  80: "HTTP — TCP",
  110: "POP3 — TCP",
  123: "NTP — UDP",
  135: "Microsoft RPC — commonly TCP",
  139: "NetBIOS session service — TCP",
  143: "IMAP — TCP",
  161: "SNMP — commonly UDP",
  162: "SNMP traps — commonly UDP",
  389: "LDAP — TCP/UDP",
  443: "HTTPS — TCP; HTTP/3 commonly UDP",
  445: "SMB — TCP",
  465: "SMTP implicit TLS — TCP",
  514: "Syslog — commonly UDP",
  587: "Mail submission — TCP",
  636: "LDAPS — TCP",
  993: "IMAP over TLS — TCP",
  995: "POP3 over TLS — TCP",
  1433: "Microsoft SQL Server — TCP",
  1521: "Oracle Database — common TCP port",
  2049: "NFS — TCP/UDP",
  3306: "MySQL — TCP",
  3389: "RDP — TCP/UDP",
  5432: "PostgreSQL — TCP",
  5672: "AMQP — TCP",
  5900: "VNC — common TCP port",
  6379: "Redis — TCP",
  6443: "Kubernetes API — common TCP port",
  8080: "Alternative HTTP / proxy — common TCP port",
  8443: "Alternative HTTPS — common TCP port",
  9200: "Elasticsearch HTTP API — common TCP port",
  27017: "MongoDB — common TCP port"

};

function lookupPort(value) {

  const port = integer(value, 0, 65535, "Port");

  return json({

    port,

    commonService: commonPorts[port] ||
      "Not included in the built-in reference",

    category: port === 0
      ? "Reserved"
      : port <= 1023
        ? "System / well-known port range"
        : port <= 49151
          ? "User / registered port range"
          : "Dynamic / private port range",

    note: "Port numbers do not prove which service is running. No network scan was performed."

  });

}

/* =========================================
   PUBLIC DNS LOOKUP
========================================= */

async function lookupDNS(domain, type) {

  const name = domain.trim().toLowerCase()
    .replace(/\.$/, "");

  if (
    name.length > 253 ||
    !name.includes(".") ||
    !name.split(".").every(label =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)
    ) ||
    /^\d+$/.test(name.split(".").pop()) ||
    /\.(local|internal|localhost|test|invalid)$/.test(name)
  ) {

    throw new Error("Enter a valid public domain name.");

  }

  const url = new URL("https://dns.google/resolve");

  url.searchParams.set("name", name);
  url.searchParams.set("type", type);

  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    15000
  );

  try {

    const response = await fetch(url, {

      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer"

    });

    if (!response.ok) {

      throw new Error(
        `DNS provider returned HTTP ${response.status}.`
      );

    }

    const data = await response.json();

    const statuses = {
      0: "NOERROR",
      1: "FORMERR",
      2: "SERVFAIL",
      3: "NXDOMAIN",
      4: "NOTIMP",
      5: "REFUSED"
    };

    return json({

      provider: "Google Public DNS",

      domain: name,

      recordType: type,

      status: statuses[data.Status] ||
        `DNS status ${data.Status}`,

      authenticatedData: data.AD === true,

      answers: data.Answer || [],

      authority: data.Authority || [],

      truncated: data.TC === true,

      retrievedAt: new Date().toISOString()

    });

  } catch (error) {

    if (error.name === "AbortError") {

      throw new Error("DNS lookup timed out.");

    }

    if (error instanceof TypeError) {

      throw new Error(
        "Unable to reach the DNS provider. Check your internet connection."
      );

    }

    throw error;

  } finally {

    clearTimeout(timer);

  }

}

/* =========================================
   JSON VALIDATOR
========================================= */

function validateJSON(text) {

  const value = JSON.parse(text);

  return json({

    valid: true,

    rootType: value === null
      ? "null"
      : Array.isArray(value)
        ? "array"
        : typeof value,

    inputBytes: encoder.encode(text).length,

    message: "JSON syntax is valid."

  });

}

/* =========================================
   XML FORMATTER
========================================= */

function formatXML(text) {

  if (/<!DOCTYPE|<!ENTITY/i.test(text)) {

    throw new Error(
      "DTD and entity declarations are not supported."
    );

  }

  const doc = new DOMParser()
    .parseFromString(text, "application/xml");

  if (doc.querySelector("parsererror")) {

    throw new Error("Invalid XML syntax.");

  }

  const serializer = new XMLSerializer();

  function indentElement(node, depth, preserveSpace = false) {

    if (node.nodeType !== 1) return;

    const space = node.getAttributeNS(
      "http://www.w3.org/XML/1998/namespace",
      "space"
    );

    const preserve = space === "preserve" ||
      (space !== "default" && preserveSpace);

    if (preserve) return;

    const children = Array.from(node.childNodes);

    const hasText = children.some(child =>
      child.nodeType === 4 ||
      (child.nodeType === 3 && child.nodeValue.trim())
    );

    if (hasText) return;

    if (!children.some(child => child.nodeType === 1)) {
      return;
    }

    children.forEach(child => {

      if (
        child.nodeType === 3 &&
        !child.nodeValue.trim()
      ) {

        child.remove();

      }

    });

    Array.from(node.childNodes).forEach(child => {

      node.insertBefore(

        doc.createTextNode(
          "\n" + "  ".repeat(depth + 1)
        ),

        child

      );

      indentElement(child, depth + 1, preserve);

    });

    node.appendChild(
      doc.createTextNode(
        "\n" + "  ".repeat(depth)
      )
    );

  }

  indentElement(doc.documentElement, 0);

  return serializer.serializeToString(doc);

}

/* =========================================
   BASE64 CONVERSION
========================================= */

function encodeBase64(text) {

  const bytes = encoder.encode(text);

  let binary = "";

  for (const byte of bytes) {

    binary += String.fromCharCode(byte);

  }

  return btoa(binary);

}

function decodeBase64(text) {

  const normalized = text
    .replace(/\s/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = normalized.padEnd(
    Math.ceil(normalized.length / 4) * 4,
    "="
  );

  const binary = atob(padded);

  const bytes = Uint8Array.from(
    binary,
    char => char.charCodeAt(0)
  );

  return decoder.decode(bytes);

}

/* =========================================
   JWT DECODER
========================================= */

function decodeJWT(token) {

  const parts = token.trim().split(".");

  if (parts.length !== 3 || !parts[0] || !parts[1]) {

    throw new Error(
      "Expected a JWT with three dot-separated segments."
    );

  }

  const header = JSON.parse(
    decodeBase64(parts[0])
  );

  const payload = JSON.parse(
    decodeBase64(parts[1])
  );

  for (const value of [header, payload]) {

    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    ) {

      throw new Error("JWT header and payload must be JSON objects.");

    }

  }

  const dates = {};

  for (const claim of ["iat", "nbf", "exp"]) {

    if (Number.isFinite(payload[claim])) {

      const date = new Date(payload[claim] * 1000);

      dates[claim] = Number.isNaN(date.getTime())
        ? "Invalid timestamp"
        : date.toISOString();

    }

  }

  return json({

    signatureVerified: false,

    header,

    payload,

    timestampClaims: dates,

    expirationClaimStatus: Number.isFinite(payload.exp)
      ? payload.exp <= Date.now() / 1000
        ? "Expiration time has passed"
        : "Expiration time has not passed"
      : "No numeric expiration claim",

    warning: "Decoded claims are untrusted. Signature and token validity have not been verified."

  });

}

/* =========================================
   CRYPTOGRAPHIC HASHES
========================================= */

async function generateHash(text, algorithm) {

  if (!window.crypto?.subtle) {

    throw new Error(
      "Hash generation requires HTTPS or a supported localhost connection."
    );

  }

  const buffer = await crypto.subtle.digest(
    algorithm,
    encoder.encode(text)
  );

  const hash = Array.from(new Uint8Array(buffer))

    .map(byte => byte.toString(16).padStart(2, "0"))

    .join("");

  return hash;

}

/* =========================================
   SECURE RANDOM NUMBER

   Rejection sampling avoids modulo bias.
========================================= */

function secureRandom(maximum) {

  const limit =
    Math.floor(4294967296 / maximum) * maximum;

  const buffer = new Uint32Array(1);

  do {

    crypto.getRandomValues(buffer);

  } while (buffer[0] >= limit);

  return buffer[0] % maximum;

}

/* =========================================
   PASSWORD GENERATOR
========================================= */

function generatePasswords(values) {

  const length = integer(
    values.length, 12, 128, "Password length"
  );

  const count = integer(
    values.count, 1, 20, "Password count"
  );

  const groups = [

    "abcdefghijklmnopqrstuvwxyz",

    "ABCDEFGHIJKLMNOPQRSTUVWXYZ",

    "0123456789"

  ];

  if (values.characters.includes("symbols")) {

    groups.push("!@#$%^&*()-_=+[]{}?");

  }

  const pool = groups.join("");

  const passwords = [];

  for (let i = 0; i < count; i++) {

    let password;

    do {

      password = "";

      for (let j = 0; j < length; j++) {

        password += pool[secureRandom(pool.length)];

      }

    } while (

      !groups.every(group =>

        [...password].some(char =>
          group.includes(char)
        )

      )

    );

    passwords.push(password);

  }

  return passwords.join("\n");

}

/* =========================================
   BASIC PASSWORD STRENGTH CHECK
========================================= */

function checkPassword(password) {

  if (!password) {

    throw new Error("Enter a sample password.");

  }

  const length = [...password].length;

  const lower = /[a-z]/.test(password);

  const upper = /[A-Z]/.test(password);

  const digits = /\d/.test(password);

  const symbols = /[^a-zA-Z0-9\s]/.test(password);

  const variety = [
    lower, upper, digits, symbols
  ].filter(Boolean).length;

  const commonPattern =

    /password|qwerty|123456|admin|letmein|welcome/i
      .test(password) ||

    /(.)\1{3,}/u.test(password);

  let rating = "Weak";

  if (!commonPattern) {

    if (length >= 20) {

      rating = "Good length";

    } else if (length >= 15 && variety >= 3) {

      rating = "Moderate to good";

    } else if (length >= 12) {

      rating = "Moderate";

    }

  }

  return json({

    length,

    containsLowercase: lower,

    containsUppercase: upper,

    containsNumbers: digits,

    containsSymbols: symbols,

    commonPatternDetected: commonPattern,

    heuristicRating: rating,

    recommendations: [

      "Prefer long, unique passwords or passphrases.",

      "Use a trusted password manager.",

      "Enable multi-factor authentication.",

      "Avoid reused or predictable passwords."

    ],

    limitation: "Basic heuristic only. No breach lookup, entropy guarantee or account security verification."

  });

}

/* =========================================
   UUID GENERATOR
========================================= */

function generateUUIDs(value) {

  const count = integer(
    value, 1, 100, "UUID count"
  );

  const results = [];

  for (let i = 0; i < count; i++) {

    const bytes = crypto.getRandomValues(
      new Uint8Array(16)
    );

    bytes[6] = (bytes[6] & 15) | 64;

    bytes[8] = (bytes[8] & 63) | 128;

    const hex = Array.from(bytes)

      .map(byte => byte.toString(16).padStart(2, "0"))

      .join("");

    results.push([

      hex.slice(0, 8),

      hex.slice(8, 12),

      hex.slice(12, 16),

      hex.slice(16, 20),

      hex.slice(20)

    ].join("-"));

  }

  return results.join("\n");

}

/* =========================================
   TIMESTAMP CONVERTER
========================================= */

function convertTimestamp(mode, input) {

  let date;

  const text = input.trim();

  if (mode === "Current timestamp") {

    date = new Date();

  } else if (mode === "ISO date to Unix") {

    if (
      !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i
        .test(text)
    ) {

      throw new Error(
        "Enter an ISO date with timezone, such as 2026-12-03T12:00:00Z."
      );

    }

    date = new Date(text);

  } else {

    const number = Number(text);

    if (!text || !Number.isFinite(number)) {

      throw new Error("Enter a valid numeric timestamp.");

    }

    date = new Date(

      mode === "Unix seconds to date"
        ? number * 1000
        : number

    );

  }

  if (Number.isNaN(date.getTime())) {

    throw new Error("Invalid date or timestamp.");

  }

  return json({

    utc: date.toISOString(),

    localTime: date.toLocaleString(),

    localTimezone:
      Intl.DateTimeFormat().resolvedOptions().timeZone,

    unixSeconds: Math.floor(date.getTime() / 1000),

    unixMilliseconds: date.getTime()

  });

}

/* =========================================
   STORAGE CONVERTER
========================================= */

function convertStorage(values) {

  const units = {

    B: 1,

    KB: 1000,
    MB: 1000 ** 2,
    GB: 1000 ** 3,
    TB: 1000 ** 4,

    KiB: 1024,
    MiB: 1024 ** 2,
    GiB: 1024 ** 3,
    TiB: 1024 ** 4

  };

  const amount = Number(values.value);

  if (
    !values.value.trim() ||
    !Number.isFinite(amount) ||
    amount < 0
  ) {

    throw new Error("Enter a valid non-negative storage amount.");

  }

  const bytes = amount * units[values.from];

  const result = bytes / units[values.to];

  if (!Number.isFinite(result)) {

    throw new Error("Storage amount is too large.");

  }

  return [

    `Input: ${amount} ${values.from}`,

    `Output: ${Number(result.toPrecision(12))} ${values.to}`,

    `Bytes: ${Number(bytes.toPrecision(15))}`,

    "",

    "Decimal units use powers of 1000.",

    "Binary units use powers of 1024.",

    "Results use JavaScript numeric precision."

  ].join("\n");

}

/* =========================================
   NUMBER BASE CONVERTER
========================================= */

function convertNumberBase(input, baseValue) {

  const base = Number(baseValue);

  let text = input.trim().toLowerCase();

  if (text.length > 256) {

    throw new Error("Maximum input length is 256 characters.");

  }

  const negative = text.startsWith("-");

  if (negative) {

    text = text.slice(1);

  }

  if (base === 16) text = text.replace(/^0x/, "");

  if (base === 2) text = text.replace(/^0b/, "");

  if (base === 8) text = text.replace(/^0o/, "");

  const patterns = {

    2: /^[01]+$/,

    8: /^[0-7]+$/,

    10: /^\d+$/,

    16: /^[0-9a-f]+$/

  };

  if (!patterns[base]?.test(text)) {

    throw new Error("Invalid number for the selected base.");

  }

  const prefixes = {

    2: "0b",

    8: "0o",

    10: "",

    16: "0x"

  };

  let number = BigInt(prefixes[base] + text);

  if (negative) {

    number = -number;

  }

  return json({

    binary: number.toString(2),

    octal: number.toString(8),

    decimal: number.toString(10),

    hexadecimal: number.toString(16).toUpperCase()

  });

}

/* =========================================
   RENDER TOOL BUTTONS
========================================= */

function renderTools() {

  const grid = $("toolGrid");

  grid.replaceChildren();

  const query = $("toolSearch").value
    .trim()
    .toLowerCase();

  const filtered = tools.filter(tool =>

    (

      activeCategory === "all" ||

      tool.category === activeCategory

    ) &&

    (

      tool.name.toLowerCase().includes(query) ||

      tool.description.toLowerCase().includes(query)

    )

  );

  $("emptyMessage").hidden =
    filtered.length !== 0;

  filtered.forEach(tool => {

    const button = document.createElement("button");

    button.type = "button";

    button.className = "it-tool-button";

    button.disabled = busy;

    const selected = activeTool?.id === tool.id;

    button.classList.toggle("active", selected);

    button.setAttribute(
      "aria-pressed",
      String(selected)
    );

    const icon = document.createElement("i");

    icon.className =
      `bi ${tool.icon} it-icon-${tool.category}`;

    icon.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");

    label.textContent = tool.name;

    button.append(icon, label);

    button.addEventListener("click", () => {

      if (busy) return;

      selectTool(tool.id);

      $("workspace").scrollIntoView({

        behavior: window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches ? "auto" : "smooth",

        block: "start"

      });

    });

    grid.appendChild(button);

  });

}

/* =========================================
   BUILD DYNAMIC INPUT FIELDS
========================================= */

function buildFields(fields) {

  const container = $("dynamicFields");

  container.replaceChildren();

  fields.forEach(config => {

    const wrapper = document.createElement("div");

    wrapper.className = "it-field";

    const label = document.createElement("label");

    label.htmlFor = "field-" + config.id;

    label.textContent = config.label;

    let input;

    if (config.type === "select") {

      input = document.createElement("select");

      config.options.forEach(value => {

        const option = document.createElement("option");

        option.value = value;
        option.textContent = value;

        input.appendChild(option);

      });

      input.value = config.example;

    } else if (config.type === "textarea") {

      input = document.createElement("textarea");

      input.rows = 7;

      input.maxLength = 1000000;

      input.placeholder = "Enter your input here...";

      input.spellcheck = false;

    } else {

      input = document.createElement("input");

      input.type = config.type;

      input.placeholder = config.type === "password"
        ? "Enter a sample password"
        : config.example;

      input.autocomplete = "off";

      input.spellcheck = false;

      if (config.type === "number") {

        input.step = "any";

      } else {

        input.maxLength = 100000;

      }

    }

    input.id = "field-" + config.id;

    input.name = config.id;

    input.addEventListener("input", () => {

      clearResult();

      setStatus("Input changed. Run the tool again.");

    });

    wrapper.append(label, input);

    container.appendChild(wrapper);

  });

}

/* =========================================
   SELECT TOOL
========================================= */

function selectTool(id) {

  if (busy) return;

  activeTool = tools.find(tool => tool.id === id);

  $("toolTitle").textContent = activeTool.name;

  $("toolDescription").textContent =
    activeTool.description;

  $("categoryLabel").textContent =
    activeTool.category.toUpperCase();

  $("toolHint").textContent =

    activeTool.hint ||

    "This utility processes your input locally in the browser.";

  buildFields(activeTool.fields);

  clearResult();

  setStatus("Enter the required information to begin.");

  renderTools();

}

/* =========================================
   EXAMPLE AND RESET
========================================= */

function loadExample() {

  if (busy) return;

  activeTool.fields.forEach(config => {

    $("field-" + config.id).value = config.example;

  });

  clearResult();

  setStatus("Sample input loaded. Click Run Tool.");

}

function clearResult() {

  $("resultOutput").value = "";

  $("copyBtn").disabled = true;

  $("downloadBtn").disabled = true;

}

/* =========================================
   BUSY STATE
========================================= */

function setBusy(value) {

  busy = value;

  document.querySelectorAll(

    ".it-page button, .it-page input, " +
    ".it-page select, #dynamicFields textarea"

  ).forEach(element => {

    element.disabled = value;

  });

  const hasResult =
    $("resultOutput").value.length > 0;

  $("copyBtn").disabled =
    value || !hasResult;

  $("downloadBtn").disabled =
    value || !hasResult;

}

/* =========================================
   RUN SELECTED TOOL
========================================= */

async function runTool(event) {

  event.preventDefault();

  if (!activeTool || busy) return;

  const values = {};

  activeTool.fields.forEach(config => {

    values[config.id] =
      $("field-" + config.id).value;

  });

  clearResult();

  setBusy(true);

  setStatus("Processing...");

  try {

    const result = await activeTool.run(values);

    $("resultOutput").value = String(result);

    setStatus("Operation completed successfully.", "success");

    /*
      Analytics records only the utility name.
      Input values and results are not included.
    */

    if (typeof window.gtag === "function") {

      window.gtag("event", "it_utility_run", {

        event_category: "IT Utilities",

        event_label: activeTool.id

      });

    }

  } catch (error) {

    clearResult();

    setStatus(

      error.message || "Unable to process input.",

      "error"

    );

  } finally {

    setBusy(false);

  }

}

/* =========================================
   COPY AND DOWNLOAD
========================================= */

async function copyResult() {

  const output = $("resultOutput").value;

  if (!output) return;

  try {

    await navigator.clipboard.writeText(output);

    setStatus("Result copied to clipboard.", "success");

  } catch {

    $("resultOutput").focus();

    $("resultOutput").select();

    setStatus("Press Ctrl + C to copy the selected result.");

  }

}

function downloadResult() {

  const output = $("resultOutput").value;

  if (!output) return;

  if (
    activeTool.id === "password" &&
    !window.confirm(
      "This downloads passwords as an unencrypted text file. Continue?"
    )
  ) {

    return;

  }

  const blob = new Blob(

    [output],

    { type: "text/plain;charset=utf-8" }

  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    `nanobricks-${activeTool.id}-result.txt`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(() => {

    URL.revokeObjectURL(url);

  }, 1000);

  setStatus("Download started.", "success");

}

/* =========================================
   EVENT LISTENERS
========================================= */

document.querySelectorAll(".it-filter")
  .forEach(button => {

    button.addEventListener("click", () => {

      if (busy) return;

      activeCategory = button.dataset.category;

      document.querySelectorAll(".it-filter")
        .forEach(item => {

          const selected = item === button;

          item.classList.toggle("active", selected);

          item.setAttribute(
            "aria-pressed",
            String(selected)
          );

        });

      renderTools();

    });

  });

$("toolSearch").addEventListener("input", renderTools);

$("toolForm").addEventListener("submit", runTool);

$("exampleBtn").addEventListener("click", loadExample);

$("resetBtn").addEventListener("click", () => {

  selectTool(activeTool.id);

});

$("copyBtn").addEventListener("click", copyResult);

$("downloadBtn").addEventListener("click", downloadResult);

/* =========================================
   APPLICATION STARTUP
========================================= */

selectTool("subnet");
