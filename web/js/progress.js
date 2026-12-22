'use strict';
// Use completed scored quizzes only; a word is counted once per local calendar day.
function progress(){
 const dates=Array.from({length:7},(_,i)=>day(i-6));
 const days=new Map(dates.map(d=>[d,new Set()]));
 const first=new Map(),past=new Set(),today=dates[6];
 let rounds=0,correct=0;
 for(let i=db.history.length-1;i>=0;i--){
  const r=db.history[i];
  if(r.day===today)rounds++;
  for(const id of r.ids){
   days.get(r.day)?.add(id);
   if(r.day<today)past.add(id);
   if(r.day===today&&!first.has(id)){
    const ok=!r.bad.includes(id);first.set(id,ok);if(ok)correct++
   }
  }
 }
 const total=first.size,repeat=[...first.keys()].filter(id=>past.has(id)).length;
 const values=[...days.values()].map(set=>set.size);
 return {today,rounds,values,total,correct,repeat,newCount:total-repeat,goal:db.goal||8,
  rate:total?Math.round(correct*100/total)+'%':'—',due:due().length,wrong:errors().length,
  days:values.filter(Boolean).length,dates}
}
const compactDate=()=>{const d=new Date();return (d.getMonth()+1)+'月'+d.getDate()+'日 · 周'+'日一二三四五六'[d.getDay()]};
function ring(x){
 const pc=Math.min(1,x.total/x.goal);
 return `<div class="goalRing"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="51" stroke="#ffffffbc"/><circle cx="60" cy="60" r="51" pathLength="100" stroke-dasharray="${pc*100} 100" stroke-linecap="round" stroke="#098c72" transform="rotate(-90 60 60)"/></svg><div><b>${x.total}</b><small>目标 ${x.goal} 词</small></div></div>`
}
function weekView(x){
 const peak=Math.max(1,...x.values),weekday=new Date().getDay();
 return '<div class="weekplot">'+x.values.map((v,i)=>`<div class="${i===6?'todayBar':''}" title="${x.dates[i]} · ${v} 词"><b>${v}</b><div style="height:${v?8+54*v/peak:4}px"></div><small>${i===6?'今天':'周'+'日一二三四五六'[(weekday+i+1)%7]}</small></div>`).join('')+'</div>'
}
function dashboard(){
 const x=progress(),i=db.topic,l=lessons[i],s=db.session,b=books[l.bi],u=b.units[l.ui],n=l.words.length;
 const bookWords=b.units.flatMap(unit=>unit.words),tested=bookWords.filter(w=>db.cards[w.id]).length;
 const goNext=score(i)===n?lessons.findIndex((other,j)=>j>i&&other.bi===b.bi&&score(j)<other.words.length):-1;
 const banner=svg(210,234,g(91,92,.67,fox));
 const pace=x.total>=x.goal?'今日目标已完成！':!x.total?'今天学 '+x.goal+' 个词吧':'还差 '+(x.goal-x.total)+' 个词达标';
 const resume=s?'继续学习':goNext>=0?'学习下一组':score(i)===n?'再练本组':'开始学习';
 return `<div class="dash">
 <div class="dashTop"><h2>今日进度 <small>${compactDate()}</small></h2><div>${btn('target',icon('flag',18)+'设目标','target')}${btn('parents',icon('family',21)+'家长简报<span class="wxstate" id="wxstate">'+wxStatus()+'</span>','parentBtn')}</div></div>
 <div class="dashRow">
 <section class="todayCard">${ring(x)}<div class="todayCopy"><h3>${pace}</h3>
 <div class="dayNumbers"><div><b>${x.newCount}</b>新学</div><div><b>${x.repeat}</b>复习</div><div><b>${x.rate}</b>首答正确率</div></div>
 </div><div class="littleFox">${banner}</div></section>
 <section class="weekCard paper"><div class="between"><b>近 7 天学习量</b><small>已学习 ${x.days} 天</small></div>${weekView(x)}</section></div>
 <div class="dashRow">
 <section class="courseCard paper"><div class="between"><b class="cap">${icon('book')} ${b.name} · ${u.num}</b>${btn('nav:book','切换课本'+icon('next',16),'switchBook')}</div>
 <h3>${u.title||u.num}</h3>
 <div class="between"><small>第 ${l.group} / ${u.groups.length} 组 · 本组答对 ${score(i)}/${n}</small><small>本单元答对 ${counts(u.words)}/${u.words.length}</small></div>
 ${meter(counts(u.words),u.words.length)}
 <div class="between courseActions">${primary(s?'resume':goNext>=0?'nextLesson:'+goNext:'begin',resume,'play')}${btn('unit:'+l.ui,'本单元词表','switchBook')}<small>本册已测 ${tested}/${b.total}</small></div></section>
 <section class="reviewCard paper"><div class="between"><b class="cap">${icon('repeat')} 今日复习</b>${btn('nav:repeat','详情'+icon('next',16),'switchBook')}</div>
 <h3>${x.due} <span>词待复习</span></h3>
 <small>${x.due?'含 '+x.wrong+' 个错词，先练还不熟的。':db.history.length?'今天没有待办，可以安心休息。':'完成测验后，小狐会安排复习。'}</small>
 ${x.due?btn(s?'resume':x.wrong?'wrong':'review',s?'继续未完成的测验':x.wrong?'先练错词':'开始复习','soft'):btn('nav:stats','查看成长记录'+icon('next',17),'soft')}</section>
 </div>
 <div class="between gameTitle"><b class="cap">${icon('game',25)} 本组练习</b><small>自由练习不计入测验</small></div>
 <div class="practice">${Object.entries(gameInfo).map(([k,[title,sub,art]])=>btn('game:'+k,'<span>'+art+'</span>'+title+icon('next',19),k)).join('')}</div>
 </div>`
}
function targetPanel(){
 modal('每日目标','<p>每天想测多少个词？</p><div class="actions">'+[4,8,12,16,24,32].map(n=>btn('goal:'+n,n+' 词',n===(db.goal||8)?'primary':'soft')).join('')+'</div><p>新学和复习都算。同一教材词条一天只计一次，重练不会刷高进度，首答正确率只看当天第一次作答。</p>')
}
function recap(h){
 const x=progress();
 const label=h.name+(h.type==='new'?' · 单元测验':'');
 const pct=Math.round(h.right*100/h.ids.length);
 const tip=h.bad.length?'建议：先口头回忆，再练本轮的 '+h.bad.length+' 个错词。':x.due?'建议：趁热打铁，先复习到期的词。':'建议：今天没有待复习词，下次按计划复习。';
 return [h.day+' '+h.clock,label,'本轮：答对 '+h.right+'/'+h.ids.length+'（'+pct+'%），错 '+h.bad.length+' 词',
  '今日：新学 '+x.newCount+'，复习 '+x.repeat+'，共 '+x.total+'/'+x.goal+' 词',
  '今日首答正确率 '+x.rate+' · 还需复习 '+x.due+' 词',tip].join('\n')
}
function parentPanel(){
 const x=progress(),last=db.history[0];
 const preview=last?.report|| (last?last.day+'　'+last.name+'\n本轮答对 '+last.right+'/'+last.ids.length+'，错 '+last.bad.length+' 词。':'还没有测验记录。完成第一组正式测验后，这里会自动生成简报。');
 modal('家长简报',`<div class="familyView"><div class="between"><b>今天交卷 ${x.rounds} 次</b><small>已测 ${x.total} / ${x.goal} 词</small></div>
 <div class="recap"><b>最近一次测验</b><pre>${preview}</pre></div>
 <div class="between"><b>微信自动反馈</b><small id="wxdetail">${wxStatus()}</small></div>
 <p>完成单元测验、到期复习或错词复测后，各发一条。自由游戏不发消息。</p>
 ${familyControls()}</div>`)
}
paths.family='M2 5h20v13H10l-5 4v-4H2z M6 10h.1M12 10h.1M18 10h.1';

