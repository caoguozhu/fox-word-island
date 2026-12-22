// 自动测试：node tests/e2e.test.js（需要 Playwright）
// 拆开的网页（电脑双击用）和拼好的单文件（安卓包用）各走一遍完整流程。
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..'), HOME = 'https://island.invalid/index.html';
let passed = 0;
const ok = (cond, name) => { assert(cond, '没通过：' + name); passed++; console.log('  ✓ ' + name); };

// 按当前阶段替用户点一下。wrong 里的词第一次检测故意说没记住。
const step = () => {
  const s = session; if (!s) return 'end';
  const q = a => document.querySelector('[data-act="' + a + '"]');
  if (s.phase === 'sift') q(s.at === 1 ? 'known' : 'unknown').click(); // 第二个词认识，其余不认识
  else if (s.phase === 'train') {
    const w = s.all[0], cn = () => document.querySelector('.word .cn').innerText;
    q('peek:' + w).click(); if (cn() !== word(w).cn) return '看不到中文';
    q('peek:' + w).click(); if (cn()) return '中文没藏起来';
    q('test').click();
  } else if (!s.shown) q('show').click();
  else q(s.phase === 'e2c' && s.queue[0] === s.all[0] && !s.bad.length ? 'forgot' : 'got').click();
  return s.phase;
};
async function play(page) {
  const seen = [];
  for (let i = 0; i < 400; i++) { const p = await page.evaluate(step); if (p === 'end') return seen.join(); if (seen[seen.length - 1] !== p) seen.push(p); }
  return '没走完 ' + seen.join();
}

