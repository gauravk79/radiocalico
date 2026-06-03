const { normalizeSongKey } = require('../../app');

describe('normalizeSongKey', () => {
  test('lowercases and trims', () => {
    expect(normalizeSongKey('  Hello World  ')).toBe('hello world');
  });

  test('collapses internal whitespace', () => {
    expect(normalizeSongKey('Artist  ::  Title')).toBe('artist :: title');
  });

  test('handles null', () => {
    expect(normalizeSongKey(null)).toBe('');
  });

  test('handles undefined', () => {
    expect(normalizeSongKey(undefined)).toBe('');
  });

  test('handles empty string', () => {
    expect(normalizeSongKey('')).toBe('');
  });

  test('preserves non-whitespace punctuation', () => {
    expect(normalizeSongKey('Miles Davis::Kind of Blue')).toBe('miles davis::kind of blue');
  });
});
