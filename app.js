import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import * as tus from "https://cdn.jsdelivr.net/npm/tus-js-client@4/+esm";

/* Supabase settings */
const SUPABASE_URL = "https://bepzaxelvjmxbxtvcehn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_P8kAqg6GsM3T4RnFWHfoKw_pUDoMhXA";

const configured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_") &&
  !SUPABASE_ANON_KEY.includes("YOUR_");

const supabase = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let movies = [];
let authMode = "signin";

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function requireConfig() {
  if (!supabase) {
    toast("Connect your Supabase URL and anon key in app.js first.");
    return false;
  }
  return true;
}

function posterUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return supabase.storage.from("posters").getPublicUrl(path).data.publicUrl;
}

function videoUrl(movie) {
  if (movie.video_url) return movie.video_url;

  if (movie.video_path) {
    return supabase.storage.from("videos").getPublicUrl(movie.video_path).data.publicUrl;
  }

  return "";
}

/* Telegram link checker */
function isTelegramUrl(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();

    return [
      "t.me",
      "www.t.me",
      "telegram.me",
      "www.telegram.me"
    ].includes(host);
  } catch {
    return false;
  }
}

/* Movie cards */
function cardHTML(movie, isSaved = false) {
  const poster = posterUrl(movie.poster_path);
  const title = escapeHTML(movie.title);
  const lang = escapeHTML(movie.language || "Other");
  const year = escapeHTML(movie.release_year || "");
  const desc = escapeHTML(movie.description || "");

  const telegram = isTelegramUrl(movie.video_url || "");

  return `
    <article class="movie-card">
      <div class="poster-wrap">
        ${poster
          ? `<img src="${escapeHTML(poster)}" alt="${title}" loading="lazy">`
          : `<div class="poster-placeholder">MOVIES TIME</div>`}
        <span class="card-badge">${escapeHTML(movie.content_type)}</span>
      </div>

      <div class="card-body">
        <div class="card-title" title="${title}">${title}</div>

        <div class="card-meta">
          ${lang}${year ? " · " + year : ""}
        </div>

        ${desc ? `<p class="description">${desc}</p>` : ""}

        <div class="card-actions">
          <button class="small-btn watch" data-watch="${movie.id}">
            ${telegram ? "✈ Open Telegram" : "▶ Watch"}
          </button>

          <button class="small-btn" data-save="${movie.id}">
            ${isSaved ? "♥ Saved" : "+ Watchlist"}
          </button>
        </div>

        ${
          movie.allow_download &&
          (movie.video_path || movie.video_url) &&
          !telegram
            ? `<div class="card-actions">
                 <button class="small-btn" data-download="${movie.id}">
                   ↓ Download
                 </button>
               </div>`
            : ""
        }
      </div>
    </article>
  `;
}

function renderGrid(target, items, savedIds = new Set()) {
  $(target).innerHTML = items.length
    ? items.map(m => cardHTML(m, savedIds.has(m.id))).join("")
    : `<div class="empty-state">No titles found yet. Check back soon.</div>`;
}

async function loadMovies() {
  if (!requireConfig()) {
    $("movie-grid").innerHTML =
      `<div class="empty-state">Setup needed: add your Supabase project URL and anon key in app.js.</div>`;
    $("anime-grid").innerHTML = "";
    return;
  }

  const { data, error } = await supabase
    .from("movies")
    .select("*")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) {
    $("movie-grid").innerHTML =
      `<div class="empty-state">Could not load titles: ${escapeHTML(error.message)}</div>`;
    return;
  }

  movies = data || [];
  applyFilters();
}

async function getWatchlist() {
  if (!currentUser) return new Set();

  const { data } = await supabase
    .from("watchlist")
    .select("movie_id")
    .eq("user_id", currentUser.id);

  return new Set((data || []).map(x => x.movie_id));
}

async function applyFilters() {
  const q = ($("search-input").value || "").toLowerCase().trim();
  const lang = $("language-filter").value;
  const type = $("type-filter").value;
  const sort = $("sort-filter").value;

  let filtered = movies.filter(m =>
    (!q || [m.title, m.description, m.language].join(" ").toLowerCase().includes(q)) &&
    (!lang || m.language === lang) &&
    (!type || m.content_type === type)
  );

  if (sort === "az") {
    filtered.sort((a, b) => a.title.localeCompare(b.title));
  }

  const saved = await getWatchlist();

  $("result-count").textContent =
    `${filtered.length} title${filtered.length === 1 ? "" : "s"}`;

  renderGrid("movie-grid", filtered.filter(m => m.content_type !== "anime"), saved);
  renderGrid("anime-grid", filtered.filter(m => m.content_type === "anime"), saved);

  await renderWatchlist(saved);
}

async function renderWatchlist(saved) {
  if (!currentUser) {
    $("watchlist-grid").innerHTML =
      `<p class="muted">Sign in to save titles to your watchlist.</p>`;
    return;
  }

  renderGrid("watchlist-grid", movies.filter(m => saved.has(m.id)), saved);
}

