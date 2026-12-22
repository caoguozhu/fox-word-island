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
const nav=[['home','学习'],['book','教材'],['words','生词本']];
let tab='home',session=db.session,result=null,toastTimer,sheet=[],printKind=0,printTitle='',peek='',group=null,listAll=false;
const audio=new Audio();
let token=0,ctx=null,source=null,alarm=0;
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
function say(id,n=db.repeat){
 stopVoice();
 const t=token;
 let mode='',finished=false;
 const valid=()=>token===t&&!finished;
 const state=()=>audioState('正在播放 · '+mode);
 function ended(){
  if(!valid())return;
  finished=true;clearTimeout(alarm);
  audioState('试听结束 · '+(db.voice==='male'?'标准男声':'标准女声')+' · '+mode);
  if(n>1)alarm=setTimeout(()=>{if(token===t)say(id,n-1)},330);
 }
 function failed(){
  if(!valid())return;
  stopVoice();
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
const primary=(a,title)=>btn(a,title,'primary');
let currentBook=lessons[db.topic].bi,openUnit=null;

// 教材进度
const unitOf=topic=>books[lessons[topic].bi].units[lessons[topic].ui];
const isMastered=id=>db.cards[id]?.level===REVIEWS.length;
const newWords=u=>u.words.filter(w=>!db.cards[w.id]).map(w=>w.id);
const nextUnit=()=>{const l=lessons[db.topic];return lessons.find(x=>x.topic>db.topic&&x.bi===l.bi&&x.ui>l.ui&&newWords(unitOf(x.topic)).length)};
const learnedToday=()=>new Set(db.history.filter(h=>h.type==='new'&&h.day===day()).flatMap(h=>h.ids)).size;

function pageTitle(title,extra=''){return '<div class="sectionTitle"><h2>'+title+'</h2>'+extra+'</div>'}
function header(){return `<header><b class="brand">单词书包</b><nav aria-label="主导航">${nav.map(([k,t])=>btn('nav:'+k,t,tab===k?'active':'')).join('')}</nav>${round('settings','gear','设置')}</header>`}
function home(){
 const l=lessons[db.topic],b=books[l.bi],u=unitOf(db.topic),left=newWords(u).length,n=due().length,next=left?null:nextUnit();
 const title=u.title||u.num,longest=Math.max(...title.split(' ').map(x=>x.length));
 const size=Math.min(68,Math.floor(330/(longest*.6)),title.length>24?40:title.length>16?52:68);
 const start=db.session?btn('resume','继续学习','go'):left?btn('begin','学新词','go'):next?btn('topic:'+next.topic,'学下一单元','go'):btn('nav:book','换教材','go');
 return `<div class="home">${pic('desk','desk')}${header()}
 <section class="hello">${btn('nav:book','人教版 '+b.name+icon('next',20),'bookname')}<h1 style="font-size:calc(${size}*var(--u))">${title}</h1>
 <p>${(u.title?u.num.replace('Unit ','第 ')+(/^Unit \d+$/.test(u.num)?' 单元':'')+'，':'')+u.words.length} 个单词${left===u.words.length?'':left?'，还有 '+left+' 个没学':'，都学过了'}</p>${start}</section>
 <section class="tiles">${btn('free:e2c','<b>英译汉</b><span>看英文，说中文</span>'+lines('ear',206,'tileEn'),'tile blue')}${btn('free:c2e','<b>汉译英</b><span>看中文，说英文</span><i class="cells">'+cell('耳')+cell('朵')+'</i>','tile yellow')}
 ${btn('nav:repeat','<b>复习</b><span>'+(n?'今天到期的旧词':'今天没有要复习的')+'</span><strong>'+n+'</strong>','tile red')}</section></div>`
}
function library(){
 const b=books[currentBook],lv=b.level,here=lessons[db.topic];
 return '<main>'+'<div class="chips">'+stageNames.map((name,j)=>btn('level:'+j,name,lv===j?'sel':'')).join('')+'</div>'+
 '<div class="chips small">'+levelBooks(lv).map(book=>btn('book:'+book.bi,book.name,book===b?'sel':'')).join('')+'</div>'+
 pageTitle('人教版 '+b.name,'<span>'+(b.edition==='新教材'?'':b.edition+'，')+b.total+' 个词</span>')+
 '<div class="panel units">'+b.units.map((u,ui)=>btn('unit:'+ui,'<b>'+u.num+'</b><strong>'+u.title+'</strong><small>学过 '+(u.words.length-newWords(u).length)+' / '+u.words.length+'</small>'+icon('next',20),'unitrow '+(here.bi===b.bi&&here.ui===ui?'here':''))).join('')+'</div>'+
 '<p class="note">按公开词表整理，含短语与专名。各地用书版次可能不同，请核对单元标题。六年级下册为旧版补充。</p></main>'
}
const stateOf=id=>{const c=db.cards[id];return !c?'':c.wrong?'生词':isMastered(id)?'已会':c.due<=day()?'今天复习':shortDay(c.due)+'复习'};
const shortDay=d=>+d.slice(5,7)+'月'+ +d.slice(8)+'日';
function showUnit(ui){
 const b=books[currentBook],u=b.units[ui];openUnit={...u,ui,label:b.name+' '+u.num+' '+u.title};
 modal(u.num+(u.title?' '+u.title:''),'<div class="actions">'+primary('topic:'+u.groups[0],'学这个单元')+btn('print:unit',icon('print',20)+'打印','soft')+'</div>'+
  u.words.map(w=>'<div class="line">'+round('say:'+w.id,'sound','朗读 '+w.en)+'<b>'+w.en+'</b><span>'+w.cn+'</span><small>'+stateOf(w.id)+(isMastered(w.id)?btn('relearn:'+w.id,'重学','link'):'')+'</small></div>').join(''))
}
const list=a=>a.map(id=>{const w=word(id);return `<div class="line">${round('say:'+id,'sound','朗读 '+w.en)}<b>${w.en}</b><span>${w.cn}</span><small>${stateOf(id)}</small></div>`}).join('');
function wordbook(){
 const bad=errors(),rest=cardIds().filter(id=>!db.cards[id].wrong).sort((i,j)=>db.cards[i].due.localeCompare(db.cards[j].due)),show=listAll?rest:rest.slice(0,40);
 return '<main>'+pageTitle('生词 '+bad.length+' 个',bad.length?'<div class="row">'+btn('print:wrong',icon('print',20)+'打印','soft')+primary('wrong','练生词')+'</div>':'')+
 '<div class="panel">'+(bad.length?list(bad):'<p class="empty">没有生词。检测时没记住的词会自动放到这里，下次一遍答对就移出去。</p>')+'</div>'+
 (rest.length?pageTitle('学过的词 '+rest.length+' 个',btn('print:all',icon('print',20)+'打印','soft'))+'<div class="panel">'+list(show)+(show.length<rest.length?btn('more','显示全部 '+rest.length+' 个','link'):'')+'</div>':'')+'</main>'
}
function records(){
 return '<main>'+pageTitle('学习记录')+'<div class="panel">'+(db.history.length?db.history.map((h,i)=>btn('detail:'+i,`<b>${h.name}</b><small>${shortDay(h.day)}</small><span>一次记住 ${h.right} / ${h.ids.length}</span>${icon('next',20)}`,'record')).join(''):'<p class="empty">还没有记录。学完第一组单词，这里就会有。</p>')+'</div></main>'
}
function render(){
 const page=session?stage():result?summary():tab==='home'?home():tab==='repeat'?reviewPage():header()+({book:library,words:wordbook,stats:records}[tab])();
 $('root').innerHTML=page+(memory?'<small class="memo">现在存不上记录，关闭后新的学习会丢失。请到“设置 → 备份”里导出一份。</small>':'');
 document.body.className=session||result||tab==='repeat'||tab==='home'?'full':'';
}
function modal(title,body){$('popup').innerHTML='<div class="shade"><section class="panel modal" role="dialog" aria-modal="true"><div class="sectionTitle"><h2>'+title+'</h2>'+round('close','close','关闭')+'</div>'+body+'</section></div>'}
function closePopup(){pairing=null;$('popup').innerHTML=''}
const pickRow=(title,items)=>'<div class="setRow"><b>'+title+'</b><div class="chips small">'+items.map(([a,t,on])=>btn(a,t,on?'sel':'')).join('')+'</div></div>';
function settings(){
 modal('设置',pickRow('每天新词',[5,10,15,20].map(n=>['daily:'+n,n+' 个',db.daily===n]))+
 pickRow('发音',[['voice:female','女声',db.voice==='female'],['voice:male','男声',db.voice!=='female'],['sample','试听',false]])+'<p id="soundState" role="status">美式英语</p>'+
 pickRow('每次读',[1,2,3].map(n=>['times:'+n,n+' 遍',db.repeat===n]))+
 pickRow('自动发音',[['auto:1','开',db.auto],['auto:0','关',!db.auto]])+
 '<div class="actions wide">'+btn('nav:stats','学习记录','soft')+btn('parents','家长简报','soft')+btn('backup','备份','soft')+'</div>')
}
function preview(){
 const kinds=['英译汉','汉译英','中英对照'];
 modal('练习单','<div class="chips small">'+kinds.map((t,i)=>btn('format:'+i,t,i===printKind?'sel':'')).join('')+'</div><div id="paper"><h2>'+kinds[printKind]+'</h2><p>'+printTitle+'</p><p>姓名：____________　日期：'+day()+'</p>'+
 sheet.map((id,i)=>'<div>'+(i+1)+'.　'+(printKind===1?word(id).cn:textOf(id))+(printKind===2?'　'+word(id).cn:'　________________')+'</div>').join('')+'</div><div class="actions">'+primary('send','打印')+'</div>')
}
function navigate(k){if(k==='book'||k==='home')currentBook=lessons[db.topic].bi;stopVoice();closePopup();session=null;result=null;group=null;listAll=false;tab=k;render();window.scrollTo(0,0)}
function conflict(act){modal('上次的还没学完','<p>开始新的会丢掉上次没学完的这一组。已经学完的记录都在。</p><div class="actions">'+btn('resume','继续上次','soft')+primary('replace:'+act,'开始新的')+'</div>')}
function handle(a,v,k,el){
 if(a==='close')return closePopup();
 if(a==='scanwx'||a.startsWith('qr'))return qrAction(a,el);
 if(['parents','bind','testwx','confirmwx','pausewx','retrywx','unbind','removeff','dropwx','retryone'].includes(a))return guardianAction(a,el);
 if(['backup','export','import','exportBad','importGo','undoImport'].includes(a))return backupAction(a);
 if(a==='say')return say(v);
 if(a==='nav'||a==='exit')return navigate(v||'home');
 if(a==='resume'){session=tidySession(JSON.parse(JSON.stringify(db.session)));closePopup();return session?openStage():navigate('home')}
 if(a==='replace'){db.session=null;save();closePopup();return handle(v,k)}
 if(['begin','review'].includes(a)&&db.session)return conflict(a+':'+(v||''));
 if(a==='level'||a==='book'){currentBook=a==='level'?levelBooks(+v)[0].bi:+v;return render()}
 if(a==='unit')return showUnit(+v);
 if(a==='topic'){db.topic=+v;save();return navigate('home')}
 if(a==='relearn'){delete db.cards[v];save();render();return showUnit(openUnit.ui)}
 if(a==='more'){listAll=true;return render()}
 if(a==='voice'){db.voice=v;save();settings();return say(lessons[0].words[0].id,1)}
 if(a==='sample')return say(lessons[0].words[0].id,1);
 if(a==='settings')return settings();
 if(a==='daily'||a==='times'||a==='auto'){if(a==='auto')db.auto=v==='1';else db[a==='daily'?'daily':'repeat']=+v;save();return settings()}
 if(a==='detail'){const h=db.history[v];return modal(h.name,'<p>'+shortDay(h.day)+'，一次记住 '+h.right+' 个</p>'+(h.ids.every(known)?'':'<p>有 '+h.ids.filter(t=>!known(t)).length+' 个词已移出词库，不再显示。</p>')+
  h.ids.filter(known).map(t=>'<div class="line">'+round('say:'+t,'sound','朗读')+'<b>'+textOf(t)+'</b><span>'+word(t).cn+'</span><small>'+(h.bad.includes(t)?'没记住':'')+'</small></div>').join('')+'<div class="actions">'+btn('print:'+v,icon('print',20)+'打印这组','soft')+'</div>')}
 if(a==='print'){printTitle=v==='unit'?openUnit.label:v==='all'?'学过的词':v==='wrong'?'生词':db.history[v].name;sheet=v==='unit'?openUnit.words.map(w=>w.id):v==='all'?cardIds():v==='wrong'?errors():db.history[v].ids.filter(known);printKind=0;return preview()}
 if(a==='format'){printKind=+v;return preview()}
 if(a==='send'){if(window.Fox)Fox.printSheet();else window.print();return}
 return studyAction(a,v)
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b){const [a,v,k]=b.dataset.act.split(':');handle(a,v,k,b)}});
window.foxBack=()=>{if($('popup').innerHTML)closePopup();else if(session||result||tab!=='home')navigate('home');else return false;return true};
document.addEventListener('keydown',e=>{if(e.key==='Escape')foxBack()});
