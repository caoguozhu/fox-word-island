// 学习记录的测试，由 e2e.test.js 调用：旧存档、改词库、存档损坏、备份。
const fs = require('fs'), path = require('path');
const HOME = 'https://island.invalid/index.html', K = 'fox.pep.v1';
const card = (level = 2, wrong = false, due = '2026-01-01') => ({ wrong, level, due });
// 1.3.1 版存下来的样子（没有版本号、没有 topicId）
const old = extra => ({ topic: 3, voice: 'female', stars: 42, cards: { '3a_0_0': card(), '3a_0_1': card(0, true), '6b_0_5': card(3) },
  history: [{ name: '三年级上册 · Unit 1 · 第1组', day: '2026-01-01', ids: ['3a_0_0', '3a_0_1'], bad: ['3a_0_1'], unknown: ['3a_0_1'], right: 1, type: 'new', event: 'a'.repeat(32), clock: '10:00', report: '简报' }],
  games: 2, repeat: 2, auto: false, session: null, goal: 12, ...extra });

module.exports = async (browser, ok, ROOT, built) => {
  const html = fs.readFileSync(built, 'utf8');
  async function open(store, { page: body = html, fox = false, init } = {}) {
    const ctx = await browser.newContext({ acceptDownloads: true }), page = await ctx.newPage();
    page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
    await ctx.route('**/*', r => r.fulfill(r.request().url() === HOME ? { contentType: 'text/html', body } : { contentType: 'text/plain', body: '' }));
    await page.addInitScript(({ s, fox }) => {
      if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); }
      if (fox) { window.files = []; window.Fox = { playWord() {}, stopVoice() {}, saveFile(n, t) { files.push([n, t]); }, openFile() { files.push('open'); } }; }
    }, { s: store, fox });
    if (init) await page.addInitScript(init);
    await page.goto(HOME); return page;
  }
  const info = p => p.evaluate(() => ({ stars: db.stars, topic: db.topic, cards: Object.keys(db.cards).length, shown: cardIds().length, title: document.querySelector('#popup h2')?.innerText || '' }));
  const tour = async p => { for (const t of ['book', 'repeat', 'words', 'stats', 'home']) await p.evaluate(t => handle('nav', t), t); await p.evaluate(() => { if (db.history.length) handle('detail', 0); closePopup(); }); };
  const stored = (p, k) => p.evaluate(k => localStorage.getItem(k), k);

  // 编号
  const reg = fs.readFileSync(path.join(ROOT, 'web/data/word-ids.txt'), 'utf8').trim().split('\n').map(l => l.split('\t'));
  let p = await open({});
  const words = await p.evaluate(() => [...wordMap.values()].map(w => [w.id, w.en]));
  const map = new Map(reg);
  ok(map.size === reg.length && words.every(([id, en]) => map.get(id) === en), '每个词的编号都登记过，没有换给别的词');

  // 旧存档
  p = await open({ [K]: JSON.stringify(old()) });
  let i = await info(p); await tour(p);
  ok(i.stars === 42 && i.topic === 3 && i.cards === 3 && !i.title && !p.errs.length, '1.3.1 的存档直接能用，不弹提示');
  ok(await p.evaluate(() => db.voice === 'female' && db.repeat === 2 && db.auto === false && db.goal === 12 && db.daily === 10 && db.history[0].report === '简报'), '旧设置和测验记录都在');

  // 改词库：最前面插一个词、删掉 ear 这一行，再给三上第一单元换到最后
  const edited = html.replace('["name","名字","w0","3a_0_0"],', '["zebra","斑马","w0","3a_n1"],["name","名字","w0","3a_0_0"],').replace('["ear","耳朵","w2","3a_0_2"],', '');
  const before = JSON.parse(JSON.stringify(old())); before.cards['3a_0_2'] = card(); before.history[0].ids.push('3a_0_2'); before.topicId = '3a_0_8'; before.topic = 999;
  p = await open({ [K]: JSON.stringify(before) }, { page: edited });
  i = await info(p); await tour(p);
  ok(await p.evaluate(() => wordMap.has('3a_n1') && !wordMap.has('3a_0_2') && textOf('3a_0_1') === 'nice' && db.cards['3a_0_1'].wrong && !db.cards['3a_n1']), '插词、删词后，记录仍对应原来的词');
  ok(i.cards === 4 && i.shown === 3 && !p.errs.length, '删掉的词不显示、不报错，记录仍保留');
  ok(await p.evaluate(() => lessons[db.topic].words.some(w => w.id === '3a_0_8')), '当前课程跟着词走');
  p = await open({ [K]: JSON.stringify(old({ topic: 99999 })) });
  ok((await info(p)).stars === 42 && !p.errs.length, '课程序号失效时不再白屏');
  p = await open({ [K]: JSON.stringify({ topic: 0, stars: 3 }) }); await tour(p);
  ok((await info(p)).stars === 3 && !p.errs.length, '缺字段时不再白屏');
  const s = { type: 'new', pool: [], at: 0, all: ['3a_0_0', 'zz_1_1'], queue: ['3a_0_0', 'zz_1_1'], then: [], bad: [], phase: 'e2c', name: 'x' };
  p = await open({ [K]: JSON.stringify(old({ session: s })) });
  ok(await p.evaluate(() => db.session === null && db.stars === 42) && !p.errs.length, '没做完的一轮含失效的词时，只放弃这一轮');
  s.all = s.queue = ['3a_0_0', '3a_0_1'];
  p = await open({ [K]: JSON.stringify(old({ session: s })) });
  await p.click('.hello [data-act="resume"]');
  ok(await p.evaluate(() => session.phase === 'e2c' && session.queue.length === 2) && !p.errs.length, '没做完的一轮能接着做');

  const oldRound = { type: 'new', all: ['3a_0_0'], queue: ['3a_0_0'], phase: 'quiz', name: 'x', index: 0, unknown: [], bad: [], solved: [], choice: '' };
  p = await open({ [K]: JSON.stringify(old({ session: oldRound })) }); await tour(p);
  ok(await p.evaluate(() => db.session === null && cardIds().length === 3) && !p.errs.length, '1.x 版没做完的那一轮放弃，其余记录都在');

  // 1.x 的 7 档换成“已复习几次”，日期不变；存过一次后再打开不会重复换算
  const seven = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(l => ['3a_0_' + l, card(l, false, '2026-0' + (l + 1) + '-01')]));
  p = await open({ [K]: JSON.stringify(old({ cards: seven })) });
  const levels = () => p.evaluate(() => Object.values(db.cards).map(c => c.level + '@' + c.due.slice(5, 7)).join());
  const moved = '0@01,0@02,2@03,6@04,10@05,14@06,14@07';
  ok(await levels() === moved, '旧的复习进度接到新的 15 次计划上，不用重学');
  await p.evaluate(() => save()); await p.reload();
  ok(await levels() === moved, '换算只做一次');

  // 损坏
  const broken = JSON.stringify(old()).slice(0, -9);
  p = await open({ [K]: broken });
  i = await info(p);
  const badKey = await p.evaluate(k => Object.keys(localStorage).find(x => x.startsWith(k + '.bad.')), K);
  ok(i.title === '学习记录读取出错' && await stored(p, badKey) === broken, '存档损坏：弹提示，原文另存');
  await p.reload();
  ok(await stored(p, badKey) === broken && !(await info(p)).title, '再次打开原文还在，不重复提示');
  p = await open({ [K]: broken, [K + '.good']: JSON.stringify(old()) });
  ok((await info(p)).stars === 42, '有副本时自动用副本恢复');
  p = await open({ [K]: JSON.stringify(old()) }); await p.reload();
  ok(JSON.parse(await stored(p, K + '.good')).stars === 42, '正常打开时会留副本');
  p = await open({ [K]: JSON.stringify(old({ cards: { '3a_0_0': card(), '3a_0_1': 5 } })) });
  i = await info(p);
  ok(i.cards === 1 && i.stars === 42 && i.title, '只坏一条时，其余保留');
  p = await open({ [K]: broken }, { init: () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (sessionStorage.seeded === '1' && this === localStorage && sessionStorage.full) throw Error('full'); return set.call(this, k, v); }; sessionStorage.full = 1; } });
  await p.evaluate(() => { db.stars = 5; save(); });
  ok(await stored(p, K) === broken, '空间满、另存不了时，不覆盖损坏的原文');

  // 备份
  p = await open({ [K]: JSON.stringify(old()) });
  await p.click('[data-act="settings"]'); await p.click('[data-act="backup"]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
  const file = await dl.path(), text = fs.readFileSync(file, 'utf8');
  ok(/^单词书包-备份-.*\.json$/.test(dl.suggestedFilename()) && !/wx|token|relay/i.test(text), '电脑上导出备份，不含微信绑定');
  p = await open({});
  await p.evaluate(() => handle('backup'));
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act="import"]')]);
  await ch.setFiles(file); await p.waitForSelector('[data-act="importGo"]');
  ok((await info(p)).stars === 0, '选了文件、没确认前不改记录');
  await p.click('[data-act="importGo"]'); await p.reload();
  ok(await p.evaluate(a => JSON.stringify([Object.fromEntries(Object.entries(db.cards).map(([k, c]) => [k, { ...c, level: { 2: 2, 0: 0, 6: 3 }[c.level] }])), db.history, db.stars, db.games, db.topic, db.goal]) === a, JSON.stringify([old().cards, old().history, 42, 2, 3, 12])), '导入 1.x 的记录后，词、日期、测验记录都一样');
  await p.evaluate(() => { handle('backup'); }); await p.click('[data-act="undoImport"]');
  ok((await info(p)).stars === 0, '能撤销导入');
  for (const t of ['', 'abc', '{}', '[]', '{"app":"fox-word-island","format":1}', '{"app":"fox-word-island","format":9,"data":{"stars":1}}']) {
    await p.evaluate(t => foxImport(t), t);
    if ((await info(p)).title !== '不能导入') throw Error('没拒绝：' + t);
  }
  ok((await info(p)).stars === 0 && !p.errs.length, '不对的文件会拒绝，记录不变');
  const evil = '<img src=x onerror=window.hacked=1>', bad = old({ goal: evil, stars: evil }); bad.history[0].name = bad.history[0].report = evil; bad.cards[evil] = card(); bad.cards['3a_0_0'].due = evil;
  await p.evaluate(t => foxImport(t), JSON.stringify({ app: 'fox-word-island', format: 1, exported: evil, data: bad }));
  await p.click('[data-act="importGo"]'); await tour(p); await p.evaluate(() => { handle('detail', 0); parentPanel(); }); await p.waitForTimeout(100);
  ok(!await p.evaluate(() => window.hacked) && !p.errs.length, '备份文件里夹带的代码不会运行');

  p = await open({ [K]: JSON.stringify(old()) }, { fox: true });
  await p.evaluate(() => { handle('export'); handle('import'); });
  const files = await p.evaluate(() => files);
  await p.evaluate(t => { db.stars = 1; foxImport(t); }, files[0][1]); await p.click('[data-act="importGo"]');
  ok(files[1] === 'open' && (await info(p)).stars === 42, '安卓里导出、导入交给手机');
  for (const c of browser.contexts()) await c.close();
};
