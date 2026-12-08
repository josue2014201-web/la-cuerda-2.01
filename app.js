
const $ = id => document.getElementById(id);

const KEY = "lacuerda2.songs.v1";

const starter = [{
  id: "demo1",
  title: "Mi primera canción",
  artist: "Canción de ejemplo",
  favorite: false,
  lines: [
    { chord: "G", lyric: "Aquí puedes escribir tu primera línea." },
    { chord: "C", lyric: "Agrega tus propias letras y acordes." },
    { chord: "D", lyric: "Este contenido es solo de demostración." }
  ]
}];

let songs = JSON.parse(localStorage.getItem(KEY) || "null") || starter;
let current = null;
let transpose = 0;
let mode = "Guitarra";
let editing = null;

function save() {
  localStorage.setItem(KEY, JSON.stringify(songs));
  renderLists();
}

function show(id) {
  document.querySelectorAll(".view").forEach(v =>
    v.classList.remove("active")
  );

  $(id).classList.add("active");

  document.querySelectorAll("nav button").forEach(b =>
    b.classList.toggle("selected", b.dataset.view === id)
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

function card(song) {
  return `
    <div class="song-card">
      <div data-open="${esc(song.id)}" style="flex:1;cursor:pointer">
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

  $("songList").innerHTML = filtered.map(card).join("");

  $("favoriteList").innerHTML =
    songs.filter(s => s.favorite).map(card).join("") ||
    '<p class="muted">Todavía no tienes favoritos.</p>';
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
  $("songTitle").textContent = current.title;
  $("songArtist").textContent = current.artist;
  $("favoriteBtn").textContent =
    current.favorite ? "♥" : "♡";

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
  editing = song ? song.id : null;

  $("editorHeading").textContent =
    song ? "Editar canción" : "Nueva canción";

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

document.addEventListener("click", event => {
  const open = event.target.closest("[data-open]");
  const favorite = event.target.closest("[data-fav]");
  const tab = event.target.closest("[data-view]");

  if (open) openSong(open.dataset.open);

  if (favorite) {
    const song = songs.find(s => s.id === favorite.dataset.fav);
    if (song) {
      song.favorite = !song.favorite;
      save();
    }
  }

  if (tab) show(tab.dataset.view);
});

$("search").addEventListener("input", renderLists);

$("addSong").onclick = () => editor();

$("backBtn").onclick = () => show("searchView");

$("cancelEdit").onclick = () =>
  show(current ? "songView" : "searchView");

$("favoriteBtn").onclick = () => {
  current.favorite = !current.favorite;
  save();
  renderSong();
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

  const old = songs.find(s => s.id === editing);

  const song = {
    id: editing || "s" + Date.now(),
    title,
    artist: $("artistInput").value.trim(),
    favorite: old ? old.favorite : false,
    lines: parseLines($("linesInput").value)
  };

  if (editing) {
    songs = songs.map(s => s.id === editing ? song : s);
  } else {
    songs.unshift(song);
  }

  save();
  current = song;
  renderSong();
  show("songView");
};

$("exportBtn").onclick = () => {
  const blob = new Blob(
    [JSON.stringify(songs, null, 2)],
    { type: "application/json" }
  );

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "la-cuerda-2-backup.json";
  link.click();

  URL.revokeObjectURL(link.href);
};

renderLists();

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
