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

// ZIMORA LANGUAGE SUPPORT
const LANGUAGE_KEY = "zimora.language.v1";

const translations = {
  es: {
    tagline: "Música de adoración, en un solo lugar.",
    language: "Idioma",
    welcomeEyebrow: "BIENVENIDO A ZIMORA",
    welcomeTitle: "Encuentra tu próxima canción.",
    welcomeDescription: "Explora música de adoración y organiza tus acordes.",
    searchPlaceholder: "Busca una canción o artista...",
    exploreCategories: "Explorar categorías",
    worship: "Adoración",
    praise: "Alabanza",
    hymns: "Himnos",
    spanishWorship: "Adoración en español",
    englishWorship: "Adoración en inglés",
    contemporaryWorship: "Adoración contemporánea",
    allSongs: "Todas las canciones",
    exploreSongs: "Explorar canciones",
    yourLibrary: "Tu biblioteca",
    recentlyPlayed: "Escuchadas recientemente",
    yourCollection: "Tu colección",
    favorites: "Favoritas",
    favoritesDescription: "Tus canciones favoritas.",
    organizeMusic: "Organiza tu música",
    myLists: "Mis listas",
    listsDescription: "Organiza canciones para servicios y ensayos.",
    discoverMusic: "Descubrir música",
    library: "Biblioteca",
    libraryDescription: "Todas tus canciones guardadas.",
    resources: "Recursos",
    resourcesDescription: "Herramientas para músicos.",
    exportBackup: "Exportar copia de seguridad",
    back: "Volver",
    key: "Tono",
    tempo: "Tempo",
    timeSignature: "Compás",
    genre: "Categoría",
    rhythm: "Ritmo",
    editSong: "Editar canción",
    cancel: "Cancelar",
    newSong: "Nueva canción",
    title: "Título",
    songTitlePlaceholder: "Título de la canción",
    artist: "Artista",
    artistPlaceholder: "Nombre del artista",
    lyricsAndChords: "Letra y acordes",
    lyricsPlaceholder: "Escribe la letra y los acordes...",
    chordInstructions: "Agrega un acorde encima de la línea de letra donde corresponde.",
    musicalInformation: "Información musical",
    saveSong: "Guardar canción",
    home: "Inicio",
    storageError: "No se pudieron cargar algunos datos guardados. Tus datos no se han borrado.",
    noCategorySongs: "Todavía no encontramos canciones en esta categoría.",
    results: "Resultados",
    songsToExplore: "Canciones para explorar",
    gospel: "Gospel",
    recentEmpty: "Las canciones que abras aparecerán aquí.",
    libraryEmpty: "Tu biblioteca está esperando canciones.",
    favoritesEmpty: "Todavía no tienes canciones favoritas.",
    online: "Con conexión",
    offline: "Modo sin conexión",
    all: "Todas",
    mine: "Mías",
    noSongsInCategory: "No hay canciones en esta categoría.",
    discover: "Descubrir",
    searchOutsideLibrary: "Busca canciones fuera de tu biblioteca.",
    noMatches: "No se encontraron canciones.",
    albumUnknown: "Álbum desconocido",
    lyricsAvailable: "Letra disponible",
    lyricsUnavailable: "Letra no disponible",
    open: "Abrir",
    searchingTitleArtist: "Buscando por título y artista...",
    searchingSongs: "Buscando canciones...",
    typeTwoCharsDiscover: "Escribe al menos 2 caracteres para descubrir canciones.",
    discoverResults: "Resultados de búsqueda",
    rateLimitWait: "Se alcanzó el límite de búsquedas. Espera un momento e inténtalo de nuevo.",
    discoverUnavailable: "La búsqueda no está disponible temporalmente. Inténtalo más tarde.",
    noLocalMatchesSearching: "No hay coincidencias en ZIMORA. Buscando letras externas...",
    searchFirst: "Busca una canción en ZIMORA primero.",
    oneSongFound: "canción encontrada en ZIMORA.",
    songsFound: "canciones encontradas en ZIMORA.",
    matchesFound: "coincidencias · LRCLIB",
    loadingSongInfo: "Cargando información de la canción.",
    lyricsNotAvailable: "La letra no está disponible para esta canción.",
    couldNotLoadSong: "No se pudo cargar esta canción.",
    songLoaded: "Canción cargada.",
    keyLabel: "Tono",
    notSet: "Por definir",
    addToLibrary: "Agregar a mi biblioteca",
    noLyricsYet: "Todavía no hay letra disponible. Puedes agregar tus propios acordes y letra.",
    chord: "Acorde",
    lyric: "Letra",
    writeLyricLine: "Escribe la línea de letra...",
    removeLine: "Eliminar línea",
    addLyricLine: "Agregar línea de letra",
    offlineLibrarySaved: "Sin conexión · Biblioteca guardada",
    checkingUpdates: "Buscando actualizaciones...",
    catalogUnavailable: "Catálogo no disponible",
    libraryUpdated: "Biblioteca actualizada",
    librarySavedUpdateFailed: "Biblioteca guardada · No se pudo actualizar",
    enterSongTitle: "Escribe el título de la canción.",
    validTempo: "Escribe un tempo válido entre 1 y 300 BPM.",
    songSaved: "¡Canción guardada en Mi biblioteca!",
    guitar: "Guitarra",
    piano: "Piano"
  },

  en: {
    tagline: "Worship music, all in one place.",
    language: "Language",
    welcomeEyebrow: "WELCOME TO ZIMORA",
    welcomeTitle: "Find your next song.",
    welcomeDescription: "Explore worship music and organize your chords.",
    searchPlaceholder: "Search for a song or artist...",
    exploreCategories: "Explore categories",
    worship: "Worship",
    praise: "Praise",
    hymns: "Hymns",
    spanishWorship: "Spanish Worship",
    englishWorship: "English Worship",
    contemporaryWorship: "Contemporary Worship",
    allSongs: "All songs",
    exploreSongs: "Explore songs",
    yourLibrary: "Your library",
    recentlyPlayed: "Recently played",
    yourCollection: "Your collection",
    favorites: "Favorites",
    favoritesDescription: "Your favorite songs.",
    organizeMusic: "Organize your music",
    myLists: "My lists",
    listsDescription: "Organize songs for services and rehearsals.",
    discoverMusic: "Discover music",
    library: "Library",
    libraryDescription: "All your saved songs.",
    resources: "Resources",
    resourcesDescription: "Tools for musicians.",
    exportBackup: "Export backup",
    back: "Back",
    key: "Key",
    tempo: "Tempo",
    timeSignature: "Time signature",
    genre: "Category",
    rhythm: "Rhythm",
    editSong: "Edit song",
    cancel: "Cancel",
    newSong: "New song",
    title: "Title",
    songTitlePlaceholder: "Song title",
    artist: "Artist",
    artistPlaceholder: "Artist name",
    lyricsAndChords: "Lyrics & chords",
    lyricsPlaceholder: "Write the lyrics and chords...",
    chordInstructions: "Add a chord above the lyric line where it belongs.",
    musicalInformation: "Musical information",
    saveSong: "Save song",
    home: "Home",
    storageError: "Some saved data could not be loaded. Your data has not been cleared.",
    noCategorySongs: "No songs found in this category yet.",
    results: "Results",
    songsToExplore: "Songs to explore",
    gospel: "Gospel",
    recentEmpty: "Songs you open will appear here.",
    libraryEmpty: "Your library is waiting for songs.",
    favoritesEmpty: "You don't have any favorites yet.",
    online: "Online",
    offline: "Offline mode",
    all: "All",
    mine: "Mine",
    noSongsInCategory: "There are no songs in this category.",
    discover: "Discover",
    searchOutsideLibrary: "Search for songs outside your library.",
    noMatches: "No matching songs found.",
    albumUnknown: "Album unknown",
    lyricsAvailable: "Lyrics available",
    lyricsUnavailable: "Lyrics not listed",
    open: "Open",
    searchingTitleArtist: "Searching by song title and artist...",
    searchingSongs: "Searching songs...",
    typeTwoCharsDiscover: "Type at least 2 characters to discover songs.",
    discoverResults: "Discover results",
    rateLimitWait: "Search limit reached. Please wait and try again.",
    discoverUnavailable: "Discover is temporarily unavailable. Try again later.",
    noLocalMatchesSearching: "No matches in ZIMORA. Searching external lyrics...",
    searchFirst: "Search for a song in ZIMORA first.",
    oneSongFound: "song found in ZIMORA.",
    songsFound: "songs found in ZIMORA.",
    matchesFound: "matches found · LRCLIB",
    loadingSongInfo: "Loading song information.",
    lyricsNotAvailable: "Lyrics are not available for this song.",
    couldNotLoadSong: "Could not load this song.",
    songLoaded: "Song loaded.",
    keyLabel: "Key",
    notSet: "Not set",
    addToLibrary: "Add to my library",
    noLyricsYet: "No lyrics are available yet. You can still add your own chords and lyrics.",
    chord: "Chord",
    lyric: "Lyric",
    writeLyricLine: "Write the lyric line...",
    removeLine: "Remove line",
    addLyricLine: "Add lyric line",
    offlineLibrarySaved: "Offline · Saved library",
    checkingUpdates: "Checking for updates...",
    catalogUnavailable: "Catalog unavailable",
    libraryUpdated: "Library updated",
    librarySavedUpdateFailed: "Library saved · Update failed",
    enterSongTitle: "Enter the song title.",
    validTempo: "Enter a valid tempo between 1 and 300 BPM.",
    songSaved: "Song saved to My Library!",
    guitar: "Guitar",
    piano: "Piano"
  }
};

