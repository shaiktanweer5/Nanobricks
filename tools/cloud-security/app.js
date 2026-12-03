
"use strict";

/* =========================================
   NANOBRICKS CLOUD SECURITY TOOLS
   Version 1.0.0
========================================= */

const $ = id => document.getElementById(id);

const VERSION = "1.0.0";

const MAX_INPUT = 2000000;

const severities = [
  "Critical",
  "High",
  "Medium",
  "Low",
  "Info"
];

let activeTool = null;
let activeCategory = "all";
let currentReport = null;
let findings = [];
let generatedOutput = "";

/* =========================================
   COMMON HELPERS
========================================= */

function json(value) {
  return JSON.stringify(value, null, 2);
}

function list(value) {

  if (value === undefined || value === null) {
    return [];
  }

  return Array.isArray(value) ? value : [value];

}

function isObject(value) {

  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);

}

function requireObject(value, message) {

  if (!isObject(value)) {
    throw new Error(message);
  }

  return value;

}

function requireArray(value, message) {

  if (!Array.isArray(value)) {
    throw new Error(message);
  }

  return value;

}

function lower(value) {
  return String(value ?? "").toLowerCase();
}

function wildcard(value) {
  return typeof value === "string" && /[*?]/.test(value);
}

function allInternet(value) {

  return [
    "*",
    "0.0.0.0/0",
    "::/0",
    "internet",
    "any"
  ].includes(lower(value).trim());

}

function setStatus(message, type = "") {

  $("statusMessage").textContent = message;

  $("statusMessage").className =
    "cs-status " + type;

}

/* =========================================
   FINDING ENGINE
========================================= */

function finding(
  severity,
  title,
  location,
  evidence,
  recommendation
) {

  if (findings.length >= 1000) {
    throw new Error(
      "Too many findings. Analyze a smaller configuration."
    );
  }

  findings.push({

    id: `${activeTool.id.toUpperCase()}-${findings.length + 1}`,

    severity,

    title,

    location,

    evidence,

    recommendation

  });

}

function missing(location, field, recommendation) {

  finding(
    "Info",
    "Configuration value unavailable",
    location,
    `${field} is missing or unknown.`,
    recommendation
  );

}

function policyStatements(policy) {

  requireObject(
    policy,
    "Expected an IAM policy JSON object."
  );

  const statements = list(policy.Statement);

  if (!statements.length) {

    throw new Error(
      "Policy must contain a Statement object or array."
    );

  }

  statements.forEach((statement, index) => {

    requireObject(
      statement,
      `Invalid Statement at index ${index}.`
    );

    if (!["Allow", "Deny"].includes(statement.Effect)) {

      throw new Error(
        `Invalid or missing Effect in Statement[${index}].`
      );

    }

    if (
      !list(statement.Action).length &&
      !list(statement.NotAction).length
    ) {

      throw new Error(
        `Statement[${index}] requires Action or NotAction.`
      );

    }

  });

  return statements;

}

function publicPrincipal(principal) {

  if (principal === "*") return true;

  if (!isObject(principal)) return false;

  return list(principal.AWS).includes("*");

}

function hasCondition(statement) {

  return isObject(statement.Condition) &&
    Object.keys(statement.Condition).length > 0;

}

/* =========================================
   NETWORK PORT HELPERS
========================================= */

const sensitivePorts = [

  22,     // SSH
  23,     // Telnet
  135,    // RPC
  139,    // NetBIOS
  445,    // SMB
  1433,   // MSSQL
  1521,   // Oracle
  2375,   // Docker
  2379,   // etcd
  3306,   // MySQL
  3389,   // RDP
  5432,   // PostgreSQL
  5900,   // VNC
  6379,   // Redis
  6443,   // Kubernetes
  9200,   // Elasticsearch
  27017   // MongoDB

];

function includesSensitivePort(ports) {

  return list(ports).some(port => {

    const value = String(port).trim();

    if (value === "*") return true;

    const match = /^(\d+)(?:-(\d+))?$/.exec(value);

    if (!match) return false;

    const start = Number(match[1]);
    const end = Number(match[2] || match[1]);

    return sensitivePorts.some(
      sensitive => sensitive >= start && sensitive <= end
    );

  });

}

function reviewExposure(location, protocol, ports) {

  const proto = lower(protocol);

  const allProtocols = [
    "-1",
    "*",
    "all",
    "any"
  ].includes(proto);

  const allPorts = list(ports).includes("*") ||
    list(ports).includes("0-65535");

  const portProtocol = [
    "tcp", "udp", "6", "17"
  ].includes(proto);

  if (allProtocols) {

    finding(
      "Critical",
      "Unrestricted protocol exposure",
      location,
      "An allow rule permits all protocols from a broad internet source.",
      "Restrict source ranges, protocols and destination ports."
    );

  } else if (
    portProtocol &&
    (allPorts || includesSensitivePort(ports))
  ) {

    finding(
      "High",
      "Potential exposure of sensitive network services",
      location,
      "An internet-wide allow rule includes all ports or a selected sensitive port.",
      "Restrict administrative and database services to approved networks, VPNs or private connectivity."
    );

  } else {

    finding(
      "Medium",
      "Internet-wide inbound access",
      location,
      "An inbound allow rule uses a broad internet source.",
      "Confirm the service requires public access and apply appropriate application and network protections."
    );

  }

}

/* =========================================
   1. AWS IAM POLICY ANALYZER
========================================= */

function analyzeIAM(policy) {

  policyStatements(policy).forEach((statement, index) => {

    if (statement.Effect !== "Allow") return;

    const location = `Statement[${index}]`;

    const actions = list(statement.Action);
    const resources = list(statement.Resource);

    const conditioned = hasCondition(statement);

    if (
      actions.includes("*") &&
      resources.includes("*")
    ) {

      finding(
        conditioned ? "High" : "Critical",
        "Potential unrestricted IAM permissions",
        location,
        'Allow statement contains Action "*" and Resource "*".',
        "Replace broad permissions with explicitly required actions and scoped resources. Review conditions and effective policy evaluation."
      );

    } else {

      if (actions.some(wildcard)) {

        finding(
          "High",
          "Wildcard IAM action",
          location,
          "One or more allowed actions use wildcard matching.",
          "Use explicit service actions wherever possible."
        );

      }

      if (resources.includes("*")) {

        finding(
          "Medium",
          "Unscoped IAM resource",
          location,
          'Resource is set to "*".',
          "Scope resources where the action supports resource-level permissions."
        );

      }

    }

    if (statement.NotAction !== undefined) {

      finding(
        "High",
        "Allow policy uses NotAction",
        location,
        "NotAction can permit a broad set of actions.",
        "Review the resulting permission scope and prefer explicit actions when practical."
      );

    }

    if (statement.NotResource !== undefined) {

      finding(
        "High",
        "Allow policy uses NotResource",
        location,
        "NotResource can permit access outside excluded resources.",
        "Review the full resource scope and use explicit resource restrictions."
      );

    }

    const sensitiveActions = [

      "iam:passrole",
      "iam:createaccesskey",
      "iam:attachuserpolicy",
      "iam:attachrolepolicy",
      "iam:putrolepolicy",
      "iam:putuserpolicy",
      "iam:createpolicyversion",
      "iam:setdefaultpolicyversion"

    ];

    if (
      actions.some(action =>
        sensitiveActions.includes(lower(action))
      )
    ) {

      finding(
        "High",
        "Sensitive IAM permission",
        location,
        "The policy permits a selected identity or privilege-management action.",
        "Verify the operational requirement, resource restrictions and relevant conditions."
      );

    }

  });

}

/* =========================================
   2. AWS IAM POLICY GENERATOR
========================================= */