async function refreshUser() {
  if (!supabase) return;

  const { data: { user } } = await supabase.auth.getUser();

  currentUser = user || null;
  currentProfile = null;

  if (currentUser) {
    const { data } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", currentUser.id)
      .maybeSingle();

    currentProfile = data || { role: "user" };
  }

  $("account-btn").textContent = currentUser
    ? (currentProfile?.role === "admin" ? "Admin / Sign out" : "Sign out")
    : "Sign in";

  if (currentUser && currentProfile?.role === "admin") {
    $("account-btn").title = "Open admin dashboard";
  }

  await applyFilters();
}

function openAuth() {
  if (!requireConfig()) return;

  if (currentUser) {
    if (currentProfile?.role === "admin") {
      $("admin-dialog").showModal();
    } else if (confirm("Sign out of MOVIES TIME?")) {
      supabase.auth.signOut();
    }
    return;
  }

  authMode = "signin";
  updateAuthDialog();
  $("auth-dialog").showModal();
}

function updateAuthDialog() {
  $("auth-title").textContent = authMode === "signin" ? "Sign in" : "Create account";
  $("auth-submit").textContent = authMode === "signin" ? "Sign in" : "Create account";
  $("auth-switch-copy").textContent = authMode === "signin" ? "New here?" : "Already registered?";
  $("auth-switch").textContent = authMode === "signin" ? "Create account" : "Sign in";
  $("auth-message").textContent = "";
}

async function handleAuth(e) {
  e.preventDefault();

  if (!requireConfig()) return;

  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;

  $("auth-submit").disabled = true;
  $("auth-message").textContent = "Please wait…";

  const result = authMode === "signin"
    ? await supabase.auth.signInWithPassword({ email, password })
    : await supabase.auth.signUp({ email, password });

  $("auth-submit").disabled = false;

  if (result.error) {
    $("auth-message").textContent = result.error.message;
    return;
  }

  $("auth-message").textContent =
    authMode === "signup"
      ? "Account created. Check your email if confirmation is enabled."
      : "Signed in.";

  if (authMode === "signin") {
    $("auth-dialog").close();
    toast("Welcome back!");
    await refreshUser();
  }
}

async function toggleWatchlist(id) {
  if (!currentUser) {
    $("auth-dialog").showModal();
    return;
  }

  const { data } = await supabase
    .from("watchlist")
    .select("id")
    .eq("user_id", currentUser.id)
    .eq("movie_id", id)
    .maybeSingle();

  if (data) {
    const { error } = await supabase
      .from("watchlist")
      .delete()
      .eq("id", data.id);

    if (error) toast(error.message);
    else toast("Removed from watchlist");
  } else {
    const { error } = await supabase
      .from("watchlist")
      .insert({ user_id: currentUser.id, movie_id: id });

    if (error) toast(error.message);
    else toast("Added to watchlist");
  }

  await applyFilters();
}

/* Watch: Telegram opens in new tab; direct video plays on website */
function playMovie(id) {
  const movie = movies.find(m => m.id === id);
  if (!movie) return;

  const src = videoUrl(movie);

  if (!src) {
    toast("No video link available.");
    return;
  }

  if (isTelegramUrl(src)) {
    window.open(src, "_blank", "noopener,noreferrer");
    return;
  }

  $("player-title").textContent = movie.title;
  $("player-description").textContent = movie.description || "";
  $("video-player").src = src;
  $("player-dialog").showModal();

  $("video-player").play().catch(() => {});
}

function downloadMovie(id) {
  const movie = movies.find(m => m.id === id);

  if (!movie || !movie.allow_download) return;

  const src = videoUrl(movie);
  if (!src) return;

  if (isTelegramUrl(src)) {
    toast("Telegram links cannot be downloaded here.");
    return;
  }

  const a = document.createElement("a");
  a.href = src;
  a.download = (movie.title || "movie").replace(/[^\w -]/g, "") + ".mp4";
  a.target = "_blank";
  a.rel = "noopener";

  document.body.appendChild(a);
  a.click();
  a.remove();
}

const MAX_VIDEO_SIZE = 1024 * 1024 * 1024;

