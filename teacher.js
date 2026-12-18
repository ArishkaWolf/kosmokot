'use strict';
const previewRoute=location.hash.match(/^#demo\/(moon|mars)\/(lesson|home)\/(\d+)\/(\d+)$/);
function launchPreview(){
 if(!previewRoute)return false;
 const [,pilot,mode,index,num]=previewRoute;
 role=pilot;lesson=Number(index);step=Number(num);
 if(!course.routes[role][lesson]||step>=(mode==='home'?3:12))return false;
 data={look:{skin:role==='moon'?0:3,toy:0}};
 if(mode==='home')run(true);else if(!step)begin(lesson);else run();
 return true
}
function manageProgress(p,i,getData,redraw){
 const el=$('#manage');if(!el)return;
 const tasks=list(p,i),hw=info(p,i).home;
 const entries=[...tasks,...hw].map((t,j)=>{
  const home=j>=tasks.length,n=home?j-tasks.length:j;
  return {label:(home?'Дома ':'Задание ')+(n+1)+' · '+promptText(t),key:home?homeworkKey(i,n):i+'-'+n,path:(home?'home':'lesson')+'/'+i+'/'+n}
 });
 const options=entries.map((x,j)=>'<option value="'+j+'">'+esc(x.label)+'</option>').join('');
 el.innerHTML='<section class="managePanel"><h3>Демо · без сохранения</h3><select id="example" aria-label="Начать демо с задания">'+options+'</select><div class="actions">'+btn('preview','Открыть демо','yellow')+'</div>'+
 '<details id="resetTools" hidden><summary>Сбросить прогресс</summary><p>Закройте игру ученика. После сброса откройте её заново.</p><select id="scope" aria-label="Что сбросить"><option value="">Выберите результат</option>'+options+'<option value="lesson">Весь урок № '+(i+1)+' и домашнее задание</option><option value="all">Весь прогресс · '+names[p]+'</option></select><div class="actions">'+btn('clearResult','Сбросить…')+'</div></details><p role="status" id="resetNotice"></p></section>';
 const resetBox=$('#resetTools');
 if(!window.resetAvailable)window.resetAvailable=fetch(cloud.url+'/rest/v1/rpc/kosmokot_reset',{method:'POST',headers:{apikey:cloud.key,'Content-Type':'application/json'},body:JSON.stringify({session_key:token,pupil:p,target:'status'}),signal:AbortSignal.timeout(10000)}).then(async r=>r.ok&&(await r.json()).error===400).catch(()=>false);
 window.resetAvailable.then(ok=>{resetBox.hidden=!ok;if(!ok)window.resetAvailable=null});
 event('preview',()=>window.open(location.pathname+location.search+'#demo/'+p+'/'+entries[$('#example').value].path,'_blank','noopener'));
 const scope=$('#scope'),note=$('#resetNotice'),submit=$('#clearResult');
 event('clearResult',async()=>{
  const v=scope.value;
  if(!v){note.textContent='Выберите результат.';return}
  const target=v==='all'?'all':v==='lesson'?'lesson-'+i:entries[v].key;
  const d=getData()[p];
  if(entries[v]&&!d[target]){note.textContent='У этого задания нет результата.';return}
  const msg=names[p]+' · '+(v==='all'?'Все уроки, домашние задания, тренажёр, кот и комната. Код сохранится. Старт с урока № '+(course.prior[p]+1):'Урок № '+(i+1)+' · '+scope.selectedOptions[0].textContent);
  if(!confirm(msg+'\n\nСбросить выбранное? Отменить в кабинете нельзя.'))return;
  submit.disabled=true;note.textContent='Проверяю…';
  try{
   const r=await fetch(cloud.url+'/rest/v1/rpc/kosmokot_reset',{method:'POST',headers:{apikey:cloud.key,'Content-Type':'application/json'},body:JSON.stringify({session_key:token,pupil:p,target}),signal:AbortSignal.timeout(15000)});
   const result=await r.json();
   if(result.error===409){note.textContent='Сначала завершите сессию.';return}
   if(!r.ok||!Number.isInteger(result.removed))throw Error();
   const fresh=await api();
   if(!el.isConnected)return;
   redraw(fresh);note.textContent=result.removed?'Готово. '+msg:'Нет сохранённых результатов.';scope.value='';
  }catch{note.textContent='Не удалось проверить сброс. Обновите кабинет и проверьте результат.'}
  finally{submit.disabled=false}
 })
}

'use strict';
const times=['03–11','11–20','22–32','32–43'];
const advice={
 mouse:'Левая кнопка выделяет. Два быстрых щелчка открывают файл. Правая кнопка показывает меню.',
 drill:'Печатай по одной букве. На месте точки нажимай пробел. Backspace стирает слева.',
 pick:'Назови ответ и объясни свой выбор.',ring:'Удерживай кнопку мыши и веди по кругу.',drag:'Зажми, передвинь, отпусти.',ink:'Веди указатель медленно, удерживая кнопку.',
 order:'Сначала подумай о порядке, потом нажимай.',type:'Поставь курсор туда, где нужна буква.',copy:'Выдели текст. Скопируй. Поставь курсор. Вставь.',
 search:'Введи важные слова. Прочитай заголовки.',paint:'Сравнивай рисунок по одной строке.',style:'Сравни размер, цвет и толщину букв.',desk:'Открой папку и проверь имя файла.',cell:'Найди столбец по букве и строку по числу.',bot:'Одна стрелка — один шаг. Проверь путь перед пуском.'
};
function promptText(t){
 if(t.kind==='mouse')return t.q+' · '+t.file+(t.next?' → '+t.next:'');
 return t.q+(t.kind==='desk'?' · '+t.folder+' / '+t.file:t.a&&['drill','type','copy','search','style'].includes(t.kind)?' · '+t.a:'')
}
function answer(t){
 if(labKey(t))return labKey(t);
 if(t.pairs)return t.pairs.map(p=>p.join(' — ')).join(', ');
 if(t.kind==='order')return t.items.join(' → ');
 if(t.kind==='search')return t.need;
 if(t.kind==='style')return t.opts.split('').map(x=>({s:'крупнее',c:'синий',b:'жирный'})[x]).join(', ');
 if(['pick','ring','cell'].includes(t.kind))return t.a;
 if(t.kind==='bot')return robotPath(t);
 if(t.kind==='type'&&t.start)return 'было «'+t.start+'»';
 return '';
}
function robotPath(t){
 const queue=[[t.start,'']],seen=new Set([t.start]);
 while(queue.length){
  const [p,path]=queue.shift();if(p===t.end)return path;
  for(const [delta,x] of [[-1,'←'],[1,'→'],[5,'↓'],[-5,'↑']]){
   const n=p+delta;if(seen.has(n)||n<0||n>24||t.blocks.includes(n)||Math.abs(n%5-p%5)>1)continue;
   seen.add(n);queue.push([n,path+x])
  }
 }
 throw Error('Нет пути');
}
function download(name,content,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function miniArt(value){
 return '<div class="art">'+[...value].map(x=>'<i style="background:'+colors[Number(x)]+'"></i>').join('')+'</div>';
}
function material(role,d,i){
 const l=info(role,i);let n=0;
 const content=l.stages.map(s=>{
  const examples=s.tasks.map(t=>{
   const v=d[i+'-'+n++];if(!v?.ok)return '';
   const solution=answer(t);
   const desc=t.kind==='bot'?'Путь до звезды':t.kind==='type'?'Напечатай ещё раз · '+t.a:promptText(t);
   const board=t.kind==='bot'?'<div class="art">'+Array.from({length:25},(_,j)=>'<i style="font:20px/24px sans-serif;text-align:center">'+(j===t.start?'🐱':j===t.end?'⭐':t.blocks.includes(j)?'🪨':'')+'</i>').join('')+'</div>':'';
   return '<li>'+esc(desc)+board+(solution&&t.kind!=='type'?' <strong>'+esc(solution)+'</strong>':'')+(v.art?miniArt(v.art):'')+'</li>'
  }).join('');
  if(!examples)return '';
  return '<section><h2>'+esc(s.title)+'</h2><p>'+esc(advice[s.tasks[0].kind]||l.notes[Math.min(2,l.stages.indexOf(s))])+'</p><ul>'+examples+'</ul></section>';
 }).join('');
 const html='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(l.title)+'</title><style>body{max-width:820px;margin:auto;padding:5%;font:24px/1.5 system-ui;color:#242147;background:#f3f1ff}section{padding:1em;background:white;border-radius:20px;margin:1em 0;break-inside:avoid}h2{margin:0;color:#5639b8}li{margin:12px 0;white-space:pre-wrap}strong{display:block;color:#126557}.art{display:grid;grid-template-columns:repeat(5,24px);width:max-content;border:1px solid #ccc;print-color-adjust:exact}.art i{height:24px;box-shadow:inset 0 0 0 1px #9993}button{padding:12px;font:inherit}@media print{body{font-size:17pt;background:white}button{display:none}}</style><body><button onclick="window.print()">Печать / PDF</button><h1>Космокот · '+esc(l.title)+'</h1>'+content+'<section><h2>Памятка</h2><ul>'+l.notes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><h2>Домашняя работа</h2><p><a href="'+homeworkURL(role,i)+'">Выполнить в игре</a></p><ol>'+l.home.map((t,n)=>'<li>'+(d[homeworkKey(i,n)]?.ok?'✓ ':'')+esc(promptText(t))+'</li>').join('')+'</ol></section><h2>Покажи, чему научился!</h2><p>Выбери одно задание. Объясни его другу и попробуй выполнить без подсказки.</p></body></html>';
 download(names[role]+' '+(i+1)+' '+l.title+'.html',html,'text/html;charset=utf-8');
}
function scoreLine(v){
 return Math.round(100*(v.typed-v.miss)/v.typed)+' % точности · '+v.duration+' с · '+v.chars+' зн.';
}
function practiceStats(d){
 const rows=Object.entries(d).filter(([k])=>/^practice-[0-3]-[0-7]$/.test(k)).sort((a,b)=>b[1].time-a[1].time);
 if(!rows.length)return '';
 return '<h3>Тренажёр печати</h3><ul>'+rows.slice(0,4).map(([k,v])=>{
  const [,level,n]=k.split('-');return '<li>«'+esc(drillSets[level].lines[n])+'» · '+scoreLine(v)+' · раз '+v.runs+'</li>'
 }).join('')+'</ul>'
}
function homeworkReport(p,d,i){
 const l=info(p,i),num=homeCount(p,d,i);
 const rows=l.home.map((t,n)=>{
  const v=d[homeworkKey(i,n)];
  const detail=!v?'Не начато':(v.ok?'Готово':'В работе')+' · ошибок '+v.errors+' · подсказок '+v.hints+(v.score?' · '+scoreLine(v.score):'');
  return '<li>'+esc(promptText(t))+'<br><b>'+detail+'</b></li>'
 }).join('');
 return '<section class="report"><h3>Домашняя работа · '+num+' / 3</h3><ol>'+rows+'</ol></section>'
}
function dashboard(role,d,i){
 let tasks=list(role,i),values=tasks.map((_,n)=>d[i+'-'+n]),ok=values.filter(x=>x?.ok),first=ok.filter(x=>!x.errors&&!x.hints).length;
 const when=Math.max(0,...values.map(x=>x?.time||0));
 const needs=tasks.map((t,n)=>{
  const v=values[n];if(!v||(!v.errors&&!v.hints))return '';
  return '<li>'+esc(promptText(t))+' · ошибок '+v.errors+' · подсказок '+v.hints+'</li>'
 }).join('');
 const scores=tasks.map((t,n)=>values[n]?.score?'<li>«'+esc(t.a)+'» · '+scoreLine(values[n].score)+'</li>':'').join('');
 return '<div class="report"><b>Выполнено '+ok.length+' из '+tasks.length+' · с первой попытки без подсказки '+first+'</b><p>'+(when?'Последнее действие '+new Date(when).toLocaleString('ru-RU'):i<course.prior[role]?'Пройдено ранее · без оценок':'Занятие ещё не начато')+'</p>'+
 (scores?'<b>Печать на уроке</b><ul>'+scores+'</ul>':'')+practiceStats(d)+
 (needs?'<b>Разобрать вместе</b><ul>'+needs+'</ul>':'')+
 (ok.length||homeCount(role,d,i)?btn('export','Материал ученику','yellow'):'')+(Object.keys(d).length?btn('json','Отчёт JSON'):'')+'</div>'+homeworkReport(role,d,i)
}
function homeworkURL(role,i){return 'https://arishkawolf.github.io/kosmokot/#'+role+'/home/'+(i+1)}
function plan(role,i,d){
 const l=info(role,i);let n=0;
 return (window.cabinet?'<p><a class="openLesson" href="#'+role+'/'+i+'" target="_blank" rel="noopener">Открыть урок на этом компьютере</a></p>':'')+'<h3>Модуль '+(l.m+1)+' · '+course.worlds[l.m]+' · '+esc(l.job)+' '+l.supply+'</h3>'+(window.sources?'<p><a target="_blank" rel="noopener" href="https://drive.google.com/drive/folders/'+window.sources[i]+'">Сценарий, презентация и заготовки</a></p>':'')+'<h1>'+(i+1)+'. '+l.title+'</h1><p><strong>Цель.</strong> '+l.goal+'</p><p><b>00–03 · Встреча.</b> '+l.tip+'</p>'+
 l.stages.map((s,k)=>{
  const tasks=s.tasks.map(t=>{
   const v=d[i+'-'+n++];return '<li>'+(v?.ok?'✓ ':'')+esc(promptText(t))+(answer(t)?' <b>· '+esc(answer(t))+'</b>':'')+'</li>'
  }).join('');
  return '<section><h2>'+times[k]+' · '+s.title+'</h2><p>'+s.guide+'</p><details class="key"><summary>Задания и ориентиры</summary><ol>'+tasks+'</ol></details></section>'+
  (k===1?'<p><b>20–22 · Обсуждение.</b> Посмотрите на третью картинку и задайте вопрос из сценария.</p>':'')
 }).join('')+'<section><h2>Памятка и домашняя работа</h2><p><a target="_blank" rel="noopener" href="'+homeworkURL(role,i)+'">Открыть домашнюю работу № '+(i+1)+'</a></p><p>'+l.notes.map(esc).join(' ')+'</p><ol>'+l.home.map(t=>'<li>'+esc(promptText(t))+'</li>').join('')+'</ol><p>После урока ребёнок открывает «Домашние задания» и выбирает номер занятия. Три упражнения займут около 5–10 минут. Игра проверяет каждое действие, сохраняет результат первой успешной попытки и разрешает повторить упражнение.</p></section><p><b>43–45 · Итог.</b> '+esc(l.question)+' Что теперь можешь показать без моей помощи? Какой момент повторим? Спросите, где было сложно, и предложите показать игрушку. Напомните про домашнее задание.</p><p><b>Если осталось время.</b> '+l.challenge+'</p>'
}
function teacher(all){
 let p='moon',i=0;
 const choose=k=>Math.max(course.prior[k],course.routes[k].findIndex((_,j)=>!complete(k,all[k],j)));
 i=choose(p);
 const docMode=!!window.planOnly;
 const labelRole=k=>names[k];
 function draw(){
  if(!local&&typeof meeting!=='undefined')meeting.stop();
  const d=all[p],ids=course.routes[p];
  page((docMode?'<header><b>Космокот · Планы уроков</b></header>':gameHeader('Кабинет учителя',false))+
  '<article><div class="actions">'+['moon','mars'].map(k=>btn(k,labelRole(k)+' · '+(docMode?'':earned(k,all[k])+' / ')+course.routes[k].length,k===p?'chosen':'')).join('')+btn('print','Печать')+'</div>'+
  '<details '+(docMode?'open':'')+'><summary>Как провести 45 минут</summary><p>3 минуты на встречу и домашнее задание, 8 на знакомство с темой, 9 на освоение приёма, 2 на обсуждение картинки, 10 на миссию, 11 на собственный проект и 2 на итог. Время включает обсуждение и работу с учителем. Домашнее задание выполняется отдельно.</p><p>Результаты обновляются каждые 12 секунд, пока кабинет открыт. Для проверки выберите планету и урок.</p><p>Понадобятся браузер, русская раскладка, мышь или тачпад, бумага и карандаш. Проверьте масштаб. Читайте вслух. Перед каждой пробой спросите, что изменится, затем предложите проверить и объяснить. На быстрых этапах поменяйтесь ролями или используйте запасное задание. После каждых трёх заданий дайте ребёнку показать один приём без помощи.</p><p>Луна начинает с № 3, Марс с № 4. В первой встрече напомните легенду. На чердаке Гриша и Лени открыли коробку и попали в Интернет. Космокот помогает им собрать 9 значков для возвращения. Первый даётся на старте, следующие восемь за модули. В начале занятия на Луне проверьте пробел, щелчок и меню. На Марсе вспомните кавычки и предложите строку из тренажёра.</p><p>Общая сессия показывает только карточку задания в игре. Для внешних редакторов понадобится отдельная демонстрация окна. Открывайте учебные копии вместе со взрослым, без ввода паролей на глазах у зрителя. Проверка внешнего проекта и устного ответа остаётся за учителем.</p><p>В тренажёре показаны последние результаты для четырёх недавних строк. Точность определяется долей верных вводов, исправления учитываются. Время идёт от первого введённого знака. При повторении сохраняется результат первого выполнения. Нажатие «Подсказка» считается помощью. Устная помощь не учитывается. Смотрите на конкретные затруднения. Если похожая ошибка повторяется, начните следующую встречу с двух коротких проб того же действия.</p><p>«Материал ученику» скачивает обычную веб-страницу с выполненными примерами и рисунками. Откройте её и выберите печать для сохранения в PDF. JSON с деталями проверок оставьте себе.</p></details>'+
  '<div class="teachergrid"><nav>'+ids.map((id,j)=>btn('plan'+j,(j+1)+'. '+info(p,j).title+'<span class="counts">'+(j<course.prior[p]?' · ранее':'')+'</span>',i===j?'chosen':'')).join('')+'</nav><div>'+(!local&&!docMode?'<section id="liveBox"><div class="actions">'+btn('connect','Открыть сессию · '+names[p]+' · № '+(i+1),'yellow')+'<b id="liveState"></b></div><div id="monitor"></div><p>Ребёнок входит на свою планету и нажимает «Подключиться». Слева будет игра, справа — ваш текст. После обсуждения картинки нажмите «К заданиям». Зелёным в тексте выделены ответы и подсказки для вас.</p></section>':'')+'<div id="manage"></div><details class="prep"><summary>Текст урока и картинки</summary>'+boards.script(i)+'</details><div id="metrics"></div><div id="plan">'+plan(p,i,d)+'</div></div></div><div id="paper"></div></article>','teacher');
  for(const k of ['moon','mars'])event(k,()=>{p=k;i=choose(k);draw()});
  $$('nav button').forEach((el,j)=>el.onclick=()=>{i=j;draw();($('#liveBox')||$('#metrics')).scrollIntoView({block:'start'})});
  event('print',()=>{
   $('#paper').innerHTML='<h2>'+labelRole(p)+'</h2>'+ids.map((_,j)=>'<div class="sheet">'+plan(p,j,d)+'</div>').join('');
   $$('#paper details').forEach(el=>el.open=true);window.print()
  });
  event('connect',()=>meeting.open(p,i));if(!local)manageProgress(p,i,()=>all,fresh=>{all=fresh;refresh()});
  refresh();
  if(!local&&!docMode)poll=setInterval(async()=>{
   if(document.hidden)return;
   try{const res=await api();if(role!=='teacher')return;all=res;refresh()}
   catch(e){if(role==='teacher')$('#sync').textContent=e.message==='401'?'Войдите снова':'Проверяю связь'}
  },12000);
 }
 function refresh(){
  if(docMode)return;
  syncLabel();if(!local&&$('#sync'))$('#sync').textContent='Обновлено '+new Date().toLocaleTimeString('ru-RU');
  for(const k of ['moon','mars'])$('#'+k).textContent=labelRole(k)+' · '+earned(k,all[k])+' / '+course.routes[k].length;
  $$('.counts').forEach((el,j)=>{const done=count(p,all[p],j);const hw=homeCount(p,all[p],j);el.textContent=(j<course.prior[p]?' · ранее':'')+(done?' · '+done+'/'+list(p,j).length:'')+(hw?' · ДЗ '+hw+'/3':'')});
  $('#metrics').innerHTML=dashboard(p,all[p],i);
  event('export',()=>material(p,all[p],i));
  event('json',()=>download(p+'-progress.json',JSON.stringify({route:p,practice:Object.fromEntries(Object.entries(all[p]).filter(([k])=>k.startsWith('practice-'))),lessons:course.routes[p].map((id,j)=>({id,title:info(p,j).title,homework:info(p,j).home.map((t,n)=>({task:promptText(t),result:all[p][homeworkKey(j,n)]||null})),tasks:list(p,j).map((t,n)=>({task:promptText(t),result:all[p][j+'-'+n]||null}))}))},null,2),'application/json'));
 }
 draw()
}
