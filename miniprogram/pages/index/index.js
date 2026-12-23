const dictionary = require('../../data/dictionary');
const searchUtil = require('../../utils/search');
const store = require('../../utils/store');
const audio = require('../../utils/audio');
const format = require('../../utils/format');

const HOT_WORDS = ['画龙点睛', '澄澈', '卧薪尝胆', '乐', '氤氲', '塞翁失马', '长', '世外桃源', '高山流水'];
const POPULAR_STROKES = [4, 5, 6, 7, 8, 9, 10, 12, 13, 15];

Page({
  data: {
    statusBarHeight: 20,
    todayLabel: '',
    keyword: '',
    daily: null,
    dailySpeaking: false,
    stats: {},
    radicals: [],
    letters: [],
    popularStrokes: POPULAR_STROKES,
    hotWords: HOT_WORDS,
    history: [],
    favIds: [],
    results: [],
    resultCount: 0,
    featuredAllusions: [],
    playingFile: ''
  },

  onLoad() {
    const app = getApp();
    const all = dictionary;
    const daily = all[(format.dayOfYear() * 7 + 13) % all.length];

    const stats = {
      total: all.length,
      hanzi: all.filter((i) => i.category === '汉字').length,
      words: all.filter((i) => i.category === '词语').length,
      idioms: all.filter((i) => i.category === '成语').length,
      poly: all.filter((i) => i.readings.length > 1).length
    };

    const featuredNames = ['高山流水', '程门立雪', '胸有成竹', '柳暗花明'];
    const byWord = {};
    all.forEach((it) => { byWord[it.word] = it; });

    this.setData({
      statusBarHeight: app.globalData.statusBarHeight,
      todayLabel: format.todayLabel(),
      daily,
      stats,
      radicals: searchUtil.getRadicalStats(all).slice(0, 12),
      letters: searchUtil.getLetterStats(all),
      featuredAllusions: featuredNames.map((n) => byWord[n]).filter(Boolean),
      favIds: store.getFavorites(),
      history: store.getHistory()
    });

    this.unsubscribeAudio = audio.subscribe((state) => {
      this.setData({
        playingFile: state.currentFile,
        dailySpeaking: !!(state.playing && daily && state.currentFile === daily.readings[0].audio)
      });
    });
  },

  onShow() {
    this.setData({
      favIds: store.getFavorites(),
      history: store.getHistory()
    });
  },

  onHide() {
    audio.stop();
  },

  onUnload() {
    if (this.unsubscribeAudio) this.unsubscribeAudio();
  },

  onKeywordInput(e) {
    const keyword = e.detail.value;
    this.runInstantSearch(keyword);
  },

  onClearKeyword() {
    this.runInstantSearch('');
  },

  runInstantSearch(keyword) {
    const kw = keyword.trim();
    const matched = kw ? searchUtil.search(dictionary, { query: kw }) : [];
    this.setData({
      keyword,
      results: matched.slice(0, 12).map((r) => Object.assign({}, r.item, { matchParts: r.matchParts })),
      resultCount: matched.length
    });
  },

  onSearchConfirm() {
    const kw = this.data.keyword.trim();
    if (!kw) {
      wx.switchTab({ url: '/pages/search/search' });
      return;
    }
    store.addHistory(kw);
    this.setData({ history: store.getHistory() });
    getApp().goSearch({ query: kw });
  },

  goFullSearch() {
    const kw = this.data.keyword.trim();
    if (kw) store.addHistory(kw);
    getApp().goSearch({ query: kw });
  },

  onTapHot(e) {
    const word = e.currentTarget.dataset.word;
    this.runInstantSearch(word);
  },

  clearHistory() {
    wx.showModal({
      title: '清空搜索记录',
      content: '确定清空全部最近搜索关键词吗？',
      confirmColor: '#a63a2c',
      success: (res) => {
        if (res.confirm) {
          store.clearHistory();
          this.setData({ history: [] });
        }
      }
    });
  },

  openCategory(e) {
    const { category, poly, allusion } = e.currentTarget.dataset;
    getApp().goSearch({
      category: category || '全部',
      polyOnly: poly === '1',
      hasAllusion: allusion === '1'
    });
  },

  openRadical(e) {
    const radical = e.currentTarget.dataset.radical;
    getApp().goSearch({ category: '全部', radical });
  },

  openLetter(e) {
    const letter = e.currentTarget.dataset.letter;
    getApp().goSearch({ category: '全部', letter: String(letter).toLowerCase() });
  },

  openStroke(e) {
    const stroke = Number(e.currentTarget.dataset.stroke);
    getApp().goSearch({ category: '全部', stroke });
  },

  openDetail(e) {
    const id = e.currentTarget.dataset.id || (e.detail && e.detail.id);
    if (!id) return;
    const entry = getApp().findWord(id);
    if (entry) store.addHistory(entry.word);
    getApp().openDetail(id);
  },

  openAllusionDetail(e) {
    const id = e.currentTarget.dataset.id;
    store.addHistory(getApp().findWord(id).word);
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}&expandAllusion=1` });
  },

  speakDaily() {
    const daily = this.data.daily;
    if (!daily) return;
    if (this.data.dailySpeaking) {
      audio.stop();
    } else {
      audio.play(daily.readings[0].audio);
    }
  },

  goCompose() {
    wx.switchTab({ url: '/pages/compose/compose' });
  },

  onShareAppMessage() {
    return {
      title: '汉辞 · 掌上汉语词典｜一字一世界，一词一乾坤',
      path: '/pages/index/index'
    };
  }
});
