// Initial December 2026 weekly music dataset
const DEFAULT_TRACKS = [
  { id: 1, title: "All I Want For Christmas Is You", artist: "Mariah Carey", genre: "Holiday Pop", trend: "same", spotify: 99, youtube: 96, billboard: 100, other: 98 },
  { id: 2, title: "Last Christmas", artist: "Wham!", genre: "Holiday Pop", trend: "up", spotify: 96, youtube: 94, billboard: 97, other: 94 },
  { id: 3, title: "SWIM", artist: "BTS", genre: "K-Pop", trend: "up", spotify: 98, youtube: 95, billboard: 84, other: 92 },
  { id: 4, title: "Jingle Bell Rock", artist: "Bobby Helms", genre: "Holiday Classic", trend: "down", spotify: 92, youtube: 86, billboard: 95, other: 90 },
  { id: 5, title: "Rockin' Around The Christmas Tree", artist: "Brenda Lee", genre: "Holiday Classic", trend: "same", spotify: 91, youtube: 85, billboard: 94, other: 89 },
  { id: 6, title: "Die With A Smile", artist: "Bruno Mars", genre: "Pop / Soul", trend: "same", spotify: 94, youtube: 97, billboard: 82, other: 91 },
  { id: 7, title: "Risk It All", artist: "Bruno Mars", genre: "Pop / R&B", trend: "up", spotify: 91, youtube: 89, billboard: 78, other: 86 },
  { id: 8, title: "Santa Tell Me", artist: "Ariana Grande", genre: "Holiday Pop", trend: "same", spotify: 90, youtube: 88, billboard: 91, other: 87 },
  { id: 9, title: "Underneath the Tree", artist: "Kelly Clarkson", genre: "Holiday Pop", trend: "up", spotify: 88, youtube: 84, billboard: 89, other: 85 },
  { id: 10, title: "End of Beginning", artist: "Djo", genre: "Indie Pop", trend: "same", spotify: 93, youtube: 85, billboard: 74, other: 86 },
  { id: 11, title: "the cure", artist: "Olivia Rodrigo", genre: "Pop Rock", trend: "up", spotify: 89, youtube: 87, billboard: 80, other: 84 },
  { id: 12, title: "DtMF", artist: "Bad Bunny", genre: "Latin", trend: "up", spotify: 95, youtube: 90, billboard: 79, other: 88 },
  { id: 13, title: "Feliz Navidad", artist: "Jose Feliciano", genre: "Holiday Latin", trend: "up", spotify: 86, youtube: 84, billboard: 87, other: 83 },
  { id: 14, title: "The Fate of Ophelia", artist: "Taylor Swift", genre: "Pop", trend: "same", spotify: 92, youtube: 86, billboard: 81, other: 87 },
  { id: 15, title: "APT.", artist: "ROSÉ & Bruno Mars", genre: "Pop / K-Pop", trend: "down", spotify: 87, youtube: 93, billboard: 73, other: 85 }
];

const STORAGE_TRACKS = "pulsechart_tracks_v2";
const STORAGE_COLLECTION = "pulsechart_collection_v2";
const STORAGE_ARTWORK = "pulsechart_artwork_cache_v1";

let tracks = JSON.parse(localStorage.getItem(STORAGE_TRACKS)) || DEFAULT_TRACKS;
let collection = JSON.parse(localStorage.getItem(STORAGE_COLLECTION)) || [];
let artworkCache = JSON.parse(localStorage.getItem(STORAGE_ARTWORK)) || {};
let activePlatform = "all";
let searchQuery = "";
let sortBy = "overall";
let artistChartInstance = null;

// Colorful fallback gradients for initials avatars
const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #ec4899, #8b5cf6)",
  "linear-gradient(135deg, #06b6d4, #3b82f6)",
  "linear-gradient(135deg, #f59e0b, #ef4444)",
  "linear-gradient(135deg, #10b981, #06b6d4)",
  "linear-gradient(135deg, #a855f7, #ec4899)",
  "linear-gradient(135deg, #f97316, #facc15)"
];

