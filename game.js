'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const cloud={"url":"https://xntzeuxcmpxycfwzwipx.supabase.co","key":"sb_publishable_pMY_OUuU7d0aNTEo0llAqg_NaVH9Uf2"};
const app=$('#app'), local=!cloud, names={moon:'Луна',mars:'Марс'};
const toys=['','🧸','🪁','⚽','🎸','🛹','🎈','🦄','🪀','🦖','🚁','🎺','🎨','🏆','👑','🎲','🎮','🛼','🎻','🦕','🛸','🥁','🎠','🪩','🚂','🧩','🏎️','💎'];
const icons={home:'<path d="M3 11 12 3 21 11V21H15V14H9V21H3Z"/>',voice:'<path d="M3 9H7L12 4V20L7 15H3Z M16 8Q20 12 16 16M19 4Q26 12 19 20"/>',exit:'<path d="M10 3H3V21H10M8 12H22M16 6L22 12 16 18"/>'};
const ico=k=>'<svg width="32" height="32" viewBox="0 0 25 25" stroke="currentColor" fill="none" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[k]+'</svg>';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(id,label,c='')=>'<button id="'+id+'" class="'+c+'">'+label+'</button>';
const planet=p=>'<span class="planet '+p+'"></span>';
const cat=(skin=0,toy=0)=>'<div class="cat skin'+skin+'"><img alt="" src="cat.svg">'+(toy?'<span class="toy">'+toys[toy]+'</span>':'')+'</div>';
const info=(role,i)=>course.lessons[course.routes[role][i]];
const list=(role,i)=>info(role,i).stages.flatMap(s=>s.tasks);
const solved=(data,i,n)=>!!data[i+'-'+n]?.ok;
const count=(role,data,i)=>list(role,i).filter((t,n)=>solved(data,i,n)).length;
const complete=(role,data,i)=>count(role,data,i)===list(role,i).length;
const earned=(role,data)=>course.routes[role].filter((_,i)=>complete(role,data,i)).length;
const event=(id,fn)=>{const el=$('#'+id);if(el)el.onclick=fn};
const randStars=Array.from({length:105},(_,i)=>'<i style="left:'+(i*61.545%100)+'%;top:'+(i*i*3.456%100)+'%;width:'+(i%4+2)+'px"></i>').join('');
$('.sky').innerHTML=randStars+'<div class="saturn"></div><div class="terrain"></div>';
let role,token,data={},lesson,step,queue=[],sending=false,poll=null,active=false;
function page(html,c=''){
 clearInterval(poll); active=false; speechSynthesisSafe()?.cancel();
 app.className=c; app.innerHTML=html; window.scrollTo(0,0);
 event('send',sendFile);event('exit',logout);event('home',hub);syncLabel();
}
function speechSynthesisSafe(){return window.speechSynthesis}
function say(s){
 if(!speechSynthesisSafe())return;
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);u.lang='ru-RU';u.rate=.85;speechSynthesis.speak(u)
}
function gameHeader(title,back=true){
 return '<header>'+(back?btn('home',ico('home')+'<span>Домой</span>','glass'):'')+'<b class="pilot">'+(data.look?cat(data.look.skin,data.look.toy):'')+title+'</b><span id="sync"></span>'+(role!=='teacher'?btn('send','Скачать прогресс','glass'):'')+btn('exit','Выйти','glass')+'</header>';
}
function sendFile(){
 if(!names[role])return;
 download(names[role]+' — прогресс.json',JSON.stringify({format:'kosmokot-2',pilot:role,progress:{...data,version:2}},null,2),'application/json')
}
async function api(body={},tok=token){
 if(!cloud)throw Error('offline');
 const r=await fetch(cloud.url+'/rest/v1/rpc/kosmokot',{
  method:'POST',headers:{'Content-Type':'application/json',apikey:cloud.key},
  body:JSON.stringify({payload:body,session_key:tok||''}),signal:AbortSignal.timeout(14000),referrerPolicy:'no-referrer'
 });
 if(!r.ok)throw Error('network');
 const reply=await r.json();
 if(reply.error)throw Error(String(reply.error));
 return reply;
}function syncLabel(){
 const el=$('#sync');if(el)el.textContent=local?'На устройстве':queue.length?(sending?'Сохраняю…':'Жду сеть'):'';
}
function record(item,value){
 data[item]={...value,time:Date.now()};
 if(local){localStorage.setItem('kosmokot:local:'+role,JSON.stringify(data));return}
 queue.push({item,value});localStorage.setItem('kosmokot:pending:'+role,JSON.stringify(queue));pump();
}
async function pump(){
 if(sending||!queue.length||!token)return;
 sending=true;syncLabel();
 try{
  while(queue.length){
   await api({update:queue[0]});
   queue.shift();localStorage.setItem('kosmokot:pending:'+role,JSON.stringify(queue));
  }
 }catch(e){if(e.message==='401'){sessionStorage.removeItem('kosmokot:pilot');token=null;login(role,'Введи код ещё раз')}}
 finally{sending=false;syncLabel()}
}
setInterval(pump,6000);
window.addEventListener('beforeunload',e=>{if(queue.length){e.preventDefault();e.returnValue=true}});
function logout(){
 if(queue.length&&token){pump();return}
 if(token&&!local)api({logout:true},token).catch(()=>{});sessionStorage.removeItem('kosmokot:pilot');role=null;token=null;data={};queue=[];
 history.replaceState(null,'',location.pathname);landing();
}
function landing(){
 page('<section class="hero"><div class="lead"><h1>Космокот</h1><h2>Выбери планету</h2><div class="routes">'+
 Object.keys(names).map((p,i)=>btn(p,planet(p)+names[p],'route '+p)).join('')+'</div></div><div class="float">'+cat()+'</div></section><footer>'+(local?'<b>Прогресс на этом устройстве</b>':btn('teacher','Учителю','glass'))+'</footer>','landing');
 if(local)for(const p of Object.keys(names)){
   const saved=JSON.parse(localStorage.getItem('kosmokot:local:'+p)||'{}');
   if(saved.look)$('.route.'+p+' .planet').innerHTML=cat(saved.look.skin);
 } for(const p of ['moon','mars','teacher'])event(p,()=>login(p));
}
function login(p,msg=''){
 if(local){if(names[p])start(p,'local');else landing();return}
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
 const all=local?Object.fromEntries(['moon','mars'].map(k=>[k,JSON.parse(localStorage.getItem('kosmokot:local:'+k)||'{}')])):await api({},t);
 role=p;token=t;
 if(local)history.replaceState(null,'',location.pathname+'#'+(location.hash.startsWith('#'+p+'/home/')?location.hash.slice(1):p));
 if(!local)sessionStorage.setItem('kosmokot:pilot',JSON.stringify({p,t}));
 if(p==='teacher'){teacher(all);return}
 data=all[p];queue=local?[]:JSON.parse(localStorage.getItem('kosmokot:pending:'+p)||'[]');
 for(const e of queue)data[e.item]=e.value;pump();
 if(!local&&names[p]){
  const localKey='kosmokot:local:'+p,prior=JSON.parse(localStorage.getItem(localKey)||'null');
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
 const max=Math.max(data.legacyReward||0,earned(role,data));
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
 page(gameHeader('Урок '+(i+1))+'<section class="panel recap"><div class="prompt">'+btn('voice',ico('voice'),'voice')+'<h2>'+esc(l.title)+'</h2></div><ul>'+l.notes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><div class="actions">'+btn('allHW','Все задания')+btn('solveHW',n===3?'Повторить':n?'Продолжить · '+n+'/3':'Домашнее задание','yellow')+'</div></section>');
 $('#voice').ariaLabel='Послушать памятку';event('voice',()=>say(l.notes.join(' ')));event('allHW',homeworkList);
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
 page(gameHeader(names[role]+'　★ '+total+' / '+course.routes[role].length,false)+'<section class="split"><div class="preview float">'+cat(data.look.skin,data.look.toy)+'</div><div class="panel"><h3>Урок '+(idx+1)+'</h3><h2>'+info(role,idx).title+'</h2><div class="stack">'+btn('go',n===-1?'Повторить':count(role,data,idx)?'Продолжить':'Начать','yellow')+btn('map','Все уроки')+btn('homework','Домашние задания','homework')+btn('practice','Тренажёр печати')+'<div class="actions cabinNav">'+btn('toys','Мой кот')+btn('room','Комната')+'</div>'+'</div></div></section>');
 event('homework',homeworkList);event('go',()=>begin(idx));event('map',mapScreen);event('room',room);event('practice',()=>practice());event('toys',()=>wardrobe());
}
function mapScreen(){
 page(gameHeader('Все уроки')+'<div class="lessonlist">'+course.routes[role].map((id,i)=>btn('l'+i,(i+1)+'. '+info(role,i).title+'<b>'+(complete(role,data,i)?'★':count(role,data,i)+' / '+list(role,i).length)+'</b>')).join('')+'</div>');
 $$('.lessonlist button').forEach((b,i)=>b.onclick=()=>begin(i));
}
function begin(i){
 lesson=i;step=Math.max(0,list(role,i).findIndex((t,n)=>!solved(data,i,n)));run();
}
function run(home=false){
 const l=info(role,lesson);
 const stages=home?[{title:'Дома',tasks:l.home}]:l.stages;
 const tasks=home?l.home:list(role,lesson), t=tasks[step],key=home?homeworkKey(lesson,step):lesson+'-'+step;
 const stage=stages.findIndex(s=>s.tasks.includes(t));
 const stats={ok:false,errors:data[key]?.errors||0,hints:data[key]?.hints||0};
 const was=complete(role,data,lesson);
 let done=false;
 page(gameHeader((lesson+1)+' · '+stages[stage].title)+'<section class="panel game"><div class="meter" aria-label="Ход урока">'+stages.map((s,i)=>'<i class="'+(i<stage?'past':i===stage?'now':'')+'"></i>').join('')+'<b>'+(step+1)+' / '+tasks.length+'</b></div><div class="prompt">'+btn('voice',ico('voice'),'voice')+'<h2>'+esc(t.q)+'</h2></div><div id="task"></div><div class="bar"><span id="status" role="status"></span>'+btn('hint','Подсказка','pale')+btn('check','Проверить','yellow')+'</div></section>');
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
   if(!stages[stage].tasks.includes(tasks[step]))breakScreen(stage);else run()
  };
  check.focus({preventScroll:true});check.scrollIntoView({block:'nearest'});
 }
 const help=renderTask(t,mark,check);
 hint.onclick=()=>{stats.hints=Math.min(999,stats.hints+1);write();status.className='';status.textContent=help;say(help)};
 $('#voice').ariaLabel='Послушать';event('voice',()=>say(t.q+' '+(t.a&&['type','copy','search','drill'].includes(t.kind)?t.a:t.file||'')));
}
function breakScreen(stage){
 const rest=stage===1||stage===3;
 page(gameHeader('Этап '+(stage+1)+' из 5')+'<section class="compact panel"><div class="badge">'+(rest?'🙌':'⭐')+'</div><h2>'+(stage===1?'Встань и потянись':stage===3?'Посмотри вдаль':'Этап пройден!')+'</h2>'+btn('go','Продолжить','yellow')+'</section>');
 event('go',()=>run());
}
function finish(was){
 const n=earned(role,data);
 page(gameHeader('Урок пройден')+'<section class="split"><div class="preview float">'+cat(data.look.skin,was?data.look.toy:n)+'</div><div class="panel"><h2>'+(was?'Отличная работа!':'Новая игрушка!')+'</h2><div class="badge">'+(was?'⭐':toys[n])+'</div><div class="actions">'+btn('take',was?'Домой':'Взять','yellow')+btn('decorate','В комнату')+btn('recap','Памятка и задание')+btn('material','Повторить')+'</div></div></section>');
 event('recap',()=>recap(lesson));event('decorate',room);event('take',()=>{if(!was)record('look',{skin:data.look.skin,toy:n});hub()});event('material',()=>begin(lesson));
}
function room(){
 const max=Math.max(data.legacyReward||0,earned(role,data)),unlocked=Math.min(3,Math.floor(max/2));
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
 if(window.planOnly){teacher({moon:{},mars:{}});return}
 const direct=location.hash.slice(1).split('/')[0];
 const saved=!local&&JSON.parse(sessionStorage.getItem('kosmokot:pilot')||'null');
 if(['moon','mars'].includes(direct)&&saved?.p!==direct){login(direct);return}
 if(saved&&!(location.hash==='#teacher'&&saved.p!=='teacher')){
  try{await start(saved.p,saved.t);return}catch{sessionStorage.removeItem('kosmokot:pilot')}
 }
 if(location.hash==='#teacher')login('teacher');else landing()
})();
