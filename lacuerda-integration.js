
(() => {
  "use strict";

  const SEARCH_ID = "search";
  const SECTION_ID = "laCuerdaResults";
  const MODAL_ID = "laCuerdaModal";

  const versions = [
    {
      title: "Digno — Versión en E",
      detail: "Marcos Brunet · Acordes",
      url: "https://acordes.lacuerda.net/marcos_brunet/digno.shtml"
    },
    {
      title: "Digno — Versión para piano en A",
      detail: "Marcos Brunet · Piano",
      url: "https://acordes.lacuerda.net/marcos_brunet/digno-2.shtml"
    }
  ];

  const styles = `
    #${SECTION_ID} {
      margin: 24px 0;
    }

    .lc-heading {
      display: flex;
      align-items: center;
      gap: 9px;
      margin-bottom: 12px;
    }

    .lc-heading h2 {
      margin: 0;
      font-size: 19px;
    }

    .lc-label {
      color: var(--accent);
      font-size: 10px;
      letter-spacing: 1.5px;
      margin-bottom: 8px;
    }

    .lc-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px;
      margin-bottom: 9px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 13px;
    }

    .lc-card strong {
      display: block;
      margin-bottom: 5px;
    }

    .lc-card small {
      color: var(--muted);
    }

    .lc-card button {
      flex-shrink: 0;
    }

    .lc-note {
      color: var(--muted);
      font-size: 12px;
      line-height: 1.5;
    }

    #${MODAL_ID} {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: none;
      flex-direction: column;
      background: var(--bg);
    }

    #${MODAL_ID}.active {
      display: flex;
    }

    .lc-modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
    }

    .lc-modal-header strong {
      color: var(--accent-light);
    }

    .lc-modal-actions {
      display: flex;
      gap: 8px;
    }

    .lc-modal-actions button {
      padding: 9px 12px;
    }

    .lc-frame {
      flex: 1;
      width: 100%;
      min-height: 0;
      border: 0;
      background: white;
    }

    .lc-fallback {
      padding: 9px 14px;
      background: var(--surface);
      border-top: 1px solid var(--border);
      color: var(--muted);
      font-size: 12px;
      text-align: center;
    }

    @media (max-width: 480px) {
      .lc-card {
        align-items: flex-start;
      }

      .lc-card button {
        padding: 9px;
        font-size: 12px;
      }
    }
  `;

  function addStyles() {
    if (document.getElementById("lc-integration-styles")) return;

    const style = document.createElement("style");
    style.id = "lc-integration-styles";
    style.textContent = styles;
    document.head.appendChild(style);
  }

  function createSection() {
    if (document.getElementById(SECTION_ID)) return;

    const section = document.createElement("section");
    section.id = SECTION_ID;
    section.hidden = true;

    const search = document.getElementById(SEARCH_ID);
    const searchWrap = search?.closest(".search-wrap");

    if (searchWrap) {
      searchWrap.insertAdjacentElement("afterend", section);
    } else {
      document.getElementById("searchView")?.prepend(section);
    }
  }

  function createModal() {
    if (document.getElementById(MODAL_ID)) return;

    const modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "LaCuerda");

    modal.innerHTML = `
      <div class="lc-modal-header">
        <strong>LaCuerda · ZIMORA</strong>
        <div class="lc-modal-actions">
          <button type="button" data-lc-external>
            ↗
          </button>
          <button type="button" data-lc-close>
            ✕
          </button>
        </div>
      </div>

      <iframe
        class="lc-frame"
        title="LaCuerda song chords"
        loading="lazy"
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>

      <div class="lc-fallback">
        If the page doesn't load here, use the ↗ button to open
        the original LaCuerda page.
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector("[data-lc-close]")
      .addEventListener("click", closeViewer);

    modal.querySelector("[data-lc-external]")
      .addEventListener("click", () => {
        if (activeUrl) {
          window.open(activeUrl, "_blank", "noopener");
        }
      });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeViewer();
    });
  }

  let activeUrl = "";

  function openViewer(url) {
    activeUrl = url;

    const modal = document.getElementById(MODAL_ID);
    const frame = modal.querySelector("iframe");

    frame.src = url;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function closeViewer() {
    const modal = document.getElementById(MODAL_ID);
    if (!modal) return;

    modal.classList.remove("active");
    modal.querySelector("iframe").src = "about:blank";
    document.body.style.overflow = "";
    activeUrl = "";
  }

  function getLanguage() {
    return localStorage.getItem("zimora.language.v1") || "es";
  }

  function renderResults(query) {
    const section = document.getElementById(SECTION_ID);
    if (!section) return;

    const normalized = query
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    const matchesDigno =
      normalized.includes("digno") ||
      normalized.includes("marcos brunet");

    if (!query.trim()) {
      section.hidden = true;
      section.innerHTML = "";
      return;
    }

    section.hidden = false;

    if (!matchesDigno) {
      section.innerHTML = `
        <div class="lc-heading">
          <span>♫</span>
          <h2>LaCuerda</h2>
        </div>
        <p class="lc-note">
          ${getLanguage() === "es"
            ? "Estamos probando la búsqueda integrada con Digno primero. Añadiremos más canciones después de validar el visor."
            : "We're testing integrated search with Digno first. More songs will be added after we validate the viewer."}
        </p>
      `;
      return;
    }

    section.innerHTML = `
      <div class="lc-heading">
        <span>♫</span>
        <h2>
          ${getLanguage() === "es"
            ? "También en LaCuerda"
            : "Also on LaCuerda"}
        </h2>
      </div>

      <div class="lc-label">LACUERDA · EXTERNAL ARRANGEMENTS</div>

      ${versions.map((version, index) => `
        <article class="lc-card">
          <div>
            <strong>${version.title}</strong>
            <small>${version.detail}</small>
          </div>
          <button type="button" data-lc-version="${index}">
            ${getLanguage() === "es" ? "Ver acordes" : "View chords"}
          </button>
        </article>
      `).join("")}

      <p class="lc-note">
        ${getLanguage() === "es"
          ? "Los arreglos se muestran desde LaCuerda; ZIMORA no copia sus transcripciones."
          : "Arrangements are displayed from LaCuerda; ZIMORA does not copy its transcriptions."}
      </p>
    `;

    section.querySelectorAll("[data-lc-version]")
      .forEach(button => {
        button.addEventListener("click", () => {
          const version = versions[Number(button.dataset.lcVersion)];
          if (version) openViewer(version.url);
        });
      });
  }

  function start() {
    const search = document.getElementById(SEARCH_ID);

    if (!search) {
      console.warn("ZIMORA: search input not found.");
      return;
    }

    addStyles();
    createSection();
    createModal();

    search.addEventListener("input", () => {
      renderResults(search.value);
    });

    renderResults(search.value);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