let language = localStorage.getItem(LANGUAGE_KEY) || "es";

if (!translations[language]) {
  language = "es";
}

function t(key) {
  return translations[language]?.[key] || translations.es[key] || key;
}

function applyTranslations() {
  document.documentElement.lang = language;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.dataset.i18n;

    if (key && t(key)) {
      element.textContent = t(key);
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
    const key = element.dataset.i18nPlaceholder;

    if (key && t(key)) {
      element.placeholder = t(key);
    }
  });

  const selector = $("languageSelect");

  if (selector) {
    selector.value = language;
  }
}

function setLanguage(next) {
  if (!translations[next]) return;

  language = next;
  localStorage.setItem(LANGUAGE_KEY, language);

  applyTranslations();

  const discoverHeading = $("discoverSection")?.querySelector("h2");

  if (discoverHeading) {
    discoverHeading.textContent = t("discover");
  }

  const discoverIntro = $("discoverSection")?.querySelector("#discoverStatus");

  if (discoverIntro && !$("discoverResults")?.children?.length) {
    discoverIntro.textContent = t("searchOutsideLibrary");
  }

  renderHome();
  renderCatalog();

  if (current) {
    renderSong();
  }

  if ($("editorView")?.classList.contains("active")) {
    renderChordEditor(readChordEditor());
  }
}

