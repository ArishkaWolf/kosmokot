'use strict';
// A single invitation for a single pilot. Only the exercise card can be mirrored.
const meeting=(()=>{
 let room=null,busy=false,next=0,offer='',pointer=null,lastEvent='',lastCard=null;
 const encode=bytes=>btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
 const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const keyFor=s=>crypto.subtle.importKey('raw',bytes(s),'AES-GCM',false,['encrypt','decrypt']);
 async function call(op,ctx,extra={}){
  const res=await fetch(cloud.url+'/rest/v1/rpc/kosmokot_live',{method:'POST',headers:{apikey:cloud.key,'Content-Type':'application/json'},body:JSON.stringify({session_key:token,payload:{op,p:ctx.p,id:ctx.id,...extra}}),keepalive:op==='end',signal:AbortSignal.timeout(6000),referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error();
  const r=await res.json();if(r.error)throw Error();return r
 }
 // Only an opaque, one-use turn token is broadcast. It reaches the teacher
 // inside the existing encrypted live frame. No answers travel on this channel.
 function controls(c){
  if(c!==room)return;
  const topic='realtime:page-'+c.id;
  const ws=new WebSocket(cloud.url.replace('https:','wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(cloud.key)+'&vsn=1.0.0');
  c.ws=ws;let ref=0;
  function send(event,payload,channel=topic){
   if(c===room&&ws.readyState===1)ws.send(JSON.stringify({topic:channel,event,payload,ref:String(++ref),join_ref:'1'}))
  }
  c.advance=()=>{if(c.ready&&c.turn)send('broadcast',{type:'broadcast',event:'continue',payload:{turn:c.turn}})};
  c.confirm=()=>{if(c.ready&&c.turn)send('broadcast',{type:'broadcast',event:'watching',payload:{}})};
  ws.onopen=()=>send('phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false}});
  const pulse=setInterval(()=>send('heartbeat',{},'phoenix'),18000);
  ws.onmessage=e=>{
   if(c!==room||c.ws!==ws||typeof e.data!=='string')return;
   const packet=JSON.parse(e.data);
   if(packet.topic!==topic)return;
   if(packet.event==='phx_reply'&&packet.ref==='1'){
    c.ready=packet.payload.status==='ok';syncButton(c);return
   }
   if(packet.event==='broadcast'&&packet.payload.event==='watching'&&!c.host){c.watching=Date.now();syncButton(c)}
   if(packet.event==='broadcast'&&packet.payload.event==='continue'&&!c.host&&c.turn&&packet.payload.payload?.turn===c.turn){
    const button=$('.explain .nextPicture');
    if(button&&c.card===button.closest('.explain')){c.turn=null;button.click()}
   }
  };
  ws.onclose=()=>{
   clearInterval(pulse);if(c!==room||c.ws!==ws)return;
   c.ready=false;syncButton(c);setTimeout(()=>controls(c),3500)
  }
 }
 function picture(){
  const c=room;if(!c||c.host)return;
  c.watching=Date.now();c.card=$('.explain');c.turn=crypto.randomUUID();
  syncButton(c)
 }
 function syncButton(c){
  if(c!==room)return;
  if(!c.host){
   const b=$('.explain .nextPicture');
   if(b)b.hidden=!c.manual&&Date.now()-c.watching<5500;
  }else if($('#advance')){
   c.confirm?.();
   $('#advance').hidden=!c.turn||!c.ready;
   if($('#manualNote'))$('#manualNote').hidden=!c.onBoard||!!(c.ready&&c.turn);
  }
 }
 function highlight(c,f){
  c.onBoard=f.part!=null;
  c.turn=c.onBoard?f.turn:null;
  syncButton(c);
  const target=f.part!=null?'section[data-part="'+Number(f.part)+'"]':f.step!=null?'li[data-step="'+Number(f.step)+'"]':'';
  const reader=$('#reader');
  const current=target&&Number(f.lesson)===c.num-1?reader.querySelector(target):null;
  reader.querySelectorAll('.reading').forEach(el=>{if(el!==current)el.classList.remove('reading')});
  current?.classList.add('reading');
  if(current&&!c.located){
   c.located=true;
   if(Number(f.part)>0&&!reader.scrollTop)current.scrollIntoView({block:'start'})
  }
  $('#locate').disabled=!current
 }
 function classroom(c){
  const i=c.num-1;
  $('#monitor').innerHTML='<dialog id="classroom" aria-label="Общий урок"><div class="roomTop"><b>'+names[c.p]+' · № '+c.num+'</b><b id="roomState">Жду подключения</b>'+btn('focusScreen','Увеличить')+btn('closeRoom','Завершить сессию')+'</div><div class="lessonWorkspace"><div class="playerPane"><div class="watchTop"><b id="caption">Ученик входит на свою планету</b><span id="manualNote" hidden>«Дальше» у ученика</span>'+btn('advance','К заданиям →','yellow')+'</div><div id="screen"></div></div><div class="readerPane"><div class="readerTop"><b>Мой текст</b>'+btn('locate','К шагу ученика')+'</div><div id="reader" tabindex="0">'+boards.script(i,false)+'</div></div></div></dialog>';
  const modal=$('#classroom');
  $('#advance').hidden=true;$('#locate').disabled=true;
  const close=()=>{if(c!==room)return;stop();$('#liveState').textContent='Сессия завершена';$('#connect').disabled=false};
  event('closeRoom',close);
  modal.oncancel=e=>{e.preventDefault();if(modal.classList.contains('wide'))$('#focusScreen').click()};
  event('advance',()=>c.advance?.());
  event('locate',()=>$('#reader .reading')?.scrollIntoView({block:'start'}));
  event('focusScreen',()=>{
   const wide=modal.classList.toggle('wide');
   $('#focusScreen').textContent=wide?'Вернуть текст':'Увеличить'
  });
  modal.showModal();
  c.resize=new ResizeObserver(()=>{if(c===room&&c.frame)fit(c.frame)});
  c.resize.observe($('#screen'))
 }
 function fit(f){
  const screen=$('#screen'),iframe=screen?.querySelector('iframe');
  if(!iframe)return;
  const w=Math.min(1220,Math.max(320,Number(f.width)||1000)),h=Math.max(210,Math.min(2800,Number(f.height)+42));
  const scale=Math.min(screen.clientWidth/w,screen.clientHeight/h,1.35);
  Object.assign(iframe.style,{width:w+'px',height:h+'px',transform:'scale('+scale+')',top:Math.max(0,(screen.clientHeight-h*scale)/2)+'px',left:Math.max(0,(screen.clientWidth-w*scale)/2)+'px'})
 }
 function hide(){offer='';$('#joinBar')?.remove()}
 function stop(send=true){
  const c=room;room=null;hide();next=0;pointer=null;lastEvent='';lastCard=null;
  c?.resize?.disconnect();c?.ws?.close();$('#classroom')?.close();
  const nextButton=$('.nextPicture');if(nextButton)nextButton.hidden=false;
  if(c&&send)call('end',c).catch(()=>{});
  if($('#monitor'))$('#monitor').replaceChildren();
 }
 function banner(label,button,action){
  let b=$('#joinBar');
  if(!b){b=document.createElement('aside');b.id='joinBar';app.before(b)}
  b.innerHTML='<b id="liveLabel">'+esc(label)+'</b>'+btn('join',button,'yellow');event('join',action)
 }
 async function invite(){
  if(!names[role]||!data.look||document.hidden||$('#code')||Date.now()<next)return;
  next=Date.now()+3200;
  const p=role,t=token,r=await call('ask',{p});
  if(token!==t||room)return;
  if(!r.id){hide();return}
  if(r.id===offer)return;
  offer=r.id;
  banner('Урок '+r.num+' · Учитель увидит задания и твой ввод','Подключиться',async()=>{
   if(room||offer!==r.id)return;
   $('#join').disabled=true;
   const c={p,id:r.id,num:r.num};
   try{
    const reply=await call('join',c);
    if(!reply.secret||t!==token){hide();return}
    c.key=await keyFor(reply.secret);
    if(t!==token||offer!==c.id)return;
    room=c;controls(c);pointer=null;lastEvent='';banner('С учителем','Отключиться',()=>stop());
    begin(c.num-1)
   }catch{hide();next=0}
  })
 }
 function capture(){
  const card=$('.game');
  if(!card||card.querySelector('[type=password]'))return {text:$('.pilot')?.textContent||'Пауза'};
  if(lastCard!==card){pointer=null;lastEvent='';lastCard=card}
  const copy=card.cloneNode(true),fields=card.querySelectorAll('input,textarea,select');
  copy.querySelectorAll('input,textarea,select').forEach((el,i)=>{
   const f=fields[i];
   if(el.tagName==='SELECT'){[...el.options].forEach((o,j)=>o.toggleAttribute('selected',j===f.selectedIndex))}
   else if(el.tagName==='TEXTAREA')el.textContent=f.value.slice(0,200);
   else el.setAttribute('value',f.value.slice(0,200));
   if(f===document.activeElement)el.style.outline='4px solid #fc9c32'
  });
  copy.querySelectorAll('audio,video,iframe,script,style,object,embed,img').forEach(el=>el.remove());
  copy.querySelectorAll('#drawing path').forEach(el=>el.setAttribute('d',(el.getAttribute('d')||'').replace(/(\.\d)\d+/g,'$1').slice(-26000)));
  const html=copy.outerHTML;
  return {lesson:card.dataset.lesson,part:card.dataset.part,step:card.dataset.step,turn:room.ready&&room.card===card?room.turn:null,text:$('.pilot')?.textContent+(card.dataset.part!=null?' · Картинка '+(Number(card.dataset.part)+1):' · '+lastEvent),html:html.length<45000?html:'<h2>'+esc(card.innerText.slice(0,500))+'</h2>',pointer,width:card.offsetWidth+16,height:card.offsetHeight}
 }
 for(const name of ['pointermove','pointerdown','click','input','contextmenu','wheel'])document.addEventListener(name,e=>{
  if(!room||room.host)return;
  const card=e.target.closest?.('.game');if(!card)return;
  if(lastCard!==card){lastCard=card;pointer=null;lastEvent=''}
  if(e.clientX!=null&&e.clientX+e.clientY){
   const b=card.getBoundingClientRect();pointer=[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]
  }
  if(name==='click'||name==='contextmenu')lastEvent=(name==='click'?'Щелчок':'Правая кнопка')+' '+(e.target.closest('button')?.innerText||'').slice(0,40);
  if(name==='input')lastEvent='Ввод · '+e.target.value.slice(0,70);
  if(name==='wheel')lastEvent='Прокрутка'
 },{capture:true,passive:true});
 async function transmit(c){
  const raw=JSON.stringify(capture());
  if(raw===c.last&&Date.now()-c.sent<2200)return;
  const extra={};
  if(raw!==c.last){
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},c.key,new TextEncoder().encode(raw));
   extra.frame=encode(iv)+encode(new Uint8Array(cipher))
  }
  if(c!==room)return;
  const r=await call('send',c,extra);if(c!==room)return;
  if(r.closed){stop(false);return}
  c.last=raw;c.sent=Date.now();c.manual=r.age>9;syncButton(c);
  $('#liveLabel').textContent=r.age>9?'Жду учителя…':'С учителем'
 }
 function safeCard(markup){
  // Treat every frame as untrusted even after authenticated transport.
  const template=document.createElement('template');
  template.innerHTML=String(markup);
  for(const node of template.content.querySelectorAll('*')){
   if(!/^(div|section|h2|h3|p|label|button|b|i|span|input|textarea|select|option|strong|table|tbody|tr|th|td|svg|g|circle|ellipse|rect|path|polyline|text|br|form)$/i.test(node.localName)){
    node.remove();continue
   }
   for(const a of [...node.attributes]){
    if(!/^(class|id|style|inert|hidden|disabled|readonly|selected|value|placeholder|rows|viewBox|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-dasharray|x|y|width|height|d|cx|cy|rx|ry|r|points|font-size|text-anchor|transform)$/i.test(a.name)||/url\s*\(/i.test(a.value))node.removeAttribute(a.name)
   }
  }
  return template.innerHTML
 }
 function display(f){
  const c=room;highlight(c,f);c.frame=f;
  $('#caption').textContent=f.text;
  const screen=$('#screen');
  if(!f.html){screen.replaceChildren();delete screen.dataset.width;return}
  if(!screen.firstChild||screen.dataset.width!==String(f.width)){
   screen.dataset.width=String(f.width);
   screen.innerHTML='<iframe title="Задание ученика" sandbox="" tabindex="-1" referrerpolicy="no-referrer"></iframe>'
  }
  const iframe=screen.firstChild;fit(f);
  const css=Array.from(document.styleSheets,s=>Array.from(s.cssRules,r=>r.cssText).join('')).join('');
  const dot=f.pointer?'<b style="position:absolute;z-index:100;background:#e84062;box-shadow:0 0 0 4px white;width:21px;height:21px;border-radius:50%;left:'+Number(f.pointer[0])*100+'%;top:'+Number(f.pointer[1])*100+'%"></b>':'';
  iframe.srcdoc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';form-action \'none\';base-uri \'none\'"><style>'+css+'body{background:transparent!important;min-height:0}#app{min-height:0;display:block;padding:8px}.game{position:relative;margin:0 auto}</style><main id="app">'+safeCard(f.html).replace(/<\/section>$/,()=>dot+'</section>')+'</main>'
 }
 async function read(c){
  const r=await call('read',c,{seq:c.seq});if(c!==room)return;
  if(r.closed){stop(false);$('#liveState').textContent='Урок завершён';return}
  $('#liveState').textContent=r.age==null?'Жду подключения ученика':r.age>8?'Связь прервалась · последний кадр':'● Ученик подключён';
  $('#roomState').textContent=$('#liveState').textContent;
  if(!r.frame)return;
  const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(r.frame.slice(0,16))},c.key,bytes(r.frame.slice(16)));
  if(c!==room)return;
  display(JSON.parse(new TextDecoder().decode(buf)));c.seq=r.seq
 }
 async function open(p,i){
  const c={p,host:true,num:i+1},secret=encode(crypto.getRandomValues(new Uint8Array(32))),t=token;
  const el=$('#connect');el.disabled=true;$('#liveState').textContent='Открываю…';
  try{
   c.key=await keyFor(secret);
   const r=await call('open',c,{secret,num:i+1});if(!r.id)throw Error();
   c.id=r.id;
   if(t!==token||!el.isConnected)return;
   room=c;
   classroom(c);controls(c);$('#liveState').textContent='Жду подключения ученика'
  }catch{if(room===c)stop();if(el.isConnected){$('#liveState').textContent='Не удалось подключиться. Попробуйте ещё раз.';el.disabled=false}}
 }
 setInterval(async()=>{
  if(local||!token||busy||typeof cloud==='undefined')return;
  busy=true;const c=room;
  try{
   if(!c)await invite();else if(c.host)await read(c);else await transmit(c)
  }catch{
   if(c===room&&c){const label=$(c.host?'#roomState':'#liveLabel');if(label)label.textContent='Проверяю связь…';if(!c.host){c.manual=true;syncButton(c)}}
  }finally{busy=false;if(c?.host&&!room&&$('#connect'))$('#connect').disabled=false}
 },360);
 window.addEventListener('pagehide',()=>stop());
 return {open,stop,picture,connected:()=>!!room}
})();

'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const cloud={"url":"https://xntzeuxcmpxycfwzwipx.supabase.co","key":"sb_publishable_pMY_OUuU7d0aNTEo0llAqg_NaVH9Uf2"};
const app=$('#app'), local=!cloud, names={moon:'Луна',mars:'Марс'};
const toys=['','🧸','🪁','⚽','🎸','🛹','🎈','🦄','🪀','🦖','🚁','🎺','🎨','🏆','👑','🎲','🎮','🛼','🎻','🦕','🛸','🥁','🎠','🪩','🚂','🧩','🏎️','💎','🪐','🧁','🚀','🏰','🌈'];
const icons={home:'<path d="M3 11 12 3 21 11V21H15V14H9V21H3Z"/>',exit:'<path d="M10 3H3V21H10M8 12H22M16 6L22 12 16 18"/>'};
const ico=k=>'<svg width="32" height="32" viewBox="0 0 25 25" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[k]+'</svg>';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(id,label,c='')=>'<button id="'+id+'" class="'+c+'">'+label+'</button>';
const planet=p=>'<span class="planet '+p+'"></span>';
const cat=(skin=0,toy=0)=>'<div class="cat skin'+skin+'"><img alt="" src="cat.svg">'+(toy?'<span class="toy">'+toys[toy]+'</span>':'')+'</div>';
const info=(role,i)=>course.lessons[course.routes[role][i]];
const list=(role,i)=>info(role,i).stages.flatMap(s=>s.tasks);
const solved=(data,i,n)=>!!data[i+'-'+n]?.ok;
const count=(role,data,i)=>list(role,i).filter((t,n)=>solved(data,i,n)).length;
const complete=(role,data,i)=>i<course.prior[role]||count(role,data,i)===list(role,i).length;
const earned=(role,data)=>course.routes[role].filter((_,i)=>complete(role,data,i)).length;
const event=(id,fn)=>{const el=$('#'+id);if(el)el.onclick=fn};
const randStars=Array.from({length:105},(_,i)=>'<i style="left:'+(i*61.545%100)+'%;top:'+(i*i*3.456%100)+'%;width:'+(i%4+2)+'px"></i>').join('');
$('.sky').innerHTML=randStars+'<div class="saturn"></div><div class="terrain"></div>';
let role,token,data={},lesson,step,queue=[],sending=false,poll=null,active=false;
function page(html,c=''){
 clearInterval(poll); active=false;
 app.className=c; app.innerHTML=html; window.scrollTo(0,0);
 event('send',sendFile);event('exit',previewRoute?()=>window.close():logout);event('home',hub);syncLabel();
}
function gameHeader(title,back=true){
 return '<header>'+(back?btn('home',ico('home')+'<span>Домой</span>','glass'):'')+'<b class="pilot">'+(data.look?cat(data.look.skin,data.look.toy):'')+title+'</b><span id="sync"></span>'+(previewRoute?'<b>Демо · без сохранения</b>':role!=='teacher'?btn('send','Скачать прогресс','glass'):'')+btn('exit','Выйти','glass')+'</header>';
}
function sendFile(){
 if(!names[role])return;
 download(names[role]+' — прогресс.json',JSON.stringify({format:'kosmokot-3',pilot:role,progress:{...data,version:3}},null,2),'application/json')
}
async function api(body={},tok=token){
 if(!cloud)throw Error('offline');
 const r=await fetch(cloud.url+'/rest/v1/rpc/kosmokot',{
  method:'POST',headers:{'Content-Type':'application/json',apikey:cloud.key},
  body:JSON.stringify({payload:{...body,edition:'map'},session_key:tok||''}),signal:AbortSignal.timeout(14000),referrerPolicy:'no-referrer'
 });
 if(!r.ok)throw Error('network');
 const reply=await r.json();
 if(reply.error)throw Error(String(reply.error));
 return reply;
}function syncLabel(){
 const el=$('#sync');if(el)el.textContent=local?'На устройстве':queue.length?(sending?'Сохраняю…':'Жду сеть'):'';
}
function record(item,value){if(previewRoute){data[item]={...value,time:Date.now()};return}
 data[item]={...value,time:Date.now()};
 if(local){localStorage.setItem('kosmokot:map:local:'+role,JSON.stringify(data));return}
 queue.push({item,value});localStorage.setItem('kosmokot:map:pending:'+role,JSON.stringify(queue));pump();
}
async function pump(){
 if(sending||!queue.length||!token)return;
 sending=true;syncLabel();
 try{
  while(queue.length){
   await api({update:queue[0]});
   queue.shift();localStorage.setItem('kosmokot:map:pending:'+role,JSON.stringify(queue));
  }
 }catch(e){if(e.message==='401'){sessionStorage.removeItem('kosmokot:pilot');token=null;login(role,'Введи код ещё раз')}}
 finally{sending=false;syncLabel()}
}
setInterval(pump,6000);
window.addEventListener('beforeunload',e=>{if(queue.length){e.preventDefault();e.returnValue=true}});
function logout(){
 liveStop();
 if(queue.length&&token){pump();return}
 if(token&&!local)api({logout:true},token).catch(()=>{});sessionStorage.removeItem('kosmokot:pilot');role=null;token=null;data={};queue=[];
 history.replaceState(null,'',location.pathname);landing();
}
function liveStop(){if(typeof meeting!=='undefined')meeting.stop()}
function friend(leni=false){
 const name=leni?'Лени':'Гриша';
 const face=leni?
 '<path fill="#7175cc" d="M66 132Q13 127 24 93Q29 84 34 99Q39 83 44 99Q56 93 51 107L82 107M146 122Q188 80 192 127Q202 154 175 168L154 148"/>'+
 '<path fill="#873daa" d="M64 104Q115 85 155 108L170 164Q161 202 118 188L100 189Q50 206 54 158Z"/>'+
 '<path fill="#bfadec" d="M59 106L72 98L94 142H138L147 101L161 104L153 166Q120 191 80 163Z"/>'+
 '<path fill="#8d8ae7" d="M53 98Q20 49 82 25L75 14L99 19L103 6L118 19Q180 17 184 75Q194 132 120 135Q77 133 53 98Z"/>'+
 '<path fill="#e2e5fc" stroke="none" d="M114 57Q141 33 170 63Q192 101 141 122Q104 136 71 107Q43 81 72 57Q92 39 114 57"/>'+
 '<path stroke="#7064bf" stroke-width="26" d="M63 89L89 73M145 73L170 87"/><path fill="#343066" d="M103 88Q114 84 127 88Q117 106 103 88"/><path fill="none" d="M105 105Q115 114 126 104"/>'+
 '<g fill="#32254a"><circle cx="87" cy="73" r="11"/><circle cx="144" cy="73" r="11"/></g><g stroke="none" fill="white"><circle cx="91" cy="69" r="4.7"/><circle cx="148" cy="69" r="4.7"/></g><circle cx="116" cy="157" r="13" fill="#ffda59"/>':
 '<path fill="#42316f" d="M52 136L22 112L39 97L19 74L45 68L28 46L60 43L59 18L89 27L105 9L125 36"/>'+
 '<path fill="#ff566d" d="M74 182Q22 187 9 139Q32 158 57 133C8 42 100 8 152 36Q179 50 177 80C229 93 204 148 147 142Q175 210 74 182Z"/>'+
 '<path fill="#3956ce" d="M57 115Q92 147 155 133L169 178Q126 199 63 178Z"/><path fill="#8bacff" d="M59 122L39 148L58 159L77 137M151 138Q190 169 188 130L167 122Z"/>'+
 '<path fill="#303273" d="M79 176Q49 191 74 198L99 197L100 180M129 180Q122 206 151 199Q183 197 152 174"/><path fill="#ffca55" d="M63 123Q96 140 151 139L115 169Z"/>'+
 '<ellipse cx="93" cy="74" rx="24" ry="27" fill="white"/><ellipse cx="148" cy="71" rx="22" ry="25" fill="white"/><circle cx="98" cy="79" r="12" fill="#28244c"/><circle cx="152" cy="75" r="11" fill="#28244c"/><g fill="white" stroke="none"><circle cx="102" cy="74" r="5"/><circle cx="156" cy="71" r="5"/></g><ellipse fill="#ff9992" stroke="none" cx="70" cy="109" rx="15" ry="8"/><path d="M111 111Q124 132 153 116M174 101l2 -3M189 103l2 -2" fill="none"/>';
 return '<svg class="friend" viewBox="0 0 220 208" role="img" aria-label="'+name+'"><g stroke="#27234e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+face+'</g></svg>'
}
function badges(p,d){
 return course.badges.map((name,k)=>k===0||Array.from({length:4},(_,j)=>complete(p,d,4*(k-1)+j)).every(Boolean)?name:'').filter(Boolean)
}
function pieces(l,k){
 return '<div class="pieces" aria-label="Части предмета"><span>'+l.supply+'</span>'+[0,1,2,3].map(i=>'<i class="'+(i<k?'filled':'')+'"></i>').join('')+'<b>'+k+' / 4</b></div>'
}
function passport(){
 const got=badges(role,data);
 page(gameHeader('Мои значки · '+got.length+' / 9')+'<section class="panel recap"><div class="duo">'+friend()+friend(true)+'</div><h2>Гриша и Лени</h2><p>Помоги нам вернуться домой! Собери 9 значков.</p><div class="badgeGrid">'+course.badges.map((v,i)=>'<div>'+(got.includes(v)?'🏅':'🔒')+' '+v+(i?' · '+(4*i-3)+'–'+i*4+'<p>'+Array.from({length:4},(_,j)=>{const a=(i-1)*4+j;return complete(role,data,a)?info(role,a).supply:'▫️'}).join(' ')+'</p>':'')+'</div>').join('')+'</div></section>')
}
function landing(){
 page('<section class="hero"><div class="lead"><h1>Космокот</h1><h2>Выбери планету</h2><div class="routes">'+
 Object.keys(names).map((p,i)=>btn(p,planet(p)+names[p],'route '+p)).join('')+'</div></div><div class="float">'+cat()+'<div class="duo guests">'+friend()+friend(true)+'</div></div></section><footer>'+(local?'<b>Прогресс на этом устройстве</b>':btn('teacher','Учителю','glass'))+'</footer>','landing');
 if(local)for(const p of Object.keys(names)){
   const saved=JSON.parse(localStorage.getItem('kosmokot:map:local:'+p)||'{}');
   if(saved.look)$('.route.'+p+' .planet').innerHTML=cat(saved.look.skin);
 } for(const p of ['moon','mars','teacher'])event(p,()=>login(p));
}
function login(p,msg=''){
 if(local){if(names[p])start(p,'local');else landing();return}
 liveStop();
 let adult=p==='teacher';
 page('<section class="panel compact">'+(adult?'':planet(p))+'<h2>'+(adult?'Кабинет учителя':names[p])+'</h2><form><input id="code" type="password" aria-label="Код" placeholder="'+(adult?'Пароль':'Твой код')+'" '+(adult?'autocomplete="current-password"':'maxlength="5" inputmode="numeric" autocomplete="off"')+'><div id="msg" role="status">'+msg+'</div><div class="actions"><button type="button" id="cancel">Назад</button>'+btn('enter','Войти','yellow')+'</div></form></section>');
 event('cancel',()=>{queue=[];landing()});
 const input=$('#code');input.focus();
 if(!adult)input.oninput=()=>input.value=input.value.replace(/\D/g,'');
 $('form').onsubmit=async e=>{
  e.preventDefault();$('#enter').disabled=true;
  try{
   const result=await api({login:p,code:input.value});
   if(!input.isConnected)return;
   await start(p,result.token);
  }catch(err){
   if(!input.isConnected)return;
   $('#msg').textContent=err.message==='429'?'Подожди 2 минуты':err.message==='401'?'Проверь код':'Проверь связь';input.select();$('#enter').disabled=false;
  }
 };

}
async function start(p,t){
 const all=local?Object.fromEntries(['moon','mars'].map(k=>[k,JSON.parse(localStorage.getItem('kosmokot:map:local:'+k)||'{}')])):await api({},t);
 role=p;token=t;
 if(local)history.replaceState(null,'',location.pathname+'#'+(location.hash.startsWith('#'+p+'/home/')?location.hash.slice(1):p));
 if(!local)sessionStorage.setItem('kosmokot:pilot',JSON.stringify({p,t}));
 if(p==='teacher'){teacher(all);return}
 data=all[p];queue=local?[]:JSON.parse(localStorage.getItem('kosmokot:map:pending:'+p)||'[]');
 for(const e of queue)data[e.item]=e.value;pump();
 if(!local&&names[p]){
  const localKey='kosmokot:map:local:'+p,prior=JSON.parse(localStorage.getItem(localKey)||'null');
  if(prior?.look&&!localStorage.getItem(localKey+':asked')){
    page('<section class="panel compact"><h2>Здесь есть старая игра</h2><h3>'+names[p]+'</h3>'+btn('transfer','Перенести мой прогресс','yellow')+btn('fresh','Не переносить')+'</section>');
    await new Promise(resolve=>{
     event('fresh',resolve);
     event('transfer',()=>{
      for(const [key,value] of Object.entries(prior)){
       if(!data[key]&&/^(look|room|practice-[0-3]-[0-7]|(hw-)?[0-9]{1,2}-[0-9]{1,2})$/.test(key))record(key,value)
      }
      resolve()
     })
    });
    localStorage.setItem(localKey+':asked','1');
  }
 }
 const path=location.hash.slice(1).split('/');
 const requested=Number(path[2])-1;
 if(path[0]===p&&path[1]==='home'&&Number.isInteger(requested)&&course.routes[p][requested]){
   if(!data.look){wardrobe(true);$('#save').addEventListener('click',()=>recap(requested))}
   else recap(requested);
 }else if(!data.look)wardrobe(true);else hub();
}
function wardrobe(first=false){
 let {skin=role==='moon'?0:3,toy=0}=data.look||{};
 const max=Math.max(data.legacyReward||0,data.look?.toy||0,...(data.room?.places||[]).map(x=>x-3),earned(role,data));
 const draw=()=>{
 page(gameHeader(first?'Выбери кота':'Мои игрушки',!first)+'<section class="split"><div class="preview">'+cat(skin,toy)+'</div><div class="panel"><div class="skins">'+[0,1,2,3].map(i=>btn('skin'+i,cat(i),i===skin?'chosen':'')).join('')+'</div>'+
 (first?'':'<div class="toys">'+toys.slice(0,max+1).map((t,i)=>btn('toy'+i,t||'×',i===toy?'chosen':'')).join('')+(max<course.routes[role].length?'<div class="locked">🔒 '+toys[max+1]+'</div>':'')+'</div>')+btn('save',first?'В полёт!':'Готово','yellow')+'</div></section>');
 $$('.skins button').forEach((el,i)=>{el.setAttribute('aria-label',['Рыжий','Розовый','Мятный','Голубой'][i]);el.onclick=()=>{skin=i;draw()}});
 $$('.toys button').forEach((el,i)=>el.onclick=()=>{toy=i;draw()});
 event('save',()=>{record('look',{skin,toy});hub()})
 };draw();
}
const homeworkKey=(i,n)=>'hw-'+i+'-'+n;
const homeCount=(p,d,i)=>info(p,i).home.filter((_,n)=>d[homeworkKey(i,n)]?.ok).length;
function homeworkList(){
 const ids=course.routes[role];
 page(gameHeader('Домашние задания')+'<div class="lessonlist">'+ids.map((_,i)=>{
  const n=homeCount(role,data,i);
  return btn('hw'+i,(i+1)+'. '+info(role,i).title+'<b>'+(n===3?'✓':n+' / 3')+'</b>',complete(role,data,i)&&n<3?'due':'')
 }).join('')+'</div>');
 document.querySelectorAll('.lessonlist button').forEach((el,i)=>el.onclick=()=>recap(i))
}
function recap(i){
 const l=info(role,i),n=homeCount(role,data,i);
 page(gameHeader('Урок '+(i+1))+'<section class="panel recap"><div class="prompt"><h2>'+esc(l.title)+'</h2></div><ul>'+l.notes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><div class="actions">'+btn('allHW','Все задания')+btn('solveHW',n===3?'Повторить':n?'Продолжить · '+n+'/3':'Домашнее задание','yellow')+'</div></section>');
 event('allHW',homeworkList);
 event('solveHW',()=>{lesson=i;step=Math.max(0,l.home.findIndex((_,j)=>!data[homeworkKey(i,j)]?.ok));run(true)})
}
function homeResult(){
 const l=info(role,lesson);
 const attempts=l.home.map((_,n)=>data[homeworkKey(lesson,n)]);
 const help=attempts.map((v,n)=>v.errors||v.hints?n+1:0).filter(Boolean);
 page(gameHeader('Домашняя работа')+'<section class="panel recap"><h2>Готово! 3 из 3</h2><div class="badge">🏅</div>'+
 (help.length?'<h3>Можно повторить · '+help.join(', ')+'</h3>':'<h3>С первой попытки!</h3>')+
 '<div class="actions">'+btn('review','Памятка')+btn('go','Готово','yellow')+'</div></section>');
 event('review',()=>recap(lesson));event('go',hub)
}
function hub(){
 const n=course.routes[role].findIndex((_,i)=>!complete(role,data,i));
 const total=earned(role,data),idx=n===-1?course.routes[role].length-1:n;
 page(gameHeader(names[role]+'　★ '+total+' / '+course.routes[role].length,false)+'<section class="split"><div class="preview float">'+cat(data.look.skin,data.look.toy)+btn('passport',friend()+'🏅 '+badges(role,data).length+' / 9'+friend(true),'pass')+'</div><div class="panel"><h3>Урок '+(idx+1)+'</h3><h2>'+info(role,idx).title+'</h2><div class="stack">'+btn('go',n===-1?'Повторить':count(role,data,idx)?'Продолжить':'Начать','yellow')+btn('map','Все уроки')+btn('homework','Домашние задания','homework')+btn('practice','Тренажёр печати')+'<div class="actions cabinNav">'+btn('toys','Мой кот')+btn('room','Комната')+'</div>'+'</div></div></section>');
 event('passport',passport);event('homework',homeworkList);event('go',()=>begin(idx));event('map',mapScreen);event('room',room);event('practice',()=>practice());event('toys',()=>wardrobe());
}
function mapScreen(){
 page(gameHeader('Все уроки')+'<div class="lessonlist">'+course.routes[role].map((id,i)=>btn('l'+i,(i+1)+'. '+info(role,i).title+'<b>'+(i<course.prior[role]?'Пройдено ранее':complete(role,data,i)?'★':count(role,data,i)+' / '+list(role,i).length)+'</b>')).join('')+'</div>');
 $$('.lessonlist button').forEach((b,i)=>b.onclick=()=>begin(i));
}
function begin(i){
 lesson=i;step=Math.max(0,list(role,i).findIndex((t,n)=>!solved(data,i,n)));
 seePicture(Math.floor(step/3))
}
function seePicture(j){
 const next=step===0?'mission':'go';
 const l=info(role,lesson);
 page(gameHeader('Урок '+(lesson+1))+'<section class="panel game explain" data-part="'+j+'" data-lesson="'+lesson+'">'+boards.picture(lesson,j)+'<div class="actions">'+(j?pieces(l,j):'')+btn(next,'Дальше','yellow nextPicture')+'</div></section>');
 event(next,()=>run());
 if(typeof meeting!=='undefined')meeting.picture()
}
function run(home=false){
 const l=info(role,lesson);
 const stages=home?[{title:'Дома',tasks:l.home}]:l.stages;
 const tasks=home?l.home:list(role,lesson), t=tasks[step],key=home?homeworkKey(lesson,step):lesson+'-'+step;
 const stage=stages.findIndex(s=>s.tasks.includes(t));
 const stats={ok:false,errors:data[key]?.errors||0,hints:data[key]?.hints||0};
 const was=complete(role,data,lesson);
 let done=false;
 page(gameHeader((lesson+1)+' · '+stages[stage].title)+'<section class="panel game" data-lesson="'+lesson+'" data-step="'+(home?12+step:step)+'"><div class="meter" aria-label="Ход урока">'+stages.map((s,i)=>'<i class="'+(i<stage?'past':i===stage?'now':'')+'"></i>').join('')+'<b>'+(step+1)+' / '+tasks.length+'</b></div><div class="prompt"><h2>'+esc(t.q)+'</h2></div><div id="task"></div><div class="bar"><span id="status" role="status"></span>'+btn('hint','Подсказка','pale')+btn('check','Проверить','yellow')+'</div></section>');
 active=true;
 const status=$('#status'),check=$('#check'),hint=$('#hint');
 const write=()=>{if(!data[key]?.ok)record(key,{...stats})};
 function mark(message,art,score){
  if(done||!status.isConnected)return;
  if(message){
   status.textContent=message;status.className='oops';stats.errors=Math.min(999,stats.errors+1);write();return;
  }
  done=true;stats.ok=true;if(art)stats.art=art;if(score){stats.score=score;stats.errors=Math.min(999,score.miss)}write();
  status.textContent=['Верно!','Отлично!','Получилось!','Супер!'][step%4];status.className='ok';
  $('#task').inert=true;hint.remove();check.hidden=false;check.textContent=step===tasks.length-1?'Финиш':'Дальше';check.onclick=()=>{
   step++;
   if(home){if(step===tasks.length)homeResult();else run(true);return}
   if(step===tasks.length){finish(was);return}
   if(!stages[stage].tasks.includes(tasks[step]))seePicture(stage+1);else run()
  };
  if(['scene','paint','table','film','slides','build'].includes(t.kind)){
   check.insertAdjacentHTML('beforebegin',btn('projectFile','Скачать работу','pale'));
   event('projectFile',()=>saveProject(t))
  }
  check.focus({preventScroll:true});check.scrollIntoView({block:'nearest'});
 }
 const help=renderTask(t,mark,check);
 hint.onclick=()=>{stats.hints=Math.min(999,stats.hints+1);write();status.className='';status.textContent=help};
}
function finish(was){
 const n=earned(role,data);
 page(gameHeader('Урок пройден')+'<section class="split"><div class="preview float">'+cat(data.look.skin,was?data.look.toy:n)+'</div><div class="panel">'+pieces(info(role,lesson),4)+'<h2>'+(was?'Отличная работа!':'Новая игрушка!')+'</h2><div class="badge">'+(was?'⭐':toys[n])+'</div><h3>'+(badges(role,data).length===9?'Гриша и Лени дома!':badges(role,data).includes(course.badges[1+info(role,lesson).m])?'🏅 '+course.badges[1+info(role,lesson).m]:'До значка · '+Array.from({length:4},(_,j)=>4*info(role,lesson).m+j).filter(j=>!complete(role,data,j)).length)+'</h3><div class="actions">'+btn('take',was?'Домой':'Взять','yellow')+btn('decorate','В комнату')+btn('recap','Памятка и задание')+btn('material','Повторить')+'</div></div></section>');
 event('recap',()=>recap(lesson));event('decorate',room);event('take',()=>{if(!was)record('look',{skin:data.look.skin,toy:n});hub()});event('material',()=>begin(lesson));
}
function room(){
 const max=Math.max(data.legacyReward||0,data.look?.toy||0,...(data.room?.places||[]).map(x=>x-3),earned(role,data)),unlocked=Math.min(3,Math.floor(max/2));
 const decor=['','🪴','💡','📚',...toys.slice(1,max+1)];
 const saved=data.room||{};
 let wall=Math.min(saved.wall||0,unlocked);
 let places=(saved.places||[1,0,0,3,2,0,0,0]).map(x=>decor[x]?x:0);
 let selected=null;
 const positions=[[10,20],[23,20],[10,47],[23,47],[77,42],[90,42],[23,78],[78,80]];
 const coords=(x,y)=>'left:'+x+'%;top:'+y+'%';
 const walls=['#ada6ff','#82ddd9','#ffb9cf','#ffce7b'];
 const scenery=`<svg viewBox="0 0 960 500" width="100%" aria-hidden="true">
 <defs>
 <linearGradient id="glow" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".46"/><stop offset="1" stop-color="#3d307c" stop-opacity=".24"/></linearGradient>
 <linearGradient id="floor" x2="0" y2="1"><stop stop-color="#cba4dc"/><stop offset="1" stop-color="#f8c995"/></linearGradient>
 <linearGradient id="port" x2=".4" y2="1"><stop stop-color="#101848"/><stop offset="1" stop-color="#563aa5"/></linearGradient>
 <clipPath id="window"><rect x="352" y="46" width="256" height="171" rx="72"/></clipPath>
 </defs>
 <path fill="url(#glow)" d="M0 0h960v345H0Z"/>
 <path stroke="#fff" opacity=".23" stroke-width="9" d="M26 0v340M934 0v340M320 0v340M640 0v340"/>
 <path fill="url(#floor)" d="M0 331h960v169H0Z"/>
 <g fill="none" stroke="#ad7399" stroke-width="3" opacity=".35"><path d="M0 372h960M0 428h960M70 500l108-170m148 0-58 170m212 0V334m205 166-54-170m142 0 122 170"/></g>
 <path d="M0 326h960" stroke="#665283" stroke-width="25"/><path d="M0 324h960" stroke="#fff4e5" stroke-width="15"/>
 <g stroke="#46306e" stroke-width="6">
 <rect x="332" y="26" width="296" height="215" rx="90" fill="#9283d8"/>
 <rect x="332" y="19" width="296" height="215" rx="90" fill="#fff7e6"/>
 <rect x="352" y="46" width="256" height="171" rx="72" fill="url(#port)"/>
 </g>
 <g clip-path="url(#window)">
 <circle cx="559" cy="114" r="44" fill="#ffb571"/><path d="M532 94h36m-12 36h48" stroke="#ff8f61" stroke-width="10" stroke-linecap="round"/>
 <path d="M517 114q-75 58 51 9t30-17" stroke="#ffe487" fill="none" stroke-width="8"/>
 <circle cx="408" cy="230" r="98" fill="#89dcf9"/><circle cx="407" cy="249" r="104" fill="#6593fa"/>
 <path d="M368 153l-41 19 39 30 55-16 9-27Z" fill="#76e1b5"/>
 <g fill="white"><circle cx="452" cy="76" r="4"/><circle cx="482" cy="136" r="3"/><circle cx="408" cy="111" r="3"/><circle cx="386" cy="84" r="2"/><circle cx="534" cy="182" r="4"/></g>
 </g>
 <path d="M33 140H286M33 275H286M674 252H930" stroke="#4b3974" stroke-width="26" stroke-linecap="round"/>
 <path d="M33 137H286M33 272H286M674 249H930" stroke="#ffcc89" stroke-width="14" stroke-linecap="round"/>
 <g stroke="#473373" stroke-width="6">
 <rect x="686" y="257" width="234" height="97" rx="16" fill="#a087e8"/>
 <rect x="693" y="262" width="220" height="73" rx="12" fill="#fff4e1"/>
 <path d="M783 284h40" stroke="#a577aa" stroke-width="11" stroke-linecap="round"/>
 <ellipse cx="480" cy="417" rx="198" ry="63" fill="#7863c8"/><ellipse cx="480" cy="414" rx="172" ry="48" stroke="#ffd726" fill="#9488ef"/>
 <path d="M803 0v52"/><circle cx="803" cy="99" r="25" fill="#ffe385"/><path d="M745 98q11-54 58-54t58 54Z" fill="#ff996d"/>
 <ellipse cx="84" cy="418" rx="60" ry="12" stroke="none" fill="#5a346f" opacity=".24"/>
 <path d="M87 347Q0 326 12 275q49 1 77 56-3-67 41-81 17 42-22 81 31-37 65-19-13 34-77 43" fill="#55cda2"/>
 <path d="M40 339h100l-15 76H54Z" fill="#ff9784"/><rect x="34" y="335" width="109" height="24" rx="12" fill="#ffdfa1"/>
 </g></svg>`;
 page(gameHeader('Комната кота')+'<section class="roomPanel"><div class="roomView">'+scenery+
 '<div class="roomCat">'+cat(data.look.skin,0)+'</div>'+positions.map(([x,y],i)=>'<button aria-label="Место '+(i+1)+'" style="'+coords(x,y)+'" class="spot"></button>').join('')+
 '</div><div class="roomBox"><h3 id="roomHelp" role="status"></h3><div id="shelf"></div><div class="actions wallControls">'+walls.map((color,i)=>'<button class="wall" aria-label="Обои '+(i+1)+'" style="background:'+color+'" '+(i>unlocked?'disabled':'')+'>'+(i>unlocked?'🔒':'')+'</button>').join('')+btn('doneRoom','Готово','yellow')+'</div></div></section>','roomPage');
 function render(){
  $('.roomView').style.background=walls[wall];
  $$('.wall').forEach((el,i)=>el.classList.toggle('chosen',i===wall));
  $('#roomHelp').textContent=selected===null?'Выбери украшение':selected===0?'Что убрать?':'Куда поставить?';
  $('#shelf').innerHTML=decor.map((x,i)=>btn('decor'+i,x||'Убрать',selected===i?'chosen':'')).join('')+(max<course.routes[role].length?'<span class="locked">🔒 '+toys[max+1]+'</span>':'');
  $$('.spot').forEach((el,i)=>{
   el.textContent=decor[places[i]]||'＋';
   el.classList.toggle('occupied',!!places[i]);el.classList.toggle('moving',places[i]===selected&&selected>0);
   el.onclick=()=>{
    if(selected===null){selected=places[i]||null;render();return}
    const from=places.indexOf(selected);
    if(from>=0&&selected>0)places[from]=places[i];
    places[i]=selected;selected=null;persist()
   }
  });
  $$('#shelf button').forEach((el,i)=>el.onclick=()=>{selected=selected===i?null:i;render()});
 }
 function persist(){record('room',{places:places.slice(),wall});render()}
 $$('.wall').forEach((el,i)=>el.onclick=()=>{wall=i;persist()});event('doneRoom',hub);render();
}
window.addEventListener('hashchange',()=>location.reload());
(async()=>{
 if(launchPreview())return; if(window.planOnly){teacher({moon:{},mars:{}});return}
 const direct=location.hash.slice(1).split('/')[0];
 const saved=!local&&JSON.parse(sessionStorage.getItem('kosmokot:pilot')||'null');
 if(['moon','mars'].includes(direct)&&saved?.p!==direct){login(direct);return}
 if(saved&&!(location.hash==='#teacher'&&saved.p!=='teacher')){
  try{await start(saved.p,saved.t);return}catch{sessionStorage.removeItem('kosmokot:pilot')}
 }
 if(location.hash==='#teacher')login('teacher');else landing()
})();
