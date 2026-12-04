(function () {
  "use strict";

  /* ========================================================
     NANOBRICKS SHARED CORPORATE FOOTER
     Version: 1.1.1

     - Centralized corporate footer
     - Software-first business positioning
     - Products and tools navigation
     - Company profile and media resources
     - Corporate contact information
     - Analytics tracking
     - Automatic copyright year
     - Existing footer fallback
     ======================================================== */

  const FOOTER_STYLESHEET =
      "/assets/css/footer.css?v=1.1.0";

  /* ========================================================
     COMPANY INFORMATION
     ======================================================== */

  const COMPANY = {
    name: "Nanobricks",

    descriptor: "Software & Technology Solutions",

    tagline:
      "We pay attention to every minute detail to solve the problem.",

    description:
      "Custom software, managed IT and practical technology " +
      "solutions for growing businesses across cloud, security, " +
      "automation and business IT infrastructure.",

    logo: "/assets/img/nano-log.png",

    website: "https://www.nanobricks.in/",

    email: "info@nanobricks.in",

    phone: "+91 79957 20507",

    phoneLink: "+917995720507",

    location: "Hyderabad, Telangana, India",

    linkedin:
      "https://www.linkedin.com/company/nanobricks",

    profile:
      "/assets/docs/Nanobricks-Company-Profile.pdf",

    whatsapp:
      "https://wa.me/917995720507?text=" +
      encodeURIComponent(
        "Hi Nanobricks, I would like to discuss technology services for my business."
      )
  };

  /* ========================================================
     CENTRAL FOOTER CONFIGURATION
     ======================================================== */

  const footerGroups = [
    {
      title: "Our Services",

      links: [
        {
          label: "Software Development",
          href: "/services/web-software/"
        },
        {
          label: "Managed IT & AMC",
          href: "/services/managed-it/"
        },
        {
          label: "Business IT Setup",
          href: "/services/business-it-setup/"
        },
        {
          label: "Cloud Services",
          href: "/services/cloud-services/"
        },
        {
          label: "DevOps & Automation",
          href: "/services/devops-automation/"
        },
        {
          label: "Cybersecurity",
          href: "/services/cybersecurity/"
        },
        {
          label: "Cloud Security",
          href: "/services/cloud-security/"
        },
        {
          label: "Backup & Business Continuity",
          href: "/services/backup-continuity/"
        },
        {
          label: "IT Consulting",
          href: "/services/it-consulting/"
        }
      ]
    },

    {
      title: "Products & Tools",

      links: [
        {
          label: "Endpoint360",
          href: "/tools/endpoint360/"
        },
        {
          label: "Threat360",
          href: "/tools/threat360/"
        },
        {
          label: "Endpoint Assessment",
          href: "/tools/endpoint-assessment/"
        },
        {
          label: "PDF Tools",
          href: "/tools/pdf/"
        },
        {
          label: "Image Tools",
          href: "/tools/imagetools/"
        },
        {
          label: "IT Utilities",
          href: "/tools/it-utilities/"
        },
        {
          label: "Cloud Security Tools",
          href: "/tools/cloud-security/"
        },
        {
          label: "Explore All Tools",
          href: "/tools/"
        }
      ]
    },

    {
      title: "Company",

      links: [
        {
          label: "About Nanobricks",
          href: "/#about"
        },
        {
          label: "Company Story",
          href: "/company-story/"
        },
        {
          label: "Company Profile 2027",
          href: COMPANY.profile,
          newTab: true,
          event: "company_profile_click"
        },
        {
          label: "Case Studies",
          href: "/case-studies/"
        },
        {
          label: "Media & Press",
          href: "/media/"
        },
        {
          label: "Nanobricks Academy",
          href: "/academy/"
        },
        {
          label: "Request IT Assessment",
          href: "/it-assessment/",
          event: "it_assessment_click"
        },
        {
          label: "Contact",
          href: "/#contact"
        }
      ]
    }
  ];

  /* ========================================================
     DOM HELPERS
     ======================================================== */

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = text;
    }

    return element;
  }

  function createLink(label, href, className = "") {
    const link = createElement(
      "a",
      className,
      label
    );

    link.href = href;

    return link;
  }

  function createIcon(iconName) {
    const icon = createElement(
      "i",
      `bi ${iconName}`
    );

    icon.setAttribute(
      "aria-hidden",
      "true"
    );

    return icon;
  }

  function externalLink(link) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    return link;
  }

  /* ========================================================
     ANALYTICS
     ======================================================== */

  function trackEvent(eventName, label) {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, {
        event_category: "Nanobricks Footer",
        event_label: label
      });
    }
  }

  function attachTracking(link, eventName, label) {
    link.addEventListener(
      "click",
      () => trackEvent(eventName, label)
    );

    return link;
  }

  /* ========================================================
     LOAD SHARED FOOTER STYLESHEET
     ======================================================== */

  function loadStylesheet() {
    return new Promise((resolve, reject) => {
      const existingStylesheet =
        document.getElementById(
          "nanobricks-shared-footer-css"
        );

      if (existingStylesheet) {
        if (existingStylesheet.sheet) {
          resolve();
          return;
        }

        existingStylesheet.addEventListener(
          "load",
          resolve,
          { once: true }
        );

        existingStylesheet.addEventListener(
          "error",
          () => reject(
            new Error(
              "Shared footer stylesheet unavailable."
            )
          ),
          { once: true }
        );

        return;
      }

      const stylesheet =
        document.createElement("link");

      stylesheet.id =
        "nanobricks-shared-footer-css";

      stylesheet.rel = "stylesheet";

      stylesheet.href = FOOTER_STYLESHEET;

      stylesheet.onload = resolve;

      stylesheet.onerror = () => {
        stylesheet.remove();

        reject(
          new Error(
            "Shared footer stylesheet unavailable."
          )
        );
      };

      document.head.appendChild(stylesheet);
    });
  }

  /* ========================================================
     CREATE BRAND COLUMN
     ======================================================== */

  function createBrandColumn() {
    const column = createElement(
      "div",
      "nb-footer-column nb-footer-brand-column"
    );

    /* Company logo and name */

    const brand = createLink(
      "",
      "/",
      "nb-footer-brand"
    );

    brand.setAttribute(
      "aria-label",
      "Nanobricks home"
    );

    const logo = createElement("img");

    logo.src = COMPANY.logo;
    logo.alt = "";
    logo.width = 46;
    logo.height = 42;
    logo.loading = "lazy";
    logo.decoding = "async";

    const brandName = createElement(
      "span",
      "",
      COMPANY.name
    );

    brand.append(
      logo,
      brandName
    );

    /* Business positioning */

    const descriptor = createElement(
      "p",
      "nb-footer-descriptor",
      COMPANY.descriptor
    );

    /* Company introduction */

    const description = createElement(
      "p",
      "nb-footer-description",
      COMPANY.description
    );

    /* Official company tagline */

    const tagline = createElement(
      "p",
      "nb-footer-tagline",
      COMPANY.tagline
    );

    /* Social and communication links */

    const social = createElement(
      "div",
      "nb-footer-social"
    );

    const linkedin = externalLink(
      createLink(
        "",
        COMPANY.linkedin
      )
    );

    linkedin.setAttribute(
      "aria-label",
      "Nanobricks LinkedIn (opens in a new tab)"
    );

    linkedin.title = "Nanobricks LinkedIn";

    linkedin.appendChild(
      createIcon("bi-linkedin")
    );

    attachTracking(
      linkedin,
      "linkedin_click",
      "shared_footer"
    );

    const email = createLink(
      "",
      `mailto:${COMPANY.email}`
    );

    email.setAttribute(
      "aria-label",
      "Email Nanobricks"
    );

    email.title = "Email Nanobricks";

    email.appendChild(
      createIcon("bi-envelope")
    );

    attachTracking(
      email,
      "email_click",
      "shared_footer_social"
    );

    social.append(
      linkedin,
      email
    );

    column.append(
      brand,
      descriptor,
      description,
      tagline,
      social
    );

    return column;
  }

  /* ========================================================
     CREATE LINK GROUP
     ======================================================== */

  function createLinkGroup(group) {
    const column = createElement(
      "div",
      "nb-footer-column"
    );

    const heading = createElement(
      "h2",
      "nb-footer-heading",
      group.title
    );

    const links = createElement(
      "ul",
      "nb-footer-links"
    );

    group.links.forEach(item => {
      const li = createElement("li");

      const link = createLink(
        item.label,
        item.href
      );

      /* Open corporate PDF resources in a new tab */

      if (item.newTab) {
        externalLink(link);

        link.setAttribute(
          "aria-label",
          `${item.label} (opens in a new tab)`
        );
      }

      /* Apply analytics to selected resource links */

      if (item.event) {
        attachTracking(
          link,
          item.event,
          "shared_footer"
        );
      }

      li.appendChild(link);
      links.appendChild(li);
    });

    column.append(
      heading,
      links
    );

    return column;
  }

  /* ========================================================
     CREATE CONTACT ROW
     ======================================================== */

  function createContactRow(icon, content) {
    const row = createElement(
      "div",
      "nb-footer-contact"
    );

    row.append(
      createIcon(icon),
      content
    );

    return row;
  }

  /* ========================================================
     CREATE CONTACT COLUMN
     ======================================================== */

  function createContactColumn() {
    const column = createElement(
      "div",
      "nb-footer-column nb-footer-contact-column"
    );

    const heading = createElement(
      "h2",
      "nb-footer-heading",
      "Contact Us"
    );

    /* Business location */

    const location = createContactRow(
      "bi-geo-alt",
      createElement(
        "span",
        "",
        COMPANY.location
      )
    );

    /* Telephone */

    const phoneLink = createLink(
      COMPANY.phone,
      `tel:${COMPANY.phoneLink}`
    );

    attachTracking(
      phoneLink,
      "phone_click",
      "shared_footer"
    );

    const phone = createContactRow(
      "bi-telephone",
      phoneLink
    );

    /* Business email */

    const emailLink = createLink(
      COMPANY.email,
      `mailto:${COMPANY.email}`
    );

    attachTracking(
      emailLink,
      "email_click",
      "shared_footer_contact"
    );

    const email = createContactRow(
      "bi-envelope",
      emailLink
    );

    /* Official website */

    const website = createContactRow(
      "bi-globe2",
      createLink(
        "nanobricks.in",
        COMPANY.website
      )
    );

    /* WhatsApp business contact */

    const whatsapp = externalLink(
      createLink(
        "",
        COMPANY.whatsapp,
        "nb-footer-whatsapp"
      )
    );

    whatsapp.setAttribute(
      "aria-label",
      "Chat with Nanobricks on WhatsApp (opens in a new tab)"
    );

    whatsapp.append(
      createIcon("bi-whatsapp"),
      createElement(
        "span",
        "",
        "Chat on WhatsApp"
      )
    );

    attachTracking(
      whatsapp,
      "whatsapp_click",
      "shared_footer"
    );

    column.append(
      heading,
      location,
      phone,
      email,
      website,
      whatsapp
    );

    return column;
  }

  /* ========================================================
     CREATE COPYRIGHT AND LEGAL LINKS
     ======================================================== */

  function createFooterBottom() {
    const bottom = createElement(
      "div",
      "nb-footer-bottom"
    );

    const year = new Date().getFullYear();

    const copyright = createElement(
      "span",
      "",
      `© ${year} ${COMPANY.name}. All Rights Reserved.`
    );

    const legal = createElement(
      "div",
      "nb-footer-legal"
    );

    const privacy = createLink(
      "Privacy Policy",
      "/privacy-policy/"
    );

    const terms = createLink(
      "Terms of Use",
      "/terms/"
    );

    legal.append(
      privacy,
      terms
    );

    bottom.append(
      copyright,
      legal
    );

    return bottom;
  }

  /* ========================================================
     BUILD SHARED FOOTER
     ======================================================== */

  function buildFooter() {
    const footer = createElement(
      "footer",
      "nb-footer"
    );

    footer.id = "footer";

    const container = createElement(
      "div",
      "nb-footer-container"
    );

    const grid = createElement(
      "div",
      "nb-footer-grid"
    );

    /* Brand and company introduction */

    grid.appendChild(
      createBrandColumn()
    );

    /* Services, products and corporate navigation */

    footerGroups.forEach(group => {
      grid.appendChild(
        createLinkGroup(group)
      );
    });

    /* Corporate contact information */

    grid.appendChild(
      createContactColumn()
    );

    /* Copyright and legal resources */

    container.append(
      grid,
      createFooterBottom()
    );

    footer.appendChild(container);

    return footer;
  }

  /* ========================================================
     INITIALIZE SHARED FOOTER
     ======================================================== */

  let footerInitializing = false;

  async function initializeFooter() {
    if (footerInitializing) {
      return;
    }

    const existingFooter =
      document.querySelector("footer#footer") ||
      document.querySelector("footer.threat-footer") ||
      document.querySelector("footer");

    if (!existingFooter) {
      return;
    }

    if (
      existingFooter.classList.contains("nb-footer")
    ) {
      return;
    }

    footerInitializing = true;

    try {
      await loadStylesheet();

      const sharedFooter = buildFooter();

      existingFooter.replaceWith(
        sharedFooter
      );

    } catch (error) {
      console.warn(
        "Nanobricks shared footer initialization failed:",
        error
      );

      /*
        Preserve the original page footer if the
        shared stylesheet or initialization fails.
      */

    } finally {
      footerInitializing = false;
    }
  }

  /* ========================================================
     APPLICATION STARTUP
     ======================================================== */

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeFooter,
      { once: true }
    );
  } else {
    initializeFooter();
  }

})();

/* ==========================================================
   END OF NANOBRICKS SHARED CORPORATE FOOTER
   Version: 1.1.1
   ========================================================== */