const languageSelector = $("languageSelect");

if (languageSelector) {
  languageSelector.addEventListener("change", event => {
    setLanguage(event.target.value);
  });
}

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
    alert(t("storageError"));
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
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function setText(id, value) {
  const element = $(id);

  if (element) {
    element.textContent = value;
  }
}

function setValue(id, value) {
  const element = $(id);

  if (element) {
    element.value = value ?? "";
  }
}

function displayValue(value) {
  return value !== undefined &&
    value !== null &&
    String(value).trim() !== ""
      ? String(value)
      : t("notSet");
}

function categoryMatches(song, filter) {
  if (!filter || filter === "Todos") return true;

  const category = String(song.category || "").toLowerCase();

  const searchable = `${category} ${song.title || ""} ${song.artist || ""}`.toLowerCase();

  if (filter === "Christian") {
    return /christian|worship|adoraci[oó]n|alabanza|himno|hymn|gospel/.test(searchable);
  }

  if (filter === "Traditional") {
    return /traditional|tradicional|himno|hymn/.test(searchable);
  }

  if (filter === "Gospel") {
    return /gospel/.test(searchable);
  }

  if (filter === "Spanish Worship") {
    return /spanish|espa[nñ]ol|adoraci[oó]n|alabanza/.test(searchable) || song.language === "es";
  }

  if (filter === "English Worship") {
    return /english|ingl[eé]s|worship/.test(searchable) || song.language === "en";
  }

  return category === String(filter).toLowerCase();
}