function generateIAM(input) {

  requireObject(
    input,
    "Expected an object containing actions and resources."
  );

  const actions = requireArray(
    input.actions,
    "Provide actions as an array."
  );

  const resources = requireArray(
    input.resources,
    "Provide resources as an array."
  );

  if (
    !actions.length ||
    actions.some(action =>
      typeof action !== "string" ||
      !/^[a-z0-9-]+:[a-zA-Z0-9]+$/.test(action)
    )
  ) {

    throw new Error(
      "Use explicit AWS actions such as s3:GetObject."
    );

  }

  if (
    !resources.length ||
    resources.some(resource =>
      typeof resource !== "string" ||
      !/^arn:[a-z0-9-]+:[a-z0-9-]+:[^:]*:[^:]*:.+$/i.test(resource) ||
      /[\r\n]/.test(resource)
    )
  ) {

    throw new Error(
      "Provide scoped resource ARNs. Bare wildcard resources are not supported by this generator."
    );

  }

  const statement = {

    Effect: "Allow",

    Action: [...new Set(actions)],

    Resource: [...new Set(resources)]

  };

  if (input.condition !== undefined) {

    statement.Condition = requireObject(
      input.condition,
      "Condition must be a JSON object."
    );

  }

  generatedOutput = json({

    Version: "2012-10-17",

    Statement: [statement]

  });

  finding(
    "Info",
    "IAM policy template generated",
    "Generated policy",
    "Explicit actions and resource ARN entries supplied.",
    "Validate the generated policy with AWS IAM Access Analyzer. Confirm action-resource compatibility and least-privilege requirements before deployment."
  );

  if (resources.some(wildcard)) {

    finding(
      "Medium",
      "Resource ARN contains wildcard matching",
      "Generated policy",
      "One or more resource ARNs contain wildcard characters.",
      "Confirm the wildcard scope matches only the intended resources."
    );

  }

}

/* =========================================
   3. AWS SECURITY GROUP ANALYZER
========================================= */

function analyzeSecurityGroups(input) {

  const groups = Array.isArray(input)
    ? input
    : input?.SecurityGroups !== undefined
      ? input.SecurityGroups
      : [input];

  requireArray(groups, "Expected SecurityGroups array.");

  if (!groups.length) {

    missing(
      "SecurityGroups",
      "Security groups",
      "Provide at least one security group configuration."
    );

    return;

  }

  groups.forEach((group, groupIndex) => {

    requireObject(group, "Invalid security group.");

    const rules = requireArray(

      group.IpPermissions,

      "Expected IpPermissions. Use AWS describe-security-groups JSON."

    );

    rules.forEach((rule, index) => {

      requireObject(rule, "Invalid security group rule.");

      const location =
        `SecurityGroups[${groupIndex}].IpPermissions[${index}]`;

      const sources = [

        ...list(rule.IpRanges).map(item => item?.CidrIp),

        ...list(rule.Ipv6Ranges).map(item => item?.CidrIpv6)

      ];

      if (!sources.some(allInternet)) return;

      const protocol = rule.IpProtocol;

      if (protocol === undefined) {

        missing(
          location,
          "IpProtocol",
          "Review the complete security group rule."
        );

        return;

      }

      let ports = [];

      if (
        Number.isInteger(rule.FromPort) &&
        Number.isInteger(rule.ToPort)
      ) {

        ports = [
          `${rule.FromPort}-${rule.ToPort}`
        ];

      } else if (
        ["tcp", "udp", "6", "17"].includes(lower(protocol))
      ) {

        missing(
          location,
          "Port range",
          "Provide FromPort and ToPort to assess sensitive service exposure."
        );

      }

      reviewExposure(location, protocol, ports);

    });

  });

}

/* =========================================
   4. AWS S3 BUCKET POLICY ANALYZER
========================================= */

function analyzeS3Policy(policy) {

  policyStatements(policy).forEach((statement, index) => {

    if (statement.Effect !== "Allow") return;

    const location = `Statement[${index}]`;

    if (publicPrincipal(statement.Principal)) {

      const conditioned = hasCondition(statement);

      const actions = list(statement.Action);

      const writeActions = [

        "s3:*",
        "*",
        "s3:putobject",
        "s3:deleteobject",
        "s3:putbucketpolicy",
        "s3:putobjectacl"

      ];

      const writeAccess = actions.some(action =>
        writeActions.includes(lower(action))
      );

      finding(
        conditioned
          ? "Medium"
          : writeAccess ? "Critical" : "High",

        "Potential public S3 bucket policy access",

        location,

        "An Allow statement uses a wildcard principal." +
        (conditioned ? " Conditions are present and require review." : ""),

        "Remove unnecessary public principals, validate conditions and enable appropriate S3 Block Public Access settings."

      );

    }

    if (statement.NotPrincipal !== undefined) {

      finding(
        "High",
        "Allow statement uses NotPrincipal",
        location,
        "NotPrincipal may grant access to principals outside the exclusion list.",
        "Review all potentially included principals and validate policy syntax and intent."
      );

    }

  });

  const statements = policyStatements(policy);

  const tlsDenyCandidate = statements.some(statement => {

    return statement.Effect === "Deny" &&

      publicPrincipal(statement.Principal) &&

      ["false", false].includes(
        statement.Condition?.Bool?.["aws:SecureTransport"]
      ) &&

      list(statement.Action).some(action =>
        ["*", "s3:*"].includes(lower(action))
      );

  });

  if (!tlsDenyCandidate) {

    finding(
      "Medium",
      "HTTPS-only policy pattern not identified",
      "Bucket policy",
      "A conventional deny rule for insecure transport was not found.",
      "Review whether the bucket policy should deny requests using aws:SecureTransport=false."
    );

  } else {

    finding(
      "Info",
      "HTTPS enforcement pattern identified",
      "Bucket policy",
      "A matching insecure-transport deny pattern exists.",
      "Confirm that the statement covers the required bucket and object resources and accounts for service-specific requirements."
    );

  }

}

/* =========================================
   5. AWS ARN PARSER
========================================= */

function parseARN(text) {

  const match =
    /^arn:([^:\s]+):([^:\s]+):([^:\s]*):([^:\s]*):(.+)$/
      .exec(text.trim());

  if (!match) {

    throw new Error("Enter a valid ARN structure.");

  }

  const [, partition, service, region, account, resource] = match;

  if (
    account &&
    !/^\d{12}$/.test(account)
  ) {

    throw new Error(
      "Expected an empty account field or a 12-digit AWS account ID."
    );

  }

  generatedOutput = json({

    partition,

    service,

    region: region || null,

    account: account || null,

    resource,

    containsWildcard: wildcard(resource),

    note: "Structural parsing only. Resource existence and service-specific ARN syntax are not verified."

  });

  if (wildcard(resource)) {

    finding(
      "Medium",
      "Wildcard ARN resource",
      "ARN resource component",
      "The resource identifier contains wildcard matching.",
      "Review whether the ARN scope is appropriate for the intended policy."
    );

  }

}

/* =========================================
   6. AWS IAM TRUST POLICY ANALYZER
========================================= */

function analyzeTrustPolicy(policy) {

  policyStatements(policy).forEach((statement, index) => {

    if (statement.Effect !== "Allow") return;

    const location = `Statement[${index}]`;

    const principal = statement.Principal;

    const conditioned = hasCondition(statement);

    if (principal === undefined) {

      missing(
        location,
        "Principal",
        "Provide the complete IAM role trust statement."
      );

      return;

    }

    if (publicPrincipal(principal)) {

      finding(
        conditioned ? "High" : "Critical",
        "Wildcard trust principal",
        location,
        "An Allow trust statement contains a wildcard principal.",
        "Restrict role assumption to explicitly intended principals and validate required conditions."
      );

    }

    const accounts = list(principal?.AWS);

    if (accounts.some(value =>

      typeof value === "string" &&

      (
        /^arn:[^:]+:iam::\d{12}:root$/.test(value) ||
        /^\d{12}$/.test(value)
      )

    )) {

      finding(
        conditioned ? "Medium" : "High",
        "Account-level trust relationship",
        location,
        "The trust policy includes an entire AWS account principal.",
        "Confirm that account-level delegation is intentional. Consider restricting trust to specific roles or appropriate conditions."
      );

    }

    const federated = list(principal?.Federated);

    if (federated.length && !conditioned) {

      finding(
        "High",
        "Federated trust without conditions",
        location,
        "A federated principal is allowed without a Condition block.",
        "Review identity provider requirements and constrain audience, subject or other applicable identity attributes."
      );

    }

    if (
      statement.NotPrincipal !== undefined ||
      statement.NotAction !== undefined
    ) {

      finding(
        "High",
        "Unusual trust policy scope",
        location,
        "NotPrincipal or NotAction appears in an Allow trust statement.",
        "Validate supported trust policy syntax and restrict role assumption explicitly."
      );

    }

  });

}

