const { createRatingUI } = require('../../public/rating');

function makeElements() {
  document.body.innerHTML = `
    <span id="up-count">0</span>
    <span id="down-count">0</span>
    <button id="thumbs-up" aria-pressed="false"></button>
    <button id="thumbs-down" aria-pressed="false"></button>
  `;
  return {
    upCount: document.getElementById('up-count'),
    downCount: document.getElementById('down-count'),
    thumbsUp: document.getElementById('thumbs-up'),
    thumbsDown: document.getElementById('thumbs-down'),
  };
}

function okResponse(data) {
  return { ok: true, json: jest.fn().mockResolvedValue(data) };
}

function failResponse() {
  return { ok: false, json: jest.fn() };
}

describe('changeVote', () => {
  test('does nothing when currentSongKey is empty', async () => {
    const fetchFn = jest.fn();
    const ui = createRatingUI(makeElements(), 'user-1', fetchFn);
    await ui.changeVote(1);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test('POSTs thumbs-up with value 1', async () => {
    const fetchFn = jest.fn()
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 })) // loadRating in resetForSong
      .mockResolvedValueOnce(okResponse({ up: 1, down: 0, user_vote: 1 })); // POST

    const ui = createRatingUI(makeElements(), 'user-1', fetchFn);
    await ui.resetForSong('a::b');
    await ui.changeVote(1);

    const postCall = fetchFn.mock.calls.find(([url, opts]) => url === '/api/ratings' && opts && opts.method === 'POST');
    expect(postCall).toBeTruthy();
    expect(JSON.parse(postCall[1].body)).toMatchObject({ value: 1, song_key: 'a::b', user_key: 'user-1' });
  });

  test('POSTs thumbs-down with value -1', async () => {
    const fetchFn = jest.fn()
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 })) // loadRating
      .mockResolvedValueOnce(okResponse({ up: 0, down: 1, user_vote: -1 })); // POST

    const ui = createRatingUI(makeElements(), 'user-1', fetchFn);
    await ui.resetForSong('a::b');
    await ui.changeVote(-1);

    const postCall = fetchFn.mock.calls.find(([url, opts]) => url === '/api/ratings' && opts && opts.method === 'POST');
    expect(JSON.parse(postCall[1].body).value).toBe(-1);
  });

  test('DELETEs when voting same value as current (toggle off)', async () => {
    // resetForSong loadRating returns user_vote:1, establishing currentUserVote=1
    const fetchFn = jest.fn()
      .mockResolvedValueOnce(okResponse({ up: 1, down: 0, user_vote: 1 })) // loadRating
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 })); // DELETE

    const ui = createRatingUI(makeElements(), 'user-1', fetchFn);
    await ui.resetForSong('a::b'); // currentUserVote becomes 1
    await ui.changeVote(1);        // clearing=true → DELETE

    const deleteCall = fetchFn.mock.calls.find(([url, opts]) => url === '/api/ratings' && opts && opts.method === 'DELETE');
    expect(deleteCall).toBeTruthy();
    expect(JSON.parse(deleteCall[1].body)).toMatchObject({ song_key: 'a::b', user_key: 'user-1' });
  });

  test('falls back to loadRating when POST returns non-ok', async () => {
    const fetchFn = jest.fn()
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 })) // loadRating in resetForSong
      .mockResolvedValueOnce(failResponse())                                  // POST fails
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 })); // loadRating fallback

    const ui = createRatingUI(makeElements(), 'user-1', fetchFn);
    await ui.resetForSong('a::b');
    await ui.changeVote(1);

    expect(fetchFn).toHaveBeenCalledTimes(3);
    // Third call should be the loadRating fallback (GET-style URL)
    expect(fetchFn.mock.calls[2][0]).toMatch(/\/api\/ratings\?song_key=/);
  });

  test('falls back to loadRating when fetch throws', async () => {
    const fetchFn = jest.fn()
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 })) // loadRating in resetForSong
      .mockRejectedValueOnce(new Error('network'))                           // POST throws
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 })); // loadRating fallback

    const ui = createRatingUI(makeElements(), 'user-1', fetchFn);
    await ui.resetForSong('a::b');
    await ui.changeVote(1);

    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  test('renders updated counts after successful vote', async () => {
    const el = makeElements();
    const fetchFn = jest.fn()
      .mockResolvedValueOnce(okResponse({ up: 0, down: 0, user_vote: 0 }))
      .mockResolvedValueOnce(okResponse({ up: 3, down: 1, user_vote: 1 }));

    const ui = createRatingUI(el, 'user-1', fetchFn);
    await ui.resetForSong('a::b');
    await ui.changeVote(1);

    expect(el.upCount.textContent).toBe('3');
    expect(el.downCount.textContent).toBe('1');
    expect(el.thumbsUp.getAttribute('aria-pressed')).toBe('true');
  });
});
