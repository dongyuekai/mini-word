const dictionary = require('./data/dictionary');
const audio = require('./utils/audio');

App({
  globalData: {
    statusBarHeight: 20,
    headerRightPadding: 16,
    navBarHeight: 64,
    searchPreset: null,
    composePreset: null,
    dictionary,
    wordMap: null
  },

  onLaunch() {
    this.initSystemMetrics();
    const wordMap = {};
    dictionary.forEach((item) => {
      wordMap[item.word] = item;
      wordMap[item.id] = item;
    });
    this.globalData.wordMap = wordMap;

    // 后台静默预载音频分包，让首次朗读更顺畅
    if (typeof wx !== 'undefined' && wx.loadSubpackage) {
      try {
        wx.loadSubpackage({ root: 'subAudio', success() {}, fail() {} });
      } catch (e) {}
    }
  },

  onHide() {
    audio.stop();
  },

  initSystemMetrics() {
    let sys = { statusBarHeight: 20, windowWidth: 375 };
    try {
      if (wx.getWindowInfo) {
        sys = wx.getWindowInfo();
      } else if (wx.getSystemInfoSync) {
        sys = wx.getSystemInfoSync();
      }
    } catch (e) {}
    const statusBarHeight = sys.statusBarHeight || 20;
    let navBarHeight = statusBarHeight + 44;
    let headerRightPadding = 16;
    try {
      if (wx.getMenuButtonBoundingClientRect) {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && rect.height) {
          navBarHeight = rect.bottom + (rect.top - statusBarHeight);
          headerRightPadding = Math.max(12, sys.windowWidth - rect.left + 6);
        }
      }
    } catch (e) {}
    this.globalData.statusBarHeight = statusBarHeight;
    this.globalData.navBarHeight = navBarHeight;
    this.globalData.headerRightPadding = headerRightPadding;
  },

  findWord(key) {
    if (!this.globalData.wordMap) return null;
    return this.globalData.wordMap[key] || null;
  },

  openDetail(id) {
    if (!id) return;
    wx.navigateTo({ url: `/pages/detail/detail?id=${encodeURIComponent(id)}` });
  },

  goSearch(preset = {}) {
    this.globalData.searchPreset = preset;
    wx.switchTab({
      url: '/pages/search/search',
      fail: () => {
        wx.navigateTo({ url: '/pages/search/search' });
      }
    });
  },

  goCompose(preset = {}) {
    this.globalData.composePreset = preset;
    wx.switchTab({
      url: '/pages/compose/compose',
      fail: () => {}
    });
  }
});