/* =========================================
   7. AWS S3 PUBLIC ACCESS BLOCK
========================================= */

function analyzePublicAccess(input) {

  const config =
    input?.PublicAccessBlockConfiguration || input;

  requireObject(
    config,
    "Expected S3 PublicAccessBlockConfiguration JSON."
  );

  const controls = [

    "BlockPublicAcls",

    "IgnorePublicAcls",

    "BlockPublicPolicy",

    "RestrictPublicBuckets"

  ];

  controls.forEach(control => {

    if (config[control] === false) {

      finding(
        "High",
        "S3 public access protection disabled",
        control,
        `${control} is false.`,
        "Enable this protection unless a documented public-access requirement exists."
      );

    } else if (config[control] !== true) {

      missing(
        control,
        control,
        "Retrieve the complete bucket or account-level Block Public Access configuration."
      );

    }

  });

  if (controls.every(control => config[control] === true)) {

    finding(
      "Info",
      "All four public access block settings enabled",
      "Supplied configuration",
      "All four supplied settings are true.",
      "Verify effective account, bucket and access point settings as applicable."
    );

  }

}

/* =========================================
   8. AZURE NSG ANALYZER
========================================= */

function analyzeAzureNSG(input) {

  const root = input?.properties || input;

  const rules = Array.isArray(input)
    ? input
    : root?.securityRules;

  requireArray(
    rules,
    "Expected an NSG object with securityRules or an array of security rules."
  );

  rules.forEach((item, index) => {

    requireObject(item, "Invalid NSG rule.");

    const rule = item.properties || item;

    if (
      lower(rule.direction) !== "inbound" ||
      lower(rule.access) !== "allow"
    ) return;

    const location = `securityRules[${index}]`;

    const sources = [

      ...list(rule.sourceAddressPrefix),

      ...list(rule.sourceAddressPrefixes)

    ];

    if (!sources.some(allInternet)) return;

    const ports = [

      ...list(rule.destinationPortRange),

      ...list(rule.destinationPortRanges)

    ];

    if (!ports.length) {

      missing(
        location,
        "Destination port ranges",
        "Review the full NSG rule."
      );

    }

    if (!rule.protocol) {

      missing(
        location,
        "Protocol",
        "Review the full NSG rule."
      );

      return;

    }

    reviewExposure(
      location,
      rule.protocol,
      ports
    );

  });

}

/* =========================================
   9. AZURE STORAGE SECURITY
========================================= */

function analyzeAzureStorage(input) {

  const config = input?.properties || input;

  requireObject(
    config,
    "Expected Azure Storage account properties."
  );

  const publicNetwork = lower(config.publicNetworkAccess);

  const networkDefault = lower(config.networkAcls?.defaultAction);

  if (config.allowBlobPublicAccess === true) {

    finding(
      "High",
      "Anonymous blob access permitted",
      "allowBlobPublicAccess",
      "Account configuration permits public blob access.",
      "Disable anonymous blob access unless required. Review individual container access settings."
    );

  } else if (config.allowBlobPublicAccess !== false) {

    missing(
      "Storage account",
      "allowBlobPublicAccess",
      "Verify the effective account-level public blob access setting."
    );

  }

  if (config.supportsHttpsTrafficOnly === false) {

    finding(
      "High",
      "Secure transfer not required",
      "supportsHttpsTrafficOnly",
      "HTTPS-only traffic is not enforced by this property.",
      "Enable secure transfer requirements."
    );

  } else if (config.supportsHttpsTrafficOnly !== true) {

    missing(
      "Storage account",
      "supportsHttpsTrafficOnly",
      "Verify the secure transfer setting."
    );

  }

  if (
    ["tls1_0", "tls1_1"].includes(
      lower(config.minimumTlsVersion)
    )
  ) {

    finding(
      "High",
      "Legacy minimum TLS version",
      "minimumTlsVersion",
      "The supplied configuration specifies TLS 1.0 or TLS 1.1.",
      "Require at least TLS 1.2, subject to supported service settings."
    );

  } else if (!config.minimumTlsVersion) {

    missing(
      "Storage account",
      "minimumTlsVersion",
      "Verify the effective minimum TLS requirement."
    );

  }

  if (
    publicNetwork === "enabled" &&
    networkDefault === "allow"
  ) {

    finding(
      "High",
      "Broad public network access",
      "networkAcls.defaultAction",
      "Public network access is enabled and the network default action is Allow.",
      "Restrict network access to approved networks or private endpoints as appropriate."
    );

  } else if (
    !publicNetwork ||
    (publicNetwork === "enabled" && !networkDefault)
  ) {

    missing(
      "Storage account",
      "Network access configuration",
      "Retrieve publicNetworkAccess and networkAcls."
    );

  }

  if (config.allowSharedKeyAccess === true) {

    finding(
      "Medium",
      "Shared key authentication enabled",
      "allowSharedKeyAccess",
      "Shared key authentication is permitted.",
      "Prefer Microsoft Entra authentication where compatible with application requirements."
    );

  } else if (config.allowSharedKeyAccess !== false) {

    missing(
      "Storage account",
      "allowSharedKeyAccess",
      "Verify whether shared key authentication is required and permitted."
    );

  }

}

/* =========================================
   10. GCP FIREWALL RULE ANALYZER
========================================= */

function analyzeGCPFirewall(input) {

  const rules = Array.isArray(input)
    ? input
    : input?.items || [input];

  requireArray(rules, "Expected firewall rule JSON.");

  rules.forEach((rule, index) => {

    requireObject(rule, "Invalid firewall rule.");

    if (
      rule.disabled === true ||
      lower(rule.direction) === "egress"
    ) return;

    if (
      rule.direction &&
      lower(rule.direction) !== "ingress"
    ) {

      throw new Error(
        `Unsupported firewall direction at index ${index}.`
      );

    }

    if (
      !Array.isArray(rule.allowed) &&
      !Array.isArray(rule.denied)
    ) {

      throw new Error(
        "Expected GCP VPC firewall rules with allowed or denied entries."
      );

    }

    const allowed = list(rule.allowed);

    if (!allowed.length) return;

    const ranges = list(rule.sourceRanges);

    const sourceSelectors =

      list(rule.sourceTags).length ||

      list(rule.sourceServiceAccounts).length;

    const defaultBroadSource =
      !ranges.length && !sourceSelectors;

    const broadSource =

      ranges.some(allInternet) ||

      defaultBroadSource;

    if (!broadSource) return;

    allowed.forEach((entry, entryIndex) => {

      const location =
        `firewalls[${index}].allowed[${entryIndex}]`;

      requireObject(entry, "Invalid allowed entry.");

      if (!entry.IPProtocol) {

        missing(
          location,
          "IPProtocol",
          "Review the complete firewall rule."
        );

        return;

      }

      const ports = list(entry.ports);

      reviewExposure(

        location,

        entry.IPProtocol,

        ports.length ? ports : ["*"]

      );

    });

  });

}

