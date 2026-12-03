
(function () {

  "use strict";

  /* ========================================================
     NANOBRICKS SHARED CORPORATE FOOTER
     Version: 1.0.0
     ======================================================== */

  const FOOTER_STYLESHEET =
    "/assets/css/footer.css?v=1.0.0";

  const COMPANY = {

    name: "Nanobricks",

    logo: "/assets/img/nano-log.png",

    email: "info@nanobricks.in",

    phone: "+91 79957 20507",

    phoneLink: "+917995720507",

    location: "Hyderabad, Telangana, India",

    linkedin:
      "https://www.linkedin.com/company/nanobricks",

    whatsapp:
      "https://wa.me/917995720507?text=" +
      encodeURIComponent(
        "Hi Nanobricks, I would like to know more about your services."
      )

  };


  /* ========================================================
     CENTRAL FOOTER CONFIGURATION
     ======================================================== */

  const footerGroups = [

    {
      title: "Technology Services",

      links: [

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
          label: "Cloud Security",
          href: "/services/cloud-security/"
        },

        {
          label: "Cybersecurity",
          href: "/services/cybersecurity/"
        },

        {
          label: "DevOps & Automation",
          href: "/services/devops-automation/"
        },

        {
          label: "Web & Software",
          href: "/services/web-software/"
        },

        {
          label: "Backup & Continuity",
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
          label: "All Tools",
          href: "/tools/"
        },

        {
          label: "Endpoint Assessment",
          href: "/tools/endpoint-assessment/"
        },

        {
          label: "Endpoint360",
          href: "/tools/endpoint360/"
        },

        {
          label: "Threat360",
          href: "/tools/threat360/"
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
        }

      ]

    },

    {
      title: "Company",

      links: [

        {
          label: "About Us",
          href: "/#about"
        },

        {
          label: "Company Story",
          href: "/company-story/"
        },

        {
          label: "Case Studies",
          href: "/case-studies/"
        },

        {
          label: "Nanobricks Academy",
          href: "/academy/"
        },

        {
          label: "Media & Press",
          href: "/media/"
        },

        {
          label: "IT Assessment",
          href: "/it-assessment/"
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


  /* ========================================================
     LOAD FOOTER STYLESHEET
     ======================================================== */

  function loadStylesheet() {

    return new Promise((resolve, reject) => {

      const stylesheet =
        document.createElement("link");

      stylesheet.id =
        "nanobricks-shared-footer-css";

      stylesheet.rel = "stylesheet";

      stylesheet.href =
        FOOTER_STYLESHEET;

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

    const brandName = createElement(

      "span",

      "",

      COMPANY.name

    );

    brand.append(
      logo,
      brandName
    );

    const description = createElement(

      "p",

      "nb-footer-description",

      "Practical technology services and software products " +
      "for growing businesses across Managed IT, Cloud, " +
      "Cybersecurity, DevOps and Software Solutions."

    );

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
      "Nanobricks LinkedIn"
    );

    linkedin.appendChild(
      createIcon("bi-linkedin")
    );

    const email = createLink(
      "",
      `mailto:${COMPANY.email}`
    );

    email.setAttribute(
      "aria-label",
      "Email Nanobricks"
    );

    email.appendChild(
      createIcon("bi-envelope")
    );

    social.append(
      linkedin,
      email
    );

    column.append(
      brand,
      description,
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
     CREATE CONTACT COLUMN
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

  function createContactColumn() {

    const column = createElement(

      "div",

      "nb-footer-column nb-footer-contact-column"

    );

    const heading = createElement(

      "h2",

      "nb-footer-heading",

      "Contact"

    );

    const location = createContactRow(

      "bi-geo-alt",

      createElement(
        "span",
        "",
        COMPANY.location
      )

    );

    const phone = createContactRow(

      "bi-telephone",

      createLink(

        COMPANY.phone,

        `tel:${COMPANY.phoneLink}`

      )

    );

    const email = createContactRow(

      "bi-envelope",

      createLink(

        COMPANY.email,

        `mailto:${COMPANY.email}`

      )

    );

    const whatsapp = externalLink(

      createLink(

        "",

        COMPANY.whatsapp,

        "nb-footer-whatsapp"

      )

    );

    whatsapp.append(

      createIcon("bi-whatsapp"),

      createElement(
        "span",
        "",
        "WhatsApp"
      )

    );

    whatsapp.addEventListener(

      "click",

      () => trackEvent(
        "whatsapp_click",
        "shared_footer"
      )

    );

    column.append(

      heading,

      location,

      phone,

      email,

      whatsapp

    );

    return column;

  }


  /* ========================================================
     CREATE COPYRIGHT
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

      `© ${year} Nanobricks. All Rights Reserved.`

    );

    const legal = createElement(
      "div",
      "nb-footer-legal"
    );

    legal.append(

      createLink(

        "Privacy Policy",

        "/privacy-policy/"

      ),

      createLink(

        "Terms of Use",

        "/terms/"

      )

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

    grid.appendChild(
      createBrandColumn()
    );

    footerGroups.forEach(group => {

      grid.appendChild(
        createLinkGroup(group)
      );

    });

    grid.appendChild(
      createContactColumn()
    );

    container.append(

      grid,

      createFooterBottom()

    );

    footer.appendChild(container);

    return footer;

  }


  /* ========================================================
     INITIALIZE FOOTER
     ======================================================== */

  async function initializeFooter() {

    const existingFooter =

      document.querySelector("footer#footer") ||

      document.querySelector("footer.threat-footer") ||

      document.querySelector("footer");

    if (!existingFooter) {

      return;

    }

    if (
      existingFooter.classList.contains(
        "nb-footer"
      )
    ) {

      return;

    }

    if (
      document.getElementById(
        "nanobricks-shared-footer-css"
      )
    ) {

      return;

    }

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
        Keep the original footer if the shared
        stylesheet or initialization fails.
      */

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
