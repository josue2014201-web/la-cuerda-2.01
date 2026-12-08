
const $ = id => document.getElementById(id);

const USER_KEY = "lacuerda2.userSongs.v1";
const FAVORITES_KEY = "lacuerda2.favorites.v1";
const CATALOG_KEY = "lacuerda2.catalog.v1";

const CATALOG_URL = "./data/songs.json";
const SYNC_INTERVAL = 15 * 60 * 1000;

let catalogSongs = [];
let userSongs = [];
let favoriteIds = new Set(
  JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]")
);

let songs = [];
let current = null;
let transpose = 0;
let mode = "Guitarra";
let editing = null;
let catalogFilter = "Todos";

function loadSavedData() {
  const savedUsers = localStorage.getItem(USER_KEY);

  if (savedUsers) {
    userSongs = JSON.parse(savedUsers);
  } else {
    // Preserve songs from the previous version.
    userSongs = JSON.parse(
      localStorage.getItem("lacuerda2.songs.v1") || "[]"
    );
    localStorage.setItem(USER_KEY, JSON.stringify(userSongs));
  }

  catalogSongs = JSON.parse(
    localStorage.getItem(CATALOG_KEY) || "[]"
  );

  refreshSongs();
}

function refreshSongs() {
  songs = [
    ...catalogSongs.map(s => ({
      ...s,
      favorite: favoriteIds.has(s.id),
      sourceType: "catalog"
    })),
    ...userSongs.map(s => ({
      ...s,
      favorite: favoriteIds.has(s.id),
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

function esc(value) {
  return String(value || "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function show(id) {
  document.querySelectorAll(".view").forEach(v =>
    v.classList.remove("active")
  );

  $(id).classList.add("active");

  document.querySelectorAll("nav button").forEach(b =>
    b.classList.toggle("selected", b.dataset.view === id)
  );

  if (id === "catalogView") renderCatalog();
}

function card(song) {
  return `
    <div class="song-card">
      <div data-open="${esc(song.id)}"
           style="flex:1;cursor:pointer">
        <div class="song-name">${esc(song.title)}</div>
        <div class="song-artist">${esc(song.artist)}</div>
      </div>
      <button data-fav="${esc(song.id)}">
        ${song.favorite ? "♥" : "♡"}
      </button>
    </div>
  `;
}

function renderLists() {
  const query = ($("search").value || "").toLowerCase();

  const filtered = songs.filter(song =>
    (song.title + " " + song.artist)
      .toLowerCase().includes(query)
  );

  $("songList").innerHTML =
    filtered.map(card).join("") ||
    '<p class="muted">No se encontraron canciones.</p>';

  $("favoriteList").innerHTML =
    songs.filter(s => favoriteIds.has(s.id))
      .map(card).join("") ||
    '<p class="muted">Todavía no tienes favoritos.</p>';
}

function renderCatalog() {
  const view = $("catalogView");

  let tools = view.querySelector(".catalog-tools");

  if (!tools) {
    tools = document.createElement("div");
    tools.className = "catalog-tools";

    view.appendChild(tools);
  }

  tools.innerHTML = `
    <p id="syncStatus" class="muted">
      ${navigator.onLine ? "Con conexión" : "Modo sin conexión"}
    </p>

    <div class="catalog-filters">
      ${["Todos", "Christian", "Traditional", "Personal"].map(cat => `
        <button
          class="filter-btn ${catalogFilter === cat ? "active-filter" : ""}"
          data-filter="${cat}">
          ${cat === "Christian" ? "Cristiana" :
            cat === "Traditional" ? "General" :
            cat === "Personal" ? "Mías" : "Todas"}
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

  if (catalogFilter === "Christian") {
    filtered = songs.filter(s => s.category === "Christian");
  } else if (catalogFilter === "Traditional") {
    filtered = songs.filter(s => s.category !== "Christian"
      && s.sourceType === "catalog");
  } else if (catalogFilter === "Personal") {
    filtered = songs.filter(s => s.sourceType === "personal");
  }

  list.innerHTML = filtered.map(card).join("") ||
    '<p class="muted">No hay canciones en esta categoría.</p>';
}

const notes = [
  "C", "C#", "D", "D#", "E", "F",
  "F#", "G", "G#", "A", "A#", "B"
];

function shiftChord(chord, amount) {
  return chord.replace(
    /(^|\/)([A-G])(#|b)?/g,
    (match, prefix, note, accidental) => {
      let index = notes.indexOf(note + (accidental || ""));

      if (index === -1 && accidental === "b") {
        index = (notes.indexOf(note) + 11) % 12;
      }

      if (index === -1) return match;

      return prefix + notes[(index + amount + 120) % 12];
    }
  );
}

function openSong(id) {
  current = songs.find(s => s.id === id);
  if (!current) return;

  transpose = 0;
  renderSong();
  show("songView");
}

function renderSong() {
  if (!current) return;

  $("songTitle").textContent = current.title;
  $("songArtist").textContent = current.artist;
  $("favoriteBtn").textContent =
    favoriteIds.has(current.id) ? "♥" : "♡";

  $("transposeLabel").textContent =
    "Tono: " + (transpose > 0 ? "+" : "") + transpose;

  $("modeBtn").textContent = mode;

  $("chordsArea").innerHTML = current.lines.map(line => `
    <div class="lyric-line">
      ${line.chord
        ? `<span class="chord">${esc(
            shiftChord(line.chord, transpose)
          )}</span>`
        : ""}
      ${esc(line.lyric)}
    </div>
  `).join("");
}

function editor(song) {
  const isPersonal = song?.sourceType === "personal";

  editing = isPersonal ? song.id : null;

  $("editorHeading").textContent =
    song ? (isPersonal ? "Editar canción" : "Personalizar canción")
         : "Nueva canción";

  $("titleInput").value = song?.title || "";
  $("artistInput").value = song?.artist || "";

  $("linesInput").value = (song?.lines || [])
    .map(line => (line.chord || "") + "|" + line.lyric)
    .join("\n");

  show("editorView");
}

function parseLines(text) {
  return text.split("\n").map(line => {
    const index = line.indexOf("|");

    return index < 0
      ? { chord: "", lyric: line }
      : {
          chord: line.slice(0, index).trim(),
          lyric: line.slice(index + 1).trim()
        };
  }).filter(line => line.chord || line.lyric);
}

function toggleFavorite(id) {
  if (favoriteIds.has(id)) {
    favoriteIds.delete(id);
  } else {
    favoriteIds.add(id);
  }

  saveFavorites();
  refreshSongs();
  renderLists();
  renderCatalog();

  if (current?.id === id) renderSong();
}

// Automatic catalog synchronization.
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
    renderLists();
    renderCatalog();

    const date = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });

    if (status) {
      status.textContent = "Biblioteca actualizada · " + date;
    }

    console.log("La Cuerda: catalog synchronized.");
  } catch (error) {
    console.log("Catalog sync unavailable:", error);

    if (status) {
      status.textContent = "Biblioteca guardada · No se pudo actualizar";
    }
  }
}

document.addEventListener("click", event => {
  const open = event.target.closest("[data-open]");
  const favorite = event.target.closest("[data-fav]");
  const tab = event.target.closest("[data-view]");
  const filter = event.target.closest("[data-filter]");

  if (open) openSong(open.dataset.open);

  if (favorite) toggleFavorite(favorite.dataset.fav);

  if (tab) show(tab.dataset.view);

  if (filter) {
    catalogFilter = filter.dataset.filter;
    renderCatalog();
  }
});

$("search").addEventListener("input", renderLists);

$("addSong").onclick = () => editor();

$("backBtn").onclick = () => show("searchView");

$("cancelEdit").onclick = () =>
  show(current ? "songView" : "searchView");

$("favoriteBtn").onclick = () => {
  if (current) toggleFavorite(current.id);
};

$("downBtn").onclick = () => {
  transpose--;
  renderSong();
};

$("upBtn").onclick = () => {
  transpose++;
  renderSong();
};

$("modeBtn").onclick = () => {
  mode = mode === "Guitarra" ? "Piano" : "Guitarra";
  renderSong();
};

$("editCurrent").onclick = () => editor(current);

$("saveSong").onclick = () => {
  const title = $("titleInput").value.trim();

  if (!title) {
    alert("Escribe el título de la canción.");
    return;
  }

  const old = userSongs.find(s => s.id === editing);

  const song = {
    id: editing || "personal-" + Date.now(),
    title,
    artist: $("artistInput").value.trim(),
    category: old?.category || "Personal",
    favorite: favoriteIds.has(editing),
    source: "Personal",
    sourceType: "personal",
    lines: parseLines($("linesInput").value)
  };

  if (editing) {
    userSongs = userSongs.map(s =>
      s.id === editing ? song : s
    );
  } else {
    userSongs.unshift(song);
  }

  saveUsers();
  refreshSongs();

  current = songs.find(s => s.id === song.id);
  renderLists();
  renderSong();
  show("songView");
};

$("exportBtn").onclick = () => {
  const blob = new Blob(
    [JSON.stringify({
      songs: userSongs,
      favorites: [...favoriteIds]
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

// Start the app.
loadSavedData();
renderLists();
renderCatalog();

syncCatalog();

setInterval(syncCatalog, SYNC_INTERVAL);

window.addEventListener("online", syncCatalog);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncCatalog();
});

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(console.error);
}