// NAVIGATION
function show(id) {
  const target = $(id);

  if (!target) {
    console.error("Missing view:", id);
    return;
  }

  document.querySelectorAll(".view").forEach(view => {
    view.classList.remove("active");
  });

  target.classList.add("active");

  document.querySelectorAll("nav button").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.view === id
    );
  });

  if (id === "catalogView") {
    renderCatalog();
  }
}

// SONG CARDS
function card(song) {
  return `
    <div class="song-card">
      <div
        data-open="${esc(song.id)}"
        style="flex:1;cursor:pointer"
      >
        <div class="song-name">${esc(song.title)}</div>
        <div class="song-artist">${esc(song.artist)}</div>
      </div>

      <button
        data-fav="${esc(song.id)}"
        aria-label="${language === "es" ? "Agregar a favoritos" : "Add to favorites"}"
      >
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

    const matchesSearch =
      !query ||
      searchable.includes(query) ||
      matchesTitleAndArtist;

    const matchesGenre = categoryMatches(song, activeGenre);

    return matchesSearch && matchesGenre;
  });

  $("homeSongList").innerHTML =
    filtered.slice(0, 10).map(card).join("") ||
    `<p class="muted">${t("noCategorySongs")}</p>`;

  $("resultsHeading").textContent =
    query || activeGenre !== "Todos"
      ? t("results")
      : t("songsToExplore");

  const recentSongs = recentIds
    .map(id => songs.find(song => song.id === id))
    .filter(Boolean);

  $("recentList").innerHTML =
    recentSongs.slice(0, 5).map(card).join("") ||
    `<p class="muted">${t("recentEmpty")}</p>`;

  $("songList").innerHTML =
    songs.slice(0, 10).map(card).join("") ||
    `<p class="muted">${t("libraryEmpty")}</p>`;

  renderLists();

  return filtered.length;
}

// FAVORITES
function renderLists() {
  $("favoriteList").innerHTML =
    songs.filter(song => favoriteIds.has(song.id))
      .map(card).join("") ||
    `<p class="muted">${t("favoritesEmpty")}</p>`;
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
      ${navigator.onLine ? t("online") : t("offline")}
    </p>

    <div class="catalog-filters">
      ${filters.map(category => `
        <button
          class="filter-btn ${
            catalogFilter === category ? "active-filter" : ""
          }"
          data-filter="${esc(category)}"
        >
          ${category === "Todos" ? t("all") :
            category === "Personal" ? t("mine") :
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
      categoryMatches(song, catalogFilter)
    );
  }

  list.innerHTML =
    filtered.map(card).join("") ||
    `<p class="muted">${t("noSongsInCategory")}</p>`;
}

