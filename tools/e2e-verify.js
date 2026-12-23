/**
 * 端到端渲染验证 v2：通过 miniprogram-automator 驱动微信开发者工具，
 * 遍历所有页面截图并捕获控制台错误。
 * 运行：node tools/e2e-verify.js
 */
const path = require('path');
const fs = require('fs');
const automator = require('miniprogram-automator');

const SHOT_DIR = path.join(__dirname, 'shots');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!fs.existsSync(SHOT_DIR)) fs.mkdirSync(SHOT_DIR, { recursive: true });

  console.log('[e2e] connecting...');
  const miniProgram = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:9420' });
  console.log('[e2e] connected.');

  const errors = [];
  miniProgram.on('console', (msg) => {
    if (msg.type === 'error' || msg.type === 'warn') {
      const detail = (msg.args || []).map((a) => {
        if (a === null || a === undefined) return String(a);
        if (typeof a === 'object') { try { return JSON.stringify(a).slice(0, 300); } catch (e) { return String(a); } }
        return String(a);
      }).join(' ');
      errors.push(`[console.${msg.type}] ${msg.text || ''} ${detail}`.slice(0, 400));
    }
  });

  async function shotAfterNav(name, url, waitMs = 2200) {
    const page = url ? await miniProgram.navigateTo(url) : await miniProgram.currentPage();
    await wait(waitMs);
    const cur = await miniProgram.currentPage();
    console.log(`[e2e] shot ${name}: page=${cur.path}`);
    await miniProgram.screenshot({ path: path.join(SHOT_DIR, name + '.png') });
    return cur;
  }

  // 1. 首页
  await miniProgram.reLaunch('/pages/index/index');
  await wait(2500);
  await shotAfterNav('1-index', null);
  let page = await miniProgram.currentPage();

  // 首页实时联想
  const input = await page.$('.search-input');
  if (input) {
    await input.input('高山流水');
    await wait(1200);
    await miniProgram.screenshot({ path: path.join(SHOT_DIR, '2-index-suggest.png') });
    console.log('[e2e] shot 2-index-suggest');
  } else errors.push('[dom] index: .search-input not found');

  // 2. 检索页
  await miniProgram.switchTab('/pages/search/search');
  await wait(1800);
  page = await miniProgram.currentPage();
  const sInput = await page.$('.s-input');
  if (sInput) { await sInput.input('cheng'); await wait(1300); } else errors.push('[dom] search: .s-input not found');
  await miniProgram.screenshot({ path: path.join(SHOT_DIR, '3-search.png') });
  console.log('[e2e] shot 3-search, page=' + (await miniProgram.currentPage()).path);

  // 3. 详情页（典故成语 高山流水 w115）
  await shotAfterNav('4-detail-top', '/pages/detail/detail?id=w115', 2500);
  page = await miniProgram.currentPage();
  const alCard = await page.$('.al-scroll-card');
  if (alCard) {
    await alCard.tap();
    await wait(900);
    await miniProgram.screenshot({ path: path.join(SHOT_DIR, '5-detail-allusion.png') });
    console.log('[e2e] shot 5-detail-allusion (expanded)');
  } else errors.push('[dom] detail w115: .al-scroll-card not found');

  // 发音按钮存在性（详情页朗读按钮）
  const playBtn = await page.$('.btn-read, .speak-btn, .py-play, .play-btn');
  console.log('[e2e] detail playBtn found:', !!playBtn);

  // 4. 多音字详情（乐 w001）
  await shotAfterNav('6-detail-polyphone', '/pages/detail/detail?id=w001', 2500);

  // 5. 造句工坊
  await miniProgram.switchTab('/pages/compose/compose');
  await wait(1800);
  await miniProgram.screenshot({ path: path.join(SHOT_DIR, '7-compose.png') });
  console.log('[e2e] shot 7-compose, page=' + (await miniProgram.currentPage()).path);

  // 6. 收藏页
  await miniProgram.switchTab('/pages/collection/collection');
  await wait(1800);
  await miniProgram.screenshot({ path: path.join(SHOT_DIR, '8-collection.png') });
  console.log('[e2e] shot 8-collection, page=' + (await miniProgram.currentPage()).path);

  console.log('\n[e2e] ===== console errors/warnings (' + errors.length + ') =====');
  const uniq = [...new Set(errors)];
  uniq.slice(0, 20).forEach((e) => console.log(e));
  if (uniq.length === 0) console.log('(none)');

  await miniProgram.disconnect();
  console.log('\n[e2e] DONE');
}

main().catch((e) => { console.error('[e2e] FAILED:', e && e.message); process.exit(1); });
