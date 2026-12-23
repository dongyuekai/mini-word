const dictionary = require('../../data/dictionary');
const searchUtil = require('../../utils/search');
const store = require('../../utils/store');

const PAGE_SIZE = 24;
const CATEGORIES = ['全部', '汉字', '词语', '成语'];
const SORTS = [
  { value: 'relevance', label: '相关度' },
  { value: 'strokes', label: '笔画由少到多' },
  { value: 'pinyin', label: '拼音 A-Z' }
];

Page({
  data: {
    statusBarHeight: 20,
    keyword: '',
    category: '全部',
    categories: CATEGORIES,
    radical: '',
    letter: '',
    letterLabel: '拼音',
    stroke: 0,
    hasAllusion: false,
    polyOnly: false,
    sortBy: 'relevance',
    sortLabel: '相关度',
    sorts: SORTS,
    openPanel: '', // '' | 'radical' | 'letter' | 'stroke' | 'sort'
    radicals: [],
    letters: [],
    strokes: [],
    activeTags: [],
    totalResults: 0,
    displayResults: [],
    hasMore: false,
    favIds: [],
    history: []
  },

  onLoad(options) {
    const all = dictionary;
    this._allResults = [];
    this.setData({
      statusBarHeight: getApp().globalData.statusBarHeight,
      radicals: searchUtil.getRadicalStats(all),
      letters: searchUtil.getLetterStats(all),
      strokes: searchUtil.getStrokeStats(all),
      favIds: store.getFavorites(),
      history: store.getHistory()
    });
    if (options && options.q) {
      this.applyPreset({ query: decodeURIComponent(options.q) });
    }
  },

  onShow() {
    const app = getApp();
    const preset = app.globalData.searchPreset;
    this.setData({
      favIds: store.getFavorites(),
      history: store.getHistory()
    });
    if (preset) {
      app.globalData.searchPreset = null;
      this.applyPreset(preset);
    } else {
      this.refreshResults(false);
    }
  },

  applyPreset(preset) {
    const category = preset.category || '全部';
    const sortBy = preset.sortBy || 'relevance';
    const sortObj = SORTS.find((s) => s.value === sortBy);
    this.setData({
      keyword: preset.query || '',
      category,
      radical: preset.radical || '',
      letter: preset.letter || '',
      stroke: Number(preset.stroke || 0),
      hasAllusion: !!preset.hasAllusion,
      polyOnly: !!preset.polyOnly,
      sortBy,
      sortLabel: sortObj ? sortObj.label : '相关度',
      openPanel: ''
    });
    this.refreshResults(true);
  },

  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value });
    this.refreshResults(false);
  },

  onKeywordConfirm() {
    const kw = this.data.keyword.trim();
    if (kw) {
      store.addHistory(kw);
      this.setData({ history: store.getHistory() });
    }
    this.setData({ openPanel: '' });
    this.refreshResults(false);
  },

  clearKeyword() {
    this.setData({ keyword: '' });
    this.refreshResults(false);
  },

  selectCategory(e) {
    const category = e.currentTarget.dataset.category;
    this.setData({ category });
    this.refreshResults(false);
  },

  togglePanel(e) {
    const panel = e.currentTarget.dataset.panel;
    this.setData({ openPanel: this.data.openPanel === panel ? '' : panel });
  },

  pickFilter(e) {
    const { key, value } = e.currentTarget.dataset;
    let val = value;
    if (key === 'stroke') val = Number(value);
    const patch = { openPanel: '' };
    patch[key] = val;
    // 拼音首字母与关键词拼音可并存；部首/笔画选择后收起面板即可
    this.setData(patch);
    this.refreshResults(true);
  },

  toggleSwitch(e) {
    const { key } = e.currentTarget.dataset;
    const patch = {};
    patch[key] = !this.data[key];
    this.setData(patch);
    this.refreshResults(false);
  },

  pickSort(e) {
    const value = e.currentTarget.dataset.value;
    const sortObj = SORTS.find((s) => s.value === value);
    this.setData({
      sortBy: value,
      sortLabel: sortObj ? sortObj.label : '相关度',
      openPanel: ''
    });
    this.refreshResults(false);
  },

  clearSingleFilter(e) {
    const key = e.currentTarget.dataset.key;
    const resetMap = {
      radical: '',
      letter: '',
      stroke: 0,
      category: '全部',
      hasAllusion: false,
      polyOnly: false
    };
    const patch = {};
    patch[key] = resetMap[key];
    this.setData(patch);
    this.refreshResults(false);
  },

  resetAll() {
    this.applyPreset({});
  },

  refreshResults(scrollTop) {
    const d = this.data;
    const raw = searchUtil.search(dictionary, {
      query: d.keyword,
      category: d.category,
      radical: d.radical,
      letter: d.letter,
      stroke: d.stroke,
      hasAllusion: d.hasAllusion,
      polyOnly: d.polyOnly,
      sortBy: d.sortBy
    });
    this._allResults = raw.map((r) => Object.assign({}, r.item, { matchParts: r.matchParts }));

    const activeTags = [];
    if (d.category !== '全部') activeTags.push({ key: 'category', label: d.category });
    if (d.radical) activeTags.push({ key: 'radical', label: `部首：${d.radical}` });
    if (d.letter) activeTags.push({ key: 'letter', label: `首字母：${d.letter.toUpperCase()}` });
    if (d.stroke) activeTags.push({ key: 'stroke', label: `${d.stroke} 画` });
    if (d.hasAllusion) activeTags.push({ key: 'hasAllusion', label: '有典故' });
    if (d.polyOnly) activeTags.push({ key: 'polyOnly', label: '多音字' });

    this.setData({
      letterLabel: d.letter ? d.letter.toUpperCase() : '拼音',
      totalResults: this._allResults.length,
      displayResults: this._allResults.slice(0, PAGE_SIZE),
      hasMore: this._allResults.length > PAGE_SIZE,
      activeTags
    });

    if (scrollTop) {
      try {
        wx.pageScrollTo({ scrollTop: 260, duration: 200 });
      } catch (e) {}
    }
  },

  loadMore() {
    const current = this.data.displayResults.length;
    const next = this._allResults.slice(0, current + PAGE_SIZE);
    this.setData({
      displayResults: next,
      hasMore: this._allResults.length > current + PAGE_SIZE
    });
  },

  onOpenWord(e) {
    const id = e.detail.id;
    const item = getApp().findWord(id);
    if (item) store.addHistory(item.word);
    const kw = this.data.keyword.trim();
    if (kw) store.addHistory(kw);
    getApp().openDetail(id);
  },

  onFavChange(e) {
    this.setData({ favIds: e.detail.favIds || store.getFavorites() });
  },

  tapSuggest(e) {
    const word = e.currentTarget.dataset.word;
    this.setData({ keyword: word });
    this.refreshResults(false);
  },

  onReachBottom() {
    if (this.data.hasMore) this.loadMore();
  },

  onShareAppMessage() {
    return { title: '汉辞检索 · 支持拼音、部首、笔画与典故检索', path: '/pages/search/search' };
  }
});
