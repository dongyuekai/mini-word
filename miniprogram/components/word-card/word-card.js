const store = require('../../utils/store');
const audio = require('../../utils/audio');
const searchUtil = require('../../utils/search');

Component({
  properties: {
    item: {
      type: Object,
      value: {}
    },
    keyword: {
      type: String,
      value: ''
    },
    favIds: {
      type: Array,
      value: []
    },
    compact: {
      type: Boolean,
      value: false
    }
  },

  data: {
    isFav: false,
    speaking: false,
    loadingAudio: false,
    displayParts: [],
    mainPos: ''
  },

  observers: {
    'item, keyword': function onItemChange(item, keyword) {
      if (!item || !item.id) return;
      const firstSense = item.readings && item.readings[0] && item.readings[0].senses[0];
      this.setData({
        displayParts: searchUtil.highlightParts(item.word || '', keyword),
        mainPos: firstSense ? firstSense.pos : ''
      });
      this.refreshFav();
    },
    favIds: function onFavIds() {
      this.refreshFav();
    }
  },

  lifetimes: {
    attached() {
      this.unsubscribeAudio = audio.subscribe((state) => {
        const mainAudio = this.data.item && this.data.item.readings && this.data.item.readings[0].audio;
        this.setData({
          speaking: !!(state.playing && mainAudio && state.currentFile === mainAudio),
          loadingAudio: !!(state.loading && mainAudio && state.currentFile === mainAudio)
        });
      });
      this.refreshFav();
    },
    detached() {
      if (this.unsubscribeAudio) this.unsubscribeAudio();
    }
  },

  methods: {
    refreshFav() {
      const id = this.data.item && this.data.item.id;
      if (id) this.setData({ isFav: store.isFavorite(id) });
    },

    onTapCard() {
      this.triggerEvent('open', { id: this.data.item.id, word: this.data.item.word });
    },

    onSpeak(e) {
      if (e) e.stopPropagation && e.stopPropagation();
      const item = this.data.item;
      if (!item || !item.readings || !item.readings[0]) return;
      const file = item.readings[0].audio;
      const state = audio.getState();
      if (state.playing && state.currentFile === file) {
        audio.stop();
      } else {
        audio.play(file);
      }
      this.triggerEvent('speak', { id: item.id, file });
    },

    onToggleFav(e) {
      if (e) e.stopPropagation && e.stopPropagation();
      const id = this.data.item.id;
      const res = store.toggleFavorite(id);
      this.setData({ isFav: res.added });
      this.triggerEvent('favchange', { id, added: res.added, favIds: res.list });
      wx.showToast({
        title: res.added ? '已收入收藏' : '已移出收藏',
        icon: 'none',
        duration: 1200
      });
    }
  }
});
