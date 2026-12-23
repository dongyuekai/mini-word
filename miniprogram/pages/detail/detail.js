const store = require('../../utils/store');
const audio = require('../../utils/audio');
const format = require('../../utils/format');

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥'];

Page({
  data: {
    statusBarHeight: 20,
    headerRightPadding: 16,
    entry: null,
    readingIndex: 0,
    currentReading: null,
    sensesView: [],
    totalSenses: 0,
    wordFontSize: 96,
    metaCells: [],
    isFav: false,
    speaking: false,
    speakingSlow: false,
    allusionExpanded: false,
    draft: '',
    draftLength: 0,
    hasWordInDraft: false,
    templates: [],
    wordSentences: [],
    composerFocus: false
  },

  onLoad(options) {
    const app = getApp();
    let entry = options.id ? app.findWord(options.id) : null;
    if (!entry && options.word) entry = app.findWord(decodeURIComponent(options.word));

    if (!entry) {
      wx.showToast({ title: '未找到该词条', icon: 'none' });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' });
      }, 1200);
      return;
    }

    this._expandOnLoad = options.expandAllusion === '1';
    this._allusionScrolled = false;
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight,
      headerRightPadding: app.globalData.headerRightPadding,
      entry,
      isFav: store.isFavorite(entry.id)
    });
    this.applyReading(0, true);
    this.refreshSentences();

    wx.setNavigationBarTitle({ title: entry.word });

    this.unsubscribeAudio = audio.subscribe((state) => {
      const current = this.data.currentReading;
      const match = !!(current && state.currentFile === current.audio);
      const rate = this._lastRate || 1;
      this.setData({
        speaking: !!(match && state.playing && rate === 1),
        speakingSlow: !!(match && state.playing && rate !== 1)
      });
    });
  },

  onShow() {
    if (this.data.entry) {
      this.setData({ isFav: store.isFavorite(this.data.entry.id) });
      this.refreshSentences();
    }
  },

  onReady() {
    if (this._expandOnLoad) {
      setTimeout(() => {
        wx.pageScrollTo({ selector: '#allusionCard', duration: 350 });
      }, 350);
    }
  },

  onHide() {
    audio.stop();
  },

  onUnload() {
    audio.stop();
    if (this.unsubscribeAudio) this.unsubscribeAudio();
  },

  applyReading(index, initial) {
    const entry = this.data.entry;
    const r = entry.readings[index] || entry.readings[0];
    const sensesView = r.senses.map((s, i) => ({
      pos: s.pos,
      text: s.text,
      examples: s.examples,
      num: CIRCLED_NUMS[i] || `${i + 1}`,
      pad: `0${i + 1}`
    }));

    const wordLen = Array.from(entry.word).length;
    let wordFontSize = 104;
    if (wordLen === 1) wordFontSize = 132;
    else if (wordLen === 2) wordFontSize = 102;
    else if (wordLen === 3) wordFontSize = 88;
    else if (wordLen === 4) wordFontSize = 82;
    else wordFontSize = 68;

    let metaCells = [];
    if (entry.category === '汉字') {
      metaCells = [
        { label: '部首', value: entry.radical || '—' },
        { label: '笔画', value: entry.strokes ? `${entry.strokes} 画` : '—' },
        { label: '繁体', value: entry.traditional || entry.word },
        { label: '结构', value: entry.structure || '—' }
      ].filter((c) => c.value && c.value !== '—');
    } else {
      metaCells = [
        { label: '字数', value: `${wordLen} 字` },
        { label: '类别', value: entry.category },
        { label: '义项', value: `${r.senses.length} 项` },
        { label: '典故', value: entry.allusion ? '有出处' : '见释义' }
      ];
    }

    this.setData({
      readingIndex: index,
      currentReading: r,
      sensesView,
      totalSenses: r.senses.length,
      wordFontSize,
      metaCells,
      templates: format.TEMPLATES.map((t) => ({
        label: t.label,
        text: t.text.split('{w}').join(entry.word)
      })),
      allusionExpanded: initial ? (this._expandOnLoad || false) : this.data.allusionExpanded,
      hasWordInDraft: this.data.draft.indexOf(entry.word) !== -1
    });
    if (!initial) audio.stop();
  },

  selectReading(e) {
    const idx = Number(e.currentTarget.dataset.index);
    if (idx === this.data.readingIndex) return;
    this.applyReading(idx, false);
  },

  playReading(e) {
    const rate = e.currentTarget.dataset.rate === 'slow' ? 0.78 : 1;
    const r = this.data.currentReading;
    if (!r) return;
    this._lastRate = rate;
    audio.play(r.audio, { rate });
  },

  stopPlay() {
    audio.stop();
  },

  toggleFav() {
    const res = store.toggleFavorite(this.data.entry.id);
    this.setData({ isFav: res.added });
    wx.showToast({ title: res.added ? '已收入我的收藏' : '已取消收藏', icon: 'none' });
  },

  toggleAllusion() {
    this.setData({ allusionExpanded: !this.data.allusionExpanded });
  },

  onDraftInput(e) {
    const draft = e.detail.value;
    this.setData({
      draft,
      draftLength: format.countChars(draft),
      hasWordInDraft: draft.indexOf(this.data.entry.word) !== -1
    });
  },

  insertTemplate(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const tpl = this.data.templates[idx];
    if (!tpl) return;
    this.setData({ draft: tpl.text, draftLength: format.countChars(tpl.text), hasWordInDraft: tpl.text.indexOf(this.data.entry.word) !== -1 });
  },

  appendWord() {
    const draft = this.data.draft;
    this.setData({
      draft: draft + this.data.entry.word,
      draftLength: format.countChars(draft + this.data.entry.word),
      hasWordInDraft: true
    });
  },

  clearDraft() {
    this.setData({ draft: '', draftLength: 0, hasWordInDraft: false });
  },

  saveDraft() {
    const text = this.data.draft.trim();
    if (!text) {
      wx.showToast({ title: '请先写下你的句子', icon: 'none' });
      return;
    }
    const doSave = () => {
      store.addSentence({
        wordId: this.data.entry.id,
        word: this.data.entry.word,
        text
      });
      this.setData({ draft: '', draftLength: 0, hasWordInDraft: false, composerFocus: false });
      this.refreshSentences();
      wx.showToast({ title: '已保存到我的造句本', icon: 'success' });
    };

    if (text.indexOf(this.data.entry.word) === -1) {
      wx.showModal({
        title: '未包含目标词语',
        content: `句子中暂未出现「${this.data.entry.word}」，仍要保存这句练习吗？`,
        confirmText: '仍要保存',
        cancelText: '继续修改',
        confirmColor: '#a63a2c',
        success: (res) => {
          if (res.confirm) doSave();
        }
      });
    } else {
      doSave();
    }
  },

  focusComposer() {
    this.setData({ composerFocus: true });
    wx.pageScrollTo({ selector: '#composerSection', duration: 320 });
  },

  refreshSentences() {
    if (!this.data.entry) return;
    const list = store.getSentences().filter((s) => s.wordId === this.data.entry.id);
    this.setData({ wordSentences: list });
  },

  copyText(e) {
    const text = e.currentTarget.dataset.text;
    if (!text) return;
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: '已复制到剪贴板', icon: 'none' });
      }
    });
  },

  deleteSentence(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除这句造句',
      content: '删除后无法恢复，确认删除吗？',
      confirmColor: '#a63a2c',
      success: (res) => {
        if (res.confirm) {
          store.removeSentence(id);
          this.refreshSentences();
        }
      }
    });
  },

  openRelated(e) {
    const id = e.currentTarget.dataset.id;
    const next = getApp().findWord(id);
    if (!next) return;
    audio.stop();
    wx.navigateTo({ url: `/pages/detail/detail?id=${next.id}` });
  },

  noopTap() {},

  goWorkshop() {
    getApp().goCompose({ word: this.data.entry.word, wordId: this.data.entry.id });
  },

  goBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/index/index' });
    }
  },

  onShareAppMessage() {
    const e = this.data.entry;
    return {
      title: e ? `${e.word}（${this.data.currentReading.pinyin}）- ${e.gloss}` : '汉辞词典',
      path: e ? `/pages/detail/detail?id=${e.id}` : '/pages/index/index'
    };
  }
});