/* =========================================
   11. GCP IAM POLICY ANALYZER
========================================= */

function analyzeGCPIAM(policy) {

  requireObject(
    policy,
    "Expected a Google Cloud IAM policy object."
  );

  const bindings = requireArray(

    policy.bindings,

    "IAM policy must contain a bindings array."

  );

  bindings.forEach((binding, index) => {

    requireObject(binding, "Invalid IAM binding.");

    const location = `bindings[${index}]`;

    const members = requireArray(
      binding.members,
      "Each IAM binding must contain a members array."
    );

    if (typeof binding.role !== "string") {

      throw new Error("IAM binding requires a role.");

    }

    if (
      members.includes("allUsers") ||
      members.includes("allAuthenticatedUsers")
    ) {

      finding(
        binding.condition ? "High" : "Critical",
        "Broad public IAM principal",
        location,
        "The binding contains allUsers or allAuthenticatedUsers.",
        "Remove unintended public grants and restrict membership to approved principals."
      );

    }

    if (
      ["roles/owner", "roles/editor"]
        .includes(binding.role)
    ) {

      finding(
        "High",
        "Broad basic IAM role",
        location,
        "The IAM binding grants Owner or Editor.",
        "Replace broad basic roles with predefined or custom roles matching required permissions."
      );

    }

    if (
      [
        "roles/iam.serviceAccountTokenCreator",
        "roles/iam.serviceAccountUser",
        "roles/resourcemanager.projectIamAdmin"
      ].includes(binding.role)
    ) {

      finding(
        "High",
        "Sensitive identity management role",
        location,
        "The IAM binding includes a selected privileged identity-management role.",
        "Review principal scope, operational requirements and privilege-escalation implications."
      );

    }

  });

}

/* =========================================
   12. TERRAFORM SECURITY CHECKER

   Supported input:
   terraform show -json planfile

   This is not an HCL parser.
========================================= */

function analyzeTerraform(plan) {

  requireObject(plan, "Expected Terraform plan JSON.");

  const changes = requireArray(

    plan.resource_changes,

    "Expected Terraform plan JSON containing resource_changes."

  );

  let reviewed = 0;

  changes.forEach((resource, index) => {

    requireObject(resource, "Invalid resource change.");

    if (resource.mode === "data") return;

    const value = resource.change?.after;

    if (!isObject(value)) return;

    const location = `resource_changes[${index}]`;

    const type = resource.type;

    const unknown = resource.change?.after_unknown;

    const supported = [

      "aws_db_instance",
      "aws_rds_cluster",
      "aws_instance",
      "aws_ebs_volume",
      "aws_s3_bucket_public_access_block",
      "aws_security_group_rule",
      "aws_vpc_security_group_ingress_rule",
      "azurerm_storage_account",
      "google_storage_bucket"

    ];

    if (!supported.includes(type)) return;

    reviewed++;

    function check(key, riskyValue, severity, title, recommendation) {

      if (
        unknown?.[key] === true ||
        value[key] === undefined ||
        value[key] === null
      ) {

        missing(location, key, recommendation);

      } else if (value[key] === riskyValue) {

        finding(
          severity,
          title,
          location,
          `${key} has the reviewed risky value.`,
          recommendation
        );

      }

    }

    if (type === "aws_db_instance") {

      check(
        "publicly_accessible",
        true,
        "High",
        "Potentially public RDS instance",
        "Disable public accessibility unless explicitly required."
      );

    }

    if (
      type === "aws_db_instance" ||
      type === "aws_rds_cluster"
    ) {

      check(
        "storage_encrypted",
        false,
        "High",
        "Database storage encryption disabled",
        "Enable encryption using an appropriate supported migration or deployment process."
      );

    }

    if (type === "aws_instance") {

      check(
        "associate_public_ip_address",
        true,
        "Medium",
        "EC2 public IP association",
        "Confirm public IP requirements and prefer private instances when appropriate."
      );

      const metadata = list(value.metadata_options)[0];

      if (metadata?.http_tokens === "optional") {

        finding(
          "High",
          "IMDSv1 requests permitted",
          location,
          "metadata_options.http_tokens is optional.",
          "Require IMDSv2 by setting http_tokens to required."
        );

      } else if (!metadata?.http_tokens) {

        missing(
          location,
          "metadata_options.http_tokens",
          "Verify effective instance metadata service settings."
        );

      }

    }

    if (type === "aws_ebs_volume") {

      check(
        "encrypted",
        false,
        "High",
        "EBS volume encryption disabled",
        "Enable EBS volume encryption."
      );

    }

    if (type === "aws_s3_bucket_public_access_block") {

      [

        "block_public_acls",
        "ignore_public_acls",
        "block_public_policy",
        "restrict_public_buckets"

      ].forEach(key => {

        check(
          key,
          false,
          "High",
          "S3 public access protection disabled",
          "Enable the appropriate S3 public access protections."
        );

      });

    }

    if (
      type === "aws_security_group_rule" ||
      type === "aws_vpc_security_group_ingress_rule"
    ) {

      const inbound =
        type === "aws_vpc_security_group_ingress_rule" ||
        value.type === "ingress";

      const sources = [

        ...list(value.cidr_blocks),
        ...list(value.ipv6_cidr_blocks),
        ...list(value.cidr_ipv4),
        ...list(value.cidr_ipv6)

      ];

      if (inbound && sources.some(allInternet)) {

        const protocol =
          value.ip_protocol ?? value.protocol;

        const ports =
          value.from_port != null &&
          value.to_port != null
            ? [`${value.from_port}-${value.to_port}`]
            : [];

        if (protocol != null) {

          reviewExposure(
            location,
            protocol,
            ports
          );

        } else {

          missing(
            location,
            "Protocol",
            "Review the planned security group rule."
          );

        }

      }

    }

    if (type === "azurerm_storage_account") {

      check(
        "allow_nested_items_to_be_public",
        true,
        "High",
        "Azure storage public items permitted",
        "Disable public nested items unless explicitly required."
      );

      check(
        "public_network_access_enabled",
        true,
        "Medium",
        "Azure storage public network access enabled",
        "Review effective firewall rules and private endpoint requirements."
      );

      if (
        ["TLS1_0", "TLS1_1"].includes(value.min_tls_version)
      ) {

        finding(
          "High",
          "Legacy storage TLS version",
          location,
          "min_tls_version allows a legacy TLS version.",
          "Require at least TLS 1.2."
        );

      }

    }

    if (type === "google_storage_bucket") {

      check(
        "uniform_bucket_level_access",
        false,
        "Medium",
        "Uniform bucket-level access disabled",
        "Enable uniform bucket-level access where appropriate."
      );

      if (value.public_access_prevention !== "enforced") {

        finding(
          "Info",
          "Public access prevention not explicitly enforced",
          location,
          "Bucket-level public access prevention is not explicitly set to enforced.",
          "Verify inherited organization policies and effective public access prevention."
        );

      }

    }

  });

  finding(
    "Info",
    "Terraform review coverage",
    "resource_changes",
    `${reviewed} supported managed resource change(s) reviewed out of ${changes.length} entries.`,
    "Review unsupported resource types, unknown plan values, inline rules and organization-level policies separately."
  );

}

/* =========================================
   13. KUBERNETES SECURITY CHECKER
========================================= */

