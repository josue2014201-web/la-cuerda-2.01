
const $ = id => document.getElementById(id);

const USER_KEY = "lacuerda2.userSongs.v1";
const FAVORITES_KEY = "lacuerda2.favorites.v1";
const CATALOG_KEY = "lacuerda2.catalog.v1";
const RECENT_KEY = "lacuerda2.recent.v1";

const CATALOG_URL = "./data/songs.json";
const SYNC_INTERVAL = 15 * 60 * 1000;
const DISCOVER_URL = "https://lrclib.net/api/v2/search";
const LYRICS_URL = "https://lrclib.net/api/get/";

let catalogSongs = [];
let userSongs = [];
let songs = [];

let favoriteIds = new Set();
let recentIds = [];

let current = null;
let transpose = 0;
let mode = "Guitarra";
let editing = null;
let catalogFilter = "Todos";
let activeGenre = "Todos";

let discoverTimer = null;
let discoverRequest = null;
let discoverCache = new Map();
let discoveredTracks = new Map();

// STORAGE
function loadSavedData() {
  try {
    const savedUsers = localStorage.getItem(USER_KEY);

    if (savedUsers) {
      userSongs = JSON.parse(savedUsers);
    } else {
      userSongs = JSON.parse(
        localStorage.getItem("lacuerda2.songs.v1") || "[]"
      );
      localStorage.setItem(USER_KEY, JSON.stringify(userSongs));
    }

    catalogSongs = JSON.parse(
      localStorage.getItem(CATALOG_KEY) || "[]"
    );

    favoriteIds = new Set(
      JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]")
    );

    recentIds = JSON.parse(
      localStorage.getItem(RECENT_KEY) || "[]"
    );

    if (!Array.isArray(userSongs)) userSongs = [];
    if (!Array.isArray(catalogSongs)) catalogSongs = [];
    if (!Array.isArray(recentIds)) recentIds = [];

  } catch (error) {
    console.error("Storage loading error:", error);
    alert("Some saved data could not be loaded. Your saved data has not been cleared.");
  }

  refreshSongs();
}

function refreshSongs() {
  songs = [
    ...catalogSongs.map(song => ({
      ...song,
      sourceType: "catalog"
    })),
    ...userSongs.map(song => ({
      ...song,
      sourceType: "personal"
    }))
  ];
}

function saveUsers() {
  localStorage.setItem(USER_KEY, JSON.stringify(userSongs));
}

function saveFavorites() {
  localStorage.setItem(
    FAVORITES_KEY,
    JSON.stringify([...favoriteIds])
  );
}

function saveRecent() {
  localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
}

// HELPERS
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value;
}

function setValue(id, value) {
  const element = $(id);
  if (element) element.value = value ?? "";
}

function displayValue(value) {
  return value !== undefined &&
    value !== null &&
    String(value).trim() !== ""
      ? String(value)
      : "Por definir";
}

// NAVIGATION
function show(id) {
  const target = $(id);

  if (!target) {
    console.error("Missing view:", id);
    return;
  }

  document.querySelectorAll(".view").forEach(view =>
    view.classList.remove("active")
  );

  target.classList.add("active");

  document.querySelectorAll("nav button").forEach(button =>
    button.classList.toggle(
      "selected",
      button.dataset.view === id
    )
  );

  if (id === "catalogView") renderCatalog();
}

// SONG CARDS
function card(song) {
  return `
    <div class="song-card">
      <div data-open="${esc(song.id)}"
           style="flex:1;cursor:pointer">
        <div class="song-name">${esc(song.title)}</div>
        <div class="song-artist">${esc(song.artist)}</div>
      </div>

      <button data-fav="${esc(song.id)}"
              aria-label="Agregar a favoritos">
        ${favoriteIds.has(song.id) ? "♥" : "♡"}
      </button>
    </div>
  `;
}