(async () => {
  const opts = { env: { ...process.env, LC_ALL: 'C.UTF-8' }, args: ['--autoplay-policy=no-user-gesture-required'] };
  const browser = await chromium.launch(opts);
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fox-')), 'index.html');
  execFileSync('python3', [path.join(ROOT, 'tools/build_html.py'), tmp]);
  ok(!/inset:/.test(fs.readFileSync(path.join(ROOT, 'web/css/app.css'), 'utf8')), '样式没用旧手机不认的 inset');
  ok(!/art\/[\w-]+\.(webp|woff2|png)/.test(fs.readFileSync(tmp, 'utf8')), '图片和字体都写进了单文件');
  const all = ok; // 三部分同时跑，名字前面标明是哪一部分
  const flow = async app => {
    const ok = (cond, name) => all(cond, (app ? '安卓单文件：' : '电脑网页：') + name);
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
    ok(await page.locator('.home').count() === 1, '首页打开');
    if (!app) {
      const sounds = await page.evaluate(() => [...wordMap.values()].map(w => w.sound));
      ok(sounds.length > 0 && sounds.every(s => ['', 'male'].every(m => fs.existsSync(path.join(ROOT, 'web/voice', m + s + '.mp3')))), sounds.length + ' 个词条都有男女声录音');
      await page.evaluate(() => { window.states = []; const old = audioState; audioState = m => { states.push(m); old(m); }; say(lessons[0].words[0].id, 1); });
      ok(await page.waitForFunction(() => states.some(s => s.startsWith('试听结束')), null, { timeout: 8000 }).then(() => true, () => false), '录音真的放完');
    }
    await page.click('[data-act="begin"]');
    ok(await play(page) === 'sift,train,e2c,c2e', '学新词：筛词、训练、英译汉、汉译英走完');
    let d = await page.evaluate(() => { const d = JSON.parse(localStorage['fox.pep.v1']), c = Object.values(d.cards); return [c.length, c.filter(x => x.level === 15).length, c.filter(x => x.level === 0 && x.due === day(1)).length, c.filter(x => x.wrong).length, d.history.length, d.history[0].right]; });
    ok(d.join() === '6,1,5,1,1,4', '认识 1 个、学会 5 个、1 个进生词本，明天开始复习，已保存');
    const want = [1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15, 18, 21, 24, 27];
    ok(await page.evaluate(w => [...document.querySelectorAll('.dates b')].map(x => x.innerText).join() === w.map(n => shortDay(day(n))).join(), want), '结束页排出 15 次复习：第 ' + want.join('、') + ' 天');
    await page.reload();
    ok(await page.evaluate(() => cardIds().length === 6 && due().length === 0), '重新打开记录还在');

    // 复习：把日期改到今天，走一轮
    await page.evaluate(() => { for (const id of cardIds()) if (!isMastered(id)) Object.assign(db.cards[id], { due: day(), level: 1 + cardIds().indexOf(id) % 2 }); save(); navigate('repeat'); });
    await page.click('[data-act="review"]');
    await page.click('[data-act="show"]'); await page.click('[data-act="got"]');
    await page.reload();
    await page.evaluate(() => handle('resume'));
    ok(await page.evaluate(() => session.type === 'review' && session.queue.length + session.then.length === 4), '复习到一半关掉，回来接着做');
    ok(/^(e2c,)?c2e$|^e2c$/.test(await play(page)), '复习走完，两个方向都有');
    d = await page.evaluate(() => db.history[0].ids.every(id => { const c = db.cards[id], bad = db.history[0].bad.includes(id); return bad ? c.wrong && c.due === day(1) : !c.wrong && c.due === day(1) && c.level >= 2; }) && due().length === 0);
    ok(d, '记住的排到下一次，没记住的次数不加、明天再来');
    ok(await page.evaluate(() => { const c = { wrong: false, level: 14, due: day() }, id = 'x'; db.cards[id] = c; plan(id, false, 'review'); const done = db.cards[id].level === 15 && db.cards[id].due === '9999-12-31'; db.cards[id] = { wrong: false, level: 7, due: day() }; plan(id, false, 'review'); const gap = db.cards[id].due === day(2); delete db.cards[id]; return done && gap; }), '第 8 次后隔 2 天，满 15 次不再复习');

    // 单独练习不动复习日期
    const before = await page.evaluate(() => { navigate('home'); return JSON.stringify(cardIds().map(id => [db.cards[id].level, db.cards[id].due])); });
    for (const g of ['e2c', 'c2e']) { await page.click('[data-act="free:' + g + '"]'); ok(await play(page) === g, '单独练' + (g === 'e2c' ? '英译汉' : '汉译英') + '走完'); await page.click('.deal [data-act="nav:home"]'); }
    ok(await page.evaluate(() => JSON.stringify(cardIds().map(id => [db.cards[id].level, db.cards[id].due]))) === before, '单独练习不改复习日期');

    // 每天新词上限、整个单元都认识
    await page.evaluate(() => { db.daily = 5; navigate('home'); }); await page.click('[data-act="begin"]');
    ok(await page.locator('[data-act="beginMore"]').count() === 1, '到了每天新词数会提醒，仍可再学');
    await page.click('[data-act="beginMore"]');
    await page.evaluate(() => { while (session) document.querySelector('[data-act="known"]').click(); });
    ok((await page.innerText('.cheer')).includes('这个单元都会了') && await page.locator('.deal [data-act^="topic:"]').count() === 1, '全都认识时去下一单元');
    await page.click('.deal [data-act="nav:home"]');

    // 每个词都排得下（横屏、竖屏）
    for (const [width, height] of [[1280, 800], [800, 1280], [390, 844]]) {
      await page.setViewportSize({ width, height });
      const over = await page.evaluate(async () => {
        await document.fonts.ready; const bad = [];
        for (const w of wordMap.values()) {
          session = { type: 'free', name: 'x', phase: 'e2c', pool: [], at: 0, all: [w.id], queue: [w.id], then: [], bad: [], shown: true };
          $('root').innerHTML = stage();
          for (const s of document.querySelectorAll('.paper>section')) { const b = s.getBoundingClientRect(), c = s.firstElementChild.getBoundingClientRect(); if (c.height > b.height + 1 || c.width > b.width + 1) bad.push(w.en); }
          session.phase = 'train'; peek = w.id; session.all = Array(5).fill(w.id); $('root').innerHTML = stage();
          for (const x of document.querySelector('.word').querySelectorAll('button')) if (x.scrollWidth > x.clientWidth + 1 || (x.firstElementChild && !x.matches('.round') ? x.firstElementChild.getBoundingClientRect().height : x.scrollHeight) > x.clientHeight + 1) bad.push('训练 ' + w.en);
          const g = document.querySelector('.word .en b'), r = document.createRange(); // 单词不能从中间断开
          for (const m of w.en.matchAll(/[A-Za-z']+/g)) { r.setStart(g.firstChild, m.index); r.setEnd(g.firstChild, m.index + m[0].length); if (new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1) bad.push('断开 ' + w.en); }
        }
        session = null; peek = ''; render(); return bad;
      });
      ok(over.length === 0, width + '×' + height + ' 下所有词都放得下 ' + over.slice(0, 8).join('；'));
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const t of ['book', 'words', 'home']) { await page.click('nav [data-act="nav:' + t + '"]'); }
    await page.click('[data-act="settings"]'); await page.click('[data-act="daily:15"]');
    ok(await page.evaluate(() => JSON.parse(localStorage['fox.pep.v1']).daily === 15), '每天新词数能改');
    await page.click('.modal [data-act="nav:stats"]'); ok(await page.locator('.record').count() === 2, '学习记录有 2 条');
    await page.click('nav [data-act="nav:words"]'); await page.click('[data-act="print:all"]');
    ok(await page.locator('#paper > div').count() === await page.evaluate(() => cardIds().length), '打印练习单的词数对');
    ok(!/狐/.test(await page.evaluate(() => { let t = document.title; for (const p of ['home', 'book', 'repeat', 'words', 'stats']) { navigate(p); t += document.body.innerText; } for (const f of [settings, parentPanel, backupPanel, bindPanel]) { f(); t += $('popup').innerText; } handle('nav', 'words'); handle('print', 'all'); return t; })), '界面上没有“狐”字');
    if (app) {
      await page.click('[data-act="send"]');
      ok(await page.evaluate(() => calls.includes('print') && calls.some(c => /^malew\d+$/.test(c))), '发音和打印交给安卓');
      ok(await page.evaluate(() => foxBack() && foxBack() && !foxBack()), '返回键：关弹窗、回首页、退出');
    }
    ok(errs.length === 0, '全程没有报错 ' + errs.join());
    await ctx.close();
  };
  await Promise.all([flow(false), flow(true), chromium.launch(opts).then(b => require('./storage.test.js')(b, (c, n) => ok(c, '学习记录：' + n), ROOT, tmp).then(() => b.close()))]);
  await browser.close();
  console.log('全部通过：' + passed + ' 项');
})().catch(e => { console.error(e.message || e); process.exit(1); });