function analyzeKubernetes(input) {

  const resources = Array.isArray(input)

    ? input

    : input?.kind === "List"

      ? input.items

      : [input];

  requireArray(
    resources,
    "Expected Kubernetes JSON resources."
  );

  let reviewed = 0;

  resources.forEach((resource, index) => {

    requireObject(resource, "Invalid Kubernetes resource.");

    let spec;

    if (resource.kind === "Pod") {

      spec = resource.spec;

    } else if (resource.kind === "CronJob") {

      spec =
        resource.spec?.jobTemplate?.spec?.template?.spec;

    } else if (

      [
        "Deployment",
        "StatefulSet",
        "DaemonSet",
        "Job",
        "ReplicaSet",
        "ReplicationController"
      ].includes(resource.kind)

    ) {

      spec = resource.spec?.template?.spec;

    } else {

      finding(
        "Info",
        "Unsupported Kubernetes resource type",
        `resources[${index}]`,
        "The selected resource does not contain a supported workload type.",
        "Review the resource separately."
      );

      return;

    }

    requireObject(
      spec,
      "Expected a valid Kubernetes Pod specification."
    );

    reviewed++;

    const location = `resources[${index}].podSpec`;

    const podContext = spec.securityContext || {};

    const isWindows = spec.os?.name === "windows";

    ["hostNetwork", "hostPID", "hostIPC"].forEach(key => {

      if (spec[key] === true) {

        finding(
          "High",
          "Host namespace sharing enabled",
          location,
          `${key} is true.`,
          "Disable host namespace sharing unless an approved workload requires it."
        );

      }

    });

    list(spec.volumes).forEach((volume, volumeIndex) => {

      if (volume?.hostPath) {

        finding(
          "High",
          "Host filesystem mounted",
          `${location}.volumes[${volumeIndex}]`,
          "A hostPath volume is configured.",
          "Avoid hostPath mounts or tightly restrict approved host filesystem access."
        );

      }

    });

    if (spec.automountServiceAccountToken !== false) {

      finding(
        "Low",
        "Service account token automount requires review",
        location,
        "The Pod does not explicitly disable token automounting.",
        "Disable automatic token mounting where Kubernetes API access is unnecessary. Verify the associated ServiceAccount settings."
      );

    }

    requireArray(
      spec.containers,
      "Pod spec requires a containers array."
    );

    ["containers", "initContainers", "ephemeralContainers"]

      .forEach(group => {

        list(spec[group]).forEach((container, containerIndex) => {

          requireObject(container, "Invalid container.");

          const context = container.securityContext || {};

          const path =
            `${location}.${group}[${containerIndex}]`;

          if (context.privileged === true) {

            finding(
              "Critical",
              "Privileged container",
              path,
              "securityContext.privileged is true.",
              "Disable privileged mode and grant only necessary capabilities."
            );

          }

          if (

            context.windowsOptions?.hostProcess === true ||

            podContext.windowsOptions?.hostProcess === true

          ) {

            finding(
              "Critical",
              "Windows HostProcess container",
              path,
              "HostProcess execution is enabled.",
              "Disable HostProcess unless explicitly required and approved."
            );

          }

          if (!isWindows) {

            if (context.allowPrivilegeEscalation !== false) {

              finding(
                "High",
                "Privilege escalation not disabled",
                path,
                "allowPrivilegeEscalation is true or unspecified.",
                "Set allowPrivilegeEscalation to false."
              );

            }

            const runAsNonRoot =
              context.runAsNonRoot ?? podContext.runAsNonRoot;

            const user =
              context.runAsUser ?? podContext.runAsUser;

            if (user === 0) {

              finding(
                "High",
                "Container explicitly configured as root",
                path,
                "Effective configured runAsUser is 0.",
                "Run using an approved non-root user."
              );

            } else if (runAsNonRoot !== true) {

              finding(
                "Medium",
                "Non-root execution not enforced",
                path,
                "runAsNonRoot is not explicitly true.",
                "Enforce non-root execution and validate the container image user."
              );

            }

            const added = list(context.capabilities?.add);

            const dropped = list(context.capabilities?.drop);

            if (added.some(capability =>

              [
                "SYS_ADMIN",
                "NET_ADMIN",
                "SYS_PTRACE",
                "ALL"
              ].includes(capability)

            )) {

              finding(
                "High",
                "Sensitive Linux capabilities added",
                path,
                "A selected sensitive Linux capability is explicitly enabled.",
                "Remove unnecessary capabilities and review runtime privilege requirements."
              );

            }

            if (!dropped.includes("ALL")) {

              finding(
                "Medium",
                "Default capabilities not explicitly dropped",
                path,
                "capabilities.drop does not contain ALL.",
                "Drop all capabilities and add back only required approved capabilities."
              );

            }

            const seccomp =
              context.seccompProfile?.type ??
              podContext.seccompProfile?.type;

            if (
              !["RuntimeDefault", "Localhost"].includes(seccomp)
            ) {

              finding(
                "Medium",
                "Seccomp protection not explicitly enforced",
                path,
                "A RuntimeDefault or Localhost profile is not explicitly configured.",
                "Configure an appropriate seccomp profile and verify runtime defaults."
              );

            }

            if (context.readOnlyRootFilesystem !== true) {

              finding(
                "Low",
                "Writable container root filesystem",
                path,
                "readOnlyRootFilesystem is not explicitly true.",
                "Use a read-only root filesystem where application compatibility permits."
              );

            }

          }

          const image = String(container.image || "");

          if (
            image &&
            !image.includes("@sha256:") &&
            (
              image.endsWith(":latest") ||
              !image.split("/").pop().includes(":")
            )
          ) {

            finding(
              "Medium",
              "Unpinned container image version",
              path,
              "The container uses an implicit or explicit latest image tag.",
              "Use reviewed version tags or immutable image digests."
            );

          }

        });

      });

  });

  finding(
    "Info",
    "Kubernetes review coverage",
    "Supplied resources",
    `${reviewed} supported workload(s) reviewed.`,
    "Verify admission policies, image vulnerabilities, runtime configuration and cluster-level security separately."
  );

}

/* =========================================
   14. DOCKERFILE SECURITY CHECKER

   Lightweight instruction-based review.
   Not a complete Dockerfile parser.
========================================= */

