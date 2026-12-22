'use strict';
// The learning device never needs the sender's PushPlus credentials.
const qrConfig='fox.relay.v1',qrPending=qrConfig+'.pending';
const qrTips={
 activation:'接入串已失效。请管理员重启服务，换一条新的接入串。',
 device:'设备授权无效，请联系管理员。',provider:'推送平台未受理，请管理员检查开放接口、实名、出口 IP 和额度。',
 bound:'本设备仍有绑定，请先解除。',stale:'二维码已更换，请重新绑定。',expired:'二维码已过期，请重新生成。',
 wait:'操作太频繁，请稍后再试。',follow:'请先在微信中关注服务号。',multiple:'订阅人数异常，已阻止推送，请重新绑定。',
 changed:'接收人已变化，已阻止推送，请重新绑定。',cleanup:'旧订阅未能清理，请管理员检查服务。',inactive:'绑定已失效，请重新绑定。',
 uncertain:'未能确认处理结果，请检查服务状态。',qr:'无法获取微信二维码，请管理员检查服务。'
};
function relayConfig(){
 try{return JSON.parse(localStorage.getItem(qrConfig))}catch{return null}
}
function validRelay(s){
 return typeof s==='string'&&((location.protocol==='file:'&&s==='http://127.0.0.1:18756')||/^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(s))
}
async function callRelay(op,args={},setup){
 const c=setup||relayConfig();
 if(!c||!validRelay(c.origin))throw Error('device');
 const message={op,...args};
 if(!setup)message.device=await unseal('relay-'+c.id);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),45000);
 if(op==='send')pendingRequest=ctrl;
 try{
  const r=await fetch(c.origin+'/fox/v1',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
   signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(message)});
  if(!r.ok)throw Error('network');
  const data=await r.json();
  if(data.error)throw Error(data.error);
  return data
 }finally{clearTimeout(timer);if(pendingRequest===ctrl)pendingRequest=null}
}
function qrMessage(e){return qrTips[e.message]||'连接失败，请检查网络和家长通知服务是否已启动。'}
function qrIntro(){
 modal('家长微信扫码绑定','<div class="familyView"><div class="recap"><b>这台设备尚未接通微信服务</b><p>请先由管理员配置一次。接通后，家长只需微信扫码，按提示关注并确认，不用填写令牌。</p></div><p>学习和本机简报可以照常使用。</p><div class="actions">'+primary('qrAdmin','管理员设置')+btn('parents','返回简报','soft')+'</div></div>')
}
function qrAdmin(){
 modal('管理员设置','<div class="familyView"><p>仅在可信设备上操作。'+'云端模式：使用「小狐云通知」生成的接入串。家庭模式将发给预设的家长微信，电脑不必常开。'+'</p><label>粘贴通知服务显示的一次性接入串<input type="password" id="relaySetup" autocomplete="off" placeholder="服务地址 # 一次性授权" spellcheck="false" maxlength="320"></label><p>只使用自家或学校提供的可信服务，它会处理测验简报。请勿粘贴微信密码或平台令牌。</p><div id="bindingError" role="status"></div>'+primary('qrConnect','接通并生成二维码')+'</div>')
}
async function qrConnect(el){
 const raw=$('relaySetup').value.trim(),[origin,ticket,...extra]=raw.split('#');
 if(!validRelay(origin)||extra.length||!/^[0-9a-f]{48}$/.test(ticket||''))return bindingError('请粘贴服务显示的完整接入串。平板仅支持 HTTPS。');
 if(!crypto.subtle||!window.indexedDB||memory)return bindingError('请使用支持本机存储的普通浏览窗口。');
 if(profile())return parentPanel();
 const previous=relayConfig();
 el.disabled=true;bindingError('正在接通通知服务…');
 try{
  const id=newID(),r=await callRelay('activate',{ticket},{origin});
  if(!/^[a-f0-9]{48}$/.test(r.device))throw Error('activation');
  await seal('relay-'+id,r.device);
  localStorage.setItem(qrConfig,JSON.stringify({id,origin}));
  localStorage.removeItem(qrPending);
  if(previous)await vault("relay-"+previous.id,null).catch(()=>{});
  if(el.isConnected)return scanWX()
 }catch(e){if(el.isConnected)bindingError(qrMessage(e))}
 finally{el.disabled=false}
}
function qrFail(text){
 modal('微信扫码绑定','<div class="familyView"><p>'+text+'</p><div class="actions">'+primary('qrRestart','重新生成')+btn('qrAdmin','更换服务','soft')+btn('parents','返回简报','soft')+'</div></div>')
}
async function scanWX(restart=false){
 if(profile())return parentPanel();
 const c=relayConfig();
 if(!c)return qrIntro();
 modal('绑定家长微信','<div id="scanStage" class="familyView qrStage"><p id="scanHint" role="status">正在获取专属二维码…</p><div id="scanBody"></div><small id="relayHost"></small></div>');
 const stage=$('scanStage'),hint=$('scanHint'),body=$('scanBody');
 $('relayHost').textContent='通知服务：'+c.origin;
 try{
  let old=JSON.parse(localStorage.getItem(qrPending));
  if(restart&&old){
   try{await callRelay('unbind',{ticket:old.ticket})}catch(e){if(e.message!=='stale')throw e}
   localStorage.removeItem(qrPending);old=null
  }
  if(!stage.isConnected)return;
  const q=old||await callRelay('begin');
  if(!/^fox[a-f0-9]{16}$/.test(q.ticket)||!/^[A-F0-9]{6}$/.test(q.label))throw Error('qr');
  if(!old){
   q.until=Date.now()+Math.min(300,q.seconds)*1000;
   localStorage.setItem(qrPending,JSON.stringify(q))
  }
  if(!stage.isConnected)return;
  if(!/^[A-Za-z0-9+/=]{10,800000}$/.test(q.image))throw Error('qr');
  const img=document.createElement('img');
  img.src='data:image/'+(q.image.startsWith('iVBOR')?'png':'jpeg')+';base64,'+q.image;
  img.alt='微信扫一扫，订阅本机学习简报';
  body.append(img);
  body.insertAdjacentHTML('beforeend','<b>家庭编号 · '+q.label+'</b><p id="qrTime"></p><div class="actions">'+btn('qrCancel','取消绑定','soft')+'</div>');
  const scanText=q.mode==='self'?'用微信扫码，点「向预设微信发送家庭编号」。仅发送到预设的家长账号。':'用家长微信扫一扫，按提示关注 PushPlus 服务号';
  hint.textContent=scanText;
  let ready=false;
  function clock(){
   if(!stage.isConnected)return;
   const s=Math.max(0,Math.ceil((q.until-Date.now())/1000));
   if(!s&&!q.confirming){qrFail(qrTips.expired);return}
   if($('qrTime'))$('qrTime').textContent='仅限一位家长 · '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' 后失效';
   setTimeout(clock,1000)
  }
  async function check(){
   if(!stage.isConnected||ready)return;
   try{
    const r=await callRelay('poll',{ticket:q.ticket});
    if(!stage.isConnected)return;
    if(r.ready){
     ready=true;hint.textContent='请核对微信中的家庭编号';
     body.innerHTML='<div class="recap"><strong>'+q.label+'</strong><p>请确认是家长本人的微信收到了以上编号。确认后，测验时间、教材进度、答题统计与复习建议会经通知服务和 PushPlus 自动发送，不含姓名和逐题答案。</p></div><div id="bindingError" role="status"></div><div class="actions">'+primary('qrConfirm','编号一致，同意开启')+btn('qrCancel','不是我的微信','soft')+'</div>';
     return
    }else hint.textContent=scanText
   }catch(e){
    if(!stage.isConnected)return;
    if(['expired','stale','changed','multiple','device'].includes(e.message))return qrFail(qrMessage(e));
    hint.textContent=qrMessage(e)+' 自动重试中…'
   }
   setTimeout(check,5000)
  }
  clock();setTimeout(check,old?50:4500)
 }catch(e){if(stage.isConnected)qrFail(qrMessage(e))}
}
async function qrFinish(el,accept){
 const q=JSON.parse(localStorage.getItem(qrPending));
 if(!q||profile())return parentPanel();
 const stage=$('scanStage');
 stage.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{
  if(accept){
   q.confirming=true;localStorage.setItem(qrPending,JSON.stringify(q));
   const r=await callRelay('confirm',{ticket:q.ticket});
   if(!r.active)throw Error('changed');
   if(!profile())localStorage.setItem(feedbackKey,JSON.stringify({qr:true,id:newID(),ticket:q.ticket,label:q.label,paused:false}))
  }else{
   const r=await callRelay('unbind',{ticket:q.ticket});
   if(!r.cleaned)toast('已停用，请管理员检查旧订阅')
  }
  localStorage.removeItem(qrPending);updateStatus();
  if(stage.isConnected)parentPanel();
  if(accept)toast('绑定成功，下次正式交卷后自动推送')
 }catch(e){
  if(['expired','stale'].includes(e.message))localStorage.removeItem(qrPending);
  if(stage.isConnected)qrFail(qrMessage(e))
 }
}
async function qrSend(p,j){
 try{
  const r=await callRelay('send',{ticket:p.ticket,event:j.event,report:j.report});
  if(r.accepted)return '';
  throw Error('uncertain')
 }catch(e){
  if(!qrTips[e.message]||e.message==='uncertain'||e.message==='wait')throw e;
  return qrMessage(e)
 }
}
async function qrDetach(p,el){
 p.paused=true;localStorage.setItem(feedbackKey,JSON.stringify(p));updateStatus();
 pendingRequest?.abort();el.disabled=true;
 let clean=false;
 try{
  const r=await callRelay('unbind',{ticket:p.ticket});
  if(!r.off)throw Error('uncertain');
  clean=r.cleaned
 }catch(e){
  if(!['stale','device'].includes(e.message)){toast('已暂停，未能解除。请连接服务后再次解除');el.disabled=false;return}
 }
 if(profile()?.id===p.id){
  localStorage.removeItem(feedbackKey);
  for(const j of jobs(p))localStorage.removeItem(j.key)
 }
 updateStatus();if(el.isConnected)parentPanel();
 toast(clean?'已解除微信绑定':'本机已解除，请管理员检查旧订阅')
}
function qrAction(a,el){
 if(a==='scanwx')return scanWX();
 if(a==='qrAdmin')return qrAdmin();
 if(a==='qrConnect')return qrConnect(el);
 if(a==='qrRestart')return scanWX(true);
 if(a==='qrConfirm'||a==='qrCancel')return qrFinish(el,a==='qrConfirm')
}
