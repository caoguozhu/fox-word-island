'use strict';
// 学习记录的读取、保存、备份。存档键不能改，改了旧记录就读不到。
const key='fox.pep.v1',badPrefix=key+'.bad.',goodCopy=key+'.good',undoKey=key+'.beforeImport';
const fresh=()=>({v:3,daily:10,topic:0,voice:"male",stars:0,cards:{},history:[],games:0,repeat:1,auto:true,session:null});
let memory=false,loadNote=null,frozen=false,rawAtLoad=null,pendingImport=null;

const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const okId=x=>typeof x==='string'&&/^[A-Za-z0-9]\w{0,39}$/.test(x);
const okDay=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x);
const whole=(x,d=0,max=1e9)=>Number.isInteger(x)&&x>=0&&x<=max?x:d;
const plain=x=>typeof x==='string'?x.replace(/[<>&"]/g,'').slice(0,2000):''; // 这些字会直接显示在页面上
const idList=x=>Array.isArray(x)?x.filter(okId):[];

// 1.x 版按 1、2、4、7、15、30 天复习，只有 7 档。换成“已经复习过几次”，下次复习的日期不变。
const oldLevel=[0,0,2,6,10,14,14];
/** 把读到的内容整理成可用的存档。完全读不懂返回 null；bad 是丢掉的坏记录条数。 */
function tidy(d){
 if(!isObj(d)||(d.cards!==undefined&&!isObj(d.cards))||(d.history!==undefined&&!Array.isArray(d.history))||(d.cards===undefined&&d.history===undefined&&d.stars===undefined))return null;
 let bad=0;
 const cards={},history=[];
 for(const [id,c] of Object.entries(d.cards||{})){
  if(okId(id)&&isObj(c)&&okDay(c.due))cards[id]={wrong:!!c.wrong,level:d.v>=3?whole(c.level,0,REVIEWS.length):oldLevel[whole(c.level,0,6)],due:c.due};
  else bad++
 }
 for(const h of d.history||[]){
  const ids=isObj(h)?idList(h.ids):[];
  if(!ids.length||!okDay(h.day)){bad++;continue}
  const wrong=idList(h.bad);
  history.push({name:plain(h.name),day:h.day,ids,bad:wrong,unknown:Array.isArray(h.unknown)?idList(h.unknown):null,
   right:whole(h.right,Math.max(0,ids.length-wrong.length),ids.length),type:h.type==='new'?'new':'review',
   event:/^[a-f0-9]{32}$/.test(h.event)?h.event:'',clock:/^\d\d:\d\d$/.test(h.clock)?h.clock:'',report:plain(h.report)})
 }
 const db={...fresh(),cards,history,stars:whole(d.stars),games:whole(d.games),voice:d.voice==='female'?'female':'male',
  repeat:[1,2,3].includes(d.repeat)?d.repeat:1,auto:d.auto!==false,session:tidySession(d.session)};
 if(whole(d.goal,0,999))db.goal=d.goal; // 1.x 版的每日目标，现在不用，留着不丢
 if([5,10,15,20].includes(d.daily))db.daily=d.daily;
 // 课程用“这组第一个词”来记，词库增减后也能找回同一组；旧存档只有序号
 const w=wordMap.get(d.topicId);
 db.topic=w?w.topic:d.topicId===undefined&&lessons[d.topic]?d.topic:0;
 return {db,bad}
}
/** 没做完的一轮：只要有一处对不上就放弃这一轮，不影响已交卷的记录。 */
function tidySession(s){
 if(!isObj(s)||!['new','review'].includes(s.type)||!['sift','train','e2c','c2e'].includes(s.phase))return null;
 const list=x=>Array.isArray(x)&&x.length<=500&&x.every(id=>wordMap.has(id));
 if(!['pool','all','queue','then','bad'].every(k=>list(s[k])))return null;
 const at=whole(s.at,-1);
 if(s.phase==='sift'?at<0||at>=s.pool.length||s.all.length>=GROUP:!s.all.length)return null;
 if(['e2c','c2e'].includes(s.phase)&&!s.queue.length)return null;
 return {type:s.type,phase:s.phase,name:plain(s.name),pool:s.pool,at:Math.max(0,at),all:s.all,queue:s.queue,then:s.then,bad:s.bad,shown:false}
}
function parseSave(raw){try{return tidy(JSON.parse(raw))}catch{return null}}

/** 坏存档先原样另存，存不下就停止保存，绝不覆盖原文。 */
function keepBad(raw){
 try{
  if(badKeys().some(k=>localStorage.getItem(k)===raw))return true;
  localStorage.setItem(badPrefix+Date.now(),raw);return true
 }catch{return false}
}
function badKeys(){try{return Object.keys(localStorage).filter(k=>k.startsWith(badPrefix)).sort()}catch{return []}}

function loadDB(){
 let raw,copy;
 try{raw=localStorage.getItem(key);copy=localStorage.getItem(goodCopy)}catch{memory=true;return fresh()}
 if(raw===null&&copy===null)return fresh();
 const got=raw===null?null:parseSave(raw);
 if(got&&!got.bad){rawAtLoad=raw;return got.db}
 if(raw!==null&&!keepBad(raw))frozen=memory=true;
 if(got){loadNote={kind:'part',bad:got.bad};return got.db}
 const old=copy===null?null:parseSave(copy);
 loadNote={kind:old?'copy':'lost'};
 return old?old.db:fresh()
}
function save(){
 if(frozen)return false;
 const text=JSON.stringify({...db,v:3,topicId:lessons[db.topic].words[0].id});
 try{localStorage.setItem(key,text)}
 catch{
  // 空间满了：先让出备用副本的位置再试一次
  try{localStorage.removeItem(goodCopy);localStorage.setItem(key,text)}catch{memory=true;return false}
 }
 memory=false;return true
}
/** 每次正常打开时，把上次的完好存档留一份副本，万一存档坏了用它恢复。 */
function keepGoodCopy(){
 if(rawAtLoad===null)return;
 try{localStorage.setItem(goodCopy,rawAtLoad)}catch{try{localStorage.removeItem(goodCopy)}catch{}}
 rawAtLoad=null
}
function showLoadNote(){
 if(!loadNote)return;
 const text={part:'有 '+loadNote.bad+' 条记录损坏，读不出来，其余的都还在。',
  copy:'存档损坏了，已经用上次打开时的副本恢复。最近一次的学习可能要重做。',
  lost:'存档损坏了，也没有可用的副本，现在是空白记录。如果以前导出过备份，可以导入。'}[loadNote.kind];
 modal('学习记录读取出错','<p>'+text+'</p><p>'+(frozen?'手机空间不够，没法另存坏掉的原文。为了不覆盖它，现在暂停保存，请先导出原文。':'坏掉的原文已经另外留好，没有删除。')+'</p><div class="actions">'+
  btn('exportBad','导出损坏的原文','soft')+btn('import','导入备份','soft')+btn('close','知道了','primary')+'</div>')
}

// 备份文件：只含学习记录和设置，不含微信绑定
const backupName=tag=>'单词书包-'+tag+'-'+day()+'-'+new Date().toTimeString().slice(0,5).replace(':','')+'.json';
function backupText(){return JSON.stringify({app:'fox-word-island',format:2,exported:day()+' '+new Date().toTimeString().slice(0,5),data:{...db,v:3,topicId:lessons[db.topic].words[0].id}})}
function sendFile(name,text){
 if(window.Fox){
  if(typeof window.Fox.saveFile==='function')window.Fox.saveFile(name,text);
  else toast('这个安装包太旧，不能导出');
  return
 }
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 toast('备份已下载，请在“下载”文件夹里找')
}
function pickFile(){
 if(window.Fox){
  if(typeof window.Fox.openFile==='function')window.Fox.openFile();
  else toast('这个安装包太旧，不能导入');
  return
 }
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.onchange=()=>{const f=input.files[0];if(f)f.text().then(readBackup,()=>readBackup(''))};
 input.click()
}
const countOf=d=>cardIds(d).length+' 个词，'+d.history.length+' 次学习';
/** 选好文件后先核对，确认了才替换。安卓外壳也调用它。 */
function readBackup(text){
 pendingImport=null;
 let file=null,got=null;
 try{file=JSON.parse(String(text).replace(/^\uFEFF/,''))}catch{}
 if(isObj(file)&&file.app==='fox-word-island'){
  if(file.format>2)return modal('不能导入','<p>这份备份来自更新的版本，请先更新单词书包。</p>');
  got=tidy(file.data)
 }
 if(!got)return modal('不能导入','<p>这不是单词书包的备份文件，或者文件已经损坏。现在的记录没有变。</p>');
 pendingImport=got.db;
 modal('导入备份','<p>备份时间：'+(plain(file.exported)||'不详')+'</p><p>备份里有：'+countOf(got.db)+(got.bad?'（另有 '+got.bad+' 条读不出来）':'')+'</p><p>现在有：'+countOf(db)+'</p><p>导入后会<b>替换</b>现在的记录，导入错了可以在“备份”里撤销。</p><div class="actions">'+btn('importGo','替换并导入','primary')+btn('close','取消','soft')+'</div>')
}
window.foxImport=readBackup;
function swapDB(next,done){
 const before=db;
 db=next;
 if(!save()){db=before;return modal('没有导入','<p>空间不够或无法保存，现在的记录没有变。</p>')}
 stopVoice();session=null;result=null;tab='home';currentBook=lessons[db.topic].bi;
 closePopup();render();toast(done)
}
function backupAction(a){
 if(a==='backup')return backupPanel();
 if(a==='export')return sendFile(backupName('备份'),backupText());
 if(a==='import')return pickFile();
 if(a==='exportBad'){
  const k=badKeys().pop();let raw=null;
  try{raw=localStorage.getItem(k||key)}catch{}
  return raw?sendFile(backupName('损坏原文'),raw):toast('没有找到损坏的原文')
 }
 if(a==='importGo'){
  if(!pendingImport)return closePopup();
  if(frozen)return modal('没有导入','<p>空间不够，为了保住损坏的原文，现在不能导入。请先导出原文并清理手机空间，再重新打开。</p>');
  const text=JSON.stringify(db);
  try{localStorage.setItem(undoKey,text)}
  catch{
   try{localStorage.removeItem(goodCopy);localStorage.setItem(undoKey,text)}
   catch{return modal('没有导入','<p>空间不够，留不下现在的记录。请先导出一份备份。</p>')}
  }
  const next=pendingImport;pendingImport=null;return swapDB(next,'导入好了')
 }
 if(a==='undoImport'){
  let got=null;try{got=parseSave(localStorage.getItem(undoKey))}catch{}
  if(!got)return toast('没有可以撤销的导入');
  swapDB(got.db,'已恢复到导入前');
  try{localStorage.removeItem(undoKey)}catch{}
 }
}
function backupPanel(){
 let undo=false;try{undo=localStorage.getItem(undoKey)!==null}catch{}
 modal('备份学习记录','<p>现在有：'+countOf(db)+'</p><p>记录只存在这台设备上，卸载或换手机就没了。建议每周导出一次，把文件发到微信或电脑上保存。</p><div class="actions">'+
  btn('export','导出备份','primary')+btn('import','导入备份','soft')+(undo?btn('undoImport','撤销上次导入','plain'):'')+(badKeys().length?btn('exportBad','导出损坏的原文','plain'):'')+
  '</div><p>备份不含微信绑定，换手机后要重新绑定。</p>')
}
