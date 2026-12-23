const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MP = path.join(ROOT, 'miniprogram');

const dictionary = require(path.join(MP, 'data/dictionary.js'));
const searchUtil = require(path.join(MP, 'utils/search.js'));

// 模拟 wx 本地存储以测试 store
const mem = {};
global.wx = {
  getStorageSync(key) { return mem[key] === undefined ? '' : mem[key]; },
  setStorageSync(key, val) { mem[key] = val; }
};
const store = require(path.join(MP, 'utils/store.js'));

function testDataIntegrity() {
  assert(dictionary.length >= 120, '词库词条数量应充足');
  const ids = new Set();
  const words = new Set();
  let polyCount = 0;
  for (const item of dictionary) {
    assert(!ids.has(item.id), `重复 id: ${item.id}`);
    assert(!words.has(item.word), `重复 word: ${item.word}`);
    ids.add(item.id);
    words.add(item.word);
    assert(['汉字', '词语', '成语'].includes(item.category));
    assert(Array.isArray(item.readings) && item.readings.length >= 1);
    if (item.readings.length > 1) polyCount++;
    const pinyins = new Set(item.readings.map((r) => r.pinyin));
    assert.strictEqual(pinyins.size, item.readings.length, `${item.word} 多音读音重复`);
    for (const r of item.readings) {
      assert(r.pinyin && r.audio && r.gloss);
      assert(r.senses.length >= 1, `${item.word} 缺少释义`);
      for (const s of r.senses) {
        assert(s.pos && s.text && s.examples.length >= 1, `${item.word} 释义或例句缺失`);
      }
    }
    if (item.allusion) {
      assert(item.allusion.source && item.allusion.story.length > 60 && item.allusion.insight, `${item.word} 典故字段不完整`);
    }
    for (const rel of item.related) {
      assert(ids.has(rel.id) || words.has(rel.word) || dictionary.some((d) => d.id === rel.id), `related 指向不存在的词: ${rel.word}`);
    }
  }
  console.log(`✔ 数据完整性通过：${dictionary.length} 词条，多音字 ${polyCount} 组`);
}

function testSearch() {
  let res = searchUtil.search(dictionary, { query: '画龙点睛' });
  assert(res.length >= 1 && res[0].item.word === '画龙点睛', '汉字精确检索失败');

  res = searchUtil.search(dictionary, { query: 'huà lóng' });
  assert(res.some((r) => r.item.word === '画龙点睛'), '带调拼音检索失败');

  res = searchUtil.search(dictionary, { query: 'hldj' });
  assert(res.some((r) => r.item.word === '画龙点睛'), '简拼首字母检索失败');

  res = searchUtil.search(dictionary, { query: 'hualongdianjing' });
  assert(res.some((r) => r.item.word === '画龙点睛'), '无声调拼音串检索失败');

  res = searchUtil.search(dictionary, { query: 'szdt' });
  assert(res[0].item.word === '守株待兔', 'szdt 应命中守株待兔');

  res = searchUtil.search(dictionary, { query: '乐' });
  assert(res[0].item.word === '乐' && res[0].item.readings.length === 2, '多音字乐应返回多读音');

  res = searchUtil.search(dictionary, { query: '', category: '成语', hasAllusion: true });
  assert(res.length > 30 && res.every((r) => r.item.category === '成语' && r.item.allusion), '成语典故筛选失败');

  res = searchUtil.search(dictionary, { query: '', radical: '氵' });
  assert(res.length > 0 && res.every((r) => r.item.radical === '氵'), '部首氵筛选失败');

  res = searchUtil.search(dictionary, { query: '', stroke: 15 });
  assert(res.length > 0 && res.every((r) => r.item.strokes === 15), '15画筛选失败');

  res = searchUtil.search(dictionary, { query: '', polyOnly: true });
  assert(res.every((r) => r.item.readings.length > 1), '多音字筛选失败');

  res = searchUtil.search(dictionary, { query: '坚持' });
  assert(res.length > 5 && res.every((r) => r.item.searchText.includes('坚持')), '释义全文检索失败');

  res = searchUtil.search(dictionary, { query: '', letter: 'h' });
  assert(res.length > 0 && res.every((r) => r.item.initial === 'h'), '字母 H 筛选失败');

  res = searchUtil.search(dictionary, { query: '不存在的词xyz' });
  assert.strictEqual(res.length, 0, '无结果查询应返回空数组');

  const stats = searchUtil.getRadicalStats(dictionary);
  assert(stats.length >= 15);
  console.log(`✔ 检索引擎通过：汉字/拼音/简拼/部首/笔画/典故/多音/全文检索均符合预期`);
}

function testStore() {
  let r = store.toggleFavorite('w001');
  assert(r.added && r.list.includes('w001'));
  r = store.toggleFavorite('w001');
  assert(!r.added && !r.list.includes('w001'));

  for (let i = 0; i < 20; i++) store.addHistory(`词${i}`);
  store.addHistory('词19');
  const hist = store.getHistory();
  assert.strictEqual(hist.length, 16);
  assert.strictEqual(hist[0], '词19');

  const added = store.addSentence({ wordId: 'w001', word: '画龙点睛', text: '她的总结真是画龙点睛。' });
  assert(added && added.id && added.length > 0);
  const list = store.getSentences();
  assert.strictEqual(list[0].text, '她的总结真是画龙点睛。');
  store.removeSentence(added.id);
  assert.strictEqual(store.getSentences().length, 0);
  console.log('✔ 本地存储通过：收藏切换、历史去重上限、造句增删均正确');
}

function walkSize(dir) {
  let sum = 0;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) sum += walkSize(p);
    else sum += st.size;
  }
  return sum;
}

function testAudioAndBudget() {
  let checked = 0;
  for (const item of dictionary) {
    for (const r of item.readings) {
      const fp = path.join(MP, 'subAudio', 'audio', r.audio);
      assert(fs.existsSync(fp), `音频缺失: ${r.audio}`);
      const buf = fs.readFileSync(fp);
      assert(buf.length > 2000, `音频文件异常偏小: ${r.audio}`);
      const head = buf.slice(0, 3).toString('ascii');
      const isMp3 = head === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
      assert(isMp3, `非有效 MP3 文件头: ${r.audio}`);
      checked++;
    }
  }
  const mainBytes = walkSize(MP) - walkSize(path.join(MP, 'subAudio'));
  const subBytes = walkSize(path.join(MP, 'subAudio'));
  assert(mainBytes < 2 * 1024 * 1024, `主包超过2MB: ${mainBytes}`);
  assert(subBytes < 2 * 1024 * 1024, `音频分包超过2MB: ${subBytes}`);
  console.log(`✔ 音频与体积预算通过：${checked} 个 MP3 文件头有效；主包 ${(mainBytes / 1024).toFixed(0)}KB，音频分包 ${(subBytes / 1024 / 1024).toFixed(2)}MB`);
}

testDataIntegrity();
testSearch();
testStore();
testAudioAndBudget();
console.log('\nALL LOGIC TESTS PASSED');