// HOME
function renderHome() {
  const searchInput = $("search");
  if (!searchInput) return;

  const query = searchInput.value.trim().toLowerCase();

  const filtered = songs.filter(song => {
    const searchable = [
      song.title,
      song.artist,
      song.category,
      song.key,
      song.rhythm
    ].join(" ").toLowerCase();

    const artistMatch = query.match(/^(.+?)\s+by\s+(.+)$/i);
    const matchesTitleAndArtist = artistMatch &&
      String(song.title || "").toLowerCase().includes(artistMatch[1].trim()) &&
      String(song.artist || "").toLowerCase().includes(artistMatch[2].trim());

    const matchesSearch = !query || searchable.includes(query) || matchesTitleAndArtist;
    const matchesGenre =
      activeGenre === "Todos" ||
      song.category === activeGenre;

    return matchesSearch && matchesGenre;
  });

  $("homeSongList").innerHTML =
    filtered.slice(0, 10).map(card).join("") ||
    '<p class="muted">No encontramos canciones en esta categoría todavía.</p>';

  $("resultsHeading").textContent =
    query || activeGenre !== "Todos"
      ? "Resultados"
      : "Canciones para explorar";

  const recentSongs = recentIds
    .map(id => songs.find(song => song.id === id))
    .filter(Boolean);

  $("recentList").innerHTML =
    recentSongs.slice(0, 5).map(card).join("") ||
    '<p class="muted">Las canciones que abras aparecerán aquí.</p>';

  $("songList").innerHTML =
    songs.slice(0, 10).map(card).join("") ||
    '<p class="muted">Tu biblioteca está esperando canciones.</p>';

  renderLists();
  return filtered.length;
}

// FAVORITES
function renderLists() {
  $("favoriteList").innerHTML =
    songs.filter(song => favoriteIds.has(song.id))
      .map(card).join("") ||
    '<p class="muted">Todavía no tienes favoritos.</p>';
}

// CATALOG
function renderCatalog() {
  const view = $("catalogView");
  if (!view) return;

  let tools = view.querySelector(".catalog-tools");

  if (!tools) {
    tools = document.createElement("div");
    tools.className = "catalog-tools";
    view.appendChild(tools);
  }

  const categories = [
    ...new Set(
      songs
        .map(song => song.category)
        .filter(category => category && category !== "Personal")
    )
  ];

  const filters = ["Todos", ...categories, "Personal"];

  tools.innerHTML = `
    <p id="syncStatus" class="muted">
      ${navigator.onLine ? "Con conexión" : "Modo sin conexión"}
    </p>

    <div class="catalog-filters">
      ${filters.map(category => `
        <button
          class="filter-btn ${
            catalogFilter === category ? "active-filter" : ""
          }"
          data-filter="${esc(category)}">
          ${category === "Todos" ? "Todas" :
            category === "Personal" ? "Mías" :
            esc(category)}
        </button>
      `).join("")}
    </div>
  `;

  let list = view.querySelector("#catalogSongList");

  if (!list) {
    list = document.createElement("div");
    list.id = "catalogSongList";
    view.appendChild(list);
  }

  let filtered = songs;

  if (catalogFilter === "Personal") {
    filtered = songs.filter(song =>
      song.sourceType === "personal"
    );
  } else if (catalogFilter !== "Todos") {
    filtered = songs.filter(song =>
      song.category === catalogFilter
    );
  }

  list.innerHTML =
    filtered.map(card).join("") ||
    '<p class="muted">No hay canciones en esta categoría.</p>';
}

// DISCOVER
function ensureDiscoverSection() {
  if ($("discoverSection")) return;

  const section = document.createElement("section");
  section.id = "discoverSection";

  section.innerHTML = `
    <div class="section-heading">
      <h2>Discover</h2>
    </div>

    <p class="muted" id="discoverStatus">
      Search for songs outside your library.
    </p>

    <div id="discoverResults"></div>
  `;

  const homeList = $("homeSongList");

  if (homeList?.parentElement) {
    homeList.parentElement.insertBefore(section, homeList);
  } else {
    $("searchView").appendChild(section);
  }
}

function renderDiscoverStatus(message) {
  const status = $("discoverStatus");
  if (status) status.textContent = message;
}

