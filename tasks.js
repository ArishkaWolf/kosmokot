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
   inspect(norm(input.value)===norm(t.a),'Сравни с образцом')
  });
  input.onkeydown=e=>{if(e.key==='Enter'&&!multi){e.preventDefault();check.click()}};
  return copy?'Выдели образец, скопируй и вставь':multi?'Enter начинает строку':t.start?'Поставь курсор у ошибки':'Проверь буквы и пробелы';
 }
 if(t.kind==='paint'||t.kind==='cell'){
  const cell=t.kind==='cell',pattern=(t.pattern||'').replaceAll('/','');
  let pixels=Array(25).fill(0),history=[],color=1;
  const template=pattern?'<div class="grid model">'+pattern.split('').map(x=>'<i style="background:'+colors[Number(x)]+'"></i>').join('')+'</div>':'';
  const cells=Array.from({length:25},(_,i)=>'АБВГД'[i%5]+(1+Math.floor(i/5)));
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
 throw Error(t.kind);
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
