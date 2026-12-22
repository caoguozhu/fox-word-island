// 自动测试：node tests/e2e.test.js（需要 Playwright）
// 拆开的网页（电脑双击用）和拼好的单文件（安卓包用）各走一遍完整流程。
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..'), HOME = 'https://island.invalid/index.html';
let passed = 0;
const ok = (cond, name) => { assert(cond, '没通过：' + name); passed++; console.log('  ✓ ' + name); };

// 按当前阶段替用户点一下
const step = () => {
  const s = session; if (!s) return 'end';
  const q = a => document.querySelector('[data-act="' + a + '"]'), id = s.queue[s.index];
  if (s.phase === 'screen') q(s.index % 2 ? 'yes' : 'no').click();
  else if (s.phase === 'learn') q('advance').click();
  else if (s.phase === 'match') {
    const l = s.left.find(x => !s.solved.includes(x));
    if (l && !lock) { q('pair:left:' + l).click(); q('pair:right:' + l).click(); }
  } else if (s.phase === 'spell') {
    if (!lock) q('letter:' + opts.findIndex((c, i) => c === spelling(id)[letters.length] && !letters.includes(i))).click();
    else q('advance').click();
  } else {
    if (!chosen) q('answer:' + (s.index ? id : opts.find(x => x !== id))).click(); // 第一题故意答错
    q('advance').click();
  }
  return s.phase;
};
async function play(page) {
  for (let i = 0; i < 400; i++) { if (await page.evaluate(step) === 'end') return true; await page.waitForTimeout(5); if (i % 4 === 0) await page.waitForTimeout(40); }
  return false;
}

(async () => {
  const browser = await chromium.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' }, args: ['--autoplay-policy=no-user-gesture-required'] });
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fox-')), 'index.html');
  execFileSync('python3', [path.join(ROOT, 'tools/build_html.py'), tmp]);
  ok(!/inset:/.test(fs.readFileSync(path.join(ROOT, 'web/css/app.css'), 'utf8')), '样式没用旧手机不认的 inset');
  for (const app of [false, true]) {
    console.log(app ? '安卓包用的单文件' : '电脑双击打开的网页');
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(e.message));
    if (app) {
      await ctx.route('**/*', r => r.fulfill(r.request().url() === HOME
        ? { contentType: 'text/html', body: fs.readFileSync(tmp) } : { contentType: 'text/plain', body: '' }));
      await page.addInitScript(() => { window.calls = []; window.Fox = {
        playWord(k, t) { calls.push(k); setTimeout(() => { window.foxVoiceEvent?.(t, 'start'); window.foxVoiceEvent?.(t, 'end'); }, 5); },
        stopVoice() {}, printSheet() { calls.push('print'); } }; });
    }
    await page.goto(app ? HOME : pathToFileURL(path.join(ROOT, 'web/index.html')).href);
    ok(await page.locator('.dash').count() === 1, '首页打开');
    if (!app) {
      const sounds = await page.evaluate(() => [...wordMap.values()].map(w => w.sound));
      ok(sounds.length > 0 && sounds.every(s => ['', 'male'].every(m => fs.existsSync(path.join(ROOT, 'web/voice', m + s + '.mp3')))), sounds.length + ' 个词条都有男女声录音');
      await page.evaluate(() => { window.states = []; const old = audioState; audioState = m => { states.push(m); old(m); }; say(lessons[0].words[0].id, 1); });
      ok(await page.waitForFunction(() => states.some(s => s.startsWith('试听结束')), null, { timeout: 8000 }).then(() => true, () => false), '录音真的放完');
    }
    await page.click('[data-act="begin"]');
    ok(await play(page), '一轮学习走完');
    const saved = await page.evaluate(() => { const d = JSON.parse(localStorage['fox.pep.v1']); return [Object.keys(d.cards).length, d.history.length, d.history[0].bad.length, d.stars]; });
    ok(saved.join() === '8,1,1,7', '学了 8 个词、错 1 个、得 7 颗星，已保存');
    await page.reload();
    ok(await page.evaluate(() => db.stars === 7 && due().length === 1), '重新打开记录还在，错词今天要复习');
    for (const g of ['match', 'listen', 'spell']) {
      await page.evaluate(k => document.querySelector('[data-act="game:' + k + '"]').click(), g);
      ok(await play(page), '小游戏 ' + g + ' 走完');
      await page.click('[data-act="nav:home"]');
    }
    for (const t of ['book', 'repeat', 'stats']) { await page.click('nav [data-act="nav:' + t + '"]'); }
    await page.click('[data-act="print:all"]');
    ok(await page.locator('#paper > div').count() === 8, '打印练习单有 8 个词');
    if (app) {
      await page.click('[data-act="send"]');
      ok(await page.evaluate(() => calls.includes('print') && calls.some(c => /^malew\d+$/.test(c))), '发音和打印交给安卓');
      ok(await page.evaluate(() => foxBack() && foxBack() && !foxBack()), '返回键：关弹窗、回首页、退出');
    }
    ok(errs.length === 0, '全程没有报错 ' + errs.join());
    await ctx.close();
  }
  await require('./storage.test.js')(browser, ok, ROOT, tmp);
  await browser.close();
  console.log('全部通过：' + passed + ' 项');
})().catch(e => { console.error(e.message || e); process.exit(1); });