function renderDiscoverResults(results) {
  const container = $("discoverResults");
  if (!container) return;

  if (!results.length) {
    container.innerHTML =
      '<p class="muted">No matching songs found.</p>';
    return;
  }

  results.forEach(song => {
    discoveredTracks.set(String(song.id), song);
  });

  container.innerHTML = results.map(song => {
    const hasLyrics =
      song.hasPlainLyrics || song.hasSyncedLyrics;

    const duration = song.duration
      ? Math.floor(song.duration / 60) + ":" +
        String(song.duration % 60).padStart(2, "0")
      : "";

    return `
      <div class="song-card">
        <div style="flex:1">
          <div class="song-name">${esc(song.trackName)}</div>
          <div class="song-artist">${esc(song.artistName)}</div>
          <div class="muted">${esc(song.albumName || "Album unknown")}</div>
          <div class="muted">
            ${hasLyrics ? "Lyrics available" : "Lyrics not listed"}
          </div>
        </div>

        <span class="muted">${esc(duration)}</span>

        <button data-discover-id="${esc(song.id)}">
          Abrir
        </button>
      </div>
    `;
  }).join("");
}

function buildDiscoverRequest(query) {
  const params = new URLSearchParams();
  const artistMatch = query.match(/^(.+?)\s+by\s+(.+)$/i);

  if (artistMatch) {
    params.set("track_name", artistMatch[1].trim());
    params.set("artist_name", artistMatch[2].trim());

    return {
      url: `${DISCOVER_URL}?${params.toString()}`,
      status: "Searching by song title and artist..."
    };
  }

  params.set("q", query);

  return {
    url: `${DISCOVER_URL}?${params.toString()}`,
    status: "Searching songs..."
  };
}

async function searchDiscover(query) {
  const cleanQuery = query.trim();

  if (cleanQuery.length < 2) {
    if (discoverRequest) discoverRequest.abort();
    discoverRequest = null;
    $("discoverResults").innerHTML = "";
    renderDiscoverStatus("Type at least 2 characters to discover songs.");
    return;
  }

  const cacheKey = cleanQuery.toLowerCase();

  if (discoverRequest) discoverRequest.abort();
  discoverRequest = null;

  if (discoverCache.has(cacheKey)) {
    renderDiscoverResults(discoverCache.get(cacheKey));
    renderDiscoverStatus("Discover results · LRCLIB");
    return;
  }

  const controller = new AbortController();
  discoverRequest = controller;
  const request = buildDiscoverRequest(cleanQuery);

  renderDiscoverStatus(request.status);

  try {
    const response = await fetch(request.url, {
      signal: controller.signal,
      headers: {
        "Lrclib-Client": "La Cuerda 2.0"
      }
    });

    if (controller !== discoverRequest) return;

    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      renderDiscoverStatus(
        retryAfter
          ? `Search limit reached. Try again in ${retryAfter} seconds.`
          : "Search limit reached. Please wait before searching again."
      );
      return;
    }

    if (!response.ok) {
      throw new Error(`Discover search failed (${response.status})`);
    }

    const results = await response.json();

    if (controller !== discoverRequest) return;

    if ($("search").value.trim().toLowerCase() !== cacheKey) return;

    if (!Array.isArray(results)) {
      throw new Error("Invalid search results");
    }

    discoverCache.set(cacheKey, results);
    renderDiscoverResults(results);

    renderDiscoverStatus(
      results.length
        ? `${results.length} matches found · LRCLIB`
        : "No matching songs found."
    );

  } catch (error) {
    if (error.name === "AbortError") return;

    console.error("Discover error:", error);
    renderDiscoverStatus(
      "Discover is temporarily unavailable. Try again later."
    );
  } finally {
    if (controller === discoverRequest) {
      discoverRequest = null;
    }
  }
}

function hideDiscoverSection(message = "") {
  clearTimeout(discoverTimer);
  discoverTimer = null;

  if (discoverRequest) discoverRequest.abort();
  discoverRequest = null;

  const section = $("discoverSection");
  const results = $("discoverResults");

  if (results) results.innerHTML = "";
  if (message) renderDiscoverStatus(message);
  if (section) section.hidden = true;
}

