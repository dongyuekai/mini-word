/**
 * 对影子副本 app.asar 做等长二进制 patch（不修改原始安装）：
 * 1) formatProject 中拒绝 tourist/空 appid 的条件 ||| 改为 &&&（逻辑永假）
 * 2) fetchAttr 调用与结果校验整体注释化，令 attr={appid} 直接生效
 * 仅用于本地自动化验证 touristappid 测试号项目。
 */
const fs = require('fs');

const ASAR = 'D:/devtools-shadow/resources/app.asar';

const PATCHES = [
  {
    name: 'tourist-reject-condition',
    old: 'if(!s||s===o.default.TOURIST_APPID||s===o.default.GAME_TOURIST_APPID)throw',
    make: () => 'if(!s&&s===o.default.TOURIST_APPID&&s===o.default.GAME_TOURIST_APPID)throw'
  },
  {
    name: 'fetchAttr-and-check',
    old: 'const e=await this.appIDService.fetchAttr(s,!0);if(!(null==e?void 0:e.appid))throw',
    make: (old) => {
      const prefix = 'const e={appid:s};/*';
      const suffix = '*/';
      if (prefix.length + suffix.length > old.length) throw new Error('prefix+suffix too long');
      return prefix + 'x'.repeat(old.length - prefix.length - suffix.length) + suffix;
    }
  }
];

const buf = fs.readFileSync(ASAR);

for (const p of PATCHES) {
  const OLD = Buffer.from(p.old, 'utf8');
  const NEW_STR = p.make(p.old);
  const NEW = Buffer.from(NEW_STR, 'utf8');
  if (OLD.length !== NEW.length) throw new Error(p.name + ' length mismatch ' + OLD.length + ' vs ' + NEW.length);
  let idx = -1, n = 0, first = -1;
  while ((idx = buf.indexOf(OLD, idx + 1)) !== -1) { n++; if (first < 0) first = idx; }
  console.log(p.name, 'occurrences:', n, 'len:', OLD.length);
  if (n !== 1) throw new Error(p.name + ' target not unique, abort');
  NEW.copy(buf, first);
  console.log(p.name, 'patched at byte', first);
}

fs.writeFileSync(ASAR, buf);
console.log('ALL PATCHED OK');