function analyzeDockerfile(text) {

  const lines = text.split(/\r?\n/);

  const instructions = [];

  let pending = "";
  let startLine = 1;

  lines.forEach((line, index) => {

    const clean = line.trim();

    if (!clean || clean.startsWith("#")) return;

    if (!pending) {
      startLine = index + 1;
    }

    if (clean.endsWith("\\")) {

      pending += clean.slice(0, -1) + " ";

    } else {

      instructions.push({

        line: startLine,

        text: pending + clean

      });

      pending = "";

    }

  });

  if (pending) {

    throw new Error("Incomplete Dockerfile continuation.");

  }

  if (!instructions.some(item => /^FROM\s/i.test(item.text))) {

    throw new Error("Expected Dockerfile content with a FROM instruction.");

  }

  let finalUser = null;

  instructions.forEach(item => {

    const text = item.text;

    const location = `Dockerfile line ${item.line}`;

    if (/^FROM\s/i.test(text)) {

      finalUser = null;

      const image = text

        .replace(/^FROM\s+/i, "")

        .replace(/^--platform=\S+\s+/i, "")

        .split(/\s+/)[0];

      if (
        image !== "scratch" &&
        !image.includes("@sha256:") &&
        (
          image.endsWith(":latest") ||
          !image.split("/").pop().includes(":")
        )
      ) {

        finding(
          "Medium",
          "Unpinned base image",
          location,
          "A base image uses an implicit or explicit latest tag.",
          "Use a reviewed image version or immutable digest."
        );

      }

    }

    if (/^USER\s/i.test(text)) {

      finalUser =
        text.replace(/^USER\s+/i, "").trim();

    }

    if (

      /^(ARG|ENV)\s/i.test(text) &&

      /password|passwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key/i
        .test(text.split(/[=\s]+/).slice(0, 2).join(" "))

    ) {

      finding(
        "High",
        "Potential secret-related build variable",
        location,
        "An ARG or ENV variable name resembles a sensitive credential.",
        "Use BuildKit secret mounts instead of embedding credentials in build arguments or image environment variables."
      );

    }

    if (

      /^(COPY|ADD)\s/i.test(text) &&

      /(?:^|[\s/"'])\.(?:env|aws|ssh)(?:$|[\s/"'])/i
        .test(text)

    ) {

      finding(
        "High",
        "Potential credential file copied into image",
        location,
        "COPY or ADD references a potentially sensitive configuration path.",
        "Exclude credentials from the build context and use secret-management mechanisms."
      );

    }

    if (

      /^RUN\s/i.test(text) &&

      /\bchmod\s+(?:-[a-z]+\s+)*777\b/i.test(text)

    ) {

      finding(
        "Medium",
        "Broad filesystem permissions",
        location,
        "A RUN instruction uses chmod 777.",
        "Grant only the filesystem permissions necessary for the intended user and workload."
      );

    }

    if (

      /^RUN\s/i.test(text) &&

      /(?:curl|wget)\b.*\|\s*(?:sudo\s+)?(?:bash|sh)\b/i
        .test(text)

    ) {

      finding(
        "Medium",
        "Remote script execution during build",
        location,
        "A RUN instruction pipes remote content into a shell.",
        "Verify the source, pin versions and validate script integrity before execution."
      );

    }

  });

  if (!finalUser) {

    finding(
      "Medium",
      "Final-stage user not explicitly configured",
      "Final build stage",
      "No explicit USER instruction was found in the final stage.",
      "Verify the inherited image user and explicitly configure a suitable non-root user."
    );

  } else if (/^(root|0)(?::|$)/i.test(finalUser)) {

    finding(
      "High",
      "Final-stage root user configured",
      "Final build stage",
      "The final USER instruction selects root or UID 0.",
      "Configure a non-root runtime user."
    );

  }

}

/* =========================================
   15. MULTI-CLOUD SECURITY CHECKLIST
========================================= */

const checklist = [

  ["Identity", "Privileged users protected with MFA."],

  ["Identity", "Permissions reviewed for least privilege."],

  ["Identity", "Unused accounts and credentials removed."],

  ["Network", "Administrative ports restricted to approved networks."],

  ["Network", "Public cloud resources reviewed and justified."],

  ["Data", "Storage and database encryption reviewed."],

  ["Data", "TLS and secure transfer requirements enforced."],

  ["Data", "Public storage access reviewed."],

  ["Logging", "Cloud audit logging enabled and monitored."],

  ["Logging", "Security alerts have defined owners."],

  ["Resilience", "Backups configured and recovery tested."],

  ["DevSecOps", "Infrastructure as Code changes security-reviewed."],

  ["DevSecOps", "Container images and workloads security-reviewed."],

  ["Governance", "Asset inventory and resource ownership maintained."],

  ["Governance", "Security findings tracked through remediation."]

];

function analyzeChecklist() {

  let confirmed = 0;

  checklist.forEach(([category, description], index) => {

    const checked = $(`check-${index}`).checked;

    if (checked) {

      confirmed++;

    } else {

      finding(
        "Info",
        "Manual security control not confirmed",
        `${category} / Control ${index + 1}`,
        description,
        "Review this control and retain supporting evidence."
      );

    }

  });

  generatedOutput = json({

    totalControls: checklist.length,

    userConfirmed: confirmed,

    notConfirmed: checklist.length - confirmed,

    confirmationPercentage:
      Number((confirmed / checklist.length * 100).toFixed(1)),

    verification: "Manual self-attestation",

    note: "No controls have been independently verified."

  });

}

/* =========================================
   SAMPLE CONFIGURATIONS AND TOOL REGISTRY
========================================= */

const tools = [

  {
    id: "aws-iam",
    name: "AWS IAM Policy Analyzer",
    category: "aws",
    icon: "bi-shield-check",
    description: "Identify selected risky permission patterns.",
    hint: "Paste an AWS IAM identity policy JSON document.",
    format: "json",
    example: {
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Action: "*",
          Resource: "*"
        }
      ]
    },
    run: analyzeIAM
  },

  {
    id: "aws-generator",
    name: "AWS IAM Policy Generator",
    category: "aws",
    icon: "bi-file-earmark-code",
    description: "Generate a scoped IAM policy template.",
    hint: "Enter a JSON object with actions and resources arrays. Optional condition object is supported.",
    format: "json",
    example: {
      actions: [
        "s3:GetObject"
      ],
      resources: [
        "arn:aws:s3:::example-bucket/reports/*"
      ]
    },
    run: generateIAM
  },

  {
    id: "aws-sg",
    name: "AWS Security Group Analyzer",
    category: "aws",
    icon: "bi-diagram-3",
    description: "Review potentially exposed ingress rules.",
    hint: "Paste AWS describe-security-groups JSON, a security group array or a single group.",
    format: "json",
    example: {
      SecurityGroups: [
        {
          GroupId: "sg-example",
          IpPermissions: [
            {
              IpProtocol: "tcp",
              FromPort: 22,
              ToPort: 22,
              IpRanges: [
                {
                  CidrIp: "0.0.0.0/0"
                }
              ]
            }
          ]
        }
      ]
    },
    run: analyzeSecurityGroups
  },

  {
    id: "aws-s3",
    name: "AWS S3 Bucket Policy Analyzer",
    category: "aws",
    icon: "bi-database",
    description: "Review potential public bucket access.",
    hint: "Paste the S3 bucket policy document itself, not the CLI wrapper containing an escaped Policy string.",
    format: "json",
    example: {
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Principal: "*",
          Action: "s3:GetObject",
          Resource: "arn:aws:s3:::example-bucket/*"
        }
      ]
    },
    run: analyzeS3Policy
  },

  {
    id: "aws-arn",
    name: "AWS ARN Parser",
    category: "aws",
    icon: "bi-code-slash",
    description: "Extract ARN structure and review wildcard scope.",
    hint: "Paste one ARN as plain text.",
    format: "text",
    example:
      "arn:aws:iam::123456789012:role/ExampleRole",
    run: parseARN
  },

  {
    id: "aws-trust",
    name: "AWS IAM Trust Policy Analyzer",
    category: "aws",
    icon: "bi-key",
    description: "Review IAM role trust relationships.",
    hint: "Paste the role AssumeRolePolicyDocument as JSON.",
    format: "json",
    example: {
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Principal: {
            AWS: "arn:aws:iam::123456789012:root"
          },
          Action: "sts:AssumeRole"
        }
      ]
    },
    run: analyzeTrustPolicy
  },

  {
    id: "aws-public-block",
    name: "AWS S3 Public Access Block",
    category: "aws",
    icon: "bi-lock",
    description: "Review four S3 public access protections.",
    hint: "Paste the PublicAccessBlockConfiguration object or its AWS CLI wrapper.",
    format: "json",
    example: {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: false,
        IgnorePublicAcls: true,
        BlockPublicPolicy: false,
        RestrictPublicBuckets: true
      }
    },
    run: analyzePublicAccess
  },

  {
    id: "azure-nsg",
    name: "Azure NSG Analyzer",
    category: "azure",
    icon: "bi-diagram-3",
    description: "Identify broad inbound allow rules.",
    hint: "Paste NSG JSON containing securityRules, or an array of security rules.",
    format: "json",
    example: {
      securityRules: [
        {
          name: "Allow-RDP",
          direction: "Inbound",
          access: "Allow",
          protocol: "Tcp",
          priority: 100,
          sourceAddressPrefix: "Internet",
          destinationPortRange: "3389"
        }
      ]
    },
    run: analyzeAzureNSG
  },

  {
    id: "azure-storage",
    name: "Azure Storage Security Checker",
    category: "azure",
    icon: "bi-database-lock",
    description: "Review storage network access and protection settings.",
    hint: "Paste an Azure Storage account export or its properties object.",
    format: "json",
    example: {
      properties: {
        allowBlobPublicAccess: true,
        supportsHttpsTrafficOnly: false,
        minimumTlsVersion: "TLS1_0",
        publicNetworkAccess: "Enabled",
        allowSharedKeyAccess: true,
        networkAcls: {
          defaultAction: "Allow"
        }
      }
    },
    run: analyzeAzureStorage
  },

  {
    id: "gcp-firewall",
    name: "GCP Firewall Analyzer",
    category: "gcp",
    icon: "bi-shield-exclamation",
    description: "Review internet-wide VPC firewall ingress rules.",
    hint: "Paste gcloud compute firewall-rules list JSON or a single VPC firewall rule.",
    format: "json",
    example: [
      {
        name: "allow-ssh",
        direction: "INGRESS",
        disabled: false,
        priority: 1000,
        sourceRanges: [
          "0.0.0.0/0"
        ],
        allowed: [
          {
            IPProtocol: "tcp",
            ports: [
              "22"
            ]
          }
        ]
      }
    ],
    run: analyzeGCPFirewall
  },

  {
    id: "gcp-iam",
    name: "GCP IAM Policy Analyzer",
    category: "gcp",
    icon: "bi-people",
    description: "Review broad IAM roles and public principals.",
    hint: "Paste a Google Cloud IAM policy containing bindings.",
    format: "json",
    example: {
      bindings: [
        {
          role: "roles/editor",
          members: [
            "user:example@example.com"
          ]
        },
        {
          role: "roles/storage.objectViewer",
          members: [
            "allUsers"
          ]
        }
      ]
    },
    run: analyzeGCPIAM
  },

  {
    id: "terraform",
    name: "Terraform Security Checker",
    category: "iac",
    icon: "bi-layers",
    description: "Review selected managed resource changes in Terraform plan JSON.",
    hint: "Use sanitized terraform show -json plan output. Raw HCL and complete provider coverage are not supported.",
    format: "json",
    example: {
      format_version: "1.2",
      resource_changes: [
        {
          address: "aws_db_instance.example",
          mode: "managed",
          type: "aws_db_instance",
          change: {
            actions: ["create"],
            after: {
              publicly_accessible: true,
              storage_encrypted: false
            },
            after_unknown: {}
          }
        }
      ]
    },
    run: analyzeTerraform
  },

  {
    id: "kubernetes",
    name: "Kubernetes Security Checker",
    category: "container",
    icon: "bi-boxes",
    description: "Review Pod and workload security configurations.",
    hint: "Paste sanitized Kubernetes JSON for a Pod, Deployment, StatefulSet, DaemonSet, Job or CronJob. YAML is not supported.",
    format: "json",
    example: {
      apiVersion: "v1",
      kind: "Pod",
      metadata: {
        name: "example"
      },
      spec: {
        hostNetwork: true,
        containers: [
          {
            name: "web",
            image: "nginx:latest",
            securityContext: {
              privileged: true,
              runAsUser: 0
            }
          }
        ]
      }
    },
    run: analyzeKubernetes
  },

  {
    id: "dockerfile",
    name: "Dockerfile Security Checker",
    category: "container",
    icon: "bi-box-seam",
    description: "Identify selected Dockerfile security patterns.",
    hint: "Paste Dockerfile text. Complex shell syntax and all build semantics are not evaluated.",
    format: "text",
    example: [
      "FROM ubuntu:latest",
      "ARG API_TOKEN",
      "RUN chmod 777 /app",
      "USER root",
      'CMD ["bash"]'
    ].join("\n"),
    run: analyzeDockerfile
  },

  {
    id: "checklist",
    name: "Cloud Security Checklist",
    category: "multi",
    icon: "bi-clipboard-check",
    description: "Review 15 manual cloud security controls.",
    hint: "Mark only controls you have reviewed and confirmed. Unchecked controls represent unconfirmed status, not verified failures.",
    format: "checklist",
    run: analyzeChecklist
  }

];

