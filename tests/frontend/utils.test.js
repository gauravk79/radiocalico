const {
  songKeyFrom,
  escapeHtml,
  formatElapsed,
  formatSourceQuality,
  streamQualityLabel,
} = require('../../public/utils');

describe('songKeyFrom', () => {
  test('formats artist::title lowercased', () => {
    expect(songKeyFrom({ artist: 'Miles Davis', title: 'Kind of Blue' }))
      .toBe('miles davis::kind of blue');
  });

  test('trims surrounding whitespace', () => {
    expect(songKeyFrom({ artist: '  Artist  ', title: '  Title  ' }))
      .toBe('artist::title');
  });

  test('handles missing artist', () => {
    expect(songKeyFrom({ title: 'Track' })).toBe('::track');
  });

  test('handles missing title', () => {
    expect(songKeyFrom({ artist: 'Artist' })).toBe('artist::');
  });

  test('handles empty object', () => {
    expect(songKeyFrom({})).toBe('::');
  });
});

describe('escapeHtml', () => {
  test('escapes ampersand', () => expect(escapeHtml('a & b')).toBe('a &amp; b'));
  test('escapes less-than', () => expect(escapeHtml('<tag>')).toBe('&lt;tag&gt;'));
  test('escapes greater-than', () => expect(escapeHtml('a > b')).toBe('a &gt; b'));
  test('escapes double quote', () => expect(escapeHtml('"quoted"')).toBe('&quot;quoted&quot;'));
  test("escapes single quote", () => expect(escapeHtml("it's")).toBe("it&#39;s"));
  test('passes a clean string unchanged', () => expect(escapeHtml('hello world')).toBe('hello world'));
  test('handles all five characters together', () => {
    expect(escapeHtml(`<a href="x">it's & fine</a>`))
      .toBe('&lt;a href=&quot;x&quot;&gt;it&#39;s &amp; fine&lt;/a&gt;');
  });
});

describe('formatElapsed', () => {
  test('zero ms', () => expect(formatElapsed(0)).toBe('0:00:00'));
  test('59 seconds', () => expect(formatElapsed(59000)).toBe('0:00:59'));
  test('1 minute', () => expect(formatElapsed(60000)).toBe('0:01:00'));
  test('1 hour 1 minute 1 second', () => expect(formatElapsed(3661000)).toBe('1:01:01'));
  test('pads single-digit minutes and seconds', () => {
    expect(formatElapsed(3600000 + 5000)).toBe('1:00:05');
  });
  test('does not pad hours', () => {
    expect(formatElapsed(10 * 3600000)).toBe('10:00:00');
  });
});

describe('formatSourceQuality', () => {
  test('both bit_depth and sample_rate', () => {
    expect(formatSourceQuality({ bit_depth: 24, sample_rate: 96000 })).toBe('24 bit 96kHz');
  });

  test('44.1kHz formats with decimal', () => {
    expect(formatSourceQuality({ sample_rate: 44100 })).toMatch(/44\.1kHz/);
  });

  test('only bit_depth', () => {
    expect(formatSourceQuality({ bit_depth: 16 })).toBe('16 bit');
  });

  test('only sample_rate', () => {
    expect(formatSourceQuality({ sample_rate: 48000 })).toBe('48kHz');
  });

  test('neither returns em-dash', () => {
    expect(formatSourceQuality({})).toBe('\u2014');
  });
});

describe('streamQualityLabel', () => {
  test('null returns em-dash', () => expect(streamQualityLabel(null)).toBe('\u2014'));
  test('undefined returns em-dash', () => expect(streamQualityLabel(undefined)).toBe('\u2014'));

  test('FLAC in attrs.CODECS returns lossless label', () => {
    expect(streamQualityLabel({ attrs: { CODECS: 'flac' }, url: '' }))
      .toBe('48kHz FLAC / Lossless');
  });

  test('flac in url returns lossless label', () => {
    expect(streamQualityLabel({ attrs: {}, url: 'stream.flac.m3u8' }))
      .toBe('48kHz FLAC / Lossless');
  });

  test('mp4a codec returns MP3 label', () => {
    expect(streamQualityLabel({ attrs: { CODECS: 'mp4a.40.2' }, url: '' }))
      .toBe('192kbps VBR MP3');
  });

  test('aac in url returns MP3 label', () => {
    expect(streamQualityLabel({ attrs: {}, url: 'stream.aac.m3u8' }))
      .toBe('192kbps VBR MP3');
  });

  test('unknown codec returns em-dash', () => {
    expect(streamQualityLabel({ attrs: {}, url: 'stream.m3u8' })).toBe('\u2014');
  });
});