function showDiscoverSection() {
  const section = $("discoverSection");
  if (section) section.hidden = false;
}

function scheduleDiscover(query) {
  clearTimeout(discoverTimer);
  showDiscoverSection();
  renderDiscoverStatus("No matches in ZIMORA. Searching external lyrics...");

  discoverTimer = setTimeout(() => {
    searchDiscover(query);
  }, 650);
}

// CONVERT LYRICS INTO SONG LINES
function lyricsToLines(record) {
  let lyrics = record.plainLyrics || "";

  if (!lyrics && record.syncedLyrics) {
    lyrics = record.syncedLyrics
      .split("\n")
      .map(line => line.replace(/^\[\d{2}:\d{2}(?:\.\d{1,3})?\]\s*/, ""))
      .join("\n");
  }

  return lyrics
    .split("\n")
    .map(line => ({
      chord: "",
      lyric: line.trim()
    }))
    .filter(line => line.lyric);
}

// OPEN DISCOVERED SONG
async function openDiscoveredSong(id) {
  const track = discoveredTracks.get(String(id));
  if (!track) return;

  renderDiscoverStatus("Loading song information...");

  try {
    const response = await fetch(
      LYRICS_URL + encodeURIComponent(id),
      {
        headers: {
          "Lrclib-Client": "La Cuerda 2.0"
        }
      }
    );

    if (response.status === 429) {
      renderDiscoverStatus("Search limit reached. Please wait before trying again.");
      return;
    }

    if (response.status === 404) {
      throw new Error("Lyrics are not available for this song.");
    }

    if (!response.ok) {
      throw new Error("Could not load this song.");
    }

    const record = await response.json();

    current = {
      id: "discover-" + record.id,
      lrclibId: record.id,
      title: record.trackName || track.trackName,
      artist: record.artistName || track.artistName,
      album: record.albumName || track.albumName || "",
      category: "",
      source: "LRCLIB",
      sourceType: "discover",
      key: "",
      tempo: null,
      timeSignature: "",
      rhythm: "",
      lines: lyricsToLines(record)
    };

    transpose = 0;
    renderSong();
    show("songView");

    renderDiscoverStatus("Song loaded.");

  } catch (error) {
    console.error("Song loading error:", error);
    renderDiscoverStatus(error.message || "Could not load this song.");
    alert(error.message || "Could not load this song.");
  }
}

// CHORD TRANSPOSITION
const notes = [
  "C", "C#", "D", "D#", "E", "F",
  "F#", "G", "G#", "A", "A#", "B"
];

function shiftNote(note, amount) {
  let index = notes.indexOf(note);

  if (index === -1 && note.endsWith("b")) {
    const natural = note[0];
    index = (notes.indexOf(natural) + 11) % 12;
  }

  if (index === -1) return note;

  return notes[(index + amount + 120) % 12];
}

