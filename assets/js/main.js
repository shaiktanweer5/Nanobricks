(function () {
  "use strict";

  /* ========================================================
     NANOBRICKS SHARED WEBSITE ENGINE
     Version: 2.1.1

     - Centralized website navigation
     - Software-first service positioning
     - Products & Tools navigation
     - Corporate information dropdown
     - Shared header branding
     - Desktop dropdowns
     - Responsive mobile navigation
     - Active page identification
     - Keyboard navigation
     - Back-to-top button
     - Existing page loader support
     ======================================================== */

  const HEADER_STYLESHEET =
      "/assets/css/header.css?v=1.1.0";

  const MOBILE_BREAKPOINT =
    "(max-width: 1199px)";

  /* ========================================================
     CENTRAL NAVIGATION CONFIGURATION
     ======================================================== */

  const navigation = [
    {
      label: "Home",
      href: "/"
    },

    {
      label: "Services",
      href: "/#services",
      children: [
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
      label: "Products & Tools",
      href: "/tools/",
      children: [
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
      label: "Case Studies",
      href: "/case-studies/",
      children: [
        {
          label: "All Case Studies",
          href: "/case-studies/"
        },
        {
          label: "Small Business IT Standardization",
          href: "/case-studies/small-business-it-standardization/"
        },
        {
          label: "Growing Business IT Modernization",
          href: "/case-studies/mid-size-business-it-standardization/"
        }
      ]
    },

    {
      label: "Company",
      href: "/company-story/",
      children: [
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
          href: "/assets/docs/Nanobricks-Company-Profile.pdf",
          newTab: true
        },
        {
          label: "Media & Press",
          href: "/media/"
        }
      ]
    },

    {
      label: "Academy",
      href: "/academy/"
    },

    {
      label: "Contact",
      href: "/#contact"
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

  /* ========================================================
     URL AND ACTIVE PAGE DETECTION
     ======================================================== */

  function normalizePath(path) {
    return (
      path
        .replace(/index\.html$/i, "")
        .replace(/\/+$/, "") || "/"
    );
  }

  function isCurrentPage(href) {
    if (!href) {
      return false;
    }

    const target = new URL(
      href,
      window.location.origin
    );

    if (target.origin !== window.location.origin) {
      return false;
    }

    const currentPath =
      normalizePath(window.location.pathname);

    const targetPath =
      normalizePath(target.pathname);

    if (targetPath !== currentPath) {
      return false;
    }

    if (target.hash) {
      return target.hash === window.location.hash;
    }

    if (targetPath === "/") {
      return !window.location.hash;
    }

    return true;
  }

  function updateActiveLinks(header) {
    const links = header.querySelectorAll(
      ".nb-link, .nb-submenu a"
    );

    /*
      Reset previous active states.
    */

    links.forEach(link => {
      link.classList.remove("nb-active");
      link.removeAttribute("aria-current");
    });

    /*
      Identify the current page.
    */

    links.forEach(link => {
      if (isCurrentPage(link.getAttribute("href"))) {
        link.classList.add("nb-active");
        link.setAttribute("aria-current", "page");
      }
    });

    /*
      Highlight parent menus when a nested page
      or homepage section is active.
    */

    header
      .querySelectorAll(".nb-menu-item")
      .forEach(item => {
        const activeChild = item.querySelector(
          '.nb-submenu a[aria-current="page"]'
        );

        if (activeChild) {
          const parentLink =
            item.querySelector(".nb-link");

          if (parentLink) {
            parentLink.classList.add("nb-active");

            /*
              Avoid duplicate aria-current attributes
              when parent and child share a URL.
            */

            parentLink.removeAttribute("aria-current");
          }
        }
      });
  }

  /* ========================================================
     LOAD SHARED HEADER STYLESHEET
     ======================================================== */

  function loadHeaderStylesheet() {
    return new Promise((resolve, reject) => {
      const existingStylesheet =
        document.getElementById(
          "nanobricks-shared-header-css"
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
            new Error("Shared header stylesheet unavailable.")
          ),
          { once: true }
        );

        return;
      }

      const stylesheet =
        document.createElement("link");

      stylesheet.id =
        "nanobricks-shared-header-css";

      stylesheet.rel = "stylesheet";
      stylesheet.href = HEADER_STYLESHEET;

      stylesheet.onload = () => {
        resolve();
      };

      stylesheet.onerror = () => {
        stylesheet.remove();

        reject(
          new Error(
            "Shared header stylesheet unavailable."
          )
        );
      };

      document.head.appendChild(stylesheet);
    });
  }

  /* ========================================================
     CREATE BRAND
     ======================================================== */

  function createBrand() {
    const brand = createElement(
      "a",
      "nb-brand"
    );

    brand.href = "/";

    brand.setAttribute(
      "aria-label",
      "Nanobricks home"
    );

    const logo = createElement("img");

    logo.src = "/assets/img/nano-log.png";
    logo.alt = "";
    logo.width = 46;
    logo.height = 40;

    const name = createElement(
      "span",
      "nb-brand-name",
      "Nanobricks"
    );

    brand.append(logo, name);

    return brand;
  }

  /* ========================================================
     CREATE MOBILE TOGGLE
     ======================================================== */

  function createMobileToggle() {
    const button = createElement(
      "button",
      "nb-menu-toggle"
    );

    button.type = "button";

    button.setAttribute(
      "aria-label",
      "Open navigation"
    );

    button.setAttribute(
      "aria-expanded",
      "false"
    );

    button.setAttribute(
      "aria-controls",
      "nb-navigation"
    );

    for (let i = 0; i < 3; i++) {
      button.appendChild(
        createElement("span")
      );
    }

    return button;
  }

  /* ========================================================
     CREATE NAVIGATION
     ======================================================== */

  function createNavigation() {
    const nav = createElement(
      "nav",
      "nb-nav"
    );

    nav.id = "nb-navigation";

    nav.setAttribute(
      "aria-label",
      "Main navigation"
    );

    const menu = createElement(
      "ul",
      "nb-menu"
    );

    navigation.forEach((item, index) => {
      const menuItem = createElement(
        "li",
        "nb-menu-item"
      );

      const menuRow = createElement(
        "div",
        "nb-menu-row"
      );

      const link = createElement(
        "a",
        "nb-link",
        item.label
      );

      link.href = item.href;

      menuRow.appendChild(link);
      menuItem.appendChild(menuRow);

      /*
        Create dropdown when child links exist.
      */

      if (
        Array.isArray(item.children) &&
        item.children.length > 0
      ) {
        const submenuId =
          `nb-submenu-${index}`;

        const dropdownToggle = createElement(
          "button",
          "nb-dropdown-toggle"
        );

        dropdownToggle.type = "button";

        dropdownToggle.setAttribute(
          "aria-label",
          `Open ${item.label} submenu`
        );

        dropdownToggle.setAttribute(
          "aria-expanded",
          "false"
        );

        dropdownToggle.setAttribute(
          "aria-controls",
          submenuId
        );

        dropdownToggle.appendChild(
          createElement(
            "span",
            "nb-chevron"
          )
        );

        menuRow.appendChild(dropdownToggle);

        const submenu = createElement(
          "ul",
          "nb-submenu"
        );

        submenu.id = submenuId;
        submenu.hidden = true;

        item.children.forEach(child => {
          const childItem =
            createElement("li");

          const childLink = createElement(
            "a",
            "",
            child.label
          );

          childLink.href = child.href;

          /*
            Allow documents and selected resources
            to open in a new browser tab.
          */

          if (child.newTab) {
            childLink.target = "_blank";
            childLink.rel = "noopener noreferrer";

            childLink.setAttribute(
              "aria-label",
              `${child.label} (opens in a new tab)`
            );
          }

          childItem.appendChild(childLink);
          submenu.appendChild(childItem);
        });

        menuItem.appendChild(submenu);
      }

      menu.appendChild(menuItem);
    });

    nav.appendChild(menu);

    return nav;
  }

  /* ========================================================
     BUILD SHARED HEADER
     ======================================================== */

  function buildHeader() {
    const header = createElement(
      "header",
      "nb-header"
    );

    header.id = "header";

    const inner = createElement(
      "div",
      "nb-header-inner"
    );

    const brand = createBrand();
    const nav = createNavigation();
    const toggle = createMobileToggle();

    inner.append(
      brand,
      nav,
      toggle
    );

    header.appendChild(inner);

    return header;
  }

  /* ========================================================
     NAVIGATION INTERACTION
     ======================================================== */

  function initializeNavigation(header) {
    const nav = header.querySelector(
      ".nb-nav"
    );

    const mobileToggle = header.querySelector(
      ".nb-menu-toggle"
    );

    const mobileMedia =
      window.matchMedia(MOBILE_BREAKPOINT);

    const hoverMedia =
      window.matchMedia("(hover: hover)");

    const dropdownItems = Array.from(
      header.querySelectorAll(".nb-menu-item")
    ).filter(item =>
      item.querySelector(".nb-dropdown-toggle")
    );

    /* ------------------------------------------------------
       Dropdown state
       ------------------------------------------------------ */

    function setDropdown(item, expanded) {
      const toggle = item.querySelector(
        ".nb-dropdown-toggle"
      );

      const submenu = item.querySelector(
        ".nb-submenu"
      );

      if (!toggle || !submenu) {
        return;
      }

      toggle.setAttribute(
        "aria-expanded",
        String(expanded)
      );

      const label = item.querySelector(
        ".nb-link"
      )?.textContent || "";

      toggle.setAttribute(
        "aria-label",
        `${expanded ? "Close" : "Open"} ${label} submenu`
      );

      submenu.hidden = !expanded;
    }

    function closeDropdowns(except = null) {
      dropdownItems.forEach(item => {
        if (item !== except) {
          setDropdown(item, false);
        }
      });
    }

    /* ------------------------------------------------------
       Mobile navigation
       ------------------------------------------------------ */

    function closeMobileMenu() {
      nav.classList.remove("nb-open");

      mobileToggle.setAttribute(
        "aria-expanded",
        "false"
      );

      mobileToggle.setAttribute(
        "aria-label",
        "Open navigation"
      );

      closeDropdowns();
    }

    mobileToggle.addEventListener(
      "click",
      () => {
        const expanded =
          mobileToggle.getAttribute(
            "aria-expanded"
          ) === "true";

        if (expanded) {
          closeMobileMenu();
        } else {
          nav.classList.add("nb-open");

          mobileToggle.setAttribute(
            "aria-expanded",
            "true"
          );

          mobileToggle.setAttribute(
            "aria-label",
            "Close navigation"
          );
        }
      }
    );

    /* ------------------------------------------------------
       Desktop and mobile dropdown controls
       ------------------------------------------------------ */

    dropdownItems.forEach(item => {
      const toggle = item.querySelector(
        ".nb-dropdown-toggle"
      );

      toggle.addEventListener(
        "click",
        event => {
          event.stopPropagation();

          const expanded =
            toggle.getAttribute(
              "aria-expanded"
            ) === "true";

          closeDropdowns(item);
          setDropdown(item, !expanded);
        }
      );

      /*
        Desktop hover support.
      */

      item.addEventListener(
        "mouseenter",
        () => {
          if (
            mobileMedia.matches ||
            !hoverMedia.matches
          ) {
            return;
          }

          closeDropdowns(item);
          setDropdown(item, true);
        }
      );

      item.addEventListener(
        "mouseleave",
        () => {
          if (
            mobileMedia.matches ||
            !hoverMedia.matches
          ) {
            return;
          }

          if (
            !item.contains(
              document.activeElement
            )
          ) {
            setDropdown(item, false);
          }
        }
      );

      /*
        Close desktop dropdowns after keyboard
        focus moves outside the menu item.
      */

      item.addEventListener(
        "focusout",
        event => {
          if (
            !mobileMedia.matches &&
            !item.contains(event.relatedTarget)
          ) {
            setDropdown(item, false);
          }
        }
      );
    });

    /* ------------------------------------------------------
       Close navigation after selecting a link
       ------------------------------------------------------ */

    nav.querySelectorAll("a").forEach(link => {
      link.addEventListener(
        "click",
        () => {
          if (mobileMedia.matches) {
            closeMobileMenu();
          } else {
            closeDropdowns();
          }
        }
      );
    });

    /* ------------------------------------------------------
       Close navigation when clicking outside
       ------------------------------------------------------ */

    document.addEventListener(
      "click",
      event => {
        if (!header.contains(event.target)) {
          closeMobileMenu();
        }
      }
    );

    /* ------------------------------------------------------
       Keyboard Escape handling
       ------------------------------------------------------ */

    document.addEventListener(
      "keydown",
      event => {
        if (event.key !== "Escape") {
          return;
        }

        if (
          mobileMedia.matches &&
          nav.classList.contains("nb-open")
        ) {
          closeMobileMenu();
          mobileToggle.focus();
        } else {
          const openItem = dropdownItems.find(item =>
            item.querySelector(
              '.nb-dropdown-toggle[aria-expanded="true"]'
            )
          );

          closeDropdowns();

          openItem?.querySelector(
            ".nb-dropdown-toggle"
          )?.focus();
        }
      }
    );

    /* ------------------------------------------------------
       Reset navigation when viewport changes
       ------------------------------------------------------ */

    if (typeof mobileMedia.addEventListener === "function") {
      mobileMedia.addEventListener(
        "change",
        closeMobileMenu
      );
    } else if (typeof mobileMedia.addListener === "function") {
      mobileMedia.addListener(closeMobileMenu);
    }

    /* ------------------------------------------------------
       Update active page highlighting
       ------------------------------------------------------ */

    window.addEventListener(
      "hashchange",
      () => updateActiveLinks(header)
    );

    updateActiveLinks(header);

    /* ------------------------------------------------------
       Header shadow after scrolling
       ------------------------------------------------------ */

    function updateHeaderShadow() {
      header.classList.toggle(
        "header-scrolled",
        window.scrollY > 20
      );
    }

    window.addEventListener(
      "scroll",
      updateHeaderShadow,
      { passive: true }
    );

    updateHeaderShadow();
  }

  /* ========================================================
     EXISTING HEADER FALLBACK
     ======================================================== */

  function initializeLegacyNavigation() {
    const mobileNavToggle =
      document.querySelector(
        ".mobile-nav-toggle"
      );

    const navbar =
      document.querySelector("#navbar");

    if (mobileNavToggle && navbar) {
      mobileNavToggle.addEventListener(
        "click",
        function () {
          navbar.classList.toggle(
            "navbar-mobile"
          );

          this.classList.toggle("bi-list");
          this.classList.toggle("bi-x");
        }
      );
    }
  }

  /* ========================================================
     INITIALIZE SHARED HEADER
     ======================================================== */

  async function initializeHeader() {
    const existingHeader =
      document.querySelector("#header") ||
      document.querySelector(".threat-header");

    if (!existingHeader) {
      return;
    }

    if (
      existingHeader.classList.contains("nb-header")
    ) {
      return;
    }

    try {
      await loadHeaderStylesheet();

      const isThreatPage =
        existingHeader.classList.contains(
          "threat-header"
        );

      const sharedHeader = buildHeader();

      initializeNavigation(sharedHeader);

      existingHeader.replaceWith(sharedHeader);

      /*
        Preserve Threat360-specific layout support.
      */

      if (isThreatPage) {
        document.body.classList.add(
          "nb-threat-page"
        );
      }

    } catch (error) {
      console.warn(
        "Nanobricks shared header initialization failed:",
        error
      );

      initializeLegacyNavigation();
    }
  }

  /* ========================================================
     BACK TO TOP BUTTON
     ======================================================== */

  function initializeBackToTop() {
    const backtotop =
      document.querySelector(".back-to-top");

    if (!backtotop) {
      return;
    }

    function updateVisibility() {
      backtotop.classList.toggle(
        "active",
        window.scrollY > 100
      );
    }

    window.addEventListener(
      "scroll",
      updateVisibility,
      { passive: true }
    );

    updateVisibility();
  }

  /* ========================================================
     EXISTING PAGE LOADER
     ======================================================== */

  function initializeLoader() {
    function hideLoader() {
      const loader =
        document.getElementById("loader");

      if (!loader) {
        return;
      }

      loader.style.opacity = "0";

      setTimeout(
        function () {
          loader.style.display = "none";
        },
        500
      );
    }

    if (document.readyState === "complete") {
      hideLoader();
    } else {
      window.addEventListener(
        "load",
        hideLoader,
        { once: true }
      );
    }
  }

  /* ========================================================
     APPLICATION STARTUP
     ======================================================== */

  function initialize() {
    initializeHeader();
    initializeBackToTop();
    initializeLoader();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initialize,
      { once: true }
    );
  } else {
    initialize();
  }

})();


/* ==========================================================
   NANOBRICKS SHARED FOOTER LOADER
   ========================================================== */

(function () {
  "use strict";

  if (
    document.getElementById(
      "nanobricks-shared-footer-script"
    )
  ) {
    return;
  }

  const script = document.createElement("script");

  script.id =
    "nanobricks-shared-footer-script";

  script.src =
    "/assets/js/footer.js?v=1.1.1";

  script.async = true;

  document.head.appendChild(script);

})();