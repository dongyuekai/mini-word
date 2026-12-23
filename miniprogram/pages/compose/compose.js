const dictionary = require('../../data/dictionary');
const store = require('../../utils/store');
const audio = require('../../utils/audio');
const format = require('../../utils/format');

const SUGGEST_POOL = ['澄澈', '静谧', '从容', '豁达', '憧憬', '涟漪', '璞', '初心', '高山流水', '柳暗花明', '水滴石穿', '温故知新', '锲而不舍', '知足常乐', '温柔'];
const SUGGEST_LIST = SUGGEST_POOL.map((w) => dictionary.find((it) => it.word === w)).filter(Boolean);

Page({
  data: {
    statusBarHeight: 20,
    dailyWord: null,
    dailySpeaking: false,
    promptIndex: 0,
    prompt: format.COMPOSE_PROMPTS[0],
    promptTotal: format.COMPOSE_PROMPTS.length,
    wordSearch: '',
    searchResults: [],
    suggestions: [],
    selectedWord: {},
    selectedReading: null,
    templates: [],
    showRefExample: false,
    draft: '',
    cursorPos: -1,
    draftLength: 0,
    hasWordInDraft: false,
    writingTip: '先选词，再提笔写一句属于你自己的话吧。',
    sentences: [],
    sentenceTotal: 0
  },

  onLoad() {
    const all = dictionary;
    const dailyWord = all[(format.dayOfYear() * 11 + 5) % all.length];
    this.setData({
      statusBarHeight: getApp().globalData.statusBarHeight,
      dailyWord,
      suggestions: this.pickSuggestions(0)
    });
    this.selectWord(dailyWord, true);

    this.unsubscribeAudio = audio.subscribe((state) => {
      const dw = this.data.dailyWord;
      this.setData({
        dailySpeaking: !!(dw && state.playing && state.currentFile === dw.readings[0].audio)
      });
    });
  },

  onShow() {
    this.refreshSentences();
    const preset = getApp().globalData.composePreset;
    if (preset) {
      getApp().globalData.composePreset = null;
      const target = (preset.wordId && getApp().findWord(preset.wordId)) || getApp().findWord(preset.word);
      if (target) {
        this.selectWord(target, true);
      }
      if (preset.text) {
        this.setData({ draft: preset.text });
        this.updateDraftMeta(preset.text);
      }
    }
  },

  onHide() {
    audio.stop();
  },

  onUnload() {
    audio.stop();
    if (this.unsubscribeAudio) this.unsubscribeAudio();
  },

  pickSuggestions(seed) {
    const pool = dictionary.slice();
    // 以种子做简单偏移抽样，保证每次“换一批”不重复当前词
    const offset = (seed * 7) % pool.length;
    const out = [];
    for (let i = 0; out.length < 10 && i < pool.length; i++) {
      const item = pool[(offset + i * 13) % pool.length];
      if (!out.some((x) => x.id === item.id)) out.push(item);
    }
    return out;
  },

  refreshSuggestions() {
    const nextSeed = (this._sugSeed || 0) + 1;
    this._sugSeed = nextSeed;
    this.setData({ suggestions: this.pickSuggestions(nextSeed) });
  },

  onWordSearch(e) {
    const wordSearch = e.detail.value;
    const kw = wordSearch.trim().toLowerCase();
    let results = [];
    if (kw) {
      results = dictionary.filter((it) =>
        it.word.indexOf(kw) !== -1 ||
        it.pinyinPlain.indexOf(kw) !== -1 ||
        (it.searchKeys && it.searchKeys.indexOf(kw) !== -1)
      ).slice(0, 8);
    }
    this.setData({ wordSearch, searchResults: results });
  },

  pickSearchResult(e) {
    const id = e.currentTarget.dataset.id;
    const item = dictionary.find((it) => it.id === id);
    if (item) {
      this.selectWord(item, true);
      this.setData({ wordSearch: '', searchResults: [] });
    }
  },

  pickChipWord(e) {
    const id = e.currentTarget.dataset.id;
    const item = dictionary.find((it) => it.id === id);
    if (item) this.selectWord(item, false);
  },

  randomWord() {
    const item = dictionary[Math.floor(Math.random() * dictionary.length)];
    this.selectWord(item, false);
    wx.showToast({ title: `抽到词语：${item.word}`, icon: 'none' });
  },

  useDailyWord() {
    this.selectWord(this.data.dailyWord, true);
    wx.pageScrollTo({ selector: '#editorCard', duration: 300 });
  },

  selectWord(item, clearDraft) {
    const r = item.readings[0];
    const templates = format.TEMPLATES.map((t) => ({
      label: t.label,
      text: t.text.split('{w}').join(item.word)
    }));
    const patch = {
      selectedWord: item,
      selectedReading: r,
      templates,
      showRefExample: false,
      cursorPos: -1
    };
    if (clearDraft) {
      patch.draft = '';
      patch.draftLength = 0;
      patch.hasWordInDraft = false;
      patch.writingTip = `试试围绕「${item.word}」写一个具体的生活场景。`;
    } else {
      const hasWord = this.data.draft.indexOf(item.word) !== -1;
      patch.hasWordInDraft = hasWord;
      patch.writingTip = hasWord ? '句中已经包含了新的目标词，读一读是否通顺。' : '目标词已更换，可以点击「填入词语」插入到句中。';
    }
    this.setData(patch);
  },

  nextPrompt() {
    const next = (this.data.promptIndex + 1) % format.COMPOSE_PROMPTS.length;
    this.setData({ promptIndex: next, prompt: format.COMPOSE_PROMPTS[next] });
  },

  toggleRefExample() {
    this.setData({ showRefExample: !this.data.showRefExample });
  },

  applyTemplate(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const tpl = this.data.templates[idx];
    if (!tpl) return;
    const apply = () => {
      this.setData({ cursorPos: tpl.text.length });
      this.updateDraftMeta(tpl.text);
    };
    if (this.data.draft.trim()) {
      wx.showModal({
        title: '套用灵感句式',
        content: '这将替换当前输入框里的草稿，确定继续吗？',
        confirmText: '替换',
        confirmColor: '#a63a2c',
        success: (res) => {
          if (res.confirm) apply();
        }
      });
    } else {
      apply();
    }
  },

  onDraftInput(e) {
    const value = e.detail.value;
    const cursor = typeof e.detail.cursor === 'number' ? e.detail.cursor : Array.from(value).length;
    this._cursor = cursor;
    this.updateDraftMeta(value, cursor);
  },

  onEditorFocus(e) {
    if (e.detail && typeof e.detail.cursor === 'number') {
      this._cursor = e.detail.cursor;
    }
  },

  updateDraftMeta(text, cursor) {
    const sw = this.data.selectedWord;
    const word = sw ? sw.word : '';
    const hasWord = !!word && text.indexOf(word) !== -1;
    const len = format.countChars(text);
    let tip = '';
    if (!text.trim()) {
      tip = `围绕「${word}」写一句话，可使用上方句式灵感快速起笔。`;
    } else if (len < 10) {
      tip = '句子稍短了一些，试着补充人物、时间或场景细节。';
    } else if (!/[。！？!?]$/.test(text.trim())) {
      tip = '内容不错！句末加上句号或感叹号会更完整。';
    } else if (hasWord) {
      tip = '写得很完整，而且自然用上了目标词，可以保存啦！';
    } else {
      tip = `句中还没有出现「${word}」，可点击「填入词语」嵌入后再调整。`;
    }
    this.setData({
      draft: text,
      cursorPos: cursor !== undefined ? cursor : text.length,
      draftLength: len,
      hasWordInDraft: hasWord,
      writingTip: tip
    });
  },

  insertWordAtCursor() {
    const sw = this.data.selectedWord;
    if (!sw) return;
    const text = this.data.draft;
    let pos = typeof this._cursor === 'number' && this._cursor >= 0 ? this._cursor : text.length;
    const chars = Array.from(text);
    if (pos > chars.length) pos = chars.length;
    const nextChars = chars.slice(0, pos).concat(Array.from(sw.word), chars.slice(pos));
    const nextText = nextChars.join('');
    this._cursor = pos + sw.word.length;
    this.updateDraftMeta(nextText, this._cursor);
  },

  appendPeriod() {
    const text = this.data.draft;
    const next = /[。！？!?]$/.test(text.trim()) || !text.trim() ? text : `${text.trim()}。`;
    this._cursor = next.length;
    this.updateDraftMeta(next, this._cursor);
  },

  clearDraft() {
    this._cursor = 0;
    this.updateDraftMeta('', 0);
  },

  saveDraft() {
    const text = this.data.draft.trim();
    const sw = this.data.selectedWord;
    if (!text) {
      wx.showToast({ title: '请先写下一句完整的话', icon: 'none' });
      return;
    }
    if (text.length < 4) {
      wx.showToast({ title: '句子太短啦，再写几个字吧', icon: 'none' });
      return;
    }
    const save = () => {
      store.addSentence({
        wordId: sw ? sw.id : '',
        word: sw ? sw.word : '',
        text
      });
      this.updateDraftMeta('', 0);
      this.refreshSentences();
      wx.showToast({ title: '造句成功，已收入造句本', icon: 'success' });
    };
    if (sw && text.indexOf(sw.word) === -1) {
      wx.showModal({
        title: '句中未包含目标词',
        content: `练习词是「${sw.word}」，你的句子里还没出现它，要直接保存吗？`,
        confirmText: '直接保存',
        cancelText: '去改一改',
        confirmColor: '#a63a2c',
        success: (res) => {
          if (res.confirm) save();
        }
      });
    } else {
      save();
    }
  },

  speakSelected() {
    const sw = this.data.selectedWord;
    if (sw) audio.play(sw.readings[0].audio);
  },

  speakDaily() {
    const dw = this.data.dailyWord;
    if (!dw) return;
    if (this.data.dailySpeaking) audio.stop();
    else audio.play(dw.readings[0].audio);
  },

  openWordDetail(e) {
    const id = e.currentTarget.dataset.id || (this.data.selectedWord && this.data.selectedWord.id);
    if (id) {
      audio.stop();
      getApp().openDetail(id);
    }
  },

  refreshSentences() {
    const all = store.getSentences();
    this.setData({
      sentences: all.slice(0, 6),
      sentenceTotal: all.length
    });
  },

  copyText(e) {
    const text = e.currentTarget.dataset.text;
    wx.setClipboardData({
      data: text,
      success: () => wx.showToast({ title: '已复制句子', icon: 'none' })
    });
  },

  deleteSentence(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除造句',
      content: '确定从造句本中删除这一句吗？',
      confirmColor: '#a63a2c',
      success: (res) => {
        if (res.confirm) {
          store.removeSentence(id);
          this.refreshSentences();
        }
      }
    });
  },

  goCollectionBook() {
    getApp().globalData.collectionTab = 'sentences';
    wx.switchTab({ url: '/pages/collection/collection' });
  },

  onShareAppMessage() {
    return { title: '来汉辞造句工坊，用一个好词写一句话', path: '/pages/compose/compose' };
  }
});
