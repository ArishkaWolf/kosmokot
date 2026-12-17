'use strict';
function shuffled(arr){
 const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;
}
const isPic=s=>/^[^\p{L}\p{N}]+$/u.test(s);
const card=(x,i,c='')=>btn('opt'+i,esc(x),c+(isPic(x)?' pict':''));
const norm=s=>s.toLowerCase().replaceAll('ё','е').replace(/[«»”“„]/g,'"');
const colors=['#ffffff','#6447df','#ff6173','#1caa8c','#ffc43c','#313154'];
function renderTask(t,mark,check){
 const root=$('#task'),show=s=>root.innerHTML=s;
 const set=f=>{check.hidden=false;check.onclick=f};
 const inspect=(ok,no='Попробуй ещё')=>mark(ok?'':no);
 const label=s=>'<div class="sample">'+esc(s)+'</div>';
 check.hidden=true;
 if(t.kind==='mouse')return pointerLab(t,mark);
 if(t.kind==='drill')return typingLine(t,mark,check);
 if(t.kind==='pick'){
  let a=shuffled(t.items);show('<div class="row options">'+a.map((x,i)=>card(x,i)).join('')+'</div>');
  a.forEach((x,i)=>event('opt'+i,()=>inspect(x===t.a)));
  return 'Ищи '+t.a;
 }
 if(t.kind==='ink'||t.kind==='ring'){
  const circle=t.kind==='ring', items=circle?shuffled(t.items):[];
  const center=items.indexOf(t.a)*240+120;
  const lines=['M70 130 L650 130','M70 200 L260 50 L460 205 L650 55','M70 200 Q360 -120 650 200','M70 140 C210 -150 450 430 650 125'];
  const d=circle?'M'+center+' 33 a87 87 0 1 1 -0.01 0':lines[t.shape];
  show('<svg class="draw" viewBox="0 0 720 260">'+items.map((x,i)=>'<text text-anchor="middle" x="'+(120+240*i)+'" y="156" font-size="'+(x.length>5?30:70)+'">'+esc(x)+'</text>').join('')+
   '<path id="guide" d="'+d+'" stroke="'+(circle?'none':'#c3b4ff')+'" fill="none" stroke-width="32" stroke-linecap="round"/>'+
   (circle?'':'<path d="'+d+'" stroke="#7457e9" stroke-width="5" fill="none" stroke-dasharray="12 12"/>')+'<g id="drawing"></g></svg><div class="actions">'+btn('clear','Стереть')+'</div>');
  const svg=$('.draw'),g=$('#guide'),L=g.getTotalLength(),samples=Array.from({length:80},(_,i)=>g.getPointAtLength(i*L/79));
  let prev,path,hits=new Set(),points=[];
  function move(e){
   if(!path)return;
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   if(!prev)prev=p;
   const dist=Math.hypot(p.x-prev.x,p.y-prev.y);
   for(let j=0;j<=dist;j+=6){
    const x=prev.x+(p.x-prev.x)*j/(dist||1),y=prev.y+(p.y-prev.y)*j/(dist||1);
    points.push({x,y});
    samples.forEach((s,i)=>{if(Math.hypot(s.x-x,s.y-y)<31)hits.add(i)})
   }
   path.setAttribute('d',(path.getAttribute('d')?' '+path.getAttribute('d')+' L':'M')+p.x+' '+p.y);prev=p;
  }
  svg.onpointerdown=e=>{
   svg.setPointerCapture(e.pointerId);path=document.createElementNS(svg.namespaceURI,'path');$('#drawing').append(path);prev=null;move(e)
  };
  svg.onpointermove=move;svg.onpointercancel=svg.onpointerup=()=>path=null;
  event('clear',()=>{$('#drawing').replaceChildren();hits.clear();points=[]});
  set(()=>{
   if(!circle){inspect(hits.size>=69,'Пройди до конца');return}
   const bins=new Set();let far=0;
   for(const p of points){
    let x=p.x-center,y=p.y-130,d=Math.hypot(x,y);
    if(d>145)far++;
    if(d>=38&&d<=145)bins.add(Math.floor((Math.atan2(y,x)+Math.PI)*12/Math.PI)%24)
   }
   inspect(bins.size>=20&&far<points.length*.12,'Сотри и замкни круг');
  });
  return circle?'Зажми кнопку и обведи '+t.a:'Веди мышь с зажатой кнопкой';
 }
 if(t.kind==='order'){
  let a=shuffled(t.items),chosen=[];
  show('<div id="chain"></div><div class="row">'+a.map((x,i)=>card(x,i)).join('')+'</div>'+btn('undo','Отменить'));
  const draw=()=>{$('#chain').textContent=chosen.map(i=>a[i]).join('  ·  ')||'…';a.forEach((_,i)=>$('#opt'+i).disabled=chosen.includes(i))};
  a.forEach((_,i)=>event('opt'+i,()=>{chosen.push(i);draw()}));event('undo',()=>{chosen.pop();draw()});draw();
  set(()=>inspect(chosen.map(i=>a[i]).join('|')===t.items.join('|'),'Проверь порядок'));
  return 'Сначала '+t.items[0];
 }
 if(t.kind==='drag'){
  const a=shuffled(t.pairs),b=shuffled(t.pairs);
  let sel=null,dragging=null,ghost=null;
  show('<div class="pairs"><div>'+a.map(([x],i)=>card(x,i,'src')).join('')+'</div><div>'+b.map(([,x],i)=>btn('to'+i,esc(x),'dst'+(isPic(x)?' pict':''))).join('')+'</div></div>');
  const select=i=>{sel=i;$$('.src').forEach((el,k)=>el.classList.toggle('chosen',i===k))};
  function pair(j){
   if(sel===null)return;
   if(a[sel]!==b[j]){mark('Поищи другую пару');return}
   $('#opt'+sel).disabled=true;$('#to'+j).disabled=true;
   $('#to'+j).textContent='✓ '+b[j][0]+' '+b[j][1];select(null);
   if(!$('.src:enabled'))mark()
  }
  a.forEach((_,i)=>{
   const el=$('#opt'+i);el.onclick=()=>select(i);event('to'+i,()=>pair(i));
   el.onpointerdown=e=>{select(i);dragging=el;el.setPointerCapture(e.pointerId)};
   el.onpointermove=e=>{if(!dragging)return;
    if(!ghost){ghost=el.cloneNode(true);ghost.removeAttribute('id');ghost.className='ghost';document.body.append(ghost)}
    Object.assign(ghost.style,{left:e.clientX+'px',top:e.clientY+'px'});
   };
   el.onpointerup=e=>{
    const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('.dst');
    if(over&&!over.disabled)pair(Number(over.id.slice(2)));
    dragging=null;ghost?.remove();ghost=null
   };
   el.onpointercancel=()=>{dragging=null;ghost?.remove();ghost=null};
  });
  return 'Нажми слева, потом справа';
 }
 if(['type','copy','search'].includes(t.kind)){
  const copy=t.kind==='copy',search=t.kind==='search',multi=t.a.includes('\n');
  show((copy?'<input id="source" aria-label="Образец" readonly value="'+esc(t.a)+'"><div class="actions">'+btn('select','Выделить')+btn('copy','Копировать')+btn('paste','Вставить')+'</div>':label(t.a))+
   (multi?'<textarea rows="'+t.a.split('\n').length+'" id="answer" aria-label="Твой текст"></textarea>':'<input id="answer" autocomplete="off" spellcheck="false" aria-label="Твой текст">')+
   (t.a.includes('"')?btn('quotes','"','quote'):'')+(search?'<h3>Выбери «'+esc(t.need)+'»</h3><div id="results"></div>':''));
  const input=$('#answer');input.value=t.start||'';
  if(!copy){input.focus({preventScroll:true});input.setSelectionRange(input.value.length,input.value.length)}
  event('quotes',()=>{input.setRangeText('"',input.selectionStart,input.selectionEnd,'end');input.focus();input.oninput?.()});
  if(search){
   function filter(){
    const query=norm(input.value.trim()),exact=query.startsWith('"')&&query.endsWith('"')&&query.length>2;
    const words=query.replaceAll('"','').trim().split(/\s+/);
    const results=t.results.filter(x=>{
     let s=norm(x);return exact?s.includes(words.join(' ')):words.every(w=>s.split(/\s+/).includes(w))
    });
    $('#results').innerHTML=query?(results.map((x,i)=>btn('res'+i,esc(x))).join('')||'Ничего не найдено'):'';
    results.forEach((x,i)=>event('res'+i,()=>{
     if(norm(t.a)!==query)return mark(t.exact?'Проверь кавычки и слова':'Введи слова по образцу');
     inspect(norm(x).includes(norm(t.need)),'Прочитай заголовок')
    }))
   }
   input.oninput=filter;input.onkeydown=e=>{if(e.key==='Enter'){filter();$('#results button')?.focus()}};
   return t.exact?'Поставь кавычки с двух сторон':'Напечатай и выбери заголовок';
  }
  let pasted=!copy;
  if(copy){
   let clip='';const src=$('#source');
   const capture=()=>{clip=src.value.slice(src.selectionStart,src.selectionEnd);$('#status').textContent=clip?'Скопировано':'Выдели слово'};
   event('select',()=>{src.focus();src.select()});event('copy',capture);src.oncopy=capture;
   input.onpaste=()=>pasted=true;
   event('paste',()=>{if(!clip){$('#status').textContent='Сначала скопируй';return}input.value=clip;input.focus();pasted=true});
  }
  set(()=>{
   if(!pasted)return mark('Попробуй через «Вставить»');
   inspect(input.value===t.a,'Сравни с образцом')
  });
  input.onkeydown=e=>{if(e.key==='Enter'&&!multi){e.preventDefault();check.click()}};
  return copy?'Выдели образец, скопируй и вставь':multi?'Enter начинает строку':t.start?'Поставь курсор у ошибки':'Проверь буквы и пробелы';
 }
 if(t.kind==='paint'||t.kind==='cell'){
  const cell=t.kind==='cell',pattern=(t.pattern||'').replaceAll('/','');
  let pixels=Array(25).fill(0),history=[],color=1;
  const template=pattern?'<div class="grid model">'+pattern.split('').map(x=>'<i style="background:'+colors[Number(x)]+'"></i>').join('')+'</div>':'';
  const cells=Array.from({length:25},(_,i)=>'ABCDE'[i%5]+(1+Math.floor(i/5)));
  show('<div class="boards">'+template+'<div class="grid">'+cells.map((x,i)=>'<button aria-label="'+x+'" id="px'+i+'">'+(cell?x:'')+'</button>').join('')+'</div></div>'+
  (cell?'':'<div class="actions">'+(!pattern?colors.slice(1).map((x,i)=>'<button aria-label="Цвет '+(i+1)+'" id="color'+i+'" class="color" style="background:'+x+'"></button>').join(''):'')+btn('undo','Отменить')+btn('download','Скачать')+'</div>'));
  const redraw=()=>pixels.forEach((v,i)=>$('#px'+i).style.background=colors[v]);
  cells.forEach((x,i)=>event('px'+i,()=>{
   if(cell){inspect(x===t.a,'Сравни букву и число');return}
   history.push(pixels.slice());pixels[i]=pixels[i]===color?0:color;redraw()
  }));
  if(cell)return 'Сначала буква, потом число';
  $$('.color').forEach((b,i)=>b.onclick=()=>{color=i+1;$$('.color').forEach(d=>d.classList.toggle('chosen',b===d))});$('#color0')?.click();
  event('undo',()=>{pixels=history.pop()||pixels;redraw()});
  event('download',()=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=600;const ctx=canvas.getContext('2d');
   pixels.forEach((x,i)=>{ctx.fillStyle=colors[x];ctx.fillRect(i%5*120,Math.floor(i/5)*120,120,120)});
   const a=document.createElement('a');a.href=canvas.toDataURL();a.download='Космокот.png';a.click()
  });
  set(()=>{
   if(pattern&&pixels.join('')!==pattern)return mark('Проверь по рядам');
   if(!pattern&&pixels.filter(Boolean).length<3)return mark('Закрась хотя бы 3 клетки');
   mark('',pixels.join(''))
  });return pattern?'Сравни строки сверху вниз':'Выбери цвет и нажми на клетки';
 }

 if(t.kind==='style'){
  let opts='';
  const styled=(s)=>'<span class="styled '+s.split('').map(x=>'f'+x).join(' ')+'">'+esc(t.a)+'</span>';
  show('<div class="row">'+styled(t.opts)+'<div id="result"></div></div><div class="actions">'+btn('b','Ж')+btn('s','А+')+btn('c','Цвет')+'</div>');
  const redraw=()=>$('#result').innerHTML=styled(opts);
  redraw();for(let x of 'bsc')event(x,()=>{opts=opts.includes(x)?opts.replace(x,''):opts+x;$('#'+x).classList.toggle('chosen');redraw()});
  set(()=>inspect([...'bsc'].every(x=>opts.includes(x)===t.opts.includes(x)),'Сравни две надписи'));
  return 'Ж — жирный, А+ — крупный';
 }
 if(t.kind==='desk'){
  const files={'Фото':['Кот','Луна'],'Тексты':['Сказка','План'],'Музыка':['Песня','Марш']};
  let restore=t.action==='restore';
  if(restore)files[t.folder]=files[t.folder].filter(x=>x!==t.file);
  files['Корзина']=restore?[t.file]:[];
  const to=restore?'Корзина':t.folder;
  const action={restore:'Восстановить',open:'Открыть',remove:'В корзину',save:'Сохранить'}[t.action];
  function view(f='',selected=''){
   show(label(to+' / '+t.file)+'<div class="actions">'+(f?btn('folders','Папки')+'<b>'+f+'</b>':'')+'</div><div class="row">'+
   (f?files[f].map((x,i)=>btn('f'+i,'📄 '+x,x===selected?'chosen':'')).join('')||'Пусто':Object.keys(files).map((x,i)=>btn('f'+i,(x==='Корзина'?'🗑️ ':'📁 ')+x)).join(''))+'</div>');
   check.hidden=!f;event('folders',()=>view());
   if(!f){Object.keys(files).forEach((x,i)=>event('f'+i,()=>view(x)));return}
   files[f].forEach((x,i)=>event('f'+i,()=>view(f,x)));
   check.textContent=action;
   set(()=>{
    if(f!==to)return mark('Вернись в папки');
    if(t.action!=='save'&&selected!==t.file)return mark('Выбери нужный файл');
    $('#task').innerHTML='<div class="sample">'+esc(t.file)+' ✓ '+(t.action==='remove'?'Корзина':t.folder)+'</div>';mark()
   })
  }
  view();return 'Сначала открой '+to;
 }
 if(t.kind==='bot'){
  let commands=[...t.program],busy=false;
  const dirs=['←','↑','↓','→'],diff=[-1,-5,5,1];
  show('<div class="robot"><div class="grid bot">'+Array.from({length:25},(_,i)=>'<i id="p'+i+'"></i>').join('')+'</div><div><div id="chain"></div><div class="actions">'+dirs.map((d,i)=>btn('d'+i,d,'dir')).join('')+'</div><div class="actions">'+btn('twice','×2')+btn('undo','Стереть')+btn('reset','Сначала')+'</div></div></div>');
  const draw=p=>{
   $$('.bot i').forEach((el,i)=>el.textContent=p===i?'🐱':t.blocks.includes(i)?'🪨':i===t.end?'⭐':'');
   $('#chain').textContent=commands.join(' ')||'…'
  };
  function update(a){if(busy)return;if(a.length>20){$('#status').textContent='До 20 шагов';return}commands=a;draw(t.start)}
  dirs.forEach((d,i)=>event('d'+i,()=>update([...commands,d])));
  event('twice',()=>update([...commands,...commands]));event('undo',()=>update(commands.slice(0,-1)));event('reset',()=>update([]));draw(t.start);
  check.textContent='Пуск';
  set(async()=>{
   if(busy)return;busy=true;let p=t.start;
   for(const d of commands){
    await new Promise(r=>setTimeout(r,290));if(!check.isConnected)return;
    const k=dirs.indexOf(d),n=p+diff[k];
    if(n<0||n>24||(k===0&&p%5===0)||(k===3&&p%5===4)||t.blocks.includes(n)){busy=false;mark('Путь закрыт');return}
    p=n;draw(p)
   }
   busy=false;inspect(p===t.end,'Проверь свой путь');
  });
  return 'Собери путь и нажми «Пуск»';
 }
 return workshop(t,mark,check);
}
const drillSets=[
 {title:'Буквы',lines:['а о а о','ма мо ам ом','кот ток кто','лук лак люк','лес лис лист','рак река рука','мир рис сыр','дом том дым']},
 {title:'Слова',lines:['кот и кит','папка и файл','мышь и клавиши','космос и луна','право и лево','дом на горе','карта пути','компьютер и экран']},
 {title:'Фразы',lines:['у нас новый урок','я пишу письмо','мой кот летит на луну','открой папку с фото','я умею искать слова','курсор стоит в конце','сохрани мой рисунок','мы печатаем без спешки']},
 {title:'Коды',lines:['10 01 11','дом 15','код 047','007 070 700','ряд 3 место 5','марс 2 луна 7','фото 1 фото 2','старт в 12 30']}
];
function typingLine(t,mark,check){
 const root=$('#task');
 root.innerHTML='<div class="typeLine" aria-label="'+esc(t.a)+'"></div><input id="line" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="off" aria-label="Строка для печати"><div id="typed" role="status"></div>';
 const target=t.a.toLowerCase();
 const inp=$('#line'),out=$('#typed'),line=$('.typeLine');
 let start=null,typed=0,miss=0,prev='',finished=false;
 function update(){
  if(finished)return;
  const text=inp.value;
  let left=0,right=0;
  while(left<Math.min(text.length,prev.length)&&text[left]===prev[left])left++;
  while(right<Math.min(text.length,prev.length)-left&&text[text.length-1-right]===prev[prev.length-1-right])right++;
  for(let i=left;i<text.length-right;i++){
   typed++;if(text[i].toLowerCase()!==target[i])miss++;
  }
  prev=text;
  let first=[...text].findIndex((c,i)=>c.toLowerCase()!==target[i]);
  let cursor=first<0?text.length:first;
  line.innerHTML=[...t.a].map((c,i)=>'<span class="'+(i===cursor?'cursor ':'')+(i<text.length?text[i].toLowerCase()===target[i]?'good':'wrong':'')+'">'+esc(c===' '?'·':c)+'</span>').join('');
  out.textContent=/[a-z]/i.test(text)?'Включи русскую раскладку':first>=0?'Исправь выделенное место':text.length+' / '+t.a.length;
  if(text.toLowerCase()!==target)return;
  finished=true;
  const duration=Math.min(86400,Math.max(1,Math.round((performance.now()-start)/1000)));
  const score={duration,chars:t.a.length,typed,miss};
  out.textContent='Точность '+Math.round(100*(typed-miss)/typed)+' %';
  inp.readOnly=true;
  mark('',null,score);
 }
 inp.oninput=e=>{
  if(start===null)start=performance.now();
  if(!e.isComposing)update()
 };
 inp.oncompositionend=update;
 inp.onpaste=inp.ondrop=e=>{e.preventDefault();out.textContent='Напечатай сам по буквам'};
 inp.onbeforeinput=e=>{if(e.inputType==='insertFromPaste'||e.inputType==='insertFromDrop')e.preventDefault()};
 inp.autofocus=true;inp.focus({preventScroll:true});update();
 return 'Точка означает пробел. Backspace стирает слева.';
}
function pointerLab(t,mark){
 const root=$('#task'),scroll=t.mode==='scroll';
 const choices=shuffled(['Текст','Фото','Карта','План','Уроки','Музыка','Проект','Рисунок','Книга'].filter(x=>x!==t.file));
 const files=scroll?[...choices.slice(0,6),t.file,...choices.slice(6)]:shuffled([t.file,...choices.slice(0,2)]);
 const target=t.file+(t.next?' → '+t.next:'');
 const mode=t.mode;
 const tip={left:'Один щелчок левой кнопкой',double:'Дважды быстро нажми левую кнопку',right:'Правая кнопка или долгое касание',rename:'Правая кнопка, затем «Переименовать»',duplicate:'Правая кнопка, затем «Создать копию»',scroll:'Листай вниз. Нажми дважды на нужный файл.'}[mode];
 const picture=f=>['Фото','Уроки','Музыка'].includes(f)?'📁':f==='Поиск'?'🔎':f==='Браузер'?'🌐':f==='Рисунок'?'🖼️':'📄';
 root.innerHTML='<div class="sample">'+esc(target)+'</div><div class="desktop '+(scroll?'fileList':'')+'">'+files.map((f,i)=>btn('file'+i,'<span>'+picture(f)+'</span>'+f,'deskFile')).join('')+'</div><div id="menu"></div>';
 const menu=$('#menu');
 let selected=-1,when=0,timer,suppress=0;
 function choose(i){
  $$('.deskFile').forEach((el,k)=>el.classList.toggle('chosen',k===i));selected=i;
 }
 function open(i){
  if(files[i]!==t.file){mark('Проверь имя');return}
  root.innerHTML='<div class="opened"><div>'+picture(t.file)+' '+t.file+'</div><p>Открыто</p></div>';mark()
 }
 function context(i){
  if(root.inert||!menu.isConnected)return;
  choose(i);menu.innerHTML='';when=0;
  if(files[i]!==t.file)return mark('Проверь имя');
  if(['double','left','scroll'].includes(mode))return mark('Нужна левая кнопка');
  menu.innerHTML='<div class="actions">'+btn('openItem','Открыть')+btn('renItem','Переименовать')+btn('dupItem','Создать копию')+'</div>';
  if(mode==='right'){mark();return}
  event('openItem',()=>mark('Выбери другую команду'));
  event('dupItem',()=>{
   if(mode!=='duplicate')return mark('Как изменить имя?');
   menu.innerHTML='<div class="copyResult">📄 '+t.file+'　📄 '+t.file+' (копия)</div>';mark()
  });
  event('renItem',()=>{
   if(mode!=='rename')return mark('Как оставить и оригинал?');
   menu.innerHTML='<form class="actions"><input id="newName" aria-label="Новое имя" autocomplete="off" value="'+esc(t.file)+'">'+btn('renameDone','Готово','yellow')+'</form>';
   const inp=$('#newName');inp.focus();inp.select();
   menu.querySelector('form').onsubmit=e=>{
    e.preventDefault();if(norm(inp.value)!==norm(t.next))return mark('Проверь новое имя');
    $('#file'+i).innerHTML='<span>'+picture(t.file)+'</span>'+esc(t.next);menu.replaceChildren();mark()
   }
  })
 }
 files.forEach((f,i)=>{
  const el=$('#file'+i);
  el.oncontextmenu=e=>{e.preventDefault();clearTimeout(timer);if(performance.now()>suppress)context(i)};
  el.onkeydown=e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();context(i)}};
  el.onpointerdown=e=>{
   if(e.pointerType==='touch'||e.pointerType==='pen'){
    clearTimeout(timer);
    timer=setTimeout(()=>{suppress=performance.now()+800;context(i)},520)
   }
  };
  el.onpointerup=el.onpointercancel=el.onpointerleave=()=>clearTimeout(timer);
  el.onclick=e=>{
   if(performance.now()<suppress||root.inert)return;
   const now=performance.now(),twice=selected===i&&when&&now-when<700;
   choose(i);when=now;menu.replaceChildren();
   if(f!==t.file)return mark('Проверь имя');
   if(mode==='left'){mark();return}
   if(mode==='double'||scroll){
    if(twice||e.detail>=2){open(i);return}
    $('#status').textContent='Ещё раз быстро';return
   }
   mark('Попробуй правую кнопку')
  };
 });
 return tip;
}
function practice(level=role==='moon'?0:1,index=0){
 const set=drillSets[level],t={kind:'drill',a:set.lines[index]};
 page(gameHeader('Тренажёр печати')+'<section class="panel game"><div class="actions levels">'+drillSets.map((s,i)=>btn('level'+i,s.title,i===level?'chosen':'')).join('')+'</div><h2>Строка '+(index+1)+' из '+set.lines.length+'</h2><div id="task"></div><div class="bar"><span id="status">Точка — пробел</span>'+btn('again','Заново')+btn('check','Дальше','yellow')+'</div></section>');
 $$('.levels button').forEach((el,i)=>el.onclick=()=>practice(i,0));
 event('again',()=>practice(level,index));const check=$('#check');check.hidden=true;
 typingLine(t,(_,art,score)=>{
  const key='practice-'+level+'-'+index,prev=data[key];
  record(key,{...score,runs:Math.min(999,(prev?.runs||0)+1)});
  $('#status').textContent='Готово за '+score.duration+' с';
  check.hidden=false;
  check.textContent=index===set.lines.length-1?'Завершить':'Дальше';
  check.onclick=()=>index===set.lines.length-1?hub():practice(level,index+1);check.focus({preventScroll:true})
 },check)
}
const sceneTools={b:'Жирный',s:'Крупнее',n:'Ночь',l:'Без фона',g:'Свечение',v:'Рожок'};
const filmTools={fast:['Быстро'],music:['Музыка'],quiet:['Музыка','Тише'],fade:['Переход'],cut:['Без паузы'],final:['Без паузы','Музыка','Переход'],play:[]};
function labKey(t){
 switch(t.kind){
 case 'box':return t.sets.map(a=>a[0]+' → '+a[1]).join(', ');
 case 'hide':return t.words.slice(0,2).join(', ');
 case 'report':return 'Сохранить → Позвать взрослого → Пожаловаться';
 case 'scene':return t.word+' · '+[...t.opt].map(k=>sceneTools[k]).join(', ');
 case 'film':return t.seq.join(' → ')+' '+filmTools[t.mode].join(', ')+' · Пуск';
 case 'slides':return t.words.join(' → ')+' · показ всех слайдов';
 case 'build':return t.parts.join(' + ')+' · повернуть';
 case 'table':return t.values.join(', ')+' · '+({budget:'Расходы',cost:'=B2+B3+B4',costbar:'Столбики',sum:'=B2+B3+B4',bar:'Столбики',line:'Линия',pie:'Круг',sort:'Сортировать ↑',filter:'До 4 ч',find:'B3',prices:'Внести цены',fill:'Внести часы'})[t.mode];
 case 'files':return 'Папки «Фото» и «Видео», затем перенос по типу';
 case 'photo':return 'Сравнить детали и открыть совпадение';
 case 'voiceover':return 'Прослушать пример или свою запись';
 case 'access':return 'Закрытый доступ → '+t.who+' → '+t.access;
 default:return ''
 }
}
function workshop(t,mark,check){
 const root=$('#task'),show=s=>root.innerHTML=s,ok=(test,msg)=>mark(test?'':msg||'Сравни с образцом');
 const actions=s=>'<div class="actions">'+s+'</div>',sample=s=>'<div class="brief">'+esc(s)+'</div>';
 const field=(i,title)=>'<input autocomplete="off" spellcheck="false" maxlength="28" id="'+i+'" aria-label="'+esc(title)+'" placeholder="'+esc(title)+'">';
 const setup=f=>{check.hidden=false;check.onclick=f};
 const options=(id,a)=>'<select aria-label="'+esc(id)+'" id="'+id+'"><option value="">…</option>'+shuffled(a).map(x=>'<option>'+esc(x)+'</option>').join('')+'</select>';
 const hint=labKey(t);
 if(t.kind==='hide'){
  const values=shuffled(t.words);
  show(sample('Профиль Гриши')+actions(values.map((x,i)=>btn('h'+i,x)).join('')));
  values.forEach((v,i)=>event('h'+i,()=>$('#h'+i).classList.toggle('crossed')));
  setup(()=>ok(values.every((v,i)=>$('#h'+i).classList.contains('crossed')===(t.words.indexOf(v)<2)),'Спрячь два личных факта'));
  return 'Нажми на данные, по которым тебя найдут'
 }
 if(t.kind==='access'||t.kind==='box'){
  const sets=t.sets||[['Доступ','Закрытый','Всем по ссылке'],['Кто',t.who,...['Гриша','Лени','Учитель'].filter(s=>s!==t.who)],['Роль',t.access,...['Читатель','Редактор','Комментатор'].filter(s=>s!==t.access)]];
  show((t.who?sample('🔒 Аватар · учебный файл'):'')+sets.map(([label,...a],i)=>'<label class="setting">'+esc(label)+options('set'+i,a)+'</label>').join(''));
  setup(()=>{const j=sets.findIndex((a,i)=>$('#set'+i).value!==a[1]);ok(j<0,j<0?'':'Проверь «'+sets[j][0]+'»')});return 'Начни здесь · '+sets[0].slice(0,2).join(' → ')
 }
 if(t.kind==='report'){
  const sequence=['Сохранить','Позвать взрослого','Пожаловаться'],choices=shuffled([...sequence,'Обозвать в ответ','Переслать всем']);let n=0;
  show(sample('Троллик каждый день пишет Лени «Ты ужасная!»')+'<b id="log"></b>'+actions(choices.map((x,i)=>btn('act'+i,x)).join('')));
  choices.forEach((x,i)=>event('act'+i,()=>{
   if(sequence[n]!==x)return mark(n?'Действуй со взрослым':'Сначала сохрани сообщение');
   $('#act'+i).disabled=true;$('#log').textContent=['📷 Копия у тебя','Рядом взрослый','Жалоба в учебном чате принята'][n++];
   if(n===3)mark()
  }));return hint
 }
 if(t.kind==='photo'){
  const a=shuffled(['🤖','🦾','👾']);
  show('<div class="crop">🤖</div>'+btn('scan','Поиск по фото')+'<div id="found"></div>');
  event('scan',()=>{$('#found').innerHTML=actions(a.map((x,i)=>card(x,i)).join(''));a.forEach((x,i)=>event('opt'+i,()=>ok(x==='🤖','Сравни глаза и антенну')))});
  return 'Сравни найденные картинки с фрагментом'
 }
 if(t.kind==='files'){
  let folders=[],idx=0;const files=['Лени.png','Кино.mp4','Кафе.jpg','Тур.mp4'];
  show(sample('Создай «Фото» и «Видео»')+actions(field('folderName','Имя папки')+btn('addFolder','Создать'))+'<b id="current"></b><div id="bins"></div>');
  event('addFolder',()=>{
   const value=norm($('#folderName').value.trim());
   if(!['фото','видео'].includes(value)||folders.includes(value))return mark('Проверь имя папки');
   folders.push(value);$('#folderName').value='';
   $('#bins').innerHTML=actions(folders.map((v,i)=>btn('bin'+i,'📁 '+v)).join(''));
   if(folders.length===2){
    $('#current').textContent=files[0];$('#addFolder').disabled=true;
    folders.forEach((v,i)=>event('bin'+i,()=>{
     if((v==='видео')!==files[idx].endsWith('mp4'))return mark('Посмотри на конец имени');
     $('#bin'+i).append(' ✓');$('#current').textContent=files[++idx]||'Всё на месте';if(idx===files.length)mark()
    }))
   }
  });return 'Сначала создай две папки. Нажми нужную для каждого файла.'
 }
 if(t.kind==='scene'){
  const flags=new Set(),tools=Object.keys(sceneTools);
  show(sample(hint)+'<div class="poster"><div id="figure"></div><div id="words"></div></div>'+field('captionText','Подпись')+actions(tools.map(k=>btn('s'+k,sceneTools[k])).join('')+btn('savePic','Скачать')));
  const draw=()=>{
   const has=k=>flags.has(k),area=$('.poster');
   area.style.background=has('l')?'repeating-conic-gradient(#ddd 0% 25%,white 0% 50%) 0 0/24px 24px':has('n')?'#22195a':'#d6f7ee';
   area.style.color=has('n')?'white':'#22234a';
   $('#figure').innerHTML=has('v')?'<svg width="86" height="96" viewBox="0 0 90 100"><path d="M14 39H76L45 97Z" fill="#db9149"/><circle cx="45" cy="31" r="29" fill="#ff7b99"/><circle cx="55" cy="14" r="7" fill="#fdf1dd"/></svg>':t.opt.includes('v')?'🔵':t.icon;
   const w=$('#words');w.textContent=$('#captionText').value||'…';w.style.fontSize=has('s')?'38px':'25px';w.style.fontWeight=has('b')?'900':'400';w.style.textShadow=has('g')?'0 0 6px #ff9a00,0 0 11px #ffd451':'none';
  };
  tools.forEach(k=>event('s'+k,()=>{if(flags.has(k))flags.delete(k);else flags.add(k);$('#s'+k).classList.toggle('chosen',flags.has(k));draw()}));
  $('#captionText').oninput=draw;draw();
  event('savePic',()=>{
   const c=document.createElement('canvas');c.width=800;c.height=460;const g=c.getContext('2d');
   if(!flags.has('l')){g.fillStyle=$('.poster').style.backgroundColor;g.fillRect(0,0,800,460)}
   g.textAlign='center';g.font='165px sans-serif';if(flags.has('v')){
    g.fillStyle='#db9149';g.beginPath();g.moveTo(338,105);g.lineTo(462,105);g.lineTo(400,224);g.fill();
    g.fillStyle='#ff7b99';g.beginPath();g.arc(400,87,58,0,Math.PI*2);g.fill();
    g.fillStyle='#fdf1dd';g.beginPath();g.arc(420,53,14,0,Math.PI*2);g.fill()
   }else g.fillText(t.icon,400,210);
   g.font=(flags.has('b')?'bold ':'')+(flags.has('s')?'85':'58')+'px sans-serif';g.fillStyle=$('.poster').style.color;
   if(flags.has('g')){g.shadowColor='#ff9800';g.shadowBlur=18}
   g.fillText($('#captionText').value,400,372,755);
   const a=document.createElement('a');a.href=c.toDataURL();a.download='Стикер.png';a.click()
  });
  setup(()=>ok(norm($('#captionText').value)===norm(t.word)&&tools.every(k=>flags.has(k)===t.opt.includes(k)),'Сверь подпись и кнопки'));
  return 'Введи подпись. Включи только указанные кнопки.'
 }
 if(t.kind==='slides'){
  let j=0;const words=['','',''],imgs=['','',''],seen=new Set();
  function draw(){
   show(sample((j+1)+' / 3 · '+t.words[j]+' '+t.pics[j])+'<div class="poster"><div id="symbol">'+(imgs[j]||'？')+'</div><b id="words"></b></div>'+field('titleSlide','Заголовок')+actions(t.pics.map((v,i)=>btn('pic'+i,v)).join(''))+actions(t.words.map((_,i)=>btn('slide'+i,String(i+1),i===j?'chosen':'')).join('')+btn('present','Показ')));
   const inp=$('#titleSlide');inp.value=words[j];$('#words').textContent=words[j];
   inp.oninput=()=>{words[j]=inp.value;$('#words').textContent=inp.value;seen.clear()};
   t.pics.forEach((v,i)=>{event('pic'+i,()=>{imgs[j]=v;$('#symbol').textContent=v;seen.clear()});event('slide'+i,()=>{j=i;draw()})});
   event('present',()=>{j=0;view()})
  }
  function view(){
   seen.add(j);show('<div class="poster big"><div>'+esc(imgs[j])+'</div><h2>'+esc(words[j])+'</h2></div>'+actions(btn('editSlide','Изменить')+btn('nextSlide',j===2?'Закрыть показ':'Следующий слайд')));
   event('editSlide',draw);event('nextSlide',()=>{if(j<2){j++;view()}else draw()})
  }
  draw();setup(()=>{const bad=t.words.findIndex((x,i)=>norm(words[i])!==x||imgs[i]!==t.pics[i]);ok(bad===-1&&seen.size===3,bad===-1?'Покажи все слайды':'Проверь слайд '+(bad+1))});
  return 'На каждом слайде набери заголовок и выбери значок. Затем нажми «Показ».'
 }
 if(t.kind==='voiceover'){
  show(sample('«Привет!» · Запись только здесь')+actions(btn('rec','Записать 3 секунды')+btn('example','Пример'))+'<div id="audioLab"></div>');
  const lab=$('#audioLab');let listened=false;
  event('example',()=>{say('Привет!');lab.textContent='Пример · Привет!';listened=true});
  event('rec',async()=>{
   let stream;
   try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const stop=()=>stream.getTracks().forEach(x=>x.stop());
    if(!lab.isConnected||root.inert){stop();return}
    const recorder=new MediaRecorder(stream);$('#rec').disabled=true;lab.textContent='🔴 Говори';
    recorder.ondataavailable=e=>{
     stop();if(!lab.isConnected)return;
     const audio=new Audio(URL.createObjectURL(e.data));audio.controls=true;audio.onended=()=>{listened=true};lab.replaceChildren(audio);$('#rec').disabled=false
    };
    recorder.start();setTimeout(()=>{if(recorder.state==='recording')recorder.stop();stop()},3000)
   }catch{stream?.getTracks().forEach(x=>x.stop());lab.textContent='Нажми «Пример»'}
  });
  setup(()=>ok(listened,'Сначала послушай'));return hint
 }
 if(t.kind==='film'){
  const opts=filmTools[t.mode],clip=shuffled([...t.seq,...(opts.includes('Без паузы')?['⬛']:[])]),chosen=[],selected=new Set();
  let played=false,busy=false;
  const tools=['Музыка','Тише','Переход','Быстро'];
  show(sample(hint)+'<div class="cinema">🎬</div><b id="track"></b>'+actions(clip.map((x,i)=>btn('clip'+i,x)).join('')+btn('cut','✂ Убрать'))+actions(tools.map((x,i)=>btn('fx'+i,x)).join('')+btn('playMovie','▶ Пуск','yellow')));
  function draw(){
   $('#track').textContent=chosen.map(i=>clip[i]).join(' → ')||'…';clip.forEach((v,i)=>$('#clip'+i).disabled=chosen.includes(i)||busy);
   $('#cut').disabled=busy;$('#playMovie').disabled=busy;tools.forEach((s,i)=>{$('#fx'+i).classList.toggle('chosen',selected.has(s));$('#fx'+i).disabled=busy})
  }
  clip.forEach((x,i)=>event('clip'+i,()=>{chosen.push(i);played=false;draw()}));
  if(clip.includes('⬛'))chosen.push(clip.indexOf('⬛'));
  event('cut',()=>{chosen.pop();played=false;draw()});
  tools.forEach((x,i)=>event('fx'+i,()=>{if(selected.has(x))selected.delete(x);else selected.add(x);played=false;draw()}));
  event('playMovie',async()=>{
   busy=true;draw();const stage=$('.cinema');const audio=selected.has('Музыка')&&window.AudioContext?new AudioContext():null;
   for(const [j,i] of chosen.entries()){
    if(!stage.isConnected)break;
    stage.textContent=clip[i];const ms=selected.has('Быстро')?330:850;
    if(selected.has('Переход'))stage.animate([{opacity:.15},{opacity:1}],{duration:ms*.7});
    if(audio){const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=[392,494,587,659][j];gain.gain.value=selected.has('Тише')?.02:.09;osc.connect(gain);gain.connect(audio.destination);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+ms/1000);osc.start();osc.stop(audio.currentTime+ms/1000)}
    await new Promise(r=>setTimeout(r,ms))
   }
   audio?.close();busy=false;played=true;if(stage.isConnected)draw()
  });draw();
  setup(()=>ok(!busy&&chosen.map(i=>clip[i]).join('')===t.seq.join('')&&played&&tools.every(x=>selected.has(x)===opts.includes(x)),busy?'Дождись конца':!played?'Нажми «Пуск»':'Проверь кадры и звук'));
  return 'Ножницы снимают последний кадр. Набери кадры по порядку и запусти.'
 }
 if(t.kind==='table'){
  const a=t.values,m=({budget:'fill',cost:'sum',costbar:'bar'})[t.mode]||t.mode,money=m!==t.mode,price=['prices','line'].includes(m),fill=['fill','prices'].includes(m),chart=['line','bar','pie'].includes(m);
  let rows=[0,1,2],chosen='',found=false;
  const names=money?['День 1','День 2','День 3']:price?['Май','Июнь','Июль']:['Казань','Уфа','Омск'];
  const tools=chart?['Линия','Столбики','Круг']:m==='sort'?['Сначала больше','Сначала меньше']:m==='filter'?['До 4 ч','Больше 4 ч','Все']:[];
  show((fill?sample(a.join(' · ')):'')+'<div class="sheetLab"><div id="cells"></div><div id="chart"></div></div>'+actions(tools.map((x,i)=>btn('cmd'+i,x)).join(''))+(m==='sum'?sample('=B2+B3+B4')+field('formula','Формула')+'<b id="total"></b>':''));
  function draw(){
   $('#cells').innerHTML='<table><tr><th></th><th>A</th><th>B</th></tr><tr><th>1</th><th>'+(money?'День':price?'Месяц':'Город')+'</th><th>'+(money?'Монеты':price?'Цена':'Часы')+'</th></tr>'+rows.map((i,j)=>'<tr><th>'+(j+2)+'</th><td>'+names[i]+'</td><td>'+(fill?field('cell'+i,'B'+(j+2)):m==='find'?btn('find'+i,a[i]):a[i])+'</td></tr>').join('')+'</table>';
   if(m==='find')a.forEach((x,i)=>event('find'+i,()=>{found=i===1;ok(found,'Ищи строку 3')}));
  }
  draw();
  const sum=a.reduce((s,x)=>s+x,0);
  tools.forEach((x,i)=>event('cmd'+i,()=>{
   chosen=x;tools.forEach((s,k)=>$('#cmd'+k).classList.toggle('chosen',k===i));
   if(chart){
    const c=['#5936cc','#159c89','#ed7354'],points=a.map((n,k)=>(40+k*90)+','+(165-n*18));
    $('#chart').innerHTML=(i===2?'<div style="width:155px;height:155px;border-radius:50%;background:conic-gradient('+c[0]+' '+100*a[0]/sum+'%,'+c[1]+' 0 '+100*(a[0]+a[1])/sum+'%,'+c[2]+' 0)"></div>':'<svg width="260" height="180" viewBox="0 0 260 180">'+(i===0?'<polyline points="'+points.join(' ')+'" stroke="#43309f" stroke-width="6" fill="none"/>':'')+a.map((v,k)=>i===0?'<circle cx="'+(40+k*90)+'" cy="'+(165-v*18)+'" r="10" fill="'+c[k]+'"/>':'<rect x="'+(10+k*90)+'" width="60" y="'+(165-v*18)+'" height="'+v*18+'" rx="6" fill="'+c[k]+'"/>').join('')+'</svg>')+'<div>'+names.map((s,k)=>'<b style="color:'+c[k]+'">'+s+' '+a[k]+'</b>').join(' · ')+'</div>'
   }else{rows=m==='sort'?[0,1,2].sort((j,k)=>(i?1:-1)*(a[j]-a[k])):[0,1,2].filter(j=>i===2||(i?a[j]>4:a[j]<=4));draw()}
  }));
  const formula=()=>/^=b2\+b3\+b4$/i.test($('#formula').value.replaceAll(' ',''));
  if(m==='sum')$('#formula').oninput=()=>$('#total').textContent=formula()?'Всего · '+sum:'…';
  if(m!=='find')setup(()=>ok(fill?a.every((v,i)=>$('#cell'+i).value.trim()===String(v)):m==='sum'?formula():chosen===({bar:'Столбики',line:'Линия',pie:'Круг',sort:'Сначала меньше',filter:'До 4 ч'})[m],'Проверь столбец B'));
  return hint
 }
 if(t.kind==='build'){
  const parts=shuffled([...t.parts,'Зонт','Мост']),selected=new Set();let angle=0;
  show(sample(t.parts.join(' + '))+'<div class="world"><div id="model"></div></div>'+actions(parts.map((s,i)=>btn('part'+i,s)).join('')+btn('turn','Повернуть','yellow')));
  const objects={'Земля':[0,78,0,210,14,140,'#4ab797'],'Дом':[-40,35,0,77,72,74,'#ffb553'],'Крыша':[-40,-9,0,96,23,85,'#e76861'],'Башня':[55,10,0,51,120,56,'#9b93ef'],'Лампа':[55,-62,0,41,22,44,'#ffd334'],'Корпус':[0,0,0,142,146,69,'#aba8e2'],'Экран':[0,-17,40,107,67,13,'#396799'],'Решётка':[0,-24,36,110,66,8,'#474668'],'Плата':[0,-15,37,96,79,10,'#27aa8d'],'Кнопка':[0,46,43,24,17,17,'#eb6554'],'Вентилятор':[0,-24,47,45,45,12,'#50c0d0'],'Динамик':[0,46,45,69,21,15,'#343457']};
  function draw(){
   const model=$('#model');model.style.transform='rotateX(-19deg) rotateY('+angle+'deg)';
   model.innerHTML=[...selected].map(part=>{
    const [x,y,z,w,h,d,color]=objects[part]||[0,0,90,35,35,35,'red'];
    return [[w,h,'translateZ('+d/2+'px)'],[w,h,'rotateY(180deg) translateZ('+d/2+'px)'],...[90,-90].flatMap(a=>[[d,h,'rotateY('+a+'deg) translateZ('+w/2+'px)'],[w,d,'rotateX('+a+'deg) translateZ('+h/2+'px)']])].map(([u,v,f],i)=>'<i style="width:'+u+'px;height:'+v+'px;background:'+color+';filter:brightness('+(1-i*.065)+');transform:translate3d('+(x-u/2)+'px,'+(y-v/2)+'px,'+z+'px) '+f+'"></i>').join('')
   }).join('')
  }
  parts.forEach((x,i)=>event('part'+i,()=>{if(selected.has(x))selected.delete(x);else selected.add(x);$('#part'+i).classList.toggle('chosen',selected.has(x));draw()}));
  event('turn',()=>{angle+=45;draw()});
  setup(()=>ok(angle>0&&selected.size===3&&t.parts.every(x=>selected.has(x)),angle?'Проверь детали':'Поверни модель'));return hint
 }
 throw Error(t.kind)
}
function saveProject(t){
 const title='Космокот · '+(lesson+1)+' · '+info(role,lesson).title;
 if(t.kind==='scene')return $('#savePic').onclick();
 if(t.kind==='paint')return $('#download').onclick();
 let inner='';
 if(t.kind==='slides')inner=t.words.map((s,i)=>'<section><div>'+t.pics[i]+'</div><h1>'+esc(s)+'</h1></section>').join('');
 if(t.kind==='table'){
  const grid=$('.sheetLab').cloneNode(true);
  grid.querySelectorAll('input').forEach((el,i)=>el.replaceWith(String(t.values[i])));
  inner='<section><h2>'+esc(t.q)+'</h2>'+grid.outerHTML+esc($('#total')?.textContent||'')+'</section>'
 }
 if(t.kind==='build')inner='<section><div class="world">'+$('#model').outerHTML+'</div><p>'+esc(t.parts.join(' · '))+'</p></section>';
 if(t.kind==='film'){
  const a=filmTools[t.mode],ms=a.includes('Быстро')?330:850;
  inner='<section><div id="show">🎬</div><button id="play">▶ Смотреть</button></section><script>document.getElementById("play").onclick=async function(){this.disabled=true;const el=document.getElementById("show"),audio='+(a.includes('Музыка')?'new AudioContext()':'null')+';for(const [i,x] of '+JSON.stringify(t.seq)+'.entries()){el.textContent=x;'+(a.includes('Переход')?'el.animate([{opacity:0},{opacity:1}],600);':'')+'if(audio){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=[392,494,587][i];g.gain.value='+(a.includes('Тише')?.02:.09)+';o.connect(g);g.connect(audio.destination);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.8);o.start();o.stop(audio.currentTime+.8)}await new Promise(r=>setTimeout(r,'+ms+'))}audio?.close();this.disabled=false}</script>'
 }
 download(title+'.html','<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><style>body{margin:0;color:#282454;background:#edeaff;font:700 26px system-ui;text-align:center}section{display:grid;align-content:center;justify-items:center;min-height:100vh;break-after:page;scroll-snap-align:start}section:nth-child(even){background:#d6f7ee}html{scroll-snap-type:y mandatory}section>div:not(.sheetLab){font-size:min(36vw,30vh)}div{max-width:100%}button{font:inherit;background:#ffdd52;border:0;padding:16px;border-radius:20px;cursor:pointer}td,th{background:white;padding:10px}#chart,.sheetLab{display:grid;justify-items:center}.world{perspective:760px;margin:145px}#model{transform-style:preserve-3d;position:relative;animation:rotate 14s linear infinite}#model i{position:absolute;top:0;left:0;border:1px solid #34224555;box-sizing:border-box}@keyframes rotate{from{transform:rotateX(-19deg) rotateY(0)}to{transform:rotateX(-19deg) rotateY(360deg)}}</style><body>'+inner+'</body></html>','text/html;charset=utf-8')
}
