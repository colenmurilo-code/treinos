// PARTIDA: importar e salvar cópia, botões, gestos do calendário e início do app.

// A cópia leva planos e marcações; serve de backup e para passar a outro aparelho
async function backup(){
  const text=JSON.stringify({formato:'treinos-2',planos:plans,concluidos:done},null,1);
  const file=new File([text],'treinos-copia-'+today+'.json',{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]})}catch(e){}return}
  const a=el('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

// Planos novos são somados; um plano repetido só é substituído com confirmação
function importText(text){
  let data=null;try{data=JSON.parse(text.replace(/^﻿/,''))}catch(e){}
  if(!data||data.formato!=='treinos-2'||!Array.isArray(data.planos)||!data.planos.length||!data.planos.every(validPlan))return alert('Este arquivo não é um plano de treinos.');
  data.planos.forEach(p=>{
    const k=plans.findIndex(x=>x.id===p.id);
    if(k<0)plans.push(p);else if(confirm('Substituir "'+plans[k].nome+'" pela versão do arquivo?'))plans[k]=p
  });
  done=Object.assign({},data.concluidos,done);
  if(!save())return;
  sel=today;month=monthKey(today);tab='cal';render();
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()
}
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)importText(await f.text())};

// Botões
addEventListener('keydown',e=>{if(e.key==='Escape')close()});
$('tabCal').onclick=()=>{tab='cal';render()};
$('tabPlans').onclick=()=>{tab='plans';current=null;render()};
function go(step){
  const to=month+step,[first,last]=range();if(to<first||to>last)return;
  month=to;sel=monthKey(today)===to?today:Math.floor(to/12)+'-'+pad(to%12+1)+'-01';render()
}
$('prev').onclick=()=>go(-1);$('next').onclick=()=>go(1);
$('title').onclick=()=>{sel=today;month=monthKey(today);render()};

// Arrastar o calendário para os lados muda o mês
let x0=null,y0=null;
$('grid').addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
$('grid').addEventListener('touchend',e=>{
  if(x0===null)return;
  const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;
  if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy))go(dx<0?1:-1)
},{passive:true});

// Reaberto em outro dia: volta para a data atual
function refresh(){const t=todayIso();if(t===today)return;today=t;if(!(sheet&&sheet.form)){sel=t;month=monthKey(t);sheet=null;render()}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
addEventListener('pageshow',refresh);

render();
startCloud();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js');
