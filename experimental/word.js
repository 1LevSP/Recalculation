'use strict';

// The existing calculator owns VAT, depreciation and rounding. All amounts here are kopecks.
const wordGroups=[
 {id:'1.1',key:'parts',types:['part','zero','used'],title:'заменяемых частей'},
 {id:'1.2',key:'supply',types:['supply'],title:'ремонтных материалов'},
 {id:'1.3',key:'repair',types:['repair'],title:'ремонтно-восстановительных работ',labor:true},
 {id:'1.4',key:'mat',types:['mat'],title:'окрасочных материалов'},
 {id:'1.5',key:'paint',types:['paint'],title:'окрасочных работ',labor:true}
];
function wordGroup(type,defects){
 // Combined work has hours only in the defect calculation.
 if(type==='work')type=defects?'repair':'supply';
 return wordGroups.find(group=>group.types.includes(type))
}
function wordAmount(value){
 const ones=['','один','два','три','четыре','пять','шесть','семь','восемь','девять'];
 const teens='десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' ');
 const tens='  двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто'.split(' ');
 const hundreds=' сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот'.split(' ');
 const scales=['рубль рубля рублей','тысяча тысячи тысяч','миллион миллиона миллионов','миллиард миллиарда миллиардов','триллион триллиона триллионов'];
 function form(n,scale){
  const i=n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2;
  return scales[scale].split(' ')[i]
 }
 const rubles=Math.floor(value/100),words=[form(rubles,0)];
 if(!rubles)words.unshift('ноль');
 for(let n=rubles,i=0;n;n=Math.floor(n/1000),i++){
  const group=n%100,unit=n%10;
  if(n%1000===0)continue;
  if(i)words.unshift(form(n,i));
  if(group>=10&&group<20)words.unshift(teens[unit]);
  else words.unshift(tens[Math.floor(group/10)],i===1&&unit===1?'одна':i===1&&unit===2?'две':ones[unit]);
  words.unshift(hundreds[Math.floor(n/100)%10])
 }
 const line=words.filter(Boolean).join(' ');
 return line[0].toUpperCase()+line.slice(1)+' '+String(value%100).padStart(2,'0')+' коп.'
}

function wordDescription(d,r,prefs){
 if(r.proportional)return 'Стоимость окр. материалов согласно пропорции';
 const label=r.prefix.trim()||prefs.labels[r.type];
 const chapter=r.chapter.trim(),points=parsePoints(r.points).str;
 const type=d.type==='act'?'акт вып раб ':numberOf(d)?'з-н.':'з-н. ';
 const ref=type+requisites({...d,company:d.company.toLowerCase()});
 return [label,'согл',chapter&&'гл.'+chapter,points&&'п.'+points,ref.trim()].filter(Boolean).join(' ')
}

function wordDocumentIndices({docs,current},scope){
 if(docs[current].defects||scope==='current')return [current];
 return docs.flatMap((d,i)=>d.reference?[]:[i])
}

