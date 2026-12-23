const path = require('path');
const automator = require('miniprogram-automator');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const miniProgram = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:9420' });
  console.log('[it2] connected');
  const errors = [];
  miniProgram.on('console', (msg) => {
    if (msg.type === 'error') errors.push('[console.error] ' + (msg.text || '').slice(0, 200));
  });

  // 多音字切换
  await miniProgram.navigateTo('/pages/detail/detail?id=w001');
  await wait(2500);
  const page = await miniProgram.currentPage();
  const tabs = await page.$$('.reading-tab');
  console.log('[it2] reading tabs:', tabs.length);
  if (tabs.length >= 2) {
    await tabs[1].tap();
    await wait(900);
    console.log('[it2] readingIndex =', await page.data('readingIndex'), 'pinyin =', await page.data('currentReading.pinyin'));
    await miniProgram.screenshot({ path: path.join(__dirname, 'shots', 'i2-poly-yue.png') });
  }

  // 发音
  const playBtn = await page.$('.speak-btn');
  if (playBtn) {
    await playBtn.tap();
    await wait(2000);
    console.log('[it2] speaking =', await page.data('speaking'));
  }

  // 收藏
  const actions = await page.$$('.bb-action');
  console.log('[it2] bb-action count:', actions.length);
  if (actions.length >= 2) {
    await actions[1].tap();
    await wait(900);
    console.log('[it2] isFav =', await page.data('isFav'));
  }

  // 造句
  const bbMain = await page.$('.bb-main');
  if (bbMain) {
    await bbMain.tap();
    await wait(1400);
    const ta = await page.$('textarea');
    if (ta) {
      await ta.input('快乐像清泉，流进每个人的心田。');
      await wait(700);
      const saveBtn = await page.$('.cb-save');
      if (saveBtn) {
        await saveBtn.tap();
        await wait(1800);
        const list = await page.data('wordSentences');
        console.log('[it2] wordSentences:', Array.isArray(list) ? list.length : list);
        await miniProgram.screenshot({ path: path.join(__dirname, 'shots', 'i4-detail-compose.png') });
      } else console.log('[it2] .cb-save not found');
    } else console.log('[it2] textarea not found');
  }

  console.log('[it2] console errors:', errors.length ? errors : '(none)');
  await miniProgram.disconnect();
  console.log('[it2] DONE');
}
main().catch((e) => { console.error('[it2] FAILED:', e && e.message); process.exit(1); });