function getGradient(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function getInitials(name) {
  return String(name)
    .replace(/&/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function calcOverall(t) {
  return Math.round(t.spotify * 0.35 + t.youtube * 0.30 + t.billboard * 0.25 + t.other * 0.10);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

// Fetch real cover/artist image via iTunes Search API (JSONP for zero CORS issues)
function fetchArtworkJsonp(query, cacheKey) {
  return new Promise((resolve) => {
    if (artworkCache[cacheKey]) {
      resolve(artworkCache[cacheKey]);
      return;
    }

    const cbName = "itunesCb_" + Math.random().toString(36).slice(2, 10);
    const script = document.createElement("script");
    const timer = setTimeout(() => {
      cleanup();
      resolve(null);
    }, 6000);

    function cleanup() {
      clearTimeout(timer);
      if (script.parentNode) script.parentNode.removeChild(script);
      delete window[cbName];
    }

    window[cbName] = (data) => {
      cleanup();
      const url = data?.results?.[0]?.artworkUrl100;
      if (url) {
        const hiRes = url.replace("100x100bb", "300x300bb").replace("http://", "https://");
        artworkCache[cacheKey] = hiRes;
        try {
          localStorage.setItem(STORAGE_ARTWORK, JSON.stringify(artworkCache));
        } catch (_) {}
        resolve(hiRes);
      } else {
        resolve(null);
      }
    };

    script.onerror = () => {
      cleanup();
      resolve(null);
    };

    script.src = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=1&callback=${cbName}`;
    document.head.appendChild(script);
  });
}

// Populate artwork smoothly into any matching placeholders on the page
async function hydrateArtwork() {
  for (const t of tracks) {
    const key = `track:${t.artist} - ${t.title}`;
    const url = t.image || artworkCache[key] || (await fetchArtworkJsonp(`${t.artist} ${t.title}`, key));
    if (url) {
      document.querySelectorAll(`img[data-art-key="${CSS.escape(key)}"]`).forEach((img) => {
        if (img.src !== url) img.src = url;
      });
    }

    const artistKey = `artist:${t.artist}`;
    if (!artworkCache[artistKey] && url) {
      artworkCache[artistKey] = url;
    }
    if (artworkCache[artistKey]) {
      document.querySelectorAll(`img[data-artist-key="${CSS.escape(artistKey)}"]`).forEach((img) => {
        if (img.src !== artworkCache[artistKey]) img.src = artworkCache[artistKey];
      });
    }
  }
}

function makeAvatarHtml(label, key, isArtist = false, extraClass = "") {
  const grad = getGradient(label);
  const initials = escapeHtml(getInitials(label));
  const cached = isArtist ? artworkCache[`artist:${key}`] : artworkCache[`track:${key}`];
  const attr = isArtist
    ? `data-artist-key="artist:${escapeHtml(key)}"`
    : `data-art-key="track:${escapeHtml(key)}"`;

  return `
    <div class="avatar-wrap ${extraClass}" style="background:${grad}">
      <span>${initials}</span>
      <img ${attr}
        alt="${escapeHtml(label)}"
        ${cached ? `src="${escapeHtml(cached)}" class="loaded"` : ""}
        onload="this.classList.add('loaded')"
        onerror="this.style.opacity='0'"
      />
    </div>
  `;
}

function computeArtists() {
  const map = new Map();
  tracks.forEach((t) => {
    const score = calcOverall(t);
    if (!map.has(t.artist)) {
      map.set(t.artist, {
        name: t.artist,
        totalScore: 0,
        trackCount: 0,
        spotify: 0,
        youtube: 0,
        billboard: 0,
        other: 0,
        sampleKey: `${t.artist} - ${t.title}`
      });
    }
    const entry = map.get(t.artist);
    entry.totalScore += score;
    entry.trackCount += 1;
    entry.spotify += t.spotify;
    entry.youtube += t.youtube;
    entry.billboard += t.billboard;
    entry.other += t.other;
    if (artworkCache[`track:${entry.sampleKey}`] && !artworkCache[`artist:${t.artist}`]) {
      artworkCache[`artist:${t.artist}`] = artworkCache[`track:${entry.sampleKey}`];
    }
  });

  return Array.from(map.values()).sort((a, b) => b.totalScore - a.totalScore);
}

function showToast(msg) {
  const el = document.getElementById("liveToast");
  document.getElementById("toastMessage").textContent = msg;
  bootstrap.Toast.getOrCreateInstance(el, { delay: 2200 }).show();
}

function renderSpotlightAndArtists() {
  const artists = computeArtists();
  const top = artists[0];

  document.getElementById("statTracks").textContent = tracks.length;
  document.getElementById("statArtists").textContent = artists.length;
  document.getElementById("statTopScore").textContent = Math.max(...tracks.map(calcOverall), 0);
  document.getElementById("statCollected").textContent = collection.length;
  document.getElementById("collectionCount").textContent = collection.length;

  if (top) {
    document.getElementById("spotlightArtistName").textContent = top.name;
    document.getElementById("spotlightScore").textContent = `${top.totalScore} pts`;
    document.getElementById("spotlightArtistMeta").textContent =
      `${top.trackCount} charting ${top.trackCount === 1 ? "track" : "tracks"} · Leading across combined platforms`;

    const cached = artworkCache[`artist:${top.name}`] || artworkCache[`track:${top.sampleKey}`];
    document.getElementById("spotlightAvatar").innerHTML = `
      <div class="w-100 h-100 d-flex align-items-center justify-content-center fw-bold fs-3" style="background:${getGradient(top.name)}">
        <span>${escapeHtml(getInitials(top.name))}</span>
        <img data-artist-key="artist:${escapeHtml(top.name)}"
          alt="${escapeHtml(top.name)}"
          ${cached ? `src="${escapeHtml(cached)}" style="position:absolute;inset:0;opacity:1"` : `style="position:absolute;inset:0;opacity:0;transition:opacity 0.45s ease"`}
          onload="this.style.opacity='1'"
          onerror="this.style.opacity='0'"
        />
      </div>
    `;

    const maxSum = Math.max(top.spotify, top.youtube, top.billboard, 1);
    document.getElementById("spotlightBars").innerHTML = `
      <div class="mb-1 d-flex justify-content-between"><span class="text-spotify fw-semibold">Spotify</span><span>${top.spotify}</span></div>
      <div class="progress mb-2 bg-dark bg-opacity-50" style="height:7px"><div class="progress-bar bg-success" style="width:${(top.spotify / maxSum) * 100}%; transition: width 0.8s ease"></div></div>
      <div class="mb-1 d-flex justify-content-between"><span class="text-youtube fw-semibold">YouTube</span><span>${top.youtube}</span></div>
      <div class="progress mb-2 bg-dark bg-opacity-50" style="height:7px"><div class="progress-bar bg-danger" style="width:${(top.youtube / maxSum) * 100}%; transition: width 0.8s ease"></div></div>
      <div class="mb-1 d-flex justify-content-between"><span class="text-billboard fw-semibold">Billboard</span><span>${top.billboard}</span></div>
      <div class="progress bg-dark bg-opacity-50" style="height:7px"><div class="progress-bar bg-warning" style="width:${(top.billboard / maxSum) * 100}%; transition: width 0.8s ease"></div></div>
    `;
  }

  // Artist Leaderboard with pictures
  const lb = document.getElementById("artistLeaderboard");
  lb.innerHTML = artists.slice(0, 8).map((a, idx) => `
    <div class="artist-row d-flex align-items-center justify-content-between gap-2" onclick="filterByArtist('${escapeHtml(a.name).replace(/'/g, "\\'")}')">
      <div class="d-flex align-items-center gap-2 min-w-0">
        <span class="rank-num ${idx === 0 ? "rank-1" : idx === 1 ? "rank-2" : idx === 2 ? "rank-3" : ""}">${idx + 1}</span>
        ${makeAvatarHtml(a.name, a.name, true, "artist-avatar")}
        <div class="text-truncate">
          <div class="fw-semibold text-truncate">${escapeHtml(a.name)}</div>
          <small class="text-secondary">${a.trackCount} ${a.trackCount === 1 ? "song" : "songs"} on chart</small>
        </div>
      </div>
      <span class="badge bg-info bg-opacity-25 text-info border border-info-subtle fw-semibold">${a.totalScore} pts</span>
    </div>
  `).join("");

  renderArtistChart(artists.slice(0, 6));
}

function renderArtistChart(topArtists) {
  const ctx = document.getElementById("artistChart").getContext("2d");
  if (artistChartInstance) artistChartInstance.destroy();

  artistChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: topArtists.map((a) => a.name),
      datasets: [
        { label: "Spotify", data: topArtists.map((a) => a.spotify), backgroundColor: "rgba(74, 222, 128, 0.82)", borderRadius: 8 },
        { label: "YouTube", data: topArtists.map((a) => a.youtube), backgroundColor: "rgba(251, 113, 133, 0.82)", borderRadius: 8 },
        { label: "Billboard", data: topArtists.map((a) => a.billboard), backgroundColor: "rgba(250, 204, 21, 0.82)", borderRadius: 8 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 750, easing: "easeOutQuart" },
      plugins: {
        legend: { labels: { color: "#e2e8f0", usePointStyle: true, padding: 16 } }
      },
      scales: {
        x: { ticks: { color: "#cbd5e1" }, grid: { display: false } },
        y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.06)" } }
      }
    }
  });
}

function filterByArtist(name) {
  document.getElementById("searchInput").value = name;
  searchQuery = name.toLowerCase();
  renderTable();
  showToast(`Showing tracks by ${name}`);
}

function renderTable() {
  let list = tracks.filter((t) => {
    const q = searchQuery;
    const matchText =
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.genre.toLowerCase().includes(q);
    if (!matchText) return false;
    if (activePlatform !== "all") return t[activePlatform] >= 85;
    return true;
  });

  list.sort((a, b) => {
    if (sortBy === "overall") return calcOverall(b) - calcOverall(a);
    return b[sortBy] - a[sortBy];
  });

  const tbody = document.getElementById("trackTableBody");
  const empty = document.getElementById("emptyState");

  if (!list.length) {
    tbody.innerHTML = "";
    empty.classList.remove("d-none");
    return;
  }
  empty.classList.add("d-none");

  tbody.innerHTML = list.map((t, idx) => {
    const total = calcOverall(t);
    const saved = collection.includes(t.id);
    const trendIcon =
      t.trend === "up"
        ? `<span class="text-success small"><i class="bi bi-caret-up-fill"></i></span>`
        : t.trend === "down"
        ? `<span class="text-danger small"><i class="bi bi-caret-down-fill"></i></span>`
        : `<span class="text-secondary small"><i class="bi bi-dash"></i></span>`;

    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(t.artist + " " + t.title)}`;
    const spUrl = `https://open.spotify.com/search/${encodeURIComponent(t.artist + " " + t.title)}`;
    const trackKey = `${t.artist} - ${t.title}`;

    return `
      <tr style="animation-delay: ${Math.min(idx * 0.035, 0.45)}s">
        <td class="ps-3">
          <span class="rank-num ${idx === 0 ? "rank-1" : idx === 1 ? "rank-2" : idx === 2 ? "rank-3" : ""}">${idx + 1}</span>
        </td>
        <td>
          <div class="d-flex align-items-center gap-3">
            ${makeAvatarHtml(t.artist, trackKey, false, "track-avatar")}
            <div>
              <div class="fw-semibold d-flex align-items-center gap-2">
                <span>${escapeHtml(t.title)}</span> ${trendIcon}
              </div>
              <div class="small text-secondary">${escapeHtml(t.artist)} · <span class="badge bg-light bg-opacity-10 text-light-emphasis">${escapeHtml(t.genre)}</span></div>
            </div>
          </div>
        </td>
        <td class="text-center"><span class="score-badge score-spotify">${t.spotify}</span></td>
        <td class="text-center"><span class="score-badge score-youtube">${t.youtube}</span></td>
        <td class="text-center"><span class="score-badge score-billboard">${t.billboard}</span></td>
        <td class="text-center"><span class="score-badge score-other">${t.other}</span></td>
        <td class="text-center"><span class="total-score-pill">${total}</span></td>
        <td class="text-end pe-3 text-nowrap">
          <a href="${spUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-success btn-action me-1" title="Open on Spotify"><i class="bi bi-spotify"></i></a>
          <a href="${ytUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-danger btn-action me-1" title="Open on YouTube"><i class="bi bi-youtube"></i></a>
          <button class="btn btn-sm ${saved ? "btn-warning" : "btn-outline-warning"} btn-action" onclick="toggleCollect(${t.id})" title="Save to collection">
            <i class="bi ${saved ? "bi-bookmark-check-fill" : "bi-bookmark-plus"}"></i>
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

function toggleCollect(id) {
  if (collection.includes(id)) {
    collection = collection.filter((x) => x !== id);
    showToast("Removed from your collection.");
  } else {
    collection.push(id);
    showToast("Saved to your collection!");
  }
  localStorage.setItem(STORAGE_COLLECTION, JSON.stringify(collection));
  renderSpotlightAndArtists();
  renderTable();
  renderCollection();
}

function renderCollection() {
  const container = document.getElementById("collectionList");
  const savedTracks = tracks.filter((t) => collection.includes(t.id));
  if (!savedTracks.length) {
    container.innerHTML = `<div class="text-center text-secondary py-5"><i class="bi bi-bookmark fs-1 d-block mb-2"></i>No songs collected yet.<br><small>Click the bookmark button on any track.</small></div>`;
    return;
  }
  container.innerHTML = savedTracks.map((t) => `
    <div class="collection-item d-flex justify-content-between align-items-center gap-2">
      <div class="d-flex align-items-center gap-2 min-w-0">
        ${makeAvatarHtml(t.artist, `${t.artist} - ${t.title}`, false, "artist-avatar")}
        <div class="text-truncate">
          <div class="fw-semibold text-truncate">${escapeHtml(t.title)}</div>
          <small class="text-secondary">${escapeHtml(t.artist)} · Score ${calcOverall(t)}</small>
        </div>
      </div>
      <button class="btn btn-sm btn-outline-danger btn-action" onclick="toggleCollect(${t.id})"><i class="bi bi-x-lg"></i></button>
    </div>
  `).join("");
}

// Export collection as CSV
document.getElementById("exportCsvBtn").addEventListener("click", () => {
  const saved = tracks.filter((t) => collection.includes(t.id));
  if (!saved.length) {
    showToast("Collection is empty.");
    return;
  }
  const rows = [
    ["Title", "Artist", "Genre", "Spotify", "YouTube", "Billboard", "Other", "OverallScore"],
    ...saved.map((t) => [t.title, t.artist, t.genre, t.spotify, t.youtube, t.billboard, t.other, calcOverall(t)])
  ];
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "my-music-collection.csv";
  link.click();
  showToast("Exported CSV!");
});

document.getElementById("clearCollectionBtn").addEventListener("click", () => {
  collection = [];
  localStorage.setItem(STORAGE_COLLECTION, JSON.stringify(collection));
  renderSpotlightAndArtists();
  renderTable();
  renderCollection();
  showToast("Collection cleared.");
});

// Add new track form
document.getElementById("addTrackForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const customImage = document.getElementById("newImage").value.trim();
  const newTrack = {
    id: Date.now(),
    title: document.getElementById("newTitle").value.trim(),
    artist: document.getElementById("newArtist").value.trim(),
    genre: document.getElementById("newGenre").value.trim(),
    trend: document.getElementById("newTrend").value,
    image: customImage || null,
    spotify: Math.min(100, Math.max(0, Number(document.getElementById("newSpotify").value))),
    youtube: Math.min(100, Math.max(0, Number(document.getElementById("newYoutube").value))),
    billboard: Math.min(100, Math.max(0, Number(document.getElementById("newBillboard").value))),
    other: Math.min(100, Math.max(0, Number(document.getElementById("newOther").value)))
  };
  if (customImage) {
    artworkCache[`track:${newTrack.artist} - ${newTrack.title}`] = customImage;
    artworkCache[`artist:${newTrack.artist}`] = customImage;
  }
  tracks.push(newTrack);
  localStorage.setItem(STORAGE_TRACKS, JSON.stringify(tracks));
  e.target.reset();
  bootstrap.Modal.getInstance(document.getElementById("addTrackModal")).hide();
  renderSpotlightAndArtists();
  renderTable();
  hydrateArtwork();
  showToast(`Added "${newTrack.title}" by ${newTrack.artist}`);
});

// Event Listeners
document.getElementById("searchInput").addEventListener("input", (e) => {
  searchQuery = e.target.value.toLowerCase();
  renderTable();
});

document.getElementById("sortSelect").addEventListener("change", (e) => {
  sortBy = e.target.value;
  renderTable();
});

document.querySelectorAll("#platformFilters .btn-filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#platformFilters .btn-filter").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activePlatform = btn.dataset.platform;
    renderTable();
  });
});

// Initial render + artwork fetch
renderSpotlightAndArtists();
renderTable();
renderCollection();
hydrateArtwork();
