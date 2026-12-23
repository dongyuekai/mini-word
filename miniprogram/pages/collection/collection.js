const dictionary = require('../../data/dictionary');
const store = require('../../utils/store');

Page({
  data: {
    statusBarHeight: 20,
    tab: 'fav', // 'fav' | 'sentences'
    favCount: 0,
    sentenceCount: 0,
    favIds: [],
    favItems: [],
    displayFavItems: [],
    favFilter: '',
    sentences: [],
    displaySentences: [],
    sentenceFilter: ''
  },

  onLoad() {
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight });
  },

  onShow() {
    const requestedTab = getApp().globalData.collectionTab;
    if (requestedTab) {
      getApp().globalData.collectionTab = '';
      this.setData({ tab: requestedTab });
    }
    this.refreshAll();
  },

  refreshAll() {
    const favIds = store.getFavorites();
    const map = {};
    dictionary.forEach((it) => { map[it.id] = it; });
    const favItems = favIds.map((id) => map[id]).filter(Boolean);
    const sentences = store.getSentences();
    this.setData({
      favIds,
      favItems,
      favCount: favItems.length,
      sentences,
      sentenceCount: sentences.length
    });
    this.applyLocalFilters();
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ tab });
  },

  onFavFilter(e) {
    this.setData({ favFilter: e.detail.value });
    this.applyLocalFilters();
  },

  onSentenceFilter(e) {
    this.setData({ sentenceFilter: e.detail.value });
    this.applyLocalFilters();
  },

  applyLocalFilters() {
    const fk = this.data.favFilter.trim().toLowerCase();
    const sk = this.data.sentenceFilter.trim().toLowerCase();

    const displayFavItems = fk
      ? this.data.favItems.filter((it) =>
          it.word.indexOf(fk) !== -1 ||
          it.pinyinPlain.indexOf(fk) !== -1 ||
          it.gloss.indexOf(fk) !== -1
        )
      : this.data.favItems;

    const displaySentences = sk
      ? this.data.sentences.filter((s) =>
          s.text.toLowerCase().indexOf(sk) !== -1 ||
          (s.word || '').indexOf(sk) !== -1
        )
      : this.data.sentences;

    this.setData({ displayFavItems, displaySentences });
  },

  onOpenWord(e) {
    const id = e.detail.id;
    if (id) getApp().openDetail(id);
  },

  onOpenWordById(e) {
    const id = e.currentTarget.dataset.id;
    if (id && getApp().findWord(id)) getApp().openDetail(id);
  },

  onFavChange(e) {
    this.setData({ favIds: e.detail.favIds || store.getFavorites() });
    this.refreshAll();
  },

  copyText(e) {
    const text = e.currentTarget.dataset.text;
    wx.setClipboardData({
      data: text,
      success: () => wx.showToast({ title: '已复制', icon: 'none' })
    });
  },

  deleteSentence(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除这句造句',
      content: '删除后无法恢复，确定删除吗？',
      confirmColor: '#a63a2c',
      success: (res) => {
        if (res.confirm) {
          store.removeSentence(id);
          this.refreshAll();
          wx.showToast({ title: '已删除', icon: 'none' });
        }
      }
    });
  },

  exportSentences() {
    if (!this.data.sentences.length) return;
    const lines = this.data.sentences.slice().reverse().map((s, i) => {
      const tag = s.word ? `【${s.word}】` : '';
      return `${i + 1}. ${tag}${s.text}（${s.dateLabel}）`;
    });
    const content = `我的汉辞造句集（共 ${lines.length} 句）\n\n${lines.join('\n')}`;
    wx.setClipboardData({
      data: content,
      success: () => {
        wx.showModal({
          title: '导出成功',
          content: '全部造句已复制到剪贴板，可直接粘贴到微信聊天或文档中保存。',
          showCancel: false,
          confirmText: '好的',
          confirmColor: '#a63a2c'
        });
      }
    });
  },

  goIndex() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  goCompose() {
    wx.switchTab({ url: '/pages/compose/compose' });
  },

  onShareAppMessage() {
    return { title: '我在汉辞里收藏了这些好词好句，快来一起学汉语', path: '/pages/collection/collection' };
  }
});
