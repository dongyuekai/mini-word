/**
 * 本地存储封装：收藏、搜索历史、我的造句。
 */
const KEYS = {
  FAV: 'hanci_favorites_v1',
  HISTORY: 'hanci_history_v1',
  SENTENCES: 'hanci_sentences_v1'
};

let memoryFallback = {};

function read(key, fallback) {
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      const val = wx.getStorageSync(key);
      if (val !== '' && val !== undefined && val !== null) return val;
      return fallback;
    }
  } catch (e) {}
  return memoryFallback[key] !== undefined ? memoryFallback[key] : fallback;
}

function write(key, value) {
  memoryFallback[key] = value;
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) {
      wx.setStorageSync(key, value);
    }
  } catch (e) {}
  return value;
}

function getFavorites() {
  const list = read(KEYS.FAV, []);
  return Array.isArray(list) ? list : [];
}

function isFavorite(id) {
  return getFavorites().indexOf(id) !== -1;
}

function toggleFavorite(id) {
  const list = getFavorites().slice();
  const idx = list.indexOf(id);
  let added = false;
  if (idx === -1) {
    list.unshift(id);
    added = true;
  } else {
    list.splice(idx, 1);
  }
  write(KEYS.FAV, list);
  return { list, added };
}

function getHistory() {
  const list = read(KEYS.HISTORY, []);
  return Array.isArray(list) ? list : [];
}

function addHistory(keyword) {
  const kw = String(keyword || '').trim();
  if (!kw) return getHistory();
  const list = getHistory().filter((k) => k !== kw);
  list.unshift(kw);
  return write(KEYS.HISTORY, list.slice(0, 16));
}

function clearHistory() {
  return write(KEYS.HISTORY, []);
}

function getSentences() {
  const list = read(KEYS.SENTENCES, []);
  return Array.isArray(list) ? list : [];
}

function addSentence(payload) {
  const text = String(payload.text || '').trim();
  if (!text) return null;
  const item = {
    id: `s_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    wordId: payload.wordId || '',
    word: payload.word || '',
    text,
    createdAt: Date.now(),
    dateLabel: formatTimeLabel(Date.now()),
    length: Array.from(text.replace(/\s/g, '')).length
  };
  const list = getSentences();
  list.unshift(item);
  write(KEYS.SENTENCES, list.slice(0, 200));
  return item;
}

function removeSentence(id) {
  const list = getSentences().filter((s) => s.id !== id);
  return write(KEYS.SENTENCES, list);
}

function formatTimeLabel(ts) {
  const d = new Date(ts);
  const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

module.exports = {
  getFavorites,
  isFavorite,
  toggleFavorite,
  getHistory,
  addHistory,
  clearHistory,
  getSentences,
  addSentence,
  removeSentence
};