// DISCOVER
function ensureDiscoverSection() {
  if ($("discoverSection")) return;

  const section = document.createElement("section");
  section.id = "discoverSection";

  section.innerHTML = `
    <div class="section-heading">
      <h2>${t("discover")}</h2>
    </div>

    <p class="muted" id="discoverStatus">
      ${t("searchOutsideLibrary")}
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

  if (status) {
    status.textContent = message;
  }
}

function renderDiscoverResults(results) {
  const container = $("discoverResults");

  if (!container) return;

  if (!results.length) {
    container.innerHTML =
      `<p class="muted">${t("noMatches")}</p>`;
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
          <div class="muted">${esc(song.albumName || t("albumUnknown"))}</div>
          <div class="muted">
            ${hasLyrics ? t("lyricsAvailable") : t("lyricsUnavailable")}
          </div>
        </div>

        <span class="muted">${esc(duration)}</span>

        <button data-discover-id="${esc(song.id)}">
          ${t("open")}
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
      status: t("searchingTitleArtist")
    };
  }

  params.set("q", query);

  return {
    url: `${DISCOVER_URL}?${params.toString()}`,
    status: t("searchingSongs")
  };
}

async function searchDiscover(query) {
  const cleanQuery = query.trim();

  if (cleanQuery.length < 2) {
    if (discoverRequest) {
      discoverRequest.abort();
    }

    discoverRequest = null;
    $("discoverResults").innerHTML = "";

    renderDiscoverStatus(t("typeTwoCharsDiscover"));

    return;
  }

  const cacheKey = cleanQuery.toLowerCase();

  if (discoverRequest) {
    discoverRequest.abort();
  }

  discoverRequest = null;

  if (discoverCache.has(cacheKey)) {
    renderDiscoverResults(discoverCache.get(cacheKey));

    renderDiscoverStatus(`${t("discoverResults")} · LRCLIB`);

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
        "Lrclib-Client": "ZIMORA"
      }
    });

    if (controller !== discoverRequest) return;

    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");

      renderDiscoverStatus(
        retryAfter
          ? (language === "es"
              ? `Límite de búsquedas alcanzado. Inténtalo de nuevo en ${retryAfter} segundos.`
              : `Search limit reached. Try again in ${retryAfter} seconds.`)
          : t("rateLimitWait")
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
        ? `${results.length} ${t("matchesFound")}`
        : t("noMatches")
    );

  } catch (error) {
    if (error.name === "AbortError") return;

    console.error("Discover error:", error);

    renderDiscoverStatus(t("discoverUnavailable"));

  } finally {
    if (controller === discoverRequest) {
      discoverRequest = null;
    }
  }
}

function hideDiscoverSection(message = "") {
  clearTimeout(discoverTimer);
  discoverTimer = null;

  if (discoverRequest) {
    discoverRequest.abort();
  }

  discoverRequest = null;

  const section = $("discoverSection");
  const results = $("discoverResults");

  if (results) {
    results.innerHTML = "";
  }

  if (message) {
    renderDiscoverStatus(message);
  }

  if (section) {
    section.hidden = true;
  }
}

function showDiscoverSection() {
  const section = $("discoverSection");

  if (section) {
    section.hidden = false;
  }
}

function scheduleDiscover(query) {
  clearTimeout(discoverTimer);

  showDiscoverSection();

  renderDiscoverStatus(t("noLocalMatchesSearching"));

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

  renderDiscoverStatus(t("loadingSongInfo"));

  try {
    const response = await fetch(
      LYRICS_URL + encodeURIComponent(id),
      {
        headers: {
          "Lrclib-Client": "ZIMORA"
        }
      }
    );

    if (response.status === 429) {
      renderDiscoverStatus(t("rateLimitWait"));
      return;
    }

    if (response.status === 404) {
      throw new Error(t("lyricsNotAvailable"));
    }

    if (!response.ok) {
      throw new Error(t("couldNotLoadSong"));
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

    renderDiscoverStatus(t("songLoaded"));

  } catch (error) {
    console.error("Song loading error:", error);

    renderDiscoverStatus(error.message || t("couldNotLoadSong"));

    alert(error.message || t("couldNotLoadSong"));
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
    t("keyLabel") + ": " + (transpose > 0 ? "+" : "") + transpose
  );

  setText(
    "modeBtn",
    mode === "Guitarra" ? t("guitar") : t("piano")
  );

  setText(
    "songKey",
    displayValue(shiftKey(current.key, transpose))
  );

  setText(
    "songTempo",
    current.tempo
      ? `${current.tempo} BPM`
      : t("notSet")
  );

  setText("songTime", displayValue(current.timeSignature));
  setText("songGenre", displayValue(current.category));
  setText("songRhythm", displayValue(current.rhythm));

  const editButton = $("editCurrent");

  if (editButton) {
    editButton.textContent =
      current.sourceType === "discover"
        ? "＋ " + t("addToLibrary")
        : t("editSong");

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
      : `<p class="muted">${t("noLyricsYet")}</p>`;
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

      lines.push({
        chord: "",
        lyric: ""
      });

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
        <h3>${t("lyricsAndChords")}</h3>
        <p class="muted">${t("chordInstructions")}</p>
      </div>
    </div>

    <div class="chord-editor-rows">
      ${lines.map((line, index) => `
        <div class="chord-editor-row">
          <div class="chord-editor-fields">
            <label>
              ${t("chord")}
              <input
                class="chord-input"
                type="text"
                value="${esc(line.chord)}"
                placeholder="G, C, Em..."
                autocomplete="off"
              >
            </label>

            <label>
              ${t("lyric")}
              <textarea
                class="chord-lyric-input"
                rows="2"
                placeholder="${t("writeLyricLine")}"
              >${esc(line.lyric)}</textarea>
            </label>
          </div>

          <button
            type="button"
            class="remove-chord-line"
            data-remove-line="${index}"
            aria-label="${t("removeLine")}"
          >×</button>
        </div>
      `).join("")}
    </div>

    <button type="button" class="add-chord-line" data-add-line>
      + ${t("addLyricLine")}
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
      ? (isPersonal ? t("editSong") : t("addToLibrary"))
      : t("newSong")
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

  if (current?.id === id) {
    renderSong();
  }
}

// CATALOG SYNC
async function syncCatalog() {
  const status = $("syncStatus");

  if (!navigator.onLine) {
    if (status) {
      status.textContent = t("offlineLibrarySaved");
    }

    return;
  }

  if (status) {
    status.textContent = t("checkingUpdates");
  }

  try {
    const response = await fetch(
      CATALOG_URL + "?v=" + Date.now(),
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Catalog unavailable");
    }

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
        t("libraryUpdated") + " · " +
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        });
    }

    console.log("ZIMORA: catalog synchronized.");

  } catch (error) {
    console.error("Catalog sync unavailable:", error);

    const newStatus = $("syncStatus");

    if (newStatus) {
      newStatus.textContent = t("librarySavedUpdateFailed");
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

  if (open) {
    openSong(open.dataset.open);
  }

  if (favorite) {
    toggleFavorite(favorite.dataset.fav);
  }

  if (tab) {
    show(tab.dataset.view);
  }

  if (filter) {
    catalogFilter = filter.dataset.filter;
    renderCatalog();
  }

  if (genre) {
    activeGenre = genre.dataset.genre;

    $("search").value = "";

    document.querySelectorAll(".genre-card").forEach(button => {
      button.classList.toggle(
        "genre-active",
        button.dataset.genre === activeGenre
      );
    });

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

    document.querySelectorAll(".genre-card").forEach(button => {
      button.classList.remove("genre-active");
    });

    const query = $("search").value.trim();

    const localMatches = renderHome();

    if (!query) {
      hideDiscoverSection(t("searchFirst"));
      return;
    }

    if (localMatches > 0) {
      hideDiscoverSection(
        `${localMatches} ${localMatches === 1 ? t("oneSongFound") : t("songsFound")}`
      );

      return;
    }

    if (query.length < 2) {
      hideDiscoverSection(t("typeTwoCharsDiscover"));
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
  $("cancelEdit").onclick = () => {
    show(current ? "songView" : "searchView");
  };
}

if ($("favoriteBtn")) {
  $("favoriteBtn").onclick = () => {
    if (current) {
      toggleFavorite(current.id);
    }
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
      alert(t("enterSongTitle"));
      return;
    }

    const tempoText = $("tempoInput")?.value.trim() || "";
    const tempo = tempoText ? Number(tempoText) : null;

    if (tempoText && (!Number.isFinite(tempo) || tempo <= 0 || tempo > 300)) {
      alert(t("validTempo"));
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

    alert(t("songSaved"));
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
    link.download = "zimora-backup.json";

    link.click();

    URL.revokeObjectURL(url);
  };
}

// START
applyTranslations();

ensureDiscoverSection();

hideDiscoverSection(t("searchFirst"));

loadSavedData();

renderHome();
renderCatalog();

syncCatalog();

setInterval(syncCatalog, SYNC_INTERVAL);

window.addEventListener("online", syncCatalog);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    syncCatalog();
  }
});

if (
  "serviceWorker" in navigator &&
  location.protocol.startsWith("http")
) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch(console.error);
}
