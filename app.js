(()=>{
'use strict';
const $=id=>document.getElementById(id);
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(n=>n.outerHTML=icon(n.dataset.icon));
const fields=['number','day','company','rate','check',...materialFields];
const flags=['uplift','reference'];
let prefs={labels:{...defaults},amounts:false};
try{
 const old=JSON.parse(localStorage.getItem('auto-prefs-1'));
 if(old?.labels){
  prefs.amounts=old.amounts===true;
  for(const k in defaults){
   const label=old.labels[k];
   if(typeof label==='string'&&label.trim()&&label!=='Стоим работ'&&label!=='Стоим материалов')prefs.labels[k]=label
  }
 }
}catch{}
let docs=[newDoc()],current=0,doc=docs[0],rows=doc.rows;
let result,results,overall,timer,submit;
let wordPanel;
const hasData=()=>docs.length>1||docs.some(hasContent)||wordPanel?.hasData();

// Create the first document before wiring up dialogs and secondary controls.
activate(0);

// Keep the regular calculator independent of the optional Word files.
$('experimental').onclick=async()=>{
 const button=$('experimental');
 const opening=$('wordPanel').hidden;
 if(opening&&!wordPanel){
  button.disabled=true;
  try{
   const load=src=>new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;script.onload=resolve;script.onerror=reject;document.head.append(script)
   });
   await load('experimental/word.js?v=79c78b7a1a');
   wordPanel=createWordPanel({$,load,toast,setText,read:()=>({docs,current,results,prefs})})
  }catch{toast('Не удалось открыть экспорт Word. Проверьте папку experimental.');return}
  finally{button.disabled=false}
 }
 $('wordPanel').hidden=!opening;
 button.setAttribute('aria-pressed',String(opening));
 if(opening){wordPanel.update();$('wordNumber').focus({preventScroll:true});$('wordPanel').scrollIntoView({block:'nearest'})}
};