/* =========================================
   TOOL SELECTION UI
========================================= */

const categoryNames = {

  aws: "AMAZON WEB SERVICES",

  azure: "MICROSOFT AZURE",

  gcp: "GOOGLE CLOUD PLATFORM",

  iac: "INFRASTRUCTURE AS CODE",

  container: "CONTAINER SECURITY",

  multi: "MULTI-CLOUD SECURITY"

};

function renderTools() {

  const grid = $("toolGrid");

  grid.replaceChildren();

  const query = lower($("toolSearch").value).trim();

  const filtered = tools.filter(tool =>

    (
      activeCategory === "all" ||
      activeCategory === tool.category
    ) &&

    (
      lower(tool.name).includes(query) ||
      lower(tool.description).includes(query)
    )

  );

  $("emptyMessage").hidden = filtered.length !== 0;

  filtered.forEach(tool => {

    const button = document.createElement("button");

    button.type = "button";

    button.className = "cs-tool-button";

    const selected = activeTool?.id === tool.id;

    button.classList.toggle("active", selected);

    button.setAttribute(
      "aria-pressed",
      String(selected)
    );

    const icon = document.createElement("i");

    icon.className =
      `bi ${tool.icon} cs-icon-${tool.category}`;

    icon.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");

    label.textContent = tool.name;

    button.append(icon, label);

    button.addEventListener("click", () => {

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
   CHECKLIST UI
========================================= */

function renderChecklist() {

  const panel = $("checklistPanel");

  panel.replaceChildren();

  checklist.forEach(([category, text], index) => {

    const label = document.createElement("label");

    label.className = "cs-check-item";

    const input = document.createElement("input");

    input.type = "checkbox";

    input.id = `check-${index}`;

    const description = document.createElement("span");

    description.textContent =
      `${category}: ${text}`;

    input.addEventListener("change", () => {

      clearResults();

      setStatus("Checklist changed. Run the review again.");

    });

    label.append(input, description);

    panel.appendChild(label);

  });

}

/* =========================================
   RESET RESULTS
========================================= */

function clearResults() {

  findings = [];

  generatedOutput = "";

  currentReport = null;

  severities.forEach(severity => {

    $(`${lower(severity)}Count`).textContent = "0";

  });

  $("analysisSummary").textContent =
    "Run a security analysis to view findings.";

  $("severityFilter").value = "all";

  $("findingsList").replaceChildren();

  const message = document.createElement("p");

  message.className = "cs-empty";

  message.textContent =
    "Security findings will appear here.";

  $("findingsList").appendChild(message);

  $("generatedOutput").value = "";

  $("outputPanel").hidden = true;

  $("copyReportBtn").disabled = true;

  $("downloadReportBtn").disabled = true;

}

/* =========================================
   SELECT ACTIVE TOOL
========================================= */

function selectTool(id) {

  activeTool = tools.find(tool => tool.id === id);

  $("toolTitle").textContent =
    activeTool.name;

  $("toolDescription").textContent =
    activeTool.description;

  $("categoryLabel").textContent =
    categoryNames[activeTool.category];

  $("inputHint").textContent =
    activeTool.hint;

  $("inputLabel").textContent =
    activeTool.format === "json"
      ? "JSON Configuration"
      : "Text Input";

  const manual =
    activeTool.format === "checklist";

  $("editorPanel").hidden = manual;

  $("checklistPanel").hidden = !manual;

  $("formatBtn").hidden =
    activeTool.format !== "json";

  $("configInput").value = "";

  $("fileInput").value = "";

  if (manual) {

    renderChecklist();

  } else {

    $("checklistPanel").replaceChildren();

  }

  const buttonText =

    manual

      ? "Review Checklist"

      : id === "aws-generator"

        ? "Generate IAM Policy"

        : id === "aws-arn"

          ? "Parse ARN"

          : "Analyze Configuration";

  $("analyzeBtn").textContent = buttonText;

  clearResults();

  setStatus(
    manual
      ? "Confirm the applicable security controls."
      : "Paste a configuration or load the sample input."
  );

  renderTools();

}

/* =========================================
   LOAD EXAMPLE
========================================= */

function loadExample() {

  if (activeTool.format === "checklist") return;

  $("configInput").value =

    activeTool.format === "json"

      ? json(activeTool.example)

      : activeTool.example;

  clearResults();

  setStatus(
    "Example loaded. Run the security analysis."
  );

}

/* =========================================
   FORMAT JSON
========================================= */

function formatInput() {

  try {

    const input = $("configInput").value;

    if (!input.trim()) {

      throw new Error("Enter JSON configuration first.");

    }

    $("configInput").value = json(JSON.parse(input));

    clearResults();

    setStatus(
      "JSON formatted successfully.",
      "success"
    );

  } catch (error) {

    setStatus(
      error.message,
      "error"
    );

  }

}

/* =========================================
   FINDINGS DISPLAY
========================================= */

function createText(tag, text, className = "") {

  const element = document.createElement(tag);

  element.textContent = text;

  if (className) {

    element.className = className;

  }

  return element;

}

function displayFindings() {

  const panel = $("findingsList");

  panel.replaceChildren();

  if (!currentReport) {

    panel.appendChild(

      createText(
        "p",
        "Run an analysis to view findings.",
        "cs-empty"
      )

    );

    return;

  }

  const filter = $("severityFilter").value;

  const filtered = findings

    .filter(item =>

      filter === "all" ||
      item.severity === filter

    )

    .sort((a, b) =>

      severities.indexOf(a.severity) -
      severities.indexOf(b.severity)

    );

  if (!filtered.length) {

    panel.appendChild(

      createText(

        "p",

        findings.length

          ? "No findings match the selected severity."

          : "No matching risk patterns were found by the implemented checks. This does not guarantee security.",

        "cs-empty"

      )

    );

    return;

  }

  const fragment = document.createDocumentFragment();

  filtered.forEach(item => {

    const card = document.createElement("article");

    card.className = "cs-finding";

    card.append(

      createText(
        "span",
        item.severity,
        `severity ${lower(item.severity)}`
      ),

      createText("h4", item.title),

      createText("p", `Location: ${item.location}`),

      createText("code", item.evidence),

      createText(
        "p",
        `Recommendation: ${item.recommendation}`
      )

    );

    fragment.appendChild(card);

  });

  panel.appendChild(fragment);

}

/* =========================================
   CREATE JSON REPORT
========================================= */

function createReport() {

  const counts = {};

  severities.forEach(severity => {

    const count = findings.filter(
      item => item.severity === severity
    ).length;

    counts[severity] = count;

    $(`${lower(severity)}Count`).textContent =
      count;

  });

  const riskFindings = findings.filter(
    item => item.severity !== "Info"
  ).length;

  currentReport = {

    product: "Nanobricks Cloud Security Tools",

    version: VERSION,

    generatedAt: new Date().toISOString(),

    tool: activeTool.name,

    platform: activeTool.category,

    analysisType:

      activeTool.format === "checklist"

        ? "Manual self-assessment"

        : ["aws-generator", "aws-arn"].includes(activeTool.id)

          ? "Configuration utility"

          : "Rule-based static configuration review",

    summary: {

      totalFindings: findings.length,

      riskFindings,

      severityCounts: counts

    },

    limitations: [

      "No cloud account or runtime validation performed.",

      "Selected checks only; not a complete security or compliance assessment.",

      "Severity indicates potential configuration risk, not confirmed exploitability.",

      "Missing and inherited settings may affect effective security.",

      "Original configuration is not included in this report."

    ],

    findings: [...findings]

  };

  $("analysisSummary").textContent =

    `${riskFindings} potential risk finding(s) and ` +

    `${counts.Info} informational finding(s). ` +

    "Review the context before making security decisions.";

  $("copyReportBtn").disabled = false;

  $("downloadReportBtn").disabled = false;

  $("severityFilter").value = "all";

  if (generatedOutput) {

    $("generatedOutput").value =
      generatedOutput;

    $("outputPanel").hidden = false;

  }

  displayFindings();

}

/* =========================================
   MAIN ANALYSIS FUNCTION
========================================= */

function runAnalysis() {

  clearResults();

  try {

    let input;

    if (activeTool.format !== "checklist") {

      input = $("configInput").value.trim();

      if (!input) {

        throw new Error(
          "Enter configuration data or load the example."
        );

      }

      if (input.length > MAX_INPUT) {

        throw new Error(
          "Configuration exceeds the supported input limit."
        );

      }

      if (activeTool.format === "json") {

        try {

          input = JSON.parse(input);

        } catch {

          throw new Error(
            "Invalid JSON. Check the configuration syntax."
          );

        }

      }

    }

    activeTool.run(input);

    createReport();

    setStatus(
      "Operation completed successfully. Review the results.",
      "success"
    );

  } catch (error) {

    clearResults();

    setStatus(

      error.message || "Analysis failed.",

      "error"

    );

  }

}

/* =========================================
   COPY TEXT
========================================= */

async function copyText(text) {

  if (!text) return;

  try {

    await navigator.clipboard.writeText(text);

    setStatus(
      "Copied to clipboard.",
      "success"
    );

  } catch {

    setStatus(
      "Clipboard access unavailable. Use the report download option or manually copy the output.",
      "error"
    );

  }

}

/* =========================================
   REPORT DOWNLOAD
========================================= */

function downloadReport() {

  if (!currentReport) return;

  const blob = new Blob(

    [json(currentReport)],

    { type: "application/json;charset=utf-8" }

  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  link.href = url;

  link.download =
    `nanobricks-${activeTool.id}-${date}.json`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(() => {

    URL.revokeObjectURL(url);

  }, 1000);

  setStatus(
    "Report download started.",
    "success"
  );

}

/* =========================================
   LOCAL FILE IMPORT
========================================= */

async function loadFile(file) {

  if (!file) return;

  if (file.size > MAX_INPUT) {

    setStatus(
      "Maximum configuration file size is 2 MB.",
      "error"
    );

    return;

  }

  const selectedTool = activeTool;

  try {

    const text = await file.text();

    if (selectedTool !== activeTool) return;

    $("configInput").value = text;

    clearResults();

    setStatus(
      "Configuration file loaded locally.",
      "success"
    );

  } catch {

    setStatus(
      "Unable to read the selected file.",
      "error"
    );

  }

}

/* =========================================
   EVENT LISTENERS
========================================= */

document.querySelectorAll(".cs-filter")

  .forEach(button => {

    button.addEventListener("click", () => {

      activeCategory = button.dataset.category;

      document.querySelectorAll(".cs-filter")

        .forEach(item => {

          const selected = item === button;

          item.classList.toggle(
            "active",
            selected
          );

          item.setAttribute(
            "aria-pressed",
            String(selected)
          );

        });

      renderTools();

    });

  });

$("toolSearch").addEventListener(
  "input",
  renderTools
);

$("exampleBtn").addEventListener(
  "click",
  loadExample
);

$("formatBtn").addEventListener(
  "click",
  formatInput
);

$("resetBtn").addEventListener(
  "click",
  () => selectTool(activeTool.id)
);

$("analyzeBtn").addEventListener(
  "click",
  runAnalysis
);

$("configInput").addEventListener(
  "input",
  () => {

    clearResults();

    setStatus(
      "Configuration changed. Run the analysis again."
    );

  }
);

$("severityFilter").addEventListener(
  "change",
  displayFindings
);

$("fileInput").addEventListener(
  "change",
  event => {

    loadFile(event.target.files[0]);

    event.target.value = "";

  }
);

$("copyOutputBtn").addEventListener(
  "click",
  () => copyText($("generatedOutput").value)
);

$("copyReportBtn").addEventListener(
  "click",
  () => {

    if (currentReport) {

      copyText(json(currentReport));

    }

  }
);

$("downloadReportBtn").addEventListener(
  "click",
  downloadReport
);

/* =========================================
   APPLICATION STARTUP
========================================= */

selectTool("aws-iam");
