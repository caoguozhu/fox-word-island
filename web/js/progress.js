'use strict';
// 家长简报用的统计：同一个词一天只算一次，看当天第一次记没记住。
function progress(){
 const first=new Map(),fresh=learnedToday(),today=day();let rounds=0,correct=0;
 for(let i=db.history.length-1;i>=0;i--){
  const r=db.history[i];
  if(r.day!==today)continue;
  rounds++;
  for(const id of r.ids)if(!first.has(id)){const ok=!r.bad.includes(id);first.set(id,ok);if(ok)correct++}
 }
 const total=first.size;
 return {rounds,total,newCount:fresh,repeat:total-fresh,rate:total?Math.round(correct*100/total)+'%':'—',due:due().length}
}
function recap(h){
 const x=progress(),pct=Math.round(h.right*100/h.ids.length);
 const tip=h.bad.length?'建议：先口头考一考没记住的 '+h.bad.length+' 个词。':x.due?'建议：把今天到期的旧词复习完。':'建议：今天的都完成了，明天按计划复习。';
 return [h.day+' '+h.clock,h.name+(h.type==='new'?' · 学新词':''),'本轮：'+h.ids.length+' 个词，一次记住 '+h.right+' 个（'+pct+'%）',
  '今日：新学 '+x.newCount+' 个，复习 '+x.repeat+' 个','今日一次记住 '+x.rate+' · 还要复习 '+x.due+' 个',tip].join('\n')
}
function parentPanel(){
 const x=progress(),last=db.history[0];
 const preview=last?.report||(last?last.day+'　'+last.name+'\n本轮 '+last.ids.length+' 个词，一次记住 '+last.right+' 个。':'还没有记录。学完第一组单词后，这里会自动生成简报。');
 modal('家长简报',`<div class="familyView"><div class="between"><b>今天学了 ${x.rounds} 轮，${x.total} 个词</b></div>
 <div class="recap"><b>最近一次</b><pre>${preview}</pre></div>
 <div class="between"><b>微信自动反馈</b><small id="wxdetail">${wxStatus()}</small></div>
 <p>每学完一组新词、每复习完一轮，各发一条。单独练习不发。</p>
 ${familyControls()}</div>`)
}
