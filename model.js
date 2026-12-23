'use strict';
const kinds={
 part:['Замена запчастей','Стоим зам запч','Package'],
 work:['Ремонт и окраска','Стоим рем и окр раб','WrenchBrush'],
 mat:['Окрасочные материалы','Стоим окр мат','PaintBucket'],
 repair:['Ремонтные работы','Стоим рем раб','Wrench'],
 paint:['Окрасочные работы','Стоим окр раб','PaintBrush'],
 supply:['Ремонтные материалы','Стоим рем мат','Boxes'],
 zero:['Без износа','Стоим зам запч без износа','ShieldCheck'],
 used:['Б/у деталь','Стоим зам запч б/у','History'],
 skip:['Исключено','Не учтены','CircleMinus']
};
const template=['part','work','mat','repair','paint','supply'];
const defaults=Object.fromEntries(Object.keys(kinds).map(k=>[k,kinds[k][1]]));
function row(type='part',chapter='',points='',sum=''){
 return {type,chapter,points,sum,prefix:'',rate:'',limit:''}
}
function newDoc(type='order'){
 return {type,number:'',day:'',company:'',rate:'',check:'',uplift:true,reference:false,
  defects:false,orderPaint:'',repairPaint:'',defectPaint:'',rows:template.map(k=>row(k))}
}
function filled(r){return [r.chapter,r.points,r.sum,r.limit].some(s=>s.trim())}
function hasContent(d){return !!(d.number||d.day||d.company||d.rate||d.check||!d.uplift||d.reference||d.defects||d.orderPaint||d.repairPaint||d.defectPaint||d.rows.some(r=>filled(r)||r.prefix||r.rate))}
function decimal(s,max=99999999999){
 s=s.trim().replace(/[\u00a0\u202f]/g,' ');
 if(!s)return null;
 if(!/^(?:\d{1,12}|\d{1,3}(?: \d{3}){1,3})(?:[.,]\d{1,2})?$/.test(s))return NaN;
 const [a,b='']=s.replace(/ /g,'').replace(',','.').split('.'),v=Number(a)*100+Number(b.padEnd(2,'0'));
 return v<=max?v:NaN;
}
function money(n){return Math.floor(n/100).toLocaleString('ru-RU')+','+String(n%100).padStart(2,'0')}
function signed(n){return (n>0?'+':n<0?'−':'')+money(Math.abs(n))}
function increase(amount){return Math.floor((amount*120+50)/100)}
function validDay(s){
 if(!s)return true;
 if(!/^\d{2}\.\d{2}\.(19|20|21)\d{2}$/.test(s))return false;
 const [d,m,y]=s.split('.').map(Number),date=new Date(Date.UTC(y,m-1,d));
 return date.getUTCDate()===d&&date.getUTCMonth()===m-1
}
function numberOf(d){return d.number.trim().replace(/^№\s*/,'').trim()}
function docName(d){return d.type==='act'?'Акт выполненных работ':'Заказ-наряд'}
function tabName(d,i){return (d.type==='act'?'Акт':'Заказ-наряд')+(numberOf(d)?' №'+numberOf(d):' '+(i+1))}
function requisites(d){
 return [numberOf(d)?'№'+numberOf(d):'',d.day?'от '+d.day:'',d.company.trim()].filter(Boolean).join(' ')
}
function documentKey(d){
 return [d.type,numberOf(d),d.day,d.company.trim().replace(/[.;]+$/,'')]
  .map(s=>s.toLowerCase().replace(/\s/g,'')).join('|')
}
function noteDocuments(docs){
 const unique=new Map();
 for(const d of docs){
  if(!numberOf(d)||!d.day||!validDay(d.day)||!d.company.trim())continue;
  const key=documentKey(d),previous=unique.get(key);
  // Keep the first tab's place, but prefer the ordinary document's spelling.
  if(!previous||previous.defects&&!d.defects)unique.set(key,d)
 }
 return [...unique.values()]
}
function documentsNote(docs){
 const references=noteDocuments(docs)
  .map(d=>(d.type==='act'?'акту выполненных работ ':'заказу-наряду ')+requisites(d).replace(/[.;]+$/,''));
 if(!references.length)return '';
 return 'Перечень работ, стоимость нормо-часа и нормативная трудоёмкость восстановительного ремонта соответствуют '+references.join('; ')+'.'
}
const materialFields=['orderPaint','repairPaint','defectPaint'];
function paintProportion(d){
 const values=materialFields.map(k=>decimal(d[k]));
 const [order,repair,defect]=values;
 const bad=values.findIndex(Number.isNaN);
 if(bad!==-1)return {field:materialFields[bad],error:'Введите неотрицательную сумму с точностью до копеек.'};
 if(repair===0)return {field:'repairPaint',error:'Сумма по основной калькуляции должна быть больше нуля.'};
 if(values.includes(null))return {pending:values.some(v=>v!==null)};
 // Multiply in kopecks without losing precision and round the final quotient once.
 const divisor=BigInt(repair);
 const sum=Number((BigInt(order)*BigInt(defect)+divisor/2n)/divisor);
 if(sum>99999999999)return {error:'Слишком большая сумма по пропорции. Проверьте исходные значения.'};
 const formula=money(order)+' × '+money(defect)+' / '+money(repair)+' = '+money(sum)+' BYN';
 const source=(d.type==='act'?'акту выполненных работ':'заказу-наряду')+
  (validDay(d.day)&&requisites(d)?' '+requisites(d).replace(/[.;]+$/,''):'');
 const note=[
  'Стоимость окрасочных материалов по Д.Э. принята из пропорции:',
  'x = '+formula+';',
  'где '+money(order)+' BYN — окрасочные материалы согласно '+source+';',
  money(repair)+' BYN — окрасочные материалы согласно калькуляции восстановительного ремонта (калькуляция прилагается);',
  money(defect)+' BYN — окрасочные материалы согласно калькуляции устранения эксплуатационных дефектов (калькуляция прилагается).'
 ].join('\n');
 return {sum,formula,note,order,repair,defect,source}
}
// Keep manual material rows untouched while the calculated row replaces them.
function positionRows(d,proportion){
 if(!d.defects)return d.rows;
 const rows=d.rows.filter(r=>r.type!=='mat');
 const index=d.rows.findIndex(r=>r.type==='mat');
 const calculated=row('mat','','',proportion.sum==null?'':money(proportion.sum));
 calculated.proportional=true;
 rows.splice(index<0?2:index,0,calculated);
 return rows
}
function parsePoints(s){
 s=s.trim().replace(/[–—−]/g,'-').replace(/\s*-\s*/g,'-').replace(/\s*[,;]\s*/g,',').replace(/\s+/g,',');
 if(!s)return {str:'',items:[]};
 const set=new Set();
 for(const group of s.split(',')){
  if(!/^\d{1,5}(-\d{1,5})?$/.test(group))throw Error('Пример записи пунктов — 2-6, 8, 10.');
  let [a,b=a]=group.split('-').map(Number);
  if(!a||b<a||b-a>5000)throw Error('Проверьте границы диапазона пунктов.');
  for(let i=a;i<=b;i++){
   if(set.has(i))throw Error('Повторяется п.'+i+'.');
   if(set.size>=5000)throw Error('В строке можно указать до 5000 пунктов.');
   set.add(i)
  }
 }
 const items=[...set].sort((a,b)=>a-b),parts=[];
 for(let i=0;i<items.length;i++){
  const start=items[i];while(items[i+1]===items[i]+1)i++;
  parts.push(start===items[i]?String(start):start+'-'+items[i])
 }
 return {str:parts.join(', '),items};
}
function compute(d,prefs){
 const out={base:0,total:0,loss:0,diff:0,net:0,excluded:0,count:0,entered:0,missing:0,noPoints:0,lines:[],lineDetails:[],errors:[],warnings:[],note:documentsNote([d]),comparison:null};
 out.proportion=d.defects?paintProportion(d):null;
 out.rows=positionRows(d,out.proportion);
 if(out.proportion?.pending||out.proportion?.error)out.missing++;
 const warn=s=>{if(!out.warnings.includes(s))out.warnings.push(s)};
 const fail=(i,field,msg)=>out.errors.push({i,field,msg});
 const seen=new Set(),baseRate=decimal(d.rate,10000)??0,control=decimal(d.check);
 let canDeduct=true;
 const combined=d.rows.some(r=>r.type==='work'&&filled(r));
 const separate=d.rows.some(r=>['repair','paint'].includes(r.type)&&filled(r));
 if(!validDay(d.day))fail(-1,'day','Проверьте дату. Используйте формат ДД.ММ.ГГГГ.');
 if(Number.isNaN(baseRate)){canDeduct=false;warn('Износ должен быть от 0 до 100 %.')}
 if(Number.isNaN(control))warn('Проверьте итог по документу.');
 for(const [i,r] of out.rows.entries()){
  if(!filled(r))continue;
  const chapter=r.chapter.trim(),type=r.type;
  if(combined&&separate&&type==='work'){fail(i,'points','Оставьте общую строку работ или две отдельные, чтобы не учесть работы дважды.');continue}
  if(chapter&&!/^[1-9]\d{0,3}(?:\.\d{1,3})?$/.test(chapter)){fail(i,'chapter','Проверьте номер главы.');continue}
  let points;
  try{points=parsePoints(r.points)}catch(e){fail(i,'points',e.message);continue}
  if(!points.str&&chapter){fail(i,'points','Укажите пункты главы.');continue}
  const dupe=points.items.find(n=>seen.has(chapter+'|'+n));
  if(dupe!==undefined){fail(i,'points','Пункт '+dupe+' уже указан в этой главе.');continue}
  points.items.forEach(n=>seen.add(chapter+'|'+n));out.count+=points.items.length;
  const input=decimal(r.sum);
  if(Number.isNaN(input)){fail(i,'sum','Введите сумму с точностью до копеек.');continue}
  let amount=input===null?null:d.uplift?increase(input):input,net=amount;
  if(amount===null)out.missing++;
  else if(type==='skip')out.excluded+=amount;
  else{
   out.entered++;out.base+=input;out.total+=amount;
   if(type==='part'){
    const rate=r.rate.trim()?decimal(r.rate,10000):baseRate;
    if(Number.isNaN(rate)){canDeduct=false;warn('Износ должен быть от 0 до 100 %.');net=null}
    else{const delta=Math.floor((amount*rate+5000)/10000);out.loss+=delta;net-=delta}
   }
   if(type==='used'){
    const cap=decimal(r.limit);
    if(cap===null||Number.isNaN(cap)){canDeduct=false;warn('Укажите предел для б/у детали в настройках строки.');net=null}
    else{net=Math.min(amount,cap);out.diff+=amount-net}
   }
  }
  if(!points.str&&!r.proportional){out.noPoints++;continue}
  const ref=(d.type==='act'?'акт вып раб ':numberOf(d)?'з-н.':'з-н. ')+requisites(d);
  const label=r.prefix.trim()||prefs.labels[type];
  const text=r.proportional?'Стоимость окр. материалов согласно пропорции':
   [label,'согл',(chapter?'гл.'+chapter+' ':'')+'п.'+points.str,ref.trim()].join(' ');
  out.lineDetails.push({type,amount});
  out.lines.push(text+(prefs.amounts&&net!==null&&type!=='skip'?' — '+money(net)+' BYN':''));
 }
 if(out.noPoints)warn('Строк без пунктов — '+out.noPoints+'. Они учитываются только при расчёте сумм.');
 if(out.missing&&out.entered)warn('Итог неполный. Строк без суммы — '+out.missing+'.');
 out.valid=!out.errors.length&&canDeduct;
 out.net=out.valid?out.total-out.loss-out.diff:null;
 if(out.errors.length){out.lines=[];out.lineDetails=[]}
 if(Number.isFinite(control)&&!out.errors.length&&!out.missing&&(out.entered||out.excluded))out.comparison=out.total+out.excluded-control;
 return out
}
function summary(docs,results){
 const totals={total:0,loss:0,diff:0,net:0,issues:[],alerts:[],included:0,note:documentsNote(docs)};
 const keys=new Set(),signatures=new Set();
 docs.forEach((d,i)=>{
  if(d.reference)return;
  const r=results[i],name=tabName(d,i);
  if(!r.rows.some(filled)&&!d.check&&!r.missing)return;
  totals.included++;
  if(!r.valid||r.missing||!r.entered&& !r.excluded){totals.issues.push(name+' — проверьте суммы и вычеты.');return}
  if(r.comparison!==null&&r.comparison!==0||Number.isNaN(decimal(d.check)))totals.issues.push(name+' — итог не совпадает с документом.');
  const key=documentKey(d);
  const signature=r.rows.filter(filled).map(x=>x.type+':'+decimal(x.sum)).sort().join('|')+'|'+d.uplift;
  if(numberOf(d)&&keys.has(key))totals.issues.push(name+' — повторяются реквизиты. Проверьте и исключите повторный документ.');
  else if(signatures.has(signature))totals.alerts.push(name+' — суммы и группы повторяются. Убедитесь, что расходы учтены один раз.');
  keys.add(key);signatures.add(signature);
  for(const k of ['total','loss','diff','net'])totals[k]+=r[k]
 });
 return totals
}
function splitAmounts(raw,values){
 const all=decimal(raw);
 if(!Number.isFinite(all))throw Error('Введите общую сумму.');
 const list=values.split(/[+;\r\n\t]/).map(s=>s.trim()).filter(Boolean).map(s=>decimal(s));
 if(!list.length||!list.every(Number.isFinite))throw Error('Проверьте суммы в столбце. Пример суммы — 125,50.');
 const known=list.reduce((a,b)=>a+b,0);
 if(known>all)throw Error('Сумма позиций больше общей на '+money(known-all)+' BYN.');
 return {all,known,rest:all-known}
}
