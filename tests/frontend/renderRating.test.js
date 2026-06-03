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

describe('renderRating', () => {
  let el, ratingUI;

  beforeEach(() => {
    el = makeElements();
    ratingUI = createRatingUI(el, 'user-1', jest.fn());
  });

  test('sets up-count and down-count text', () => {
    ratingUI.renderRating({ up: 5, down: 2, user_vote: 0 });
    expect(el.upCount.textContent).toBe('5');
    expect(el.downCount.textContent).toBe('2');
  });

  test('sets thumbsUp aria-pressed true when user voted up', () => {
    ratingUI.renderRating({ up: 1, down: 0, user_vote: 1 });
    expect(el.thumbsUp.getAttribute('aria-pressed')).toBe('true');
    expect(el.thumbsDown.getAttribute('aria-pressed')).toBe('false');
  });

  test('sets thumbsDown aria-pressed true when user voted down', () => {
    ratingUI.renderRating({ up: 0, down: 1, user_vote: -1 });
    expect(el.thumbsUp.getAttribute('aria-pressed')).toBe('false');
    expect(el.thumbsDown.getAttribute('aria-pressed')).toBe('true');
  });

  test('clears both aria-pressed when user_vote is 0', () => {
    ratingUI.renderRating({ up: 1, down: 0, user_vote: 1 });
    ratingUI.renderRating({ up: 0, down: 0, user_vote: 0 });
    expect(el.thumbsUp.getAttribute('aria-pressed')).toBe('false');
    expect(el.thumbsDown.getAttribute('aria-pressed')).toBe('false');
  });

  test('treats missing user_vote as 0', () => {
    ratingUI.renderRating({ up: 3, down: 1 });
    expect(el.thumbsUp.getAttribute('aria-pressed')).toBe('false');
    expect(el.thumbsDown.getAttribute('aria-pressed')).toBe('false');
  });
});
