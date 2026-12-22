'use strict';
// Private, opt-in progress notifications. Direct PushPlus or a provisioned family relay.
const feedbackKey='fox.wx.v1',queuePrefix=feedbackKey+'.job.';
let pairing=null,pushing=false,pendingRequest=null;
function profile(){
 try{return JSON.parse(localStorage.getItem(feedbackKey))}catch{return null}
}
function jobs(p=profile()){
 if(!p)return [];
 try{return Object.keys(localStorage).filter(k=>k.startsWith(queuePrefix+p.id+'.')).map(k=>JSON.parse(localStorage.getItem(k))).filter(Boolean).sort((a,b)=>a.time-b.time)}catch{return []}
}
function wxStatus(){
 const p=profile();
 if(!p)return '未绑定';
 if(p.paused)return '暂停中';
 const a=jobs(p);
 if(a.some(j=>j.state!=='waiting'))return pushing?'提交中':'需确认';
 return a.length?a.length+' 条待发':p.last?'最近已受理':'已开启'
}
function updateStatus(){
 for(const id of ['wxstate','wxdetail','wxresult'])if($(id))$(id).textContent=wxStatus()
}
function familyControls(){
 const p=profile();
 if(!p)return '<div class="actions">'+primary('scanwx','微信扫码绑定','family')+(relayConfig()?btn('qrAdmin','更换服务','plain'):'')+btn('bind','原方式绑定','plain')+'</div><small>由家长自愿开启，通过第三方 PushPlus 微信服务号发送。未绑定只在本机生成简报。</small>';
 const a=jobs(p);
 return `<small>${p.last?'上次受理：'+p.last+'。平台受理不表示微信已送达。':p.qr?'已核对家长订阅。':'已通过微信测试消息验证。'}</small>
 ${a.length?'<p>队列：'+a.length+' 条。'+(a.some(j=>j.state!=='waiting')?'有请求未确认。请先查看微信，避免重复。':'联网后在应用打开期间自动补发。')+'</p>':''}
 <div class="actions">${btn('pausewx',p.paused?'恢复推送':'暂停推送','soft')}${!p.paused&&a.length?btn('retrywx','检查待发','soft'):''}${btn('unbind','解除绑定','plain')}</div>
 <small>暂停后新测验不会入队。解除后删除本机绑定和待发简报。学习记录仍然保留。</small>`
}
function bindPanel(){
 modal('绑定家长微信',`<div class="familyView"><p>1. 家长用自己的微信登录 <b>www.pushplus.plus</b>，关注 PushPlus 服务号。</p><p>2. 在个人中心的开发设置新建专用「消息 Token」，仅粘贴到本机。不要使用账户主令牌，也不要发到聊天中。</p>
 <label>消息 Token<input id="wxinput" type="password" placeholder="粘贴家长的专用消息 Token" autocomplete="off" maxlength="128" spellcheck="false"></label>
 <label class="consent"><input id="approve" type="checkbox">我同意通过 PushPlus 发送测验时间、教材进度、答题统计与复习建议，不含姓名和逐题答案。</label>
 <div id="bindingError" role="status"></div>${primary('testwx','发送微信测试消息')}
 <p>仅发送一条配对码，验证通过后才会推送新测验。不要在公共设备上绑定。</p></div>`)
}
function newID(){
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
}
async function vault(id,value){
 const conn=await new Promise((resolve,reject)=>{
  const r=indexedDB.open('fox.guardian',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('entries');
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=conn.transaction('entries',value===undefined?'readonly':'readwrite'),box=tx.objectStore('entries');
  const req=value===undefined?box.get(id):value===null?box.delete(id):box.put(value,id);
  tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error)
 })}finally{conn.close()}
}
async function seal(id,secret){
 const k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(secret));
 await vault(id,{k,iv,data})
}
async function unseal(id){
 const {k,iv,data}=await vault(id);
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},k,data))
}
async function submitPush(secret,title,content){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),14000);
 pendingRequest=ctrl;
 try{
  const r=await fetch('https://www.pushplus.plus/send',{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:ctrl.signal,
   headers:{'Content-Type':'application/json'},body:JSON.stringify({token:secret,channel:'wechat',template:'txt',title,content})});
  const body=await r.json();
  if(!r.ok||Number(body.code)!==200||!body.data)return '平台未受理，请检查消息令牌和发送额度。';
  return ''
 }finally{clearTimeout(timeout);if(pendingRequest===ctrl)pendingRequest=null}
}
function bindingError(msg){if($('bindingError'))$('bindingError').textContent=msg}
async function testWX(el){
 const secret=$('wxinput').value.trim();
 if(!crypto.subtle||!window.indexedDB||memory)return bindingError('本机存储不可用，请使用普通浏览窗口或更新系统 WebView。');
 if(!/^[a-zA-Z0-9_-]{16,128}$/.test(secret))return bindingError('请填写有效的专用消息 Token。');
 if(!$('approve').checked)return bindingError('请家长确认简报内容和第三方渠道。');
 if(profile())return parentPanel();
 el.disabled=true;bindingError('正在发送测试消息…');
 const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
 try{
  const error=await submitPush(secret,'小狐单词岛 · 家长绑定','本机配对码：'+code+'。10 分钟内仅在学习设备输入。非本人操作请忽略。');
  if(!el.isConnected)return;
  if(error)return bindingError(error);
  pairing={code,secret,until:Date.now()+600000,tries:0};
  modal('确认家长微信','<div class="familyView"><p>测试请求已受理。请家长在这里输入微信收到的六位配对码。未收到时不要开启。</p><input id="wxcode" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="六位配对码"><div id="bindingError" role="status"></div>'+primary('confirmwx','确认并开启自动简报')+'</div>')
 }catch{if(el.isConnected)bindingError('未确认平台响应，请检查网络和浏览器设置。未开通自动反馈。')}
 finally{el.disabled=false}
}
async function confirmWX(el){
 const check=pairing;
 if(!check||Date.now()>check.until||check.tries>=5){pairing=null;bindPanel();return bindingError('配对已过期，请重新发送。')}
 if($('wxcode').value.trim()!==check.code){check.tries++;return bindingError('配对码不匹配，请核对家长微信。')}
 const id=newID();el.disabled=true;
 try{
  await seal(id,check.secret);
  if(check!==pairing||!el.isConnected||profile()){await vault(id,null);return}
  localStorage.setItem(feedbackKey,JSON.stringify({id,paused:false}));
  pairing=null;updateStatus();parentPanel();toast('已绑定，从下一次正式交卷开始推送')
 }catch{await vault(id,null).catch(()=>{});bindingError('本机不能保存绑定。请检查浏览器存储设置。')}
 finally{el.disabled=false}
}
function queueReport(h){
 const p=profile();if(!p||p.paused||!h?.report)return;
 try{
  const key=queuePrefix+p.id+'.'+h.event;
  if(localStorage.getItem(key)||p.accepted?.includes(h.event))return;
  localStorage.setItem(key,JSON.stringify({key,event:h.event,time:Date.now(),state:'waiting',report:h.report}));
  void flushQueue()
 }catch{toast('简报未保存，请检查本机存储空间')}
}
async function runQueue(){
 if(pushing||!navigator.onLine||document.hidden)return;
 pushing=true;
 try{
  const p=profile();if(!p||p.paused)return;
  for(const j of jobs(p)){
   if(j.state!=='waiting')continue;
   if(!navigator.onLine||document.hidden||profile()?.id!==p.id||profile()?.paused)break;
   if(profile()?.accepted?.includes(j.event)){localStorage.removeItem(j.key);continue}
   try{
    const secret=p.qr?null:await unseal(p.id);
    if(profile()?.id!==p.id||profile()?.paused||!localStorage.getItem(j.key))break;
    j.state='sending';localStorage.setItem(j.key,JSON.stringify(j));updateStatus();
    delete j.reason;
    const error=p.qr?await qrSend(p,j):await submitPush(secret,'小狐单词岛 · 学习简报',j.report);
    const cur=profile();if(cur?.id!==p.id)break;
    if(error){if(p.qr)j.reason=error;j.state='rejected';localStorage.setItem(j.key,JSON.stringify(j));break}
    cur.last=new Date().toLocaleString('zh-CN',{hour12:false});
    cur.accepted=[j.event,...(cur.accepted||[])].slice(0,128);
    localStorage.setItem(feedbackKey,JSON.stringify(cur));
    localStorage.removeItem(j.key);
   }catch(e){
    if(profile()?.id===p.id&&localStorage.getItem(j.key)){
     j.state=p.qr&&e.message!=='uncertain'?'waiting':j.state==='sending'?'unknown':'storage';localStorage.setItem(j.key,JSON.stringify(j))
    }
    break
   }
  }
 }finally{pushing=false;updateStatus()}
}
async function flushQueue(){
 try{
  if(!profile())return;
  if(navigator.locks)await navigator.locks.request('fox.wx.flush',runQueue);
  else await runQueue()
 }catch{updateStatus()}
}
function reviewQueue(){
 const j=jobs().find(job=>job.state!=='waiting')||jobs()[0];
 if(!j)return parentPanel();
 if(pushing)return toast('正在提交，请稍后查看');
 const reason={waiting:'等待网络。',unknown:'响应不确定，可能已经发送。',sending:'上次提交中断，可能已经发送。',storage:'无法读取令牌，请重新绑定。',rejected:'平台未受理，请检查令牌或额度。'};
 modal('检查待发简报','<div class="familyView" id="queueItem" data-id="'+j.event+'"><pre>'+j.report+'</pre><p>'+(j.reason||reason[j.state])+'请先核对微信，重发可能导致重复。</p><div class="actions">'+btn('dropwx','不再发送这条','soft')+primary('retryone','确认重新提交')+'</div></div>')
}
function guardianAction(a,el){
 if(a==='parents')return parentPanel();
 if(a==='bind')return bindPanel();
 if(a==='testwx')return testWX(el);
 if(a==='confirmwx')return confirmWX(el);
 if(a==='target')return targetPanel();
 if(a==='retrywx')return reviewQueue();
 if(a==='unbind')return modal('解除微信绑定？','<p>停用本机绑定并清除待发简报，已提交的消息无法撤回。学习记录不受影响。</p><div class="actions">'+btn('parents','取消','soft')+btn('removeff','确认解除','primary')+'</div>');
 const p=profile();if(!p)return parentPanel();
 if(a==='removeff'){
  if(p.qr)return qrDetach(p,el);
  pendingRequest?.abort();localStorage.removeItem(feedbackKey);
  for(const j of jobs(p))localStorage.removeItem(j.key);
  vault(p.id,null).catch(()=>toast('请同时在 PushPlus 撤销此令牌'));
 }else if(a==='pausewx'){
  p.paused=!p.paused;localStorage.setItem(feedbackKey,JSON.stringify(p));if(!p.paused)void flushQueue()
 }else if(a==='retryone'||a==='dropwx'){
  const j=jobs(p).find(j=>j.event===$('queueItem')?.dataset.id);
  if(j&&!pushing){
   if(a==='dropwx')localStorage.removeItem(j.key);
   else{j.state='waiting';localStorage.setItem(j.key,JSON.stringify(j));void flushQueue()}
  }
 }
 updateStatus();parentPanel()
}
window.addEventListener('online',flushQueue);
window.addEventListener('storage',e=>{if(e.key?.startsWith(feedbackKey))updateStatus()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void flushQueue()});
let localDate=day();
setInterval(()=>{
 if(day()!==localDate){localDate=day();if(!session&&!result&&tab==='home')render()}
 if(!document.hidden)void flushQueue()
},60000);
window.addEventListener('load',flushQueue);