function put(el,text,classname=''){
 const e=document.createElement(el);e.textContent=text;e.className=classname;return e
}
function categoryBadge(type){
 const badge=put('span','','tile '+type);
 badge.innerHTML=icon(kinds[type][2]);
 badge.title=kinds[type][0];
 return badge
}
const options=()=>Object.keys(kinds).filter(k=>!doc.defects||k!=='mat').map(k=>'<option value="'+k+'">'+kinds[k][0]+'</option>').join('');
const BT='https://www.btib.org/upload/files/prikaz_30-od_v_redakcii_12-09-25.pdf',ZERO='https://www.btib.org/upload/files/prikaz_27-od_v_red_20-08-25.pdf';
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2600)}
function modal(title,body,ok,fn){
 $('modalTitle').textContent=title;
 $('inside').innerHTML=body;
 $('error').textContent='';$('ok').disabled=false;$('ok').textContent=ok||'Закрыть';$('cancel').hidden=!ok;
 submit=fn;$('dialog').showModal()
}
$('cancel').onclick=$('close').onclick=()=>$('dialog').close();
$('form').onsubmit=e=>{e.preventDefault();try{if(submit&&submit()===false)return;$('dialog').close()}catch(err){$('error').textContent=err.message}};
function confirmAction(title,text,action,fn){if(!hasData())fn();else modal(title,'<p>'+text+'</p>',action,fn)}
function renderTabs(){
 const bar=$('tabs');
 bar.replaceChildren();
 docs.forEach((d,i)=>{
  const b=put('button','',d.defects?'defect-tab':'');
  b.innerHTML=icon(d.type==='act'?'ClipboardCheck':'FileText');
  b.append(put('span',tabName(d,i)));
  if(d.defects){
   b.title='Дефекты эксплуатации';
   b.append(put('small','ДЭ','defect-badge'))
  }
  b.setAttribute('aria-pressed',String(i===current));b.onclick=()=>activate(i);
  bar.append(b);
  if(i===current&&docs.length>1)b.scrollIntoView({block:'nearest',inline:'nearest'})
 });
 $('multiTools').hidden=$('overview').hidden=docs.length<2;
}
function activate(i){
 current=i;doc=docs[i];
 $('defects').checked=doc.defects;
 $('orderPaintLabel').textContent=doc.type==='act'?'Всего по акту':'Всего по заказу-наряду';
 for(const k of fields)$(k).value=doc[k];
 for(const k of flags)$(k).checked=doc[k];
 for(const k of ['order','act'])$(k).setAttribute('aria-pressed',String(k===doc.type));
 renderTabs();render()
}
for(const k of ['order','act'])$(k).onclick=()=>{doc.type=k;activate(current)};
$('defects').onchange=()=>{
 doc.defects=$('defects').checked;renderTabs();render();
 if(doc.defects)$('orderPaint').focus()
};
$('appendDoc').onclick=()=>{
 const next=newDoc();
 docs.push(next);activate(docs.length-1);$('number').focus()
};
$('removeDoc').onclick=()=>modal('Удалить документ?','<p>Позиции этой вкладки будут удалены из расчёта.</p>','Удалить',()=>{
 docs.splice(current,1);if(docs.length===1)docs[0].reference=false;activate(Math.max(0,current-1))
});
function reset(example){
 wordPanel?.reset();
 docs=[newDoc()];
 if(example){
  const first=docs[0];Object.assign(first,{number:'123',day:'07.10.2026',company:'ООО"АвтоПлюс"',rate:'25',check:'1840,00',uplift:false});
  first.rows=[row('part','3','2-6','1200,00'),row('work'),row('mat','2','1, 3-5','140,00'),row('repair','1','1-5','300,00'),row('paint','1','6-8','160,00'),row('supply','2','2','40,00')];
  const act=newDoc('act');Object.assign(act,{number:'54',day:'14.10.2026',company:'ООО"АвтоПлюс"',rate:'25',check:'240,00',uplift:true});
  act.rows[1]=row('work','1','1-4','200,00');docs.push(act)
 }
 activate(0);window.scrollTo(0,0);toast(example?'Пример с двумя документами и условными суммами':'Начат новый расчёт')
}
$('new').onclick=()=>confirmAction('Новый расчёт','Очистить все документы? Настройки текста сохранятся.','Очистить',()=>reset(false));
$('demo').onclick=()=>confirmAction('Заполнить пример','Заменить текущие документы примером?','Заполнить',()=>reset(true));
function render(){
 $('proportion').hidden=$('materialNotes').hidden=!doc.defects;
 rows=positionRows(doc,doc.defects?paintProportion(doc):null);
 $('items').replaceChildren();
 rows.forEach((r,i)=>{
  let el=document.createElement('div');el.className='entry';
  if(r.proportional){
   el.innerHTML='<div class="row calculated"><button class="kind plain" title="Перейти к пропорции"></button>'+
    '<output id="materialSum" aria-label="Сумма по пропорции, BYN"></output>'+
    '<div class="vat-cell"><span>С НДС</span><output aria-label="Сумма по пропорции с НДС, BYN"></output></div></div>';
   const button=el.querySelector('button');
   button.append(categoryBadge('mat'),'Окрасочные материалы согласно пропорции');
   button.onclick=()=>$('orderPaint').focus();
   $('items').append(el);return
  }
  el.innerHTML='<div class="row"><button class="kind plain" title="Изменить строку"><span class="tile '+r.type+'">'+icon(kinds[r.type][2])+'</span><span class="name"></span></button>'+
   [['chapter','Глава','—'],['points','Пункты',i===0?'2-6, 8':'—'],['sum','Сумма, BYN','0,00']].map(([key,title,placeholder])=>'<label><span>'+title+'</span><input aria-label="'+title+' · строка '+(i+1)+'" data-k="'+key+'" autocomplete="off" placeholder="'+placeholder+'" maxlength="'+(key==='points'?20000:key==='chapter'?8:17)+'" '+(key==='sum'?'inputmode="decimal"':'')+'></label>').join('')+
   '<div class="vat-cell"><span>С НДС</span><output aria-label="Сумма с НДС, BYN · строка '+(i+1)+'"></output></div>'+
   '<button class="icon" title="Настройки строки" aria-label="Изменить строку '+(i+1)+'">'+icon('EllipsisVertical')+'</button></div><div class="error" hidden></div>';
  const name=el.querySelector('.name');name.textContent=kinds[r.type][0];
  const note=[r.type==='part'&&r.rate?r.rate+' %':'',r.type==='used'&&r.limit?'до '+r.limit:'',r.prefix].filter(Boolean).join(' · ');
  if(note){const small=document.createElement('small');small.textContent=note;name.append(small)}
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>edit(i));
  el.querySelectorAll('input').forEach(inp=>{
   const k=inp.dataset.k;inp.value=r[k];inp.oninput=()=>{r[k]=inp.value;update()};
  });
  $('items').append(el);
 });
 update()
}
function setText(id,s){$(id).textContent=s;$(id).hidden=!s}
function showProportion(p){
 for(const k of materialFields){
  $(k).classList.toggle('bad',p.field===k);
  $(k).setAttribute('aria-invalid',String(p.field===k))
 }
 $('materialHint').textContent=(doc.uplift?'Первую сумму вводите без НДС. ':'')+
  'В обеих калькуляциях используйте одинаковый порядок учёта НДС. '+
  (doc.rows.some(r=>r.type==='mat'&&filled(r))
   ?'Ручные строки окрасочных материалов сохранены и вернутся при выключении режима.'
   :'Сумма по пропорции автоматически попадёт в позиции.');
 setText('materialError',p.error);
 $('formula').value=p.formula||'—';
 $('materialSum').value=p.sum==null?'—':money(p.sum);
 $('materialNote').textContent=p.note||'Заполните три суммы окрасочных материалов для расчёта пропорции.';
 $('materialNote').disabled=$('copyMaterialNote').disabled=!p.note;
 $('materialNote').title=p.note?'Скопировать примечание по пропорции':''
}
function update(){
 for(const k of fields)doc[k]=$(k).value;
 for(const k of flags)doc[k]=$(k).checked;
 results=docs.map(d=>compute(d,prefs));result=results[current];overall=summary(docs,results);
 rows=result.rows;
 if(doc.defects)showProportion(result.proportion);
 $('positions').classList.toggle('with-vat',doc.uplift);
 if(doc.uplift)$('items').querySelectorAll('.vat-cell output').forEach((cell,i)=>{
  const input=decimal(rows[i].sum);
  const value=Number.isFinite(input)?money(increase(input)):'—';
  if(cell.value!==value)cell.value=value
 });
 const label=$('tabs').querySelector('button[aria-pressed="true"] span');
 if(label)label.textContent=tabName(doc,current);
 else renderTabs();
 $('count').textContent=result.count;
 $('count').title='Количество указанных пунктов';
 $('day').classList.toggle('bad',!validDay(doc.day));
 $('rate').classList.toggle('bad',Number.isNaN(decimal(doc.rate,10000)));
 $('check').classList.toggle('bad',Number.isNaN(decimal(doc.check)));
 $('items').querySelectorAll('.bad').forEach(el=>el.classList.remove('bad'));
 $('items').querySelectorAll('.error').forEach(el=>el.hidden=true);
 for(const err of result.errors){
  if(err.i<0)continue;
  const el=$('items').children[err.i];el.querySelector('[data-k="'+err.field+'"]').classList.add('bad');
  const errEl=el.querySelector('.error');errEl.hidden=false;errEl.textContent=err.msg
 }
 $('result').replaceChildren();
 $('result').hidden=!result.lines.length;$('empty').hidden=!!result.lines.length;
 result.lines.forEach((s,i)=>{
  const wrap=put('button','','lineout');
  const status=put('span','','copy-status');
  wrap.type='button';wrap.title='Скопировать строку '+(i+1);
  const {type,amount}=result.lineDetails[i];
  const value=amount===null?'—':money(amount)+' BYN';
  const sum=put('span',value,'line-amount');
  sum.title=doc.uplift?'Сумма позиции с НДС':'Введённая сумма позиции';
  wrap.setAttribute('aria-label',wrap.title+' — '+kinds[type][0]+' — сумма позиции '+value+' — '+s);
  status.innerHTML=icon('Copy');wrap.onclick=()=>copy(s,status);
  wrap.append(categoryBadge(type),sum,status,put('span',s,'line-text'));$('result').append(wrap)
 });
 const incomplete=[!numberOf(doc)?'номер':'',!doc.day?'дату':'',!doc.company.trim()?'организацию':''].filter(Boolean);
 setText('notice',result.errors[0]?.msg||(result.lines.length&&incomplete.length?'Для полной ссылки укажите '+incomplete.join(', ')+'.':''));
 const note=doc.defects?result.note:overall.note;
 $('note').textContent=note||(doc.defects?'Заполните номер, дату и организацию на этой вкладке.':'Заполните номер, дату и организацию. Здесь появится общее примечание.');
 $('note').disabled=$('copyNote').disabled=!note;
 $('note').title=note?'Скопировать примечание':'';
 $('baseLine').hidden=!doc.uplift;$('limitLine').hidden=!result.diff;
 for(const k of ['base','total','loss','diff','net']){
  const unknown=result.errors.length||result.proportion?.pending||result.proportion?.error||(!result.valid&&!['base','total'].includes(k))||(!result.entered&&result.missing);
  $(k).textContent=unknown?'—':(['loss','diff'].includes(k)&&result[k]?'−':'')+money(result[k])
 }
 setText('partial',result.warnings.join('\n'));
 const delta=result.comparison;
 const checked=delta===0?'Сумма совпадает с документом':delta!==null?'Сумма позиций '+(delta>0?'больше':'меньше')+' итога документа на '+money(Math.abs(delta))+' BYN':doc.check?'Для сверки проверьте суммы всех позиций.':'';
 setText('reconcile',[checked,result.excluded?'Исключено из расчёта — '+money(result.excluded)+' BYN.':''].filter(Boolean).join('. '));
 $('reconcile').classList.toggle('good',delta===0||!doc.check);
 $('overall').textContent=overall.issues.length||!overall.included?'—':money(overall.net);
 $('overviewMsg').textContent=overall.issues[0]||overall.alerts[0]||(overall.included?'Учтено документов — '+overall.included:'Нет документов с суммами');
 if(wordPanel&&!$('wordPanel').hidden)wordPanel.update();
 refreshJump()
}
function refreshJump(){
 $('jump').hidden=!result?.lines.length||$('outputPanel').getBoundingClientRect().top<innerHeight*0.8
}
$('jump').onclick=()=>$('outputPanel').scrollIntoView({behavior:'smooth'});
window.addEventListener('scroll',refreshJump,{passive:true});
flags.forEach(f=>$(f).onchange=update);
function plainKey(e){
 return !e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey
}
function canLeaveField(input,left){
 return input.selectionStart===null||(
  input.selectionStart===input.selectionEnd&&input.selectionStart===(left?0:input.value.length)
 )
}
function moveDetail(e){
 if(!plainKey(e)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 const input=e.currentTarget;
 const grid=matchMedia('(max-width:740px)').matches
  ?[['order','act'],['defects'],['number','day'],['company'],['rate','check'],['uplift']]
  :[['order','act','defects'],['number','day','company'],['rate','check','uplift']];
 if(doc.defects)grid.push(...materialFields.map(k=>[k]));
 const row=grid.findIndex(line=>line.includes(input.id));
 const col=grid[row].indexOf(input.id);
 let next;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  const left=e.key==='ArrowLeft';
  if(input.tagName==='INPUT'&&!canLeaveField(input,left))return;
  next=grid[row][col+(left?-1:1)]
 }else{
  const line=grid[row+(e.key==='ArrowUp'?-1:1)];
  if(line)next=line[Math.min(col,line.length-1)]
 }
 e.preventDefault();
 if(next)$(next).focus()
}
for(const id of ['order','act','defects','uplift'])$(id).onkeydown=moveDetail;
fields.forEach((f,i)=>{
 $(f).oninput=update;
 $(f).onkeydown=e=>{
  if(e.key!=='Enter')return moveDetail(e);
  if(!plainKey(e))return;
  e.preventDefault();
  const next=fields[i+1];
  (next&&(doc.defects||!materialFields.includes(next))?$(next):$('items').querySelector('input')||$('add')).focus()
 }
});
$('items').onkeydown=e=>{
 const input=e.target;
 if(!input.matches('input[data-k]')||!plainKey(e))return;
 const entry=input.closest('.entry');
 let next;
 if(e.key==='ArrowUp'||e.key==='ArrowDown'){
  const direction=e.key==='ArrowUp'?'previousElementSibling':'nextElementSibling';
  let adjacent=entry[direction];
  if(adjacent?.querySelector('.calculated'))adjacent=adjacent[direction];
  next=adjacent?.querySelector('[data-k="'+input.dataset.k+'"]')
 }else if(e.key==='Enter'){
  const inputs=[...$('items').querySelectorAll('input')];
  next=inputs[inputs.indexOf(input)+1];
  if(!next){e.preventDefault();edit(rows.length);return}
 }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  const left=e.key==='ArrowLeft';
  if(!canLeaveField(input,left))return;
  const cells=[...entry.querySelectorAll('input')];
  next=cells[cells.indexOf(input)+(left?-1:1)]
 }else return;
 e.preventDefault();
 next?.focus()
};
$('day').oninput=()=>{
 const el=$('day'),atEnd=el.selectionStart===el.value.length;
 const digits=el.value.replace(/\D/g,'').slice(0,8);
 if(atEnd) el.value=[digits.slice(0,2),digits.slice(2,4),digits.slice(4)].filter(Boolean).join('.');
 update();
};
function edit(i){
 const isNew=i===rows.length;
 const r=isNew?row():rows[i];
 modal(isNew?'Добавить строку':'Настройки строки',
 '<label>Группа<select id="type">'+options()+'</select></label><div class="hint" id="rule"></div>'+
 '<label>Подпись в начале строки<input id="prefix" maxlength="160" autocomplete="off"></label>'+
 '<label id="individual">Индивидуальный износ, %<input id="own" inputmode="decimal" maxlength="7" placeholder="Как в документе"></label>'+
 '<label id="cap">Предел по п. 222, BYN<input id="limit" inputmode="decimal" placeholder="Новая деталь за вычетом обновления"></label>'+
 (isNew?'':'<div class="config"><button type="button" class="link" id="clone">'+icon('Copy')+'Добавить похожую</button><button type="button" class="link" style="color:#b53935" id="remove">'+icon('Trash2')+'Удалить</button></div>'),
 isNew?'Добавить':'Сохранить',()=>{
  if($('type').value==='part'&&Number.isNaN(decimal($('own').value,10000)))throw Error('Проверьте износ. Введите от 0 до 100 %.');
  if($('type').value==='used'&&Number.isNaN(decimal($('limit').value)))throw Error('Проверьте сумму предела.');
  r.type=$('type').value;r.prefix=$('prefix').value.trim();
  r.rate=r.type==='part'?$('own').value.trim():'';
  r.limit=r.type==='used'?$('limit').value.trim():'';
  if(isNew)doc.rows.push(r);render();if(isNew)focusRow(rows.indexOf(r))
 });
 const rules={
  part:'Новые детали. Объединяйте только позиции с одинаковым износом. Для деталей из перечня № 27-од выберите «Без износа».',
  zero:'Проверьте деталь и условия комплектации по <a href="'+ZERO+'" target="_blank" rel="noopener">перечню № 27-од</a>. Для новой детали по п. 227 применяется 0 %.',
  used:'Одна деталь в строке. Введите стоимость аналогичной новой детали из калькуляции за вычетом обновления с НДС на день страхового случая. Будет взята меньшая из двух сумм.',
  skip:'Позиции попадут в текст с отметкой об исключении. В итогах они не учитываются.',
  work:'Для общей стоимости ремонтных и окрасочных работ. Не заполняйте одновременно отдельные строки этих работ.',
  repair:'Укажите только стоимость ремонтных работ.',
  paint:'Укажите только стоимость окрасочных работ.',
  supply:'Материалы для ремонта без вычета износа.',
  mat:'Укажите только относящуюся к случаю долю материалов по п. 222. Износ не вычитается.'
 };
 $('type').value=r.type;
 $('prefix').value=r.prefix;$('own').value=r.rate;$('limit').value=r.limit;
 function view(){
  const k=$('type').value;$('rule').innerHTML=rules[k];$('prefix').placeholder=prefs.labels[k];
  $('individual').hidden=k!=='part';$('cap').hidden=k!=='used';
 }
 $('type').onchange=view;view();
 if(!isNew){
  $('remove').onclick=()=>{
   if($('remove').dataset.sure!=='1'&&(r.chapter||r.points||r.sum)){ $('remove').textContent='Точно удалить?';$('remove').dataset.sure='1';return }
   doc.rows.splice(doc.rows.indexOf(r),1);$('dialog').close();render()
  };
  $('clone').onclick=()=>{
   const clone={...r,points:'',sum:'',limit:''};
   doc.rows.splice(doc.rows.indexOf(r)+1,0,clone);$('dialog').close();render();focusRow(rows.indexOf(clone))
  }
 }
};
function focusRow(i){const inputs=$('items').children[i].querySelectorAll('input');inputs[rows[i].chapter?1:0].focus()}
$('add').onclick=()=>edit(rows.length);
$('settings').onclick=()=>{
 modal('Настроить текст','<p>Задайте начало фразы для каждой группы. После него подставятся глава, пункты и реквизиты.</p>'+
 Object.keys(kinds).map(k=>'<label>'+kinds[k][0]+'<input maxlength="160" required id="pref-'+k+'"></label>').join('')+
 '<label class="config"><input type="checkbox" id="amounts">Добавлять суммы после вычетов</label>'+
 '<div class="hint">В браузере сохраняются только настройки текста.</div><button type="button" class="link" id="reset">Вернуть стандартные подписи</button>','Сохранить',()=>{
  const labels={};for(const k of Object.keys(kinds)){labels[k]=$('pref-'+k).value.trim();if(!labels[k])throw Error('Заполните все подписи.')}
  prefs={labels,amounts:$('amounts').checked};try{localStorage.setItem('auto-prefs-1',JSON.stringify(prefs))}catch{toast('Настройки действуют до закрытия страницы')}
  update()
 });
 for(const k in kinds)$('pref-'+k).value=prefs.labels[k];$('amounts').checked=prefs.amounts;
 $('reset').onclick=()=>{for(const k in kinds)$('pref-'+k).value=defaults[k];$('amounts').checked=false}
};
async function copy(s,btn){
 try{await navigator.clipboard.writeText(s)}catch{
  const area=document.createElement('textarea');area.value=s;area.style.position='fixed';area.style.top='0';
  ($('dialog').open?$('inside'):document.body).append(area);area.select();
  let success=false;try{success=document.execCommand('copy')}catch{}area.remove();
  if(!success){
   if($('dialog').open)$('dialog').close();
   modal('Скопируйте выделенный текст','<textarea id="manual" readonly rows="7"></textarea>');$('manual').value=s;$('manual').select();return
  }
 }
 if(!btn.original)btn.original=btn.innerHTML;
 btn.innerHTML=icon('Check')+(btn.classList.contains('icon')?'':'Скопировано');clearTimeout(btn.timer);
 btn.timer=setTimeout(()=>{btn.innerHTML=btn.original},1500)
}
function download(text){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\ufeff'+text.replace(/\n/g,'\r\n')],{type:'text/plain;charset=utf-8'}));a.download='Перерасчёт.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('note').onclick=$('copyNote').onclick=()=>{
 if(!$('note').disabled)return copy($('note').textContent,$('copyNote'))
};
$('materialNote').onclick=$('copyMaterialNote').onclick=()=>{
 if(result.proportion?.note)return copy(result.proportion.note,$('copyMaterialNote'))
};
$('summary').onclick=()=>{
 modal('Сводка по документам','<div id="review"></div><div class="hint" id="reviewInfo"></div><div class="rowActions"><button type="button" class="primary" id="allCopy">'+icon('Copy')+'Скопировать строки</button><button type="button" id="allSave">'+icon('Download')+'Скачать TXT</button></div>');
 let invalid=false;const lines=[],blocks=[];
 const withNote=new Set(noteDocuments(docs.filter((d,i)=>!d.reference&&results[i].lines.length)));
 docs.forEach((d,i)=>{
  const r=results[i],el=put('section','','reviewDoc');
  const header=put('div','','line');header.append(put('strong',tabName(d,i)+(d.defects?' · ДЭ':'')),put('strong',d.reference?'Вне итога':r.valid&&r.entered&&!r.missing?money(r.net)+' BYN':'—'));
  el.append(header,put('small',[d.day,d.company].filter(Boolean).join(' · ')));
  if(!d.reference){
   if(r.lines.length&&!r.note)el.append(put('p','Неполные реквизиты. Примечание не сформировано.','warn'));
   if(r.errors.length||r.noPoints){invalid=true;el.append(put('p',r.errors[0]?.msg||'Добавьте пункты для всех строк.','warn'))}
   if(r.proportion?.error||r.proportion?.pending){invalid=true;el.append(put('p','Проверьте пропорцию окрасочных материалов.','warn'))}
   lines.push(...r.lines);if(r.lines.length)blocks.push([r.lines.join('\n'),withNote.has(d)&&r.note,r.proportion?.note].filter(Boolean).join('\n\n'));
   if(r.comparison!==null&&r.comparison!==0)el.append(put('p','Расхождение '+signed(r.comparison)+' BYN','warn'))
  }
  const go=put('button','Открыть документ','link');go.type='button';go.onclick=()=>{$('dialog').close();activate(i);window.scrollTo(0,0)};
  el.append(go);$('review').append(el)
 });
 const txt=overall.issues.length?overall.issues.join(' '):overall.included?'Итого с учётом износа — '+money(overall.net)+' BYN.':'Суммы не введены.';
 $('reviewInfo').textContent=txt+' '+overall.alerts.join(' ')+' При выгрузке пропускаются документы, исключённые из общего итога. В TXT также включены примечания.';
 $('allCopy').disabled=$('allSave').disabled=invalid||!lines.length;
 $('allCopy').onclick=()=>copy(lines.join('\n'),$('allCopy'));$('allSave').onclick=()=>download(blocks.join('\n\n'))
};
$('calc').onclick=()=>{
 const options=[
  {all:'Ремонт и окраска',a:'repair',b:'paint',placeholder:'460'},
  {all:'Запчасти и окрасочные материалы',a:'part',b:'mat',placeholder:'1340'}
 ];
 let index=0,values=[['',[]],['',[]]];
 modal('Разделить общую сумму',
 '<div class="segments"><button type="button" id="labor">Работы</button><button type="button" id="supplies">Запчасти и материалы</button></div>'+
 '<label><span id="combinedLabel"></span><input id="combined" maxlength="17" inputmode="decimal" autocomplete="off"></label>'+
 '<div><div class="splitHeading"><label id="knownLabel" for="amount1"></label>'+
 '<button type="button" class="link" id="swapInputs"><span aria-hidden="true">⇅</span> Поменять местами</button></div>'+
 '<div id="known" role="group" aria-labelledby="knownLabel"></div></div>'+
 '<span class="hint">Вводите по одной сумме и нажимайте Enter или вставьте весь столбец. '+(doc.uplift?'Введите суммы без НДС. При расчёте добавится 20% НДС.':'Используйте цены из строк документа.')+'</span>'+
 '<div class="groupCalc"><div class="line"><span id="firstLabel"></span><strong id="knownTotal"></strong></div><div class="line"><span id="otherLabel"></span><strong id="remaining"></strong></div></div>'+
 '<div id="calcHint" class="hint"></div><label class="config" id="confirmRow" hidden><input type="checkbox" id="confirmReplace">Заменить заполненные суммы</label>',
 'Перенести суммы',()=>{
  const plan=preview();
  if(!plan)return false;
  if(plan.overwrite&&!$('confirmReplace').checked)throw Error('Подтвердите замену заполненных сумм.');
  for(const [k,value] of plan.updates){
   if(k==='mat'&&doc.defects){$('orderPaint').value=money(value);continue}
   let target=rows.find(r=>r.type===k);
   if(!target){target=row(k);doc.rows.push(target)}
   target.sum=money(value).replace(/[\s\u00a0]/g,'')
  }
  render();toast('Суммы перенесены в позиции')
 });
 const column=$('known');
 function addAmount(value=''){
  const n=column.childElementCount+1, line=document.createElement('label');
  line.textContent=n;
  const input=document.createElement('input');
  input.id='amount'+n;input.inputMode='decimal';input.autocomplete='off';
  input.placeholder='0,00';input.value=value;
  input.setAttribute('aria-label',$('knownLabel').textContent+', сумма '+n);
  line.append(input);column.append(line)
 }
 function drawAmounts(list){
  column.replaceChildren();
  list.forEach(value=>addAmount(value));
  while(column.childElementCount<3||column.lastChild.lastChild.value)addAmount()
 }
 function changed(){
  $('confirmReplace').checked=false;
  if(column.lastChild.lastChild.value)addAmount();
  preview()
 }
 column.onkeydown=$('combined').onkeydown=e=>{
  if(e.key!=='Enter'&&e.key!=='+')return;
  e.preventDefault();
  const next=e.target===$('combined')?column.firstChild:e.target.parentNode.nextElementSibling;
  if(next)next.lastChild.focus()
 };
 column.onpaste=e=>{
  const raw=e.clipboardData.getData('text/plain');
  if(!/[+;\r\n\t]/.test(raw))return;
  e.preventDefault();
  const pasted=raw.split(/[+;\r\n\t]/).map(s=>s.trim()).filter(Boolean);
  if(!pasted.length)return;
  const pos=Array.from(column.children).indexOf(e.target.parentNode);
  const list=values[index][1].slice();
  list.splice(pos,1,...pasted);
  drawAmounts(list);
  column.children[pos+pasted.length].lastChild.focus();
  changed()
 };
 function preview(){
  const o=options[index],left=$('combined').value,list=Array.from(column.children,line=>line.lastChild.value);
  values[index]=[left,list];$('error').textContent='';$('knownTotal').textContent=$('remaining').textContent='—';
  $('confirmRow').hidden=true;$('calcHint').textContent='';$('ok').disabled=true;
  if(!list.some(s=>s.trim()))return;
  try{
   const {known,rest}=splitAmounts(left,list.join('\n'));
   $('knownTotal').textContent=money(known);$('remaining').textContent=money(rest);
   if(index===0&&rows.some(r=>r.type==='work'&&filled(r)))throw Error('Для переноса отдельных сумм освободите общую строку «Ремонт и окраска».');
   const updates=[[o.a,known],[o.b,rest]];
   let overwrite=false;
   for(const [k,v] of updates){
    if(k==='mat'&&doc.defects){
     if(doc.orderPaint&&decimal(doc.orderPaint)!==v)overwrite=true;
     continue
    }
    const targets=rows.filter(r=>r.type===k);
    if(targets.length>1)throw Error('Есть несколько строк «'+kinds[k][0]+'». Распределите суммы вручную.');
    if(targets[0]?.sum&&decimal(targets[0].sum)!==v)overwrite=true
   }
   $('calcHint').textContent=index===1&&doc.defects
    ?'Запчасти попадут в позиции, а полная сумма окрасочных материалов — в первое поле пропорции.'
    :'В строки «'+kinds[o.a][0]+'» и «'+kinds[o.b][0]+'» попадут две суммы. Главы и пункты сохранятся.';
   $('confirmRow').hidden=!overwrite;$('ok').disabled=false;
   return {updates,overwrite}
  }catch(e){$('error').textContent=e.message}
 }
 function categoryLabel(id,type,suffix=''){
  $(id).replaceChildren(categoryBadge(type),kinds[type][0]+suffix)
 }
 function choose(i){
  index=i;const o=options[i];$('confirmReplace').checked=false;
  $('labor').setAttribute('aria-pressed',String(i===0));$('supplies').setAttribute('aria-pressed',String(i===1));
  $('combinedLabel').textContent=o.all+', BYN';categoryLabel('knownLabel',o.a,', BYN');
  $('swapInputs').title='Вводить в столбце «'+kinds[o.b][0]+'»';
  categoryLabel('firstLabel',o.a);categoryLabel('otherLabel',o.b);
  $('combined').placeholder=o.placeholder;
  $('combined').value=values[i][0];drawAmounts(values[i][1]);column.scrollTop=0;preview()
 }
 $('labor').onclick=()=>choose(0);$('supplies').onclick=()=>choose(1);
 $('swapInputs').onclick=()=>{
  const scroll=column.scrollTop;
  const o=options[index];
  [o.a,o.b]=[o.b,o.a];
  choose(index);
  column.scrollTop=scroll
 };
 $('combined').oninput=column.oninput=changed;choose(0)
};
$('law').onclick=$('source').onclick=()=>modal('Правила перерасчёта',
 '<p><a href="'+BT+'#page=66" target="_blank" rel="noopener">Приказ ББТС № 30-од, глава 23</a><br>Редакция от 12.09.2025. Для перерасчёта проверьте условия п. 220 и документы о выполнении и оплате ремонта по пп. 221, 224.</p>'+
 '<p><b>Новые запчасти.</b> По пп. 216, 227 из суммы вычитается стоимость обновления. Здесь она рассчитана как сумма строки × износ в процентах / 100, с округлением вычета до копейки по строке. Процент определяет оценщик.</p>'+
 '<p><b>Нулевой износ.</b> Сверьте наименование и условия по <a href="'+ZERO+'" target="_blank" rel="noopener">перечню № 27-од в ред. 20.08.2025</a>. Если деталь соответствует перечню, выделите её в группу «Без износа».</p>'+
 '<p><b>Б/у детали.</b> По п. 222 укажите для каждой детали предел по калькуляции с учётом обновления и НДС. Повторно износ не вычитается.</p>'+
 '<p><b>Работы и материалы.</b> Внесите относящиеся к ДТП суммы в BYN с учётом требований п. 222. Проверьте доли материалов, дефекты эксплуатации, особенности собственного ремонта и пересчёт валюты отдельно.</p>'+
 '<p class="hint">Итог включает только введённые позиции. Полный размер вреда, право на перерасчёт и доплата здесь не определяются.</p>');
$('help').onclick=()=>modal('Как пользоваться',
 '<p><b>Дефекты эксплуатации.</b> Включите режим в нужном документе. Сумма окрасочных материалов из документа умножается на сумму по дефектам и делится на сумму по основной калькуляции. Результат заменяет все ручные строки окрасочных материалов до выключения режима. Для копирования расчёта нажмите на примечание по пропорции.</p>'+
 '<p><b>Документы.</b> Выберите заказ-наряд или акт. Заполните номер, дату и организацию. Для следующего документа нажмите «Добавить документ». На вкладке «ДЭ» (дефекты эксплуатации) в примечании указан только текущий документ. На обычных вкладках примечание общее. Документы с одинаковыми реквизитами и видом указаны в нём один раз.</p>'+
 '<p><b>Текст.</b> Укажите главу и пункты, например 2-6, 8. Суммы необязательны. Нажмите на группу для настройки названия или износа. Значок рядом с каждой строкой копирует только её. В настройках текста можно изменить сокращения для всех документов.</p>'+
 '<p><b>Разделение сумм.</b> Калькулятор определит стоимость окраски по общей сумме работ и ремонту, а окрасочные материалы — по общей стоимости запчастей с этими материалами и цене запчастей.</p>'+
 '<p><b>Сверка.</b> «Итого по документу» — окончательная сумма до вычетов. По умолчанию к каждой позиции добавляется 20% НДС с округлением до копеек. Если суммы уже включают НДС, отключите «Прибавить 20% НДС». Контрольная сумма и предел б/у не увеличиваются. Исключённые позиции участвуют только в сверке документа.</p>'+
 '<p><b>Общий итог.</b> Проверьте, что разные документы не подтверждают одни и те же расходы. Исключите повторный документ из сводки. Перед копированием примечания проверьте соответствие работ, тарифа и трудоёмкости документу.</p>'+
 '<p class="hint">После обновления страницы расчёт исчезнет. Нажмите на нужную строку или примечание, чтобы скопировать текст. Настройки текста остаются в вашем браузере.</p>');
})();
