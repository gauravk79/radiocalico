/* global module */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.RCUtils = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  function songKeyFrom(meta) {
    return `${(meta.artist || '').trim()}::${(meta.title || '').trim()}`
      .toLowerCase().replace(/\s+/g, ' ');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function formatElapsed(ms) {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function formatSourceQuality(meta) {
    const parts = [];
    if (meta.bit_depth) parts.push(`${meta.bit_depth} bit`);
    if (meta.sample_rate) parts.push(`${(meta.sample_rate / 1000).toLocaleString()}kHz`);
    return parts.length ? parts.join(' ') : '\u2014';
  }

  function streamQualityLabel(level) {
    if (!level) return '\u2014';
    const codecs = (level.attrs && level.attrs.CODECS || level.audioCodec || '').toLowerCase();
    const url = (Array.isArray(level.url) ? level.url[0] : level.url || '').toLowerCase();
    if (codecs.includes('flac') || url.includes('flac')) return '48kHz FLAC / Lossless';
    if (codecs.includes('mp4a') || url.includes('aac')) return '192kbps VBR MP3';
    return '\u2014';
  }

  return { songKeyFrom, escapeHtml, formatElapsed, formatSourceQuality, streamQualityLabel };
}));
