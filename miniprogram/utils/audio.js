/**
 * 朗读管理器：播放 subAudio 分包内的本地 MP3，无需联网与合法域名配置。
 */
let ctx = null;
let subpackagePromise = null;
const listeners = new Set();
const state = {
  currentFile: '',
  loading: false,
  playing: false
};

function getCtx() {
  if (ctx) return ctx;
  ctx = wx.createInnerAudioContext();
  ctx.obeyMuteSwitch = false; // 词典发音不受静音键影响
  ctx.onPlay(() => {
    state.loading = false;
    state.playing = true;
    notify();
  });
  ctx.onEnded(() => {
    state.loading = false;
    state.playing = false;
    notify();
  });
  ctx.onStop(() => {
    state.loading = false;
    state.playing = false;
    notify();
  });
  ctx.onError((res) => {
    state.loading = false;
    state.playing = false;
    state.currentFile = '';
    notify();
    if (typeof wx !== 'undefined' && wx.showToast) {
      wx.showToast({ title: '音频加载失败，请稍后再试', icon: 'none' });
    }
    console.warn('[audio error]', res);
  });
  return ctx;
}

function notify() {
  const snapshot = Object.assign({}, state);
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch (e) {}
  });
}

function subscribe(fn) {
  listeners.add(fn);
  fn(Object.assign({}, state));
  return () => listeners.delete(fn);
}

function ensureSubpackage() {
  if (subpackagePromise) return subpackagePromise;
  subpackagePromise = new Promise((resolve) => {
    if (typeof wx === 'undefined' || !wx.loadSubpackage) {
      resolve(true);
      return;
    }
    try {
      wx.loadSubpackage({
        root: 'subAudio',
        success: () => resolve(true),
        fail: () => {
          // 开发者工具本地编译或已加载场景下，分包文件可能已可直接访问
          resolve(true);
        }
      });
    } catch (e) {
      resolve(true);
    }
  });
  return subpackagePromise;
}

function play(file, options = {}) {
  if (!file || typeof wx === 'undefined') return;
  const myToken = `${file}_${Date.now()}`;
  state.loading = true;
  state.currentFile = file;
  state.playing = false;
  state._token = myToken;
  notify();

  ensureSubpackage().then(() => {
    if (state._token !== myToken) return;
    const audio = getCtx();
    // 直接替换 src 会由底层停止上一段播放，避免先 stop 再 play 引发的异步 onStop 竞态
    audio.src = `/subAudio/audio/${file}`;
    audio.playbackRate = options.rate || 1;
    audio.play();
  });
}

function stop() {
  state._token = '';
  state.loading = false;
  state.playing = false;
  state.currentFile = '';
  if (ctx) {
    try {
      ctx.stop();
    } catch (e) {}
  }
  notify();
}

module.exports = {
  play,
  stop,
  subscribe,
  getState: () => Object.assign({}, state)
};
