/* global module */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.RCRating = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  /**
   * createRatingUI — wires up the thumbs-up/down buttons and manages rating state.
   *
   * @param {object} elements  - { upCount, downCount, thumbsUp, thumbsDown } DOM elements
   * @param {string} userKey   - anonymous user UUID
   * @param {Function} fetchFn - fetch-compatible function (url, opts?) => Promise<Response>
   * @returns {{ renderRating, loadRating, changeVote, resetForSong }}
   */
  function createRatingUI(elements, userKey, fetchFn) {
    const { upCount, downCount, thumbsUp, thumbsDown } = elements;
    let currentSongKey = '';
    let currentUserVote = 0;

    function renderRating({ up, down, user_vote }) {
      upCount.textContent = up;
      downCount.textContent = down;
      currentUserVote = user_vote || 0;
      thumbsUp.setAttribute('aria-pressed', user_vote === 1 ? 'true' : 'false');
      thumbsDown.setAttribute('aria-pressed', user_vote === -1 ? 'true' : 'false');
    }

    async function loadRating(songKey) {
      try {
        const url = `/api/ratings?song_key=${encodeURIComponent(songKey)}&user_key=${encodeURIComponent(userKey)}`;
        const res = await fetchFn(url);
        if (!res.ok) return;
        const data = await res.json();
        if (songKey !== currentSongKey) return;
        renderRating(data);
      } catch (_) {}
    }

    async function changeVote(value) {
      if (!currentSongKey) return;
      const songAtClick = currentSongKey;
      const clearing = currentUserVote === value;
      const opts = clearing
        ? { method: 'DELETE', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ song_key: songAtClick, user_key: userKey }) }
        : { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ song_key: songAtClick, user_key: userKey, value }) };
      try {
        const res = await fetchFn('/api/ratings', opts);
        if (!res.ok) { await loadRating(songAtClick); return; }
        const data = await res.json();
        if (songAtClick !== currentSongKey) return;
        renderRating(data);
      } catch (_) {
        await loadRating(songAtClick);
      }
    }

    function resetForSong(songKey) {
      currentSongKey = songKey;
      renderRating({ up: 0, down: 0, user_vote: 0 });
      return loadRating(songKey);
    }

    thumbsUp.addEventListener('click', () => changeVote(1));
    thumbsDown.addEventListener('click', () => changeVote(-1));

    return { renderRating, loadRating, changeVote, resetForSong };
  }

  return { createRatingUI };
}));
