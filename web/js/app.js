'use strict';
const $=id=>document.getElementById(id);
const all=[...wordMap.values()],word=id=>wordMap.get(id),ids=i=>lessons[i].words.map(w=>w.id);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const day=(n=0)=>{let d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
let db=loadDB();
// 只列词库里还有的词：已移出词库的记录留在存档里，但不显示
const known=id=>wordMap.has(id),cardIds=(d=db)=>Object.keys(d.cards).filter(known);
const due=()=>cardIds().filter(id=>db.cards[id].due<=day()).sort((a,b)=>db.cards[a].due.localeCompare(db.cards[b].due));
const errors=()=>cardIds().filter(id=>db.cards[id].wrong);
const score=i=>ids(i).filter(id=>db.cards[id]&&!db.cards[id].wrong).length;
const gameInfo={match:['英汉配对','匹配英文和释义',cardArt],listen:['听音辨义','听读音，选释义',soundArt],spell:['单词拼写','拼出完整单词',spellArt]};
const titles={screen:'认识它吗？',learn:'生词小卡片',quiz:'单元测验',match:gameInfo.match[0],listen:gameInfo.listen[0],spell:gameInfo.spell[0]};
const nav=[['home','学习首页'],['book','教材词库'],['repeat','单词复习'],['stats','成长记录']];
let tab='home',session=db.session,result=null,matchPick=null,lock=false,letters=[],help=false,chosen='',opts=[],toastTimer,sheet=[],printKind=0,printTitle='';
const audio=new Audio();
let token=0,continuous=false,ctx=null,source=null,alarm=0;
const voiceKey=id=>(db.voice==='male'?'male':'')+word(id).sound;
const voiceURL=id=>typeof voices==='undefined'?'voice/'+voiceKey(id)+'.mp3':voices[voiceKey(id)];
function audioState(msg){
 const hint=$('soundState');
 if(hint)hint.textContent=msg;
}
function stopVoice(){
 token++;clearTimeout(alarm);
 audio.onended=null;audio.onerror=null;audio.onplaying=null;audio.pause();
 if(source){source.onended=null;try{source.stop()}catch{}source=null}
 window.foxVoiceEvent=null;
 try{window.Fox?.stopVoice?.()}catch{}
}
function say(id,n=db.repeat,follow=false){
 stopVoice();
 const t=token;
 let mode='',finished=false;
 const valid=()=>token===t&&!finished;
 const state=()=>audioState('正在播放 · '+mode);
 function ended(){
  if(!valid())return;
  finished=true;clearTimeout(alarm);
  audioState('试听结束 · '+(db.voice==='male'?'标准男声':'标准女声')+' · '+mode);
  if(n>1)alarm=setTimeout(()=>{if(token===t)say(id,n-1,follow)},330);
  else if(follow)alarm=setTimeout(()=>{
   if(token!==t||!continuous||session?.phase!=='learn')return;
   if(session.index+1<session.queue.length)advance();
   else{continuous=false;render();toast('读完啦，准备好就去挑战吧！')}
  },1000);
 }
 function failed(){
  if(!valid())return;
  stopVoice();
  if(continuous){continuous=false;render()}
  const msg='播放未启动，请点喇叭重试，或用系统浏览器打开。';
  audioState(msg);toast(msg);
 }
 async function bufferPlay(){
  if(!valid()||mode==='备用音频')return;
  clearTimeout(alarm);
  mode='备用音频';
  audio.onplaying=audio.onended=audio.onerror=null;audio.pause();
  alarm=setTimeout(failed,4500);
  try{
   if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();
   await ctx.resume();
   const url=voiceURL(id);
   const bytes=url.startsWith('data:')?Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0)).buffer:await (await fetch(url)).arrayBuffer();
   const buf=await ctx.decodeAudioData(bytes);
   if(!valid())return;
   source=ctx.createBufferSource();source.buffer=buf;
   source.connect(ctx.destination);source.onended=ended;source.start();state();
  }catch{failed()}
 }
 function webPlay(){
  if(!valid()||mode==='网页音频'||mode==='备用音频')return;
  clearTimeout(alarm);
  if(mode==='安卓播放器')try{window.Fox.stopVoice()}catch{}
  mode='网页音频';
  audio.onended=ended;audio.onerror=bufferPlay;
  audio.onplaying=()=>{if(valid()){state();clearTimeout(alarm);alarm=setTimeout(bufferPlay,5000)}};
  alarm=setTimeout(bufferPlay,1800);
  try{audio.src=voiceURL(id);audio.play().catch(bufferPlay)}catch{bufferPlay()}
 }
 if(window.Fox&&typeof window.Fox.playWord==='function'){
  mode='安卓播放器';
  window.foxVoiceEvent=(serial,event)=>{
   if(!valid()||serial!==t||mode!=='安卓播放器')return;
   if(event==='end')return ended();
   if(event==='error')return webPlay();
   if(event==='muted'){audioState('设备媒体音量为零，请按音量加键后重试。');toast('媒体音量为零，请调高媒体音量');return}
   if(event==='start'){state();clearTimeout(alarm);alarm=setTimeout(webPlay,5000)}
  };
  alarm=setTimeout(webPlay,1800);
  try{window.Fox.playWord(voiceKey(id),t)}catch{webPlay()}
 }else webPlay();
}
function toast(msg){$('toast').textContent=msg;$('toast').className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',2000)}
function btn(action,content,cl='',label=''){return `<button class="${cl}" data-act="${action}" ${label?'aria-label="'+label+'"':''}>${content}</button>`}
const round=(a,k,label)=>btn(a,icon(k),'round',label);
const primary=(a,title,k='arrow')=>btn(a,title+icon(k),'primary');
const meter=(n,total)=>`<div class="meter"><div style="width:${100*n/total}%"></div></div>`;
const stars=()=>`<span class="stars">${icon('star',25)} ${db.stars}</span>`;
function header(){return `<header><div class="bar">${btn('nav:home',logo+'小狐单词岛','brand')}<nav>${nav.map(([k,t])=>btn('nav:'+k,icon(k)+t+(k==='repeat'&&due().length?'<i>'+due().length+'</i>':''),tab===k?'active':'')).join('')}</nav><div class="row">${stars()}${round('settings','gear','学习设置')}</div></div></header>`}
let currentBook=lessons[db.topic].bi,openUnit=null;
function intro(){return dashboard()}
function pageTitle(title,extra=''){return '<div class="sectionTitle"><h2>'+title+'</h2>'+extra+'</div>'}
function library(){
 const b=books[currentBook],lv=b.level;
 return pageTitle('人教版英语','<span>共 '+books.length+' 册 · '+overall+' 个词条</span>')+
 '<div class="lev">'+stageNames.map((name,j)=>btn('level:'+j,name,lv===j?'sel':'')).join('')+'</div>'+
 '<div class="shelf">'+levelBooks(lv).map(book=>btn('book:'+book.bi,book.name,book===b?'sel':'')).join('')+'</div>'+
 pageTitle(b.name,'<span>'+[ 'PEP 三年级起点','Go for it!','普通高中英语'][lv]+' · '+b.edition+' · '+b.total+' 词条</span>')+
 '<div class="panel catalog">'+b.units.map((u,ui)=>btn('unit:'+ui,'<b>'+u.num+'</b><strong>'+u.title+'</strong><small>答对 '+counts(u.words)+' / '+u.words.length+'</small>'+icon('next'), 'unitrow '+(lessons[db.topic].bi===b.bi&&lessons[db.topic].ui===ui?'here':''))).join('')+'</div>'+
 '<p class="note">按公开词表整理，含短语与专名。各地用书版次可能不同，请核对单元标题。六年级下册为旧版补充。</p>'
}
function showUnit(ui){
 const b=books[currentBook],u=b.units[ui]; openUnit={...u,label:b.name+' · '+u.num+' '+u.title};
 modal(b.name+' · '+u.num,'<p>'+[u.title,u.words.length+' 个词条'].filter(Boolean).join(' · ')+'</p>'+btn('print:unit',icon('print')+'打印本单元','soft')+u.groups.map(i=>{
  const l=lessons[i];return '<section class="group"><div class="sectionTitle"><b>第 '+l.group+' 组 · '+score(i)+' / '+l.words.length+'</b>'+btn('topic:'+i,'选这组'+icon('next',18),'soft')+'</div>'+l.words.map(w=>'<div class="line">'+round('say:'+w.id,'sound','朗读 '+w.en)+'<b>'+w.en+'</b><span>'+w.cn+'</span></div>').join('')+'</section>'
 }).join(''))
}
function choices(id){
 const w=word(id),book=books[w.bi],u=book.units[w.ui];
 const set=[w];
 for(const pool of [u.words,book.units.flatMap(x=>x.words)]){
  for(const other of shuffle(pool)){
   if(set.length===4)break;
   if(set.every(x=>x.en!==other.en&&x.cn!==other.cn&&x.sound!==other.sound))set.push(other)
  }
  if(set.length===4)break
 }
 return shuffle(set.map(x=>x.id))
}

function list(a){return a.map(id=>{const w=word(id),c=db.cards[id];return `<div class="entry">${round('say:'+id,'sound','朗读 '+w.en)}<b>${w.en}</b><span>${w.cn}</span><small>${c?c.wrong?'待巩固':c.due<=day()?'今天复习':c.due.slice(5)+' 复习':''}</small></div>`}).join('')}
function review(){
 const a=due(),b=cardIds().sort((i,j)=>db.cards[i].due.localeCompare(db.cards[j].due));
 return pageTitle('单词复习',b.length?btn('print:all',icon('print')+'练习单','soft'):'')+
 `<section class="panel strip"><div><h2>今天有 ${a.length} 个单词待复习</h2><p>${a.length?'每轮最多 8 个，答错的词会再见面。':b.length?'今天的任务都完成啦！下一次复习：'+db.cards[b[0]].due:'完成一次单元测验，这里就有复习计划啦。'}</p></div>${a.length?primary('review','开始复习'):primary('nav:home','去学习')}</section>`+
 (b.length?pageTitle('我的单词 · '+b.length,errors().length?btn('wrong','再练错词 · '+errors().length,'soft'):'')+'<div class="panel">'+list(b)+'</div>':'')
}
function records(){
 let a=cardIds();
 return pageTitle('成长记录',a.length?btn('print:all',icon('print')+'打印练习单','soft'):'')+
 '<div class="metrics">'+[[a.length,'测过的词'],[a.length-errors().length,'最近答对'],[db.games,'完成游戏'],[db.stars,'收集星星']].map(([v,l])=>'<div><strong>'+v+'</strong>'+l+'</div>').join('')+'</div>'+
 pageTitle('测验记录',errors().length?btn('print:wrong','打印错词','soft'):'')+
 '<div class="panel">'+(db.history.length?db.history.map((h,i)=>btn('detail:'+i,`<div><b>${h.name}</b><small>${h.day}</small></div><span>答对 ${h.right} / ${h.ids.length}</span>${icon('next')}`,'record')).join(''):'<p>还没有测验记录。去学习，收集第一颗星星吧！</p>')+'</div>'
}
function render(){
 $('root').innerHTML=(session?stage():result?summary():header()+'<main>'+({home:intro,book:library,repeat:review,stats:records}[tab])()+'</main>')+(memory?'<small>现在存不上记录，关闭后新的学习会丢失。请到“学习设置 → 备份”里导出一份。</small>':'');
}
function checkpoint(){if(session?.type!=='game'){db.session=session;save()}}
function start(type,arr,phase,name){
 result=null;session={type,all:arr,queue:arr,phase,name,index:0,unknown:[],bad:[],solved:[],choice:''};
 prepare();
}
function prepare(){
 lock=false;matchPick=null;letters=[];help=false;chosen='';stopVoice();
 let s=session,id=s.queue[s.index],p=s.phase;
 if(p==='match'){
  if(s.left&&s.solved.length===s.left.length)return advance();
  const group=s.queue.slice(s.index,s.index+(s.queue.length-s.index===5?3:4));
  if(!s.left){s.left=shuffle(group);s.right=shuffle(group);if(group.length>1&&s.left.join()==s.right.join())s.right.push(s.right.shift())}
 }else if(p==='spell'){
   opts=shuffle(spelling(id).split(''));if(opts.join('')===spelling(id))opts.push(opts.shift())
 }else if(p==='quiz'||p==='listen'){
   chosen=s.choice||'';
   opts=s.options||choices(id);s.options=opts
 }
 checkpoint();render();window.scrollTo(0,0);
 if(p!=='learn')continuous=false;
 if(p==='learn'&&continuous)say(id,db.repeat,true);
 else if(p==='listen'||(['screen','learn'].includes(p)&&db.auto))say(id)
}
function change(phase,queue){Object.assign(session,{phase,queue,index:0,left:null,solved:[]});prepare()}
function advance(){
 const s=session,p=s.phase;
 s.index+=p==='match'?s.left.length:1;s.left=null;s.solved=[];s.choice="";s.options=null;
 if(s.index<s.queue.length)return prepare();
 if(p==='screen'&&s.unknown.length)return change('learn',s.unknown);
 if(p==='learn'&&s.queue.length>1)return change('match',shuffle(s.queue));
 if(s.type!=='game'&&p!=='quiz')return change('quiz',shuffle(s.all));
 finish()
}
function finish(){
 const s=session,isGame=s.type==='game',right=s.all.length-s.bad.length;
 if(!isGame){
  for(const id of s.all){
    const c=db.cards[id],wrong=s.bad.includes(id);
    const level=wrong?0:!c||c.wrong?1:c.due>day()?c.level:Math.min(6,c.level+1);
    db.cards[id]={wrong,level,due:wrong?day():c&&!c.wrong&&c.due>day()?c.due:day([0,1,2,4,7,15,30][level])}
  }
  const h={name:s.name,day:day(),ids:s.all,bad:s.bad,unknown:s.type==='new'?s.unknown:null,right,
   type:s.type,event:newID(),clock:new Date().toTimeString().slice(0,5)};
  db.history.unshift(h);h.report=recap(h);
  db.session=null
 }else db.games++;
 const reward=isGame?3:right;
 db.stars+=reward;result={...s,right,reward,isGame};session=null;save();render();if(!isGame)queueReport(db.history[0]);spark();window.scrollTo(0,0)
}
function spark(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const particles=document.createElement('div');
 particles.className='spark';
 particles.setAttribute('aria-hidden','true');
 particles.innerHTML=Array.from({length:16},(_,i)=>'<span style="--x:'+Math.round(Math.cos(i*.393)*(80+Math.random()*155))+'px;--y:'+Math.round(Math.sin(i*.393)*(60+Math.random()*110))+'px;color:'+['#ffad29','#fb7253','#23b999','#a18cec'][i%4]+'">✦</span>').join('');
 document.body.append(particles);setTimeout(()=>particles.remove(),800)
}
function stage(){
 const s=session,p=s.phase,n=s.queue.length,id=s.queue[s.index],w=word(id),m=p==='match',done=s.index+(m?s.solved.length:0);
 let body='';
 const sound=round('say:'+id,'sound','朗读 '+w.en);
 if(p==='screen'||p==='learn'){
  const learn=p==='learn';
  body=`<p>${learn?'跟着小狐读一读，再看看它的意思':'先看英文，你知道它的意思吗？'}</p>
  <div class="flash"><div><h1 class="wordtext">${w.en} ${sound}</h1>${learn?'<h2>'+w.cn+'</h2>':''}</div></div>
  <div class="actions">${learn?btn('continuous',icon(continuous?'close':'repeat')+(continuous?'暂停连播':'连续朗读'),'soft')+primary('advance',s.index+1<n?'下一个':'去挑战'):btn('no','还不熟','soft big')+primary('yes','我认识','check')}</div>`
 }else if(m){
   body='<p>先点英文，再点对应的中文，帮它们找到朋友！</p><div class="pairs">'+['left','right'].map(side=>'<div>'+s[side].map(v=>btn('pair:'+side+':'+v,(side==='left'?textOf(v):word(v).cn)+(s.solved.includes(v)?icon('check'):''),'tile '+(s.solved.includes(v)?'solved':matchPick?.[0]===side&&matchPick[1]===v?'picked':''))).join('')+'</div>').join('')+'</div><div id="feedback" role="status"></div>'
 }else if(p==='spell'){
   body=`<div class="prompt"> ${w.cn} ${sound}</div><p>按顺序点字母，忽略空格和标点</p>
   <div class="slots">${opts.map((_,i)=>'<b>'+(opts[letters[i]]||'')+'</b>').join('')}</div>
   <div class="blocks">${opts.map((c,i)=>btn('letter:'+i,c,'block '+(letters.includes(i)?'used':''))).join('')}</div>
   <div class="actions">${btn('hint',help?w.en:'给我提示','soft')}${btn('undo',icon('back')+'退一格','soft')}</div><div id="feedback" role="status"></div>`
 }else{
   const hear=p==='listen';
   body=`<p>${hear?'听一听，选出对应的中文意思':'选出正确的中文意思'}</p><div class="prompt wordtext">${hear?btn('say:'+id,icon('sound',40)+' 再听一次','primary'):w.en+sound}</div>
   <div class="choices">${opts.map(v=>btn('answer:'+v,word(v).cn,'tile '+(chosen?v===id?'solved':v===chosen?'miss':'':''))).join('')}</div><div id="feedback" role="status">${chosen?(chosen===id?'答对啦！':'记一记：'+w.en+' 是「'+w.cn+'」')+primary('advance',done+1===n?'看结果':'下一题'):''}</div>`
 }
 return `<main class="session"><div class="top">${round('exit','back','返回首页')}<b>${s.name}</b>${meter(done,n)}<b>${Math.min(done+1,n)} / ${n}</b>${stars()}</div>
 <section class="panel task ${p}"><h2><span class="gameBadge">${gameInfo[p]?.[2]||logo}</span>${titles[p]}</h2>${body}</section></main>`
}
function summary(){
 const r=result;
 return `<main class="session"><div class="panel finish"><div class="mascot">${logo}</div><h1>${r.isGame?'游戏完成！':r.bad.length?'学习完成！':'太棒了，全答对啦！'}</h1>
 <div class="row">${r.isGame?(r.phase==='listen'?'首次选对 '+r.right+' / '+r.all.length:'完成 '+r.all.length+' 个单词'):'答对 '+r.right+' / '+r.all.length+'　·　'+Math.round(r.right/r.all.length*100)+'%'}<span class="stars">${icon('star')} +${r.reward}</span></div>
 <p>${r.isGame?(r.bad.length?'再听听这些词，点一下就能播放。':'自由练习不改变复习计划。'):r.bad.length?'这些词值得再练一次：':'小狐已经帮你安排好下次复习啦。'}</p>
 ${r.bad.length?'<div class="wronglist">'+r.bad.map(id=>btn('say:'+id,textOf(id)+' · '+word(id).cn+' '+icon('sound',17),'soft')).join('')+'</div>':''}
 <div class="actions">${btn('nav:home','回首页','soft big')}${r.isGame?primary('game:'+r.phase,'再玩一次'):r.bad.length?primary('retry','错词再练'):r.type==='review'?primary('nav:repeat','单词复习'):primary('topic:'+((db.topic+1)%lessons.length),'下一组')}</div>
 ${!r.isGame?btn('parents',icon('family')+'家长简报 · <span id="wxresult">'+wxStatus()+'</span>','plain'):''}
 ${!r.isGame?btn('print:last',icon('print')+'打印本轮练习单','plain'):''}</div></main>`
}
function modal(title,body){$('popup').innerHTML='<div class="shade"><section class="panel modal"><div class="sectionTitle"><h2>'+title+'</h2>'+round('close','close','关闭')+'</div>'+body+'</section></div>'}
function settings(){modal('学习设置','<div class="actions">'+btn('voice:female','标准女声',db.voice!=='male'?'primary':'soft')+btn('voice:male','标准男声',db.voice==='male'?'primary':'soft')+btn('sample',icon('sound')+'试听 name','plain')+'</div>'+'<p id="soundState" role="status">美式英语 · 切换后自动试听并保存</p><p>每次朗读几遍？</p><div class="actions">'+[1,2,3].map(i=>btn('times:'+i,i+' 遍',i===db.repeat?'primary':'soft')).join('')+'</div><p>初筛和生词卡自动发音</p>'+btn('auto',db.auto?'自动朗读 · 已开启':'自动朗读 · 已关闭','soft')+'<p>记录只存在这台设备上，卸载会丢失。</p>'+btn('backup','备份 / 恢复记录','soft')+'<p>完整记录保存在本机。绑定家长微信后会自动提交简报。测验每答对一词得 1 颗星，完成小游戏得 3 颗星，答错不扣分。</p>')}
function preview(){
 modal('小狐练习单','<div class="actions">'+['英译汉','汉译英','中英对照'].map((t,i)=>btn('format:'+i,t,i===printKind?'primary':'soft')).join('')+'</div><div id="paper"><h2>小狐单词岛 · '+['英译汉','汉译英','中英对照'][printKind]+'</h2><p>'+printTitle+'</p><p>姓名：____________　日期：'+day()+'</p>'+sheet.map((id,i)=>'<div>'+(i+1)+'.　'+(printKind===1?word(id).cn:textOf(id))+'　'+(printKind===2?word(id).cn:'________________')+'</div>').join('')+'</div><div class="actions">'+primary('send','打印 / 保存 PDF','print')+'</div>')
}
function closePopup(){pairing=null;$('popup').innerHTML=''}
function navigate(k){if(k==="book"||k==="home")currentBook=lessons[db.topic].bi;continuous=false;stopVoice();closePopup();session=null;result=null;tab=k;render();window.scrollTo(0,0)}
function conflict(act){modal('还有没完成的学习','<p>开始新任务会替换上次未完成的进度。已经交卷的记录会保留。</p><div class="actions">'+btn('resume','继续上次','soft')+primary('replace:'+act,'开始新的')+'</div>')}
function handle(a,v,k,el){
 let s=session,id=s?.queue[s.index];
 if(a==='close')return closePopup();
 if(a==='scanwx'||a.startsWith('qr'))return qrAction(a,el);
 if(['parents','bind','testwx','confirmwx','target','pausewx','retrywx','unbind','removeff','dropwx','retryone'].includes(a))return guardianAction(a,el);
 if(['backup','export','import','exportBad','importGo','undoImport'].includes(a))return backupAction(a);
 if(a==='goal'){db.goal=+v;save();closePopup();render();return}
 if(a==='nextLesson'){db.topic=+v;currentBook=lessons[db.topic].bi;save();return handle('begin')}

 if(a==='continuous'){continuous=!continuous;stopVoice();render();if(continuous)say(id,db.repeat,true);return}
 if(a==='say'){if(continuous){continuous=false;render()}return say(v)}
 if(a==='nav'||a==='exit')return navigate(v||'home');
 if(a==='resume'){session=JSON.parse(JSON.stringify(db.session));closePopup();return prepare()}
 if(a==='replace'){db.session=null;closePopup();return handle(v,k)}
 if(['topic','review','wrong'].includes(a)&&db.session&&!(a==='topic'&&+v===db.topic))return conflict(a+':'+(v||''));
 if(a==='level'||a==='book'){currentBook=a==='level'?levelBooks(+v)[0].bi:+v;return render()}
 if(a==='unit')return showUnit(+v)
 if(a==='topic'){db.topic=+v;save();return navigate('home')}
 if(a==='voice'){db.voice=v;save();settings();return say(lessons[0].words[0].id,1)}
 if(a==='sample')return say(lessons[0].words[0].id,1);
 if(a==='settings')return settings();
 if(a==='times'||a==='auto'){if(a==='auto')db.auto=!db.auto;else db.repeat=+v;save();return settings()}
 if(a==='begin')return start('new',ids(db.topic),'screen',lessons[db.topic].name);
 if(a==='game')return start('game',shuffle(ids(db.topic)),v,lessons[db.topic].name+' · 自由练习');
 if(a==='review')return start('review',due().slice(0,8),'quiz','到期复习');
 if(a==='wrong'||a==='retry')return start('review',a==='retry'?result.bad:errors().slice(0,8),'learn','错词巩固');
 if(a==='yes'||a==='no'){if(a==='no')s.unknown.push(id);return advance()}
 if(a==='advance')return advance();
 if(a==='pair'&&!lock&&!s.solved.includes(k)){
  if(!matchPick||matchPick[0]===v){matchPick=[v,k];say(k,1);return render()}
  if(word(matchPick[1]).cn!==word(k).cn){matchPick=null;render();$('feedback').textContent='还没配对，再试一次吧！';return}
  const english=v==='left'?k:matchPick[1],chinese=v==='right'?k:matchPick[1];
  if(english!==chinese){const i=s.right.indexOf(chinese),j=s.right.indexOf(english);[s.right[i],s.right[j]]=[s.right[j],s.right[i]]}
  s.solved.push(english);matchPick=null;checkpoint();render();$('feedback').textContent='配对成功！';
  if(s.solved.length===s.left.length){spark();lock=true;setTimeout(()=>{if(session===s&&lock&&s.phase==='match'&&s.left?.length===s.solved.length)advance()},520)}
 }
 if(a==='answer'&&!chosen){s.choice=chosen=v;if(v!==id)s.bad.push(id);checkpoint();render();if(v===id)spark();say(id,1)}
 if(a==='letter'&&!lock&&!letters.includes(+v)){
   if(opts[v]!==spelling(id)[letters.length]){el.classList.add('miss');$('feedback').textContent='换一块积木试试！';return}
   letters.push(+v);render();
   if(letters.length===spelling(id).length){spark();lock=true;say(id,1);$('feedback').innerHTML='拼对啦！'+textOf(id)+' '+primary('advance','继续')}
 }
 if(a==='undo'&&!lock){letters.pop();render()}
 if(a==='hint'&&!lock){help=true;say(id);render()}
 if(a==='detail'){let h=db.history[v];modal(h.name,'<p>'+h.day+' · 本轮答对 '+h.right+' 个</p>'+(h.unknown?'<p>初筛不熟：'+(h.unknown.filter(known).map(textOf).join('、')||'无')+'</p>':'')+(h.ids.every(known)?'':'<p>有 '+h.ids.filter(t=>!known(t)).length+' 个词已移出词库，不再显示。</p>')+h.ids.filter(known).map(t=>'<div class="entry">'+round('say:'+t,'sound','播放')+'<b>'+textOf(t)+'</b><span>'+word(t).cn+'</span><small>'+(h.bad.includes(t)?'待巩固':'答对')+'</small></div>').join('')+btn('print:'+v,icon('print')+'打印这组词','soft'))}
 if(a==='print'){printTitle=v==='unit'?openUnit.label:v==='all'?'已学词汇':v==='wrong'?'待巩固':v==='last'?result.name:db.history[v].name;sheet=v==='unit'?openUnit.words.map(w=>w.id):v==='all'?cardIds():v==='wrong'?errors():v==='last'?result.all:db.history[v].ids.filter(known);printKind=0;preview()}
 if(a==='format'){printKind=+v;preview()}
 if(a==='send'){if(window.Fox)Fox.printSheet();else window.print()}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b){const [a,v,k]=b.dataset.act.split(':');handle(a,v,k,b)}});
window.foxBack=()=>{if($('popup').innerHTML)closePopup();else if(session||result||tab!=='home')navigate('home');else return false;return true};
document.addEventListener('keydown',e=>{if(e.key==='Escape')foxBack()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopVoice();if(continuous){continuous=false;render()}}else if(!session&&!result)render()});