async function uploadFile(bucket, file) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${currentUser.id}/${crypto.randomUUID()}-${safeName}`;

  if (bucket === "videos") {
    const { data: { session }, error: sessionError } =
      await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    if (!session?.access_token) {
      throw new Error("Your session expired. Please sign in again.");
    }

    await new Promise((resolve, reject) => {
      const upload = new tus.Upload(file, {
        endpoint: `${SUPABASE_URL}/storage/v1/upload/resumable`,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        chunkSize: 6 * 1024 * 1024,

        headers: {
          authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
          "x-upsert": "false"
        },

        metadata: {
          bucketName: bucket,
          objectName: path,
          contentType: file.type || "video/mp4",
          cacheControl: "3600"
        },

        onError: reject,

        onProgress: (bytesUploaded, bytesTotal) => {
          const percent = Math.floor(bytesUploaded / bytesTotal * 100);
          $("admin-message").textContent = `Uploading video… ${percent}%`;
        },

        onSuccess: resolve
      });

      upload.start();
    });

    return path;
  }

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { upsert: false, contentType: file.type });

  if (error) throw error;

  return path;
}

async function publishMovie(e) {
  e.preventDefault();

  if (!currentUser || currentProfile?.role !== "admin") {
    toast("Admin access required.");
    return;
  }

  const button = $("save-movie");
  button.disabled = true;
  $("admin-message").textContent = "Uploading…";

  try {
    const poster = $("poster-file").files[0];
    if (!poster) throw new Error("Choose a poster image.");

    const video = $("video-file").files[0];
    const url = $("video-url").value.trim();

    if (!video && !url) {
      throw new Error("Add an authorized video file or hosted video URL.");
    }

    if (video && video.size > MAX_VIDEO_SIZE) {
      throw new Error("Video file is too large. Maximum allowed size is 1 GB.");
    }

    const posterPath = await uploadFile("posters", poster);
    const videoPath = video ? await uploadFile("videos", video) : null;

    const payload = {
      title: $("movie-title").value.trim(),
      description: $("movie-description").value.trim(),
      language: $("movie-language").value,
      content_type: $("movie-type").value,
      release_year: $("movie-year").value
        ? Number($("movie-year").value)
        : null,
      poster_path: posterPath,
      video_path: videoPath,
      video_url: url || null,
      allow_download: $("allow-download").checked,
      is_published: true,
      created_by: currentUser.id
    };

    const { error } = await supabase.from("movies").insert(payload);
    if (error) throw error;

    $("movie-form").reset();
    $("admin-message").textContent = "Published successfully.";

    toast("Title published!");
    await loadMovies();
    await renderAdminList();

  } catch (err) {
    $("admin-message").textContent = err.message || "Upload failed.";
  } finally {
    button.disabled = false;
  }
}

async function renderAdminList() {
  if (currentProfile?.role !== "admin") return;

  const { data, error } = await supabase
    .from("movies")
    .select("id,title,language,content_type")
    .order("created_at", { ascending: false });

  if (error) {
    $("admin-movie-list").textContent = error.message;
    return;
  }

  $("admin-movie-list").innerHTML = (data || []).map(m => `
    <div class="admin-row">
      <span>
        ${escapeHTML(m.title)} ·
        ${escapeHTML(m.language)} ·
        ${escapeHTML(m.content_type)}
      </span>
      <button data-delete="${m.id}">Delete</button>
    </div>
  `).join("") || `<p class="muted">No titles yet.</p>`;
}

async function deleteMovie(id) {
  if (!confirm("Delete this title? Uploaded storage files may need manual cleanup in Supabase Storage.")) {
    return;
  }

  const { error } = await supabase
    .from("movies")
    .delete()
    .eq("id", id);

  if (error) {
    toast(error.message);
  } else {
    toast("Title deleted.");
    await loadMovies();
    await renderAdminList();
  }
}

/* UI events */
$("account-btn").addEventListener("click", openAuth);

$("auth-form").addEventListener("submit", handleAuth);

$("auth-switch").addEventListener("click", () => {
  authMode = authMode === "signin" ? "signup" : "signin";
  updateAuthDialog();
});

$("movie-form").addEventListener("submit", publishMovie);

$("search-toggle").addEventListener("click", () => {
  $("search-panel").classList.toggle("hidden");
  $("search-input").focus();
});

["search-input", "language-filter", "type-filter", "sort-filter"]
  .forEach(id => {
    $(id).addEventListener(
      id === "search-input" ? "input" : "change",
      applyFilters
    );
  });

$("hero-info").addEventListener("click", () => {
  alert("Browse titles, create a free account, save your watchlist and stream or download files that the publisher is authorized to share.");
});

$("player-close").addEventListener("click", () => {
  $("video-player").pause();
  $("video-player").removeAttribute("src");
  $("video-player").load();
  $("player-dialog").close();
});

document.addEventListener("click", async e => {
  const watch = e.target.closest("[data-watch]");
  if (watch) playMovie(watch.dataset.watch);

  const save = e.target.closest("[data-save]");
  if (save) await toggleWatchlist(save.dataset.save);

  const dl = e.target.closest("[data-download]");
  if (dl) downloadMovie(dl.dataset.download);

  const del = e.target.closest("[data-delete]");
  if (del) await deleteMovie(del.dataset.delete);
});

$("admin-dialog").addEventListener("close", () => {});

if (supabase) {
  supabase.auth.onAuthStateChange(() => setTimeout(refreshUser, 0));
  await refreshUser();
  await loadMovies();
} else {
  $("movie-grid").innerHTML =
    `<div class="empty-state">Connect Supabase to activate accounts, catalogue, watchlists and admin uploads. See README.md.</div>`;
  $("anime-grid").innerHTML = "";
}
