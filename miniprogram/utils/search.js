/**
 * 纯函数检索引擎：支持汉字、繁体、拼音（带调/不带调/ü=v）、声母缩写、释义全文与多维筛选。
 */
const TONE_MAP = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a',
  ē: 'e', é: 'e', ě: 'e', è: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
  ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
  ǖ: 'u', ǘ: 'u', ǚ: 'u', ǜ: 'u', ü: 'u', v: 'u'
};

function stripTones(str) {
  return String(str || '')
    .toLowerCase()
    .split('')
    .map((ch) => TONE_MAP[ch] || ch)
    .join('');
}

function normalizeQuery(raw) {
  const original = String(raw || '').trim();
  const lower = original.toLowerCase();
  const hasHan = /[一-鿿]/.test(lower);
  const plain = stripTones(lower).replace(/\s+/g, '');
  return { original, lower, hasHan, plain };
}

function matchScore(item, q) {
  if (!q.original) return 1;
  if (q.hasHan) {
    if (item.word === q.original) return 120;
    if (item.word.indexOf(q.original) === 0) return 105 - Math.min(15, item.word.length - q.original.length);
    if (item.word.indexOf(q.original) !== -1) return 86;
    if (item.traditional && item.traditional.indexOf(q.original) !== -1) return 72;
    if (item.searchText && item.searchText.indexOf(q.original) !== -1) return 38;
    return 0;
  }
  // 拼音 / 声母首字母查询
  const p = q.plain;
  if (!p) return 0;
  if (item.pinyinPlain === p) return 116;
  const keys = item.searchKeys || [];
  if (keys.indexOf(p) !== -1) return 108;
  if (item.pinyinPlain.indexOf(p) === 0) return 94;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].indexOf(p) === 0) return 86;
  }
  return 0;
}

function highlightParts(text, rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q || !/[一-鿿]/.test(q)) return [{ text, hit: false }];
  const parts = [];
  let start = 0;
  let idx = text.indexOf(q, start);
  if (idx === -1) return [{ text, hit: false }];
  while (idx !== -1) {
    if (idx > start) parts.push({ text: text.slice(start, idx), hit: false });
    parts.push({ text: q, hit: true });
    start = idx + q.length;
    idx = text.indexOf(q, start);
  }
  if (start < text.length) parts.push({ text: text.slice(start), hit: false });
  return parts;
}

function matchesFilters(item, filters) {
  if (filters.category && filters.category !== '全部' && item.category !== filters.category) return false;
  if (filters.radical && item.radical !== filters.radical) return false;
  if (filters.letter && item.initial !== String(filters.letter).toLowerCase()) return false;
  if (filters.stroke && Number(filters.stroke) !== item.strokes) return false;
  if (filters.hasAllusion && !item.allusion) return false;
  if (filters.polyOnly && item.readings.length < 2) return false;
  return true;
}

function search(list, options = {}) {
  const q = normalizeQuery(options.query);
  const filters = {
    category: options.category || '全部',
    radical: options.radical || '',
    letter: options.letter || '',
    stroke: options.stroke || 0,
    hasAllusion: !!options.hasAllusion,
    polyOnly: !!options.polyOnly
  };
  const sortBy = options.sortBy || 'relevance';
  const out = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!matchesFilters(item, filters)) continue;
    const score = matchScore(item, q);
    if (!score) continue;
    out.push({
      item,
      score,
      order: i,
      matchParts: highlightParts(item.word, q.original)
    });
  }

  out.sort((a, b) => {
    if (sortBy === 'strokes' && a.item.strokes !== b.item.strokes) {
      return (a.item.strokes || 99) - (b.item.strokes || 99);
    }
    if (sortBy === 'pinyin') {
      return a.item.pinyinPlain.localeCompare(b.item.pinyinPlain);
    }
    if (b.score !== a.score) return b.score - a.score;
    if (!q.original && a.item.strokes !== b.item.strokes) {
      // 无关键词浏览时：成语/词在前按原顺序，单字按笔画升序
      return a.item.category === '汉字' && b.item.category === '汉字'
        ? a.item.strokes - b.item.strokes
        : a.order - b.order;
    }
    return a.order - b.order;
  });

  return out;
}

function getRadicalStats(list) {
  const map = {};
  list.forEach((it) => {
    if (it.radical) map[it.radical] = (map[it.radical] || 0) + 1;
  });
  return Object.keys(map)
    .map((radical) => ({ radical, count: map[radical] }))
    .sort((a, b) => b.count - a.count);
}

function getStrokeStats(list) {
  const set = {};
  list.forEach((it) => {
    if (it.strokes > 0) set[it.strokes] = true;
  });
  return Object.keys(set).map(Number).sort((a, b) => a - b);
}

function getLetterStats(list) {
  const map = {};
  list.forEach((it) => {
    if (it.initial) map[it.initial] = (map[it.initial] || 0) + 1;
  });
  const letters = [];
  for (let code = 97; code <= 122; code++) {
    const letter = String.fromCharCode(code);
    if (map[letter]) letters.push({ letter: letter.toUpperCase(), value: letter, count: map[letter] });
  }
  return letters;
}

module.exports = {
  stripTones,
  normalizeQuery,
  search,
  highlightParts,
  getRadicalStats,
  getStrokeStats,
  getLetterStats
};
