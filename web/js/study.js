'use strict';
// 学习流程：筛词 → 训练 → 英译汉 → 汉译英；复习和单独练习只走后两步。
const STEPS=[['sift','筛词'],['train','训练'],['e2c','英译汉'],['c2e','汉译英']],ROUND=20;

// ---- 画单词 ----
const wide=ch=>/[mwMW]/.test(ch)?.84:/[iljtfr' .,()-]/.test(ch)?.42:/[A-Z]/.test(ch)?.68:.57;
/** 写在四线三格里；w 是格子宽度（按 1280 宽的画面算） */
function lines(en,w,cls=''){
 const h=w===206?118:248,x=(h-14)/3.1,size=Math.min(x/.508,(w-16)/[...en].reduce((n,ch)=>n+wide(ch),0));
 return `<svg class="fourline ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${[0,1,2,3].map(i=>`<path d="M0 ${6+i*x}H${w}" class="${i===2?'base':''}"/>`).join('')}<text x="${w/2}" y="${6+2*x}" text-anchor="middle" font-size="${size}">${en}</text></svg>`
}
function english(id){
 const en=word(id).en,long=[...en].reduce((n,ch)=>n+wide(ch),0)>8.5;
 return `<div class="english">${long?'':lines(en,440)}<h1 class="${long?'longEn':'sr'}">${en}</h1>${round('say:'+id,'sound','朗读')}</div>`
}
/** 训练页一行里的最大字号：单词不从中间断开，折行后也不超出这一行的高度 */
function fit(en,max,w,h){
 const parts=en.split(' ').map(x=>[...x].reduce((n,ch)=>n+wide(ch),0));
 for(let size=max;size>16;size-=2){
  let rows=1,x=0;
  for(const p of parts){if(x&&(x+.3+p)*size>w){rows++;x=p}else x+=(x?.3:0)+p}
  if(Math.max(...parts)*size<=w&&rows*size*1.12<=h)return size
 }
 return 16
}
const rowWord=en=>`<b style="--s:${fit(en,42,366,84)};--p:${fit(en,34,158,134)}">${en}</b>`; // --s 横屏，--p 竖屏
const cell=(ch,s='')=>`<span class="cell"${s?` style="--c:calc(${s}*var(--u))"`:''}>${ch}</span>`;
/** 短的中文写在田字格里，长的直接排成大字 */
function chinese(id){
 const cn=word(id).cn,parts=cn.split('；'),longest=Math.max(...parts.map(p=>p.length));
 if(parts.length>2||longest>5||!/^[\u4e00-\u9fff；]+$/.test(cn))return `<div class="longCn" style="font-size:calc(${cn.length>16?34:cn.length>8?44:56}*var(--u))">${cn}</div>`;
 const size=Math.min(parts.length>1?112:168,Math.floor(440/longest));
 return '<div class="chinese" aria-label="'+cn+'">'+parts.map(p=>'<div>'+[...p].map(ch=>cell(ch,size)).join('')+'</div>').join('')+'</div>'
}
const spread=(left,right,cls='')=>`<div class="book ${cls}"><div class="paper"><section>${left}</section><section>${right}</section></div></div>`;
const tell=(a,b='')=>`<div class="tell"><b>${a}</b>${b?'<p>'+b+'</p>':''}</div>`;
const desk=(theme,top,book,actions)=>`<div class="desk ${theme}"><div class="bar">${round('exit','back','返回首页')}${top}</div>${book}${pic('pen','pen')}<div class="deal">${actions}</div></div>`;

// ---- 开始一轮 ----
function start(type,name,o){
 result=null;peek='';
 session={type,name,phase:'e2c',pool:[],at:0,all:[],queue:[],then:[],bad:[],shown:false,...o};
 if(session.phase==='e2c'&&!session.queue.length){session.phase='c2e';session.queue=session.then;session.then=[]}
 openStage()
}
function startNew(){
 const u=unitOf(db.topic),pool=newWords(u),l=lessons[db.topic];
 if(!pool.length)return navigate('home');
 start('new',books[l.bi].name+' · '+u.num,{phase:'sift',pool})
}
/** 复习：第 1、3、5… 次考英译汉，第 2、4、6… 次考汉译英，两个方向轮着来 */
function startReview(list){
 const a=shuffle(list.slice(0,ROUND)),odd=id=>db.cards[id].level%2;
 start('review','复习',{all:a,queue:a.filter(id=>!odd(id)),then:a.filter(odd)})
}
function startFree(dir,list){
 const done=unitOf(db.topic).words.map(w=>w.id).filter(id=>db.cards[id]&&!isMastered(id));
 const a=shuffle(list||(done.length?done:unitOf(db.topic).words.map(w=>w.id))).slice(0,ROUND);
 start('free',dir==='e2c'?'英译汉':'汉译英',{all:a,phase:dir,queue:a})
}
function checkpoint(){if(session&&session.type!=='free'){db.session={...session,shown:false};save()}}
/** 到了新的一步或新的一个词 */
function openStage(){
 stopVoice();checkpoint();render();window.scrollTo(0,0);
 if(!session||!db.auto)return;
 if(session.phase==='sift')say(session.pool[session.at]);
 else if(session.phase==='e2c')say(session.queue[0])
}

// ---- 每一步的画面 ----
function stage(){
 const s=session,p=s.phase,n=s.all.length,id=p==='sift'?s.pool[s.at]:s.queue[0];
 const left=s.queue.length+s.then.length,total=n;
 const note=p==='sift'?'生词 '+n+' / '+GROUP:p==='train'?n+' 个生词':'记住 '+(s.type==='new'?n-s.queue.length:total-left)+' / '+total;
 const top=(s.type==='new'?'<div class="steps">'+STEPS.map(([k,t],i)=>`<span class="${k===p?'now':STEPS.findIndex(x=>x[0]===p)>i?'past':''}">${t}</span>`).join('')+'</div>'
  :`<b class="what">${s.type==='review'?'复习 '+(p==='e2c'?'英译汉':'汉译英'):s.name}</b><div class="meter"><i style="width:${100*(total-left)/total}%"></i></div>`)+'<span class="note">'+note+'</span>';
 if(p==='sift')return desk('green',top,spread(english(id),tell('认识这个词吗？','看一眼就知道意思，才算认识')),(s.at?btn('unsift',icon('undo',22)+'退回','ghost'):'')+btn('unknown','不认识','no')+btn('known','认识','yes'));
 if(p==='train')return desk('green',top,'<div class="book train"><div class="paper">'+s.all.map(w=>`<div class="word ${peek===w?'open':''}">${btn('peek:'+w,rowWord(word(w).en),'en')}${round('say:'+w,'sound','朗读 '+word(w).en)}${btn('peek:'+w,peek===w?word(w).cn:'','cn',peek===w?'':'看中文')}</div>`).join('')+'</div></div>',
  '<p>点单词看中文，再点一下藏起来</p>'+btn('test','记好了，去检测','yes'));
 const e2c=p==='e2c',ask=e2c?tell('大声说出中文意思'):tell('大声说出英文','再拼一遍');
 return desk(e2c?'blue':'yellow',top,spread(e2c?english(id):chinese(id),s.shown?(e2c?chinese(id):english(id)):ask),
  s.shown?btn('forgot','没记住','no')+btn('got','记住了','yes'):btn('show','看答案','yes'))
}

// ---- 点按钮 ----
function studyAction(a,v){
 const s=session;
 if(a==='begin'){
  if(learnedToday()>=db.daily)return modal('今天的新词学够了','<p>今天已经学了 '+learnedToday()+' 个新词。学得太多，后面每天要复习的词会堆起来。</p><div class="actions">'+btn('beginMore','再学一组','soft')+(due().length?primary('review','去复习'):primary('close','好的'))+'</div>');
  return startNew()
 }
 if(a==='beginMore'){closePopup();return startNew()}
 if(a==='review'){closePopup();const list=due();return list.length?startReview(list):navigate('repeat')}
 if(a==='wrong')return startFree('e2c',errors());
 if(a==='free')return startFree(v);
 if(a==='again')return startFree(result.last,result.bad.length?result.bad:result.all);
 if(a==='group'){group=+v;return render()}
 if(!s)return;
 if(s.phase==='sift'){
  const id=s.pool[s.at];
  if(a==='unsift'&&s.at){
   const back=s.pool[--s.at];
   if(s.all.includes(back))s.all=s.all.filter(x=>x!==back);else delete db.cards[back];
   return openStage()
  }
  if(a!=='known'&&a!=='unknown')return;
  if(a==='known')db.cards[id]={wrong:false,level:REVIEWS.length,due:FOREVER};else s.all=[...s.all,id];
  s.at++;
  if(s.all.length<GROUP&&s.at<s.pool.length)return openStage();
  if(!s.all.length){db.session=null;result={type:'new',all:[],bad:[]};session=null;save();stopVoice();return render()}
  s.at=0;s.pool=[];s.phase='train';peek='';return openStage()
 }
 if(s.phase==='train'){
  if(a==='peek'){peek=peek===v?'':v;render();if(peek)say(v);return}
  if(a==='test'){s.phase='e2c';s.queue=shuffle(s.all);s.then=shuffle(s.all);return openStage()}
  return
 }
 const id=s.queue[0];
 if(a==='show'&&!s.shown){s.shown=true;render();if(s.phase==='c2e'&&db.auto)say(id,1);return}
 if((a==='got'||a==='forgot')&&s.shown){
  s.shown=false;s.queue=s.queue.slice(1);
  if(a==='forgot'){s.queue.push(id);if(!s.bad.includes(id))s.bad.push(id)}
  if(s.queue.length)return openStage();
  if(s.then.length){s.phase='c2e';s.queue=s.then;s.then=[];return openStage()}
  finish()
 }
}

// ---- 一轮结束，安排下次复习 ----
function plan(id,wrong,type){
 const c=db.cards[id];
 if(type==='new'){db.cards[id]={wrong,level:0,due:day(REVIEWS[0])};return}
 if(!c)return;
 if(type==='free'){c.wrong=wrong;return} // 单独练习只影响生词本，不动复习日期
 if(wrong){c.wrong=true;c.due=day(1);return} // 没记住：次数不加，明天再来
 c.wrong=false;c.level=Math.min(REVIEWS.length,c.level+1);
 c.due=c.level===REVIEWS.length?FOREVER:day(REVIEWS[c.level])
}
function finish(){
 const s=session,right=s.all.length-s.bad.length;
 for(const id of s.all)plan(id,s.bad.includes(id),s.type);
 if(s.type!=='free'){
  const h={name:s.name,day:day(),ids:s.all,bad:s.bad,unknown:null,right,type:s.type,event:newID(),clock:new Date().toTimeString().slice(0,5)};
  db.history.unshift(h);h.report=recap(h);db.session=null
 }
 result={type:s.type,all:s.all,bad:s.bad,last:s.phase};session=null;stopVoice();save();render();window.scrollTo(0,0);
 if(s.type!=='free')queueReport(db.history[0])
}
/** 从 level 次复习之后、下次在 due 那天算起，15 次复习各在哪天 */
function calendar(level,due){
 let gap=0;const base=new Date(+due.slice(0,4),+due.slice(5,7)-1,+due.slice(8));
 return REVIEWS.map((_,i)=>{
  if(i<level)return {done:true};
  if(i>level)gap+=REVIEWS[i];
  const d=new Date(base);d.setDate(d.getDate()+gap);return {d:(d.getMonth()+1)+'月'+d.getDate()+'日',now:i===level}
 })
}
const dates=(level,due,today)=>'<div class="dates">'+calendar(level,due).map((x,i)=>`<div class="${x.done?'done':x.now&&today?'today':''}"><b>${x.done?'已复习':x.d}</b><small>${x.now&&today?'今天':'第 '+(i+1)+' 次'}</small></div>`).join('')+'</div>';
function summary(){
 const r=result,n=r.all.length,isNew=r.type==='new',more=newWords(unitOf(db.topic)).length,left=due().length;
 const title=isNew?(n?n+' 个生词学会了':'这个单元都会了'):n+' 个词都记住了';
 const inBook=r.bad.some(id=>db.cards[id]);
 const right=isNew?(n?'<div class="side"><h3>接下来这样复习</h3>'+dates(0,day(1),false)+'</div>':tell('认识的词不用再学','去学下一个单元吧'))
  :r.bad.length?'<div class="side"><h3 class="red">第一次没记住'+(inBook?'，已放进生词本':'')+'</h3><div class="bads">'+r.bad.map(id=>'<p><b>'+textOf(id)+'</b><span>'+word(id).cn+'</span></p>').join('')+'</div></div>':tell('一次全记住','没有生词');
 return desk(isNew?'green':r.type==='review'?'coral':r.last==='e2c'?'blue':'yellow','<b class="what">'+(isNew?'学新词':r.type==='review'?'复习':r.last==='e2c'?'英译汉':'汉译英')+'</b>',
  spread('<div class="cheer">'+pic('hero','hero')+'<h2>'+title+'</h2></div>',right),
  btn('nav:home','回首页','no')+(isNew?(more?btn('begin','再学一组','yes'):nextUnit()?btn('topic:'+nextUnit().topic,'下一单元','yes'):''):r.type==='review'&&left?btn('review','继续复习','yes'):r.bad.length?btn('again','只练这些','yes'):r.type==='free'?btn('again','再练一遍','yes'):''))
}

// ---- 复习页 ----
function reviewPage(){
 const list=due(),levels=[...new Set(list.map(id=>db.cards[id].level))].sort((a,b)=>b-a),cur=levels.includes(group)?group:levels[0];
 const top='<b class="what">复习</b><span class="note">'+(list.length?'今天 '+list.length+' 个词':'')+'</span>';
 if(!list.length){
  const next=cardIds().filter(id=>!isMastered(id)).map(id=>db.cards[id].due).sort()[0];
  return desk('coral',top,spread('<div class="cheer">'+pic('hero','hero')+'</div>',tell('今天没有要复习的词',next?'下一次复习在 '+shortDay(next):'学完新词，这里就会排好复习日期')),btn('nav:home','回首页','yes'))
 }
 const rows=levels.map(l=>{const a=list.filter(id=>db.cards[id].level===l);return btn('group:'+l,'<b>'+a.slice(0,5).map(textOf).join('、')+(a.length>5?' 等':'')+'</b><small>第 '+(l+1)+' 次复习，'+a.length+' 个词</small>',l===cur?'sel':'')}).join('');
 return desk('coral',top,spread('<div class="side groups"><h3>今天要复习的词</h3><div class="scroll">'+rows+'</div></div>','<div class="side"><h3>选中这组的 15 次复习</h3>'+dates(cur,day(),true)+'</div>'),
  db.session?btn('resume','继续上次没学完的','yes'):btn('review',list.length>ROUND?'开始复习（每轮 '+ROUND+' 个）':'开始复习','yes'))
}
