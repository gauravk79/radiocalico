const STREAM_URL = "https://d3d4yli4hf5bmh.cloudfront.net/hls/live.m3u8";
const METADATA_URL = "https://d3d4yli4hf5bmh.cloudfront.net/metadatav2.json";
const COVER_URL = "https://d3d4yli4hf5bmh.cloudfront.net/cover.jpg";
const METADATA_POLL_MS = 20000;

/* eslint-disable no-undef */
const { songKeyFrom, escapeHtml, formatElapsed, formatSourceQuality, streamQualityLabel } = RCUtils;
/* eslint-enable no-undef */

const audio = document.getElementById("audio");
const playBtn = document.getElementById("play-btn");
const iconPlay = document.getElementById("icon-play");
const iconPause = document.getElementById("icon-pause");
const volume = document.getElementById("volume");
const elapsedEl = document.getElementById("elapsed");
const npCover = document.getElementById("np-cover");
const npArtist = document.getElementById("np-artist");
const npTitle = document.getElementById("np-title");
const npAlbum = document.getElementById("np-album");
const npSourceQuality = document.getElementById("np-source-quality");
const npStreamQuality = document.getElementById("np-stream-quality");
const recentList = document.getElementById("recent-list");

let lastTrackKey = "";
let lastArtist = "";
let lastTitle = "";
let justFinished = null;
let playStartTs = 0;
let elapsedTimer = null;

function getUserKey() {
  let k = localStorage.getItem("rc_user_key");
  if (!k) {
    k = (crypto.randomUUID && crypto.randomUUID()) ||
      `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("rc_user_key", k);
  }
  return k;
}
const USER_KEY = getUserKey();

/* eslint-disable no-undef */
const ratingUI = RCRating.createRatingUI(
  {
    upCount: document.getElementById("up-count"),
    downCount: document.getElementById("down-count"),
    thumbsUp: document.getElementById("thumbs-up"),
    thumbsDown: document.getElementById("thumbs-down"),
  },
  USER_KEY,
  (url, opts) => fetch(url, opts)
);
/* eslint-enable no-undef */

function showPlayIcon(isPlaying) {
  iconPlay.style.display = isPlaying ? "none" : "block";
  iconPause.style.display = isPlaying ? "block" : "none";
  playBtn.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
}

function startElapsed() {
  playStartTs = Date.now();
  elapsedEl.textContent = "0:00:00";
  if (elapsedTimer) clearInterval(elapsedTimer);
  elapsedTimer = setInterval(() => {
    elapsedEl.textContent = formatElapsed(Date.now() - playStartTs);
  }, 500);
}

function stopElapsed() {
  if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; }
}

function setStreamQuality(label) {
  npStreamQuality.innerHTML = `<strong>Stream quality:</strong> ${escapeHtml(label)}`;
}

function attachStream() {
  if (window.Hls && window.Hls.isSupported()) {
    const hls = new Hls({ lowLatencyMode: true });
    hls.loadSource(STREAM_URL);
    hls.attachMedia(audio);
    hls.on(Hls.Events.MANIFEST_PARSED, () => { playBtn.disabled = false; });
    hls.on(Hls.Events.LEVEL_SWITCHED, (_e, data) => {
      setStreamQuality(streamQualityLabel(hls.levels[data.level]));
    });
    hls.on(Hls.Events.ERROR, (_evt, data) => {
      if (data.fatal) {
        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR: hls.startLoad(); break;
          case Hls.ErrorTypes.MEDIA_ERROR: hls.recoverMediaError(); break;
          default: hls.destroy(); break;
        }
      }
    });
  } else if (audio.canPlayType("application/vnd.apple.mpegurl")) {
    audio.src = STREAM_URL;
    audio.addEventListener("loadedmetadata", () => { playBtn.disabled = false; });
    setStreamQuality("HLS Lossless");
  }
}

playBtn.addEventListener("click", async () => {
  if (audio.paused) {
    try { await audio.play(); } catch (_) {}
  } else {
    audio.pause();
  }
});

audio.addEventListener("playing", () => { showPlayIcon(true); startElapsed(); });
audio.addEventListener("pause", () => { showPlayIcon(false); stopElapsed(); });

volume.addEventListener("input", () => { audio.volume = Number(volume.value) / 100; });
audio.volume = Number(volume.value) / 100;

function renderMetadata(meta) {
  npArtist.textContent = meta.artist || "—";
  const titleYear = [meta.title, meta.date ? `(${meta.date})` : ""].filter(Boolean).join(" ");
  npTitle.textContent = titleYear || "—";
  npAlbum.textContent = meta.album || "";
  npSourceQuality.innerHTML = `<strong>Sources quality:</strong> ${escapeHtml(formatSourceQuality(meta))}`;

  const trackKey = `${meta.artist || ""}::${meta.title || ""}`;
  if (trackKey !== lastTrackKey) {
    if (lastTrackKey && (lastArtist || lastTitle)) {
      justFinished = { artist: lastArtist, title: lastTitle };
    }
    lastTrackKey = trackKey;
    lastArtist = meta.artist || "";
    lastTitle = meta.title || "";
    npCover.src = `${COVER_URL}?_=${Date.now()}`;
    npCover.alt = `Album art for ${meta.title || "current track"}`;
    ratingUI.resetForSong(songKeyFrom(meta));
  }

  const recent = [];
  for (let i = 1; i <= 5; i++) {
    const artist = meta[`prev_artist_${i}`];
    const title = meta[`prev_title_${i}`];
    if (artist || title) recent.push({ artist, title });
  }

  if (justFinished) {
    const top = recent[0];
    const serverHasIt = top &&
      (top.artist || "") === (justFinished.artist || "") &&
      (top.title || "") === (justFinished.title || "");
    if (serverHasIt) {
      justFinished = null;
    } else {
      recent.unshift(justFinished);
      if (recent.length > 5) recent.length = 5;
    }
  }

  recentList.innerHTML = recent
    .map((t) =>
      `<li><span class="recent-artist">${escapeHtml(t.artist || "")}:</span><span class="recent-title">${escapeHtml(t.title || "")}</span></li>`
    )
    .join("");
}

async function fetchMetadata() {
  try {
    const res = await fetch(`${METADATA_URL}?_=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const meta = await res.json();
    renderMetadata(meta);
  } catch (_) {}
}

attachStream();
fetchMetadata();
setInterval(fetchMetadata, METADATA_POLL_MS);
