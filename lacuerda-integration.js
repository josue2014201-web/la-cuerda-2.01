
(() => {
  "use strict";

  const SEARCH_ID = "search";
  const SECTION_ID = "laCuerdaResults";
  const MODAL_ID = "laCuerdaModal";

  // Initial test catalog. We will add more songs after testing.
  const songs = [
    {
      match: ["digno", "marcos brunet"],
      title: "Digno",
      artist: "Marcos Brunet",
      versions: [
        {
          title: "Digno — Versión en E",
          detail: "Acordes · Marcos Brunet",
          url: "https://acordes.lacuerda.net/marcos_brunet/digno.shtml"
        },
        {
          title: "Digno — Versión para piano en A",
          detail: "Piano · Marcos Brunet",
          url: "https://acordes.lacuerda.net/marcos_brunet/digno-2.shtml"
        }
      ]
    }
  ];

  let activeUrl = "";

  const styles = `
    #${SECTION_ID} {
      margin: 24px 0;
    }

    .lc-heading {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
    }

    .lc-heading h2 {
      margin: 0;
      font-size: 19px;
    }

    .lc-label {
      color: var(--muted, #999);
      font-size: 10px;
      letter-spacing: 1.5px;
      margin: 0 0 10px;
    }

    .lc-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px;
      margin-bottom: 9px;
      background: var(--surface, #222);
      border: 1px solid var(--border, #383838);
      border-radius: 13px;
    }

    .lc-card strong {
      display: block;
      margin-bottom: 5px;
    }

    .lc-card small {
      color: var(--muted, #999);
    }

    .lc-card button {
      flex-shrink: 0;
    }

    .lc-note {
      color: var(--muted, #999);
      font-size: 12px;
      line-height: 1.5;
    }

    #${MODAL_ID} {
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: none;
      flex-direction: column;
      background: var(--bg, #151515);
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
      background: var(--surface, #222);
      border-bottom: 1px solid var(--border, #383838);
    }

    .lc-modal-header strong {
      color: var(--accent-light, #d5b77a);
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
      padding: 10px 14px;
      background: var(--surface, #222);
      border-top: 1px solid var(--border, #383838);
      color: var(--muted, #999);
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

  function getLanguage() {
    return localStorage.getItem("zimora.language.v1") || "es";
  }

  function addStyles() {
    if (document.getElementById("lc-integration-styles")) return;

    const style = document.createElement("style");
    style.id = "lc-integration-styles";
    style.textContent = styles;
    document.head.appendChild(style);
  }

  function createResultsSection() {
    if (document.getElementById(SECTION_ID)) return;

    const section = document.createElement("section");
    section.id = SECTION_ID;
    section.hidden = true;
    section.setAttribute("aria-live", "polite");

    const search = document.getElementById(SEARCH_ID);
    const searchWrap = search?.closest(".search-wrap");

    if (searchWrap) {
      searchWrap.insertAdjacentElement("afterend", section);
    } else {
      document.getElementById("searchView")?.prepend(section);
    }
  }

  function createViewer() {
    if (document.getElementById(MODAL_ID)) return;

    const modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "LaCuerda");

    const header = document.createElement("div");
    header.className = "lc-modal-header";

    const heading = document.createElement("strong");
    heading.textContent = "LaCuerda · ZIMORA";

    const actions = document.createElement("div");
    actions.className = "lc-modal-actions";

    const externalButton = document.createElement("button");
    externalButton.type = "button";
    externalButton.textContent = "↗";
    externalButton.setAttribute("aria-label", "Open LaCuerda in a new tab");

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "✕";
    closeButton.setAttribute("aria-label", "Close LaCuerda");

    actions.append(externalButton, closeButton);
    header.append(heading, actions);

    const frame = document.createElement("iframe");
    frame.className = "lc-frame";
    frame.title = "LaCuerda song chords";
    frame.loading = "lazy";
    frame.referrerPolicy = "strict-origin-when-cross-origin";

    const note = document.createElement("div");
    note.className = "lc-fallback";
    note.textContent =
      getLanguage() === "es"
        ? "Si la página no carga aquí, usa ↗ para abrir LaCuerda."
        : "If the page doesn't load here, use ↗ to open LaCuerda.";

    modal.append(header, frame, note);
    document.body.appendChild(modal);

    closeButton.addEventListener("click", closeViewer);

    externalButton.addEventListener("click", () => {
      if (activeUrl) {
        window.open(activeUrl, "_blank", "noopener,noreferrer");
      }
    });

    modal.addEventListener("click", event => {
      if (event.target === modal) closeViewer();
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeViewer();
    });
  }

  function openViewer(url) {
    const modal = document.getElementById(MODAL_ID);
    if (!modal) return;

    activeUrl = url;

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

  function normalize(value) {
    return value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function findSong(query) {
    const normalizedQuery = normalize(query);

    if (!normalizedQuery) return null;

    return songs.find(song =>
      song.match.some(term =>
        normalizedQuery.includes(normalize(term))
      )
    ) || null;
  }

  function renderResults(query) {
    const section = document.getElementById(SECTION_ID);
    if (!section) return;

    const song = findSong(query);

    if (!song) {
      section.hidden = true;
      section.replaceChildren();
      return;
    }

    section.hidden = false;

    const isSpanish = getLanguage() === "es";

    const heading = document.createElement("div");
    heading.className = "lc-heading";

    const symbol = document.createElement("span");
    symbol.textContent = "♫";

    const title = document.createElement("h2");
    title.textContent = isSpanish
      ? "También en LaCuerda"
      : "Also on LaCuerda";

    heading.append(symbol, title);

    const label = document.createElement("p");
    label.className = "lc-label";
    label.textContent = "LACUERDA · EXTERNAL ARRANGEMENTS";

    const cards = document.createDocumentFragment();

    song.versions.forEach((version, index) => {
      const card = document.createElement("article");
      card.className = "lc-card";

      const details = document.createElement("div");

      const versionTitle = document.createElement("strong");
      versionTitle.textContent = version.title;

      const versionDetail = document.createElement("small");
      versionDetail.textContent = version.detail;

      details.append(versionTitle, versionDetail);

      const button = document.createElement("button");
      button.type = "button";
      button.textContent = isSpanish ? "Ver acordes" : "View chords";

      button.addEventListener("click", () => {
        openViewer(song.versions[index].url);
      });

      card.append(details, button);
      cards.appendChild(card);
    });

    const note = document.createElement("p");
    note.className = "lc-note";
    note.textContent = isSpanish
      ? "Los arreglos se muestran directamente desde LaCuerda. ZIMORA no copia sus transcripciones."
      : "Arrangements are displayed directly from LaCuerda. ZIMORA does not copy its transcriptions.";

    section.replaceChildren(heading, label, cards, note);
  }

  function start() {
    const search = document.getElementById(SEARCH_ID);

    if (!search) {
      console.warn("ZIMORA: search input not found.");
      return;
    }

    addStyles();
    createResultsSection();
    createViewer();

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