function wordCalculation(state,scope,hours){
 const {docs,results,prefs}=state;
 const selected=[];
 for(const i of wordDocumentIndices(state,scope)){
  const d=docs[i];
  const result=results[i],name=tabName(d,i);
  const rows=result.rows.filter(r=>filled(r)&&r.type!=='skip');
  if(!rows.length&&!d.check&&!result.missing&&!result.errors.length)continue;
  const error=result.errors[0]?.msg||result.proportion?.error||
   (result.proportion?.pending?'Заполните три суммы по пропорции.':'')||
   (!result.valid?result.warnings.join(' '):'')||
   (rows.some(r=>decimal(r.sum)===null)?'Заполните суммы позиций.':'')||
   (Number.isNaN(decimal(d.check))?'Проверьте итог по документу.':'');
  if(error)throw Error(name+' — '+error);
  if(rows.length)selected.push({d,result,rows,name})
 }
 if(!selected.length)throw Error('Введите суммы позиций для выгрузки в Word.');
 const withVat=selected.some(({d})=>d.uplift);
 const calc={total:0,withVat,groups:[],notes:[],warnings:[],
  defects:selected.every(({d})=>d.defects),count:selected.length};
 const included=selected.map(s=>s.d);
 const note=documentsNote(included);
 if(note)calc.notes.push({values:{note},pattern:selected.some(s=>s.result.proportion?.note)?'defectNote':'note'});
 for(const {d,result,name} of selected){
  calc.total+=result.total;
  if(!result.note)calc.warnings.push(name+' — заполните реквизиты для полного примечания.');
  if(result.proportion?.note){
   const {order,repair,defect,source,sum}=result.proportion;
   const numerator=money(order)+'∗'+money(defect);
   calc.notes.push({pattern:'proportionNote',values:{
    order:money(order),repair:money(repair),defect:money(defect),source,sum:money(sum),
    // Width in twips for the stacked fraction in the Word table.
    numerator,fractionWidth:Math.max(numerator.length,money(repair).length)*78+70,
    vat:d.uplift?' без НДС, с НДС — '+money(increase(sum))+' Byn':''
   }})
  }
  if(result.comparison!==null&&result.comparison!==0)calc.warnings.push(name+' — расхождение с документом '+signed(result.comparison)+' BYN.');
 }
 if(!Number.isSafeInteger(calc.total))throw Error('Слишком большая сумма для выгрузки.');
 let index=0;
 for(const group of wordGroups){
  const entries=[];
  for(const {d,rows} of selected)for(const r of rows){
   if(wordGroup(r.type,d.defects)!==group)continue;
   const input=decimal(r.sum);
   const sum=d.uplift?increase(input):input;
   const duration=group.labor?decimal(hours.get(r)||''):null;
   if(Number.isNaN(duration))throw Error('Проверьте часы работ. Укажите число с точностью до сотых.');
   const kind={repair:'ремонт',paint:'окраска',work:'рем. и окр.'}[r.type];
   const wear=r.type==='part'?(r.rate.trim()||d.rate.trim()||'0'):r.type==='zero'?'0':'';
   const rate=decimal(wear,10000)||0;
   const net=sum-Math.floor((sum*rate+5000)/10000);
   entries.push({index:++index,sum,net,duration,kind,wear,rate,description:wordDescription(d,r,prefs),type:r.type})
  }
  if(!entries.length&&group.key==='paint')continue;
  const combined=group.labor&&entries.some(e=>e.type==='work');
  const title=combined?'ремонтных и окрасочных работ':group.title;
  calc.groups.push({...group,title,combined,entries})
 }
 return calc
}