function shiftChord(chord, amount) {
  return String(chord || "").replace(
    /(^|\/)([A-G])(#|b)?/g,
    (match, prefix, note, accidental) => {
      return prefix + shiftNote(
        note + (accidental || ""),
        amount
      );
    }
  );
}

function shiftKey(key, amount) {
  if (!key) return "";

  const match = String(key).match(
    /^([A-G])([#b]?)(.*)$/
  );

  if (!match) return key;

  const [, note, accidental, suffix] = match;

  return shiftNote(note + accidental, amount) + suffix;
}

// OPEN SONG FROM LIBRARY
function openSong(id) {
  current = songs.find(song => song.id === id);
  if (!current) return;

  transpose = 0;

  recentIds = [
    id,
    ...recentIds.filter(recentId => recentId !== id)
  ].slice(0, 10);

  saveRecent();
  renderSong();
  renderHome();
  show("songView");
}

// RENDER SONG
function renderSong() {
  if (!current) return;

  setText("songTitle", current.title);
  setText("songArtist", current.artist || "");

  setText(
    "favoriteBtn",
    favoriteIds.has(current.id) ? "♥" : "♡"
  );

  setText(
    "transposeLabel",
    "Tono: " + (transpose > 0 ? "+" : "") + transpose
  );

  setText("modeBtn", mode);

  setText(
    "songKey",
    displayValue(shiftKey(current.key, transpose))
  );

  setText(
    "songTempo",
    current.tempo
      ? `${current.tempo} BPM`
      : "Por definir"
  );

  setText("songTime", displayValue(current.timeSignature));
  setText("songGenre", displayValue(current.category));
  setText("songRhythm", displayValue(current.rhythm));

  const editButton = $("editCurrent");

  if (editButton) {
    editButton.textContent =
      current.sourceType === "discover"
        ? "＋ Agregar a mi biblioteca"
        : "Editar canción";

    editButton.style.display = "block";
  }

  $("chordsArea").innerHTML =
    current.lines?.length
      ? current.lines.map(line => `
          <div class="lyric-line">
            ${line.chord
              ? `<span class="chord">${esc(
                  shiftChord(line.chord, transpose)
                )}</span>`
              : ""}
            ${esc(line.lyric)}
          </div>
        `).join("")
      : '<p class="muted">No lyrics are available for this song yet. You can still add your own chords and lyrics.</p>';
}

// PARSE LINES
function parseLines(text) {
  return text.split("\n").map(line => {
    const index = line.indexOf("|");

    return index < 0
      ? { chord: "", lyric: line.trim() }
      : {
          chord: line.slice(0, index).trim(),
          lyric: line.slice(index + 1).trim()
        };
  }).filter(line => line.chord || line.lyric);
}

// CHORD EDITOR
function createChordEditor() {
  const input = $("linesInput");
  if (!input) return null;

  let wrapper = $("chordLineEditor");

  if (wrapper) return wrapper;

  wrapper = document.createElement("div");
  wrapper.id = "chordLineEditor";
  wrapper.className = "chord-line-editor";

  input.insertAdjacentElement("afterend", wrapper);
  input.classList.add("chord-input-hidden");

  wrapper.addEventListener("input", syncChordEditor);

  wrapper.addEventListener("click", event => {
    if (event.target.closest("[data-add-line]")) {
      const lines = readChordEditor();
      lines.push({ chord: "", lyric: "" });
      renderChordEditor(lines);

      const lyricInputs = wrapper.querySelectorAll(".chord-lyric-input");
      lyricInputs[lyricInputs.length - 1]?.focus();
    }

    const removeButton = event.target.closest("[data-remove-line]");

    if (removeButton) {
      const index = Number(removeButton.dataset.removeLine);
      const lines = readChordEditor();

      lines.splice(index, 1);
      renderChordEditor(lines);
    }
  });

  return wrapper;
}

function readChordEditor() {
  const wrapper = $("chordLineEditor");
  if (!wrapper) return [];

  return [...wrapper.querySelectorAll(".chord-editor-row")].map(row => ({
    chord: row.querySelector(".chord-input")?.value.trim() || "",
    lyric: row.querySelector(".chord-lyric-input")?.value.trim() || ""
  }));
}

function syncChordEditor() {
  const input = $("linesInput");
  if (!input) return;

  input.value = readChordEditor()
    .map(line => `${line.chord}|${line.lyric}`)
    .join("\n");
}

function renderChordEditor(lines = []) {
  const wrapper = createChordEditor();
  if (!wrapper) return;

  wrapper.innerHTML = `
    <div class="chord-editor-heading">
      <div>
        <h3>Lyrics & chords</h3>
        <p class="muted">Add a chord above the lyric line where it belongs.</p>
      </div>
    </div>

    <div class="chord-editor-rows">
      ${lines.map((line, index) => `
        <div class="chord-editor-row">
          <div class="chord-editor-fields">
            <label>
              Chord
              <input
                class="chord-input"
                type="text"
                value="${esc(line.chord)}"
                placeholder="G, C, Em..."
                autocomplete="off"
              >
            </label>

            <label>
              Lyric
              <textarea
                class="chord-lyric-input"
                rows="2"
                placeholder="Write the lyric line..."
              >${esc(line.lyric)}</textarea>
            </label>
          </div>

          <button
            type="button"
            class="remove-chord-line"
            data-remove-line="${index}"
            aria-label="Remove line"
          >×</button>
        </div>
      `).join("")}
    </div>

    <button type="button" class="add-chord-line" data-add-line>
      + Add lyric line
    </button>
  `;

  syncChordEditor();
}

// EDITOR
function editor(song) {
  const isPersonal = song?.sourceType === "personal";

  editing = isPersonal ? song.id : null;

  setText(
    "editorHeading",
    song
      ? (isPersonal ? "Editar canción" : "Agregar a mi biblioteca")
      : "Nueva canción"
  );

  setValue("titleInput", song?.title || "");
  setValue("artistInput", song?.artist || "");

  setValue("keyInput", song?.key || "");
  setValue("tempoInput", song?.tempo || "");
  setValue("timeInput", song?.timeSignature || "");
  setValue("genreInput", song?.category || "");
  setValue("rhythmInput", song?.rhythm || "");

  const lines = song?.lines || [];

  setValue(
    "linesInput",
    lines.map(line =>
      (line.chord || "") + "|" + (line.lyric || "")
    ).join("\n")
  );

  renderChordEditor(lines);
  show("editorView");
}

// FAVORITE ACTION
function toggleFavorite(id) {
  if (favoriteIds.has(id)) {
    favoriteIds.delete(id);
  } else {
    favoriteIds.add(id);
  }

  saveFavorites();
  renderHome();
  renderCatalog();

  if (current?.id === id) renderSong();
}

// CATALOG SYNC
async function syncCatalog() {
  const status = $("syncStatus");

  if (!navigator.onLine) {
    if (status) status.textContent = "Sin conexión · Biblioteca guardada";
    return;
  }

  if (status) status.textContent = "Buscando actualizaciones...";

  try {
    const response = await fetch(
      CATALOG_URL + "?v=" + Date.now(),
      { cache: "no-store" }
    );

    if (!response.ok) throw new Error("Catalog unavailable");

    const data = await response.json();

    if (!Array.isArray(data.songs)) {
      throw new Error("Invalid catalog");
    }

    catalogSongs = data.songs;

    localStorage.setItem(
      CATALOG_KEY,
      JSON.stringify(catalogSongs)
    );

    refreshSongs();
    renderHome();
    renderCatalog();

    const newStatus = $("syncStatus");

    if (newStatus) {
      newStatus.textContent =
        "Biblioteca actualizada · " +
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        });
    }

    console.log("La Cuerda: catalog synchronized.");

  } catch (error) {
    console.error("Catalog sync unavailable:", error);

    const newStatus = $("syncStatus");

    if (newStatus) {
      newStatus.textContent =
        "Biblioteca guardada · No se pudo actualizar";
    }
  }
}

// CLICK EVENTS
document.addEventListener("click", event => {
  const open = event.target.closest("[data-open]");
  const favorite = event.target.closest("[data-fav]");
  const tab = event.target.closest("[data-view]");
  const filter = event.target.closest("[data-filter]");
  const genre = event.target.closest("[data-genre]");
  const discoverOpen = event.target.closest("[data-discover-id]");

  if (open) openSong(open.dataset.open);

  if (favorite) toggleFavorite(favorite.dataset.fav);

  if (tab) show(tab.dataset.view);

  if (filter) {
    catalogFilter = filter.dataset.filter;
    renderCatalog();
  }

  if (genre) {
    activeGenre = genre.dataset.genre;
    $("search").value = "";

    document.querySelectorAll(".genre-card").forEach(button =>
      button.classList.toggle(
        "genre-active",
        button.dataset.genre === activeGenre
      )
    );

    renderHome();

    $("homeSongList").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  if (discoverOpen) {
    openDiscoveredSong(discoverOpen.dataset.discoverId);
  }
});

// SEARCH
if ($("search")) {
  $("search").addEventListener("input", () => {
    activeGenre = "Todos";

    document.querySelectorAll(".genre-card").forEach(button =>
      button.classList.remove("genre-active")
    );

    const query = $("search").value.trim();
    const localMatches = renderHome();

    if (!query) {
      hideDiscoverSection("Search for a song in ZIMORA first.");
      return;
    }

    if (localMatches > 0) {
      hideDiscoverSection(
        `${localMatches} ${localMatches === 1 ? "song" : "songs"} found in ZIMORA.`
      );
      return;
    }

    if (query.length < 2) {
      hideDiscoverSection("Type at least 2 characters to search external lyrics.");
      return;
    }

    scheduleDiscover(query);
  });
}

// BUTTONS
if ($("addSong")) {
  $("addSong").onclick = () => editor();
}

if ($("backBtn")) {
  $("backBtn").onclick = () => show("searchView");
}

if ($("cancelEdit")) {
  $("cancelEdit").onclick = () =>
    show(current ? "songView" : "searchView");
}

if ($("favoriteBtn")) {
  $("favoriteBtn").onclick = () => {
    if (current) toggleFavorite(current.id);
  };
}

if ($("downBtn")) {
  $("downBtn").onclick = () => {
    transpose--;
    renderSong();
  };
}

if ($("upBtn")) {
  $("upBtn").onclick = () => {
    transpose++;
    renderSong();
  };
}

if ($("modeBtn")) {
  $("modeBtn").onclick = () => {
    mode = mode === "Guitarra" ? "Piano" : "Guitarra";
    renderSong();
  };
}

if ($("editCurrent")) {
  $("editCurrent").onclick = () => {
    if (!current) return;
    editor(current);
  };
}

// SAVE SONG
if ($("saveSong")) {
  $("saveSong").onclick = () => {
    syncChordEditor();

    const title = $("titleInput").value.trim();

    if (!title) {
      alert("Escribe el título de la canción.");
      return;
    }

    const tempoText = $("tempoInput")?.value.trim() || "";
    const tempo = tempoText ? Number(tempoText) : null;

    if (tempoText && (!Number.isFinite(tempo) || tempo <= 0 || tempo > 300)) {
      alert("Escribe un tempo válido entre 1 y 300 BPM.");
      return;
    }

    const old = userSongs.find(song => song.id === editing);

    const song = {
      id: editing || "personal-" + Date.now(),

      title,
      artist: $("artistInput").value.trim(),

      key: $("keyInput")?.value.trim() || "",
      tempo,
      timeSignature: $("timeInput")?.value.trim() || "",
      category: $("genreInput")?.value.trim() || "Personal",
      rhythm: $("rhythmInput")?.value.trim() || "",

      source: old?.source || current?.source || "Personal",
      sourceType: "personal",

      lrclibId: old?.lrclibId || (
        current?.sourceType === "discover"
          ? current.lrclibId
          : null
      ),

      lines: parseLines($("linesInput").value)
    };

    if (editing) {
      userSongs = userSongs.map(oldSong =>
        oldSong.id === editing ? song : oldSong
      );
    } else {
      userSongs.unshift(song);
    }

    saveUsers();
    refreshSongs();

    current = songs.find(item => item.id === song.id);

    editing = null;
    transpose = 0;

    renderHome();
    renderCatalog();
    renderSong();
    show("songView");

    alert("¡Canción guardada en Mi biblioteca!");
  };
}

// EXPORT BACKUP
if ($("exportBtn")) {
  $("exportBtn").onclick = () => {
    const blob = new Blob(
      [JSON.stringify({
        songs: userSongs,
        favorites: [...favoriteIds],
        recent: recentIds
      }, null, 2)],
      { type: "application/json" }
    );

    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.href = url;
    link.download = "la-cuerda-2-backup.json";
    link.click();

    URL.revokeObjectURL(url);
  };
}

// START
ensureDiscoverSection();
hideDiscoverSection("Search for a song in ZIMORA first.");
loadSavedData();
renderHome();
renderCatalog();
syncCatalog();

setInterval(syncCatalog, SYNC_INTERVAL);

window.addEventListener("online", syncCatalog);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncCatalog();
});

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch(console.error);
}