// Only the named structural slots accept XML. User text is escaped in a single pass.
function wordFill(pattern,values,blocks={}){
 return pattern.replace(/\{\{(\w+)\}\}/g,(_,key)=>{
  if(Object.hasOwn(blocks,key))return blocks[key];
  if(!Object.hasOwn(values,key))throw Error('Не найдено поле шаблона '+key);
  return String(values[key]??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')
   .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
   .replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">')
 })
}
function wordBody(shell,t,calc,number,appraiser){
 const groups=calc.groups.map(g=>{
  const kind=g.key;
  const sum=g.entries.reduce((n,e)=>n+e.sum,0);
  const hours=g.labor&&g.entries.every(e=>e.duration!==null)?g.entries.reduce((n,e)=>n+e.duration,0):null;
  const rows=g.entries.map(e=>wordFill(t[kind+'Row'],{
   index:e.index,description:e.description,kind:e.kind,net:money(e.net),
   wear:e.wear?(e.rate?'-':'')+money(e.rate)+'%':'',
   hours:e.duration===null?'':money(e.duration),sum:money(e.sum)
  })).join('');
  const table=t[kind+'Head']+(rows?wordFill(t[kind+'Body'],{},{rows}):'');
  const net=g.entries.reduce((n,e)=>n+e.net,0);
  const duration=hours===null?'':money(hours)+' (в часах)';
  const subtotal=wordFill(t[kind+'Total'],{sum:money(sum),net:money(net),hours:duration,
   repairLabel:g.combined?'ремонта и окраски':'ремонтных работ',eur:'',eurRounded:'',eurNet:'',eurZero:''});
  return wordFill(t.heading,{heading:g.id+'. Стоимость '+g.title})+table+t.space+subtotal+t.space
 }).join('');
 const label='Стоимость восстановительного ремонта '+(calc.withVat?'с НДС':'по документам');
 const totals=wordFill(t.total,{label,sum:money(calc.total)+' BYN'})+t.space+
  wordFill(t.words,{words:wordAmount(calc.total)})+t.space;
 const notes=calc.notes.map(({pattern,values})=>wordFill(t[pattern],values)).join('')||'<w:p/>';
 return wordFill(shell,{
  number:number?'№'+number:'№________',appraiser,
  subject:calc.defects?'устранения эксплуатационных дефектов транспортного средства (ТС) в поврежденной области':'стоимости восстановительного ремонта транспортного средства (ТС)'
 },{groups,totals,notes})
}
async function wordPackage(calc,number,appraiser){
 const zip=await JSZip.loadAsync(ordinaryTemplate,{base64:true});
 const shell=await zip.file('word/document.xml').async('string');
 const patterns=JSON.parse(await zip.file('patterns.json').async('string'));
 zip.remove('patterns.json');
 zip.file('word/document.xml',wordBody(shell,patterns,calc,number,appraiser));
 return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}

function createWordPanel({$,load,toast,setText,read}){
 const hours=new WeakMap(),save=$('wordSave'),scope=$('wordScope'),scopeDetails=$('wordScopeLabel');
 let busy=false;
 function reset(){
  $('wordNumber').value=$('wordAuthor').value='';
  scope.value='all';
  scopeDetails.open=false
 }
 function showHours(state,indices){
  const box=$('wordHours');
  box.replaceChildren();
  for(const i of indices){
   const d=state.docs[i];
   state.results[i].rows.forEach((r,j)=>{
    if(!filled(r)||!wordGroup(r.type,d.defects)?.labor)return;
    const label=document.createElement('label'),input=document.createElement('input');
    label.textContent=tabName(d,i)+' · '+kinds[r.type][0]+' · строка '+(j+1);
    input.inputMode='decimal';input.maxLength=7;input.placeholder='часы';input.value=hours.get(r)||'';
    input.oninput=()=>{
     hours.set(r,input.value);
     input.classList.toggle('bad',Number.isNaN(decimal(input.value)));
     check()
    };
    label.append(input);box.append(label)
   })
  }
  $('wordLabor').hidden=!box.childElementCount
 }
 function check(){
  save.disabled=true;
  setText('wordError','');
  try{
   const calc=wordCalculation(read(),scope.value,hours);
   const label=calc.withVat?'С НДС':'По документам';
   $('wordInfo').textContent='Документов — '+calc.count+' · '+label+' '+money(calc.total)+' BYN';
   setText('wordError',calc.warnings.join('\n'));
   save.disabled=busy;
   return calc
  }catch(error){$('wordInfo').textContent=error.message}
 }
 function update(){
  const state=read(),doc=state.docs[state.current];
  const fixed=doc.defects||state.docs.length<2;
  if(fixed||scopeDetails.hidden){
   scope.value=doc.defects?'current':'all';
   scopeDetails.open=false
  }
  scope.disabled=scopeDetails.hidden=fixed;
  const indices=wordDocumentIndices(state,scope.value);
  showHours(state,indices);check()
 }
 scope.onchange=update;
 save.onclick=async()=>{
  if(busy)return;
  const calc=check();
  if(!calc)return;
  const number=$('wordNumber').value.trim().replace(/^№\s*/,''),author=$('wordAuthor').value.trim();
  busy=save.disabled=true;
  save.setAttribute('aria-busy','true');
  try{
   if(typeof JSZip==='undefined')await load('experimental/jszip.min.js?v=3.10.1');
   if(typeof ordinaryTemplate==='undefined')await load('experimental/ordinary.js?v=942350ab7f');
   const blob=await wordPackage(calc,number,author);
   const a=document.createElement('a');
   a.href=URL.createObjectURL(blob);
   const title=calc.defects?'ДЭ кальк перерасчет':'кальк перерасчет';
   a.download=title+(number?' '+number.replace(/[\\/:*?"<>|]/g,'-'):'')+'.docx';
   document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   toast('Калькуляция Word сформирована')
  }catch(error){
   console.error(error);
   setText('wordError','Не удалось создать Word. Проверьте файлы в папке experimental и повторите попытку.')
  }finally{
   busy=false;save.removeAttribute('aria-busy');save.disabled=false
  }
 };
 return {update,reset,hasData:()=>!!($('wordNumber').value||$('wordAuthor').value)}
}
