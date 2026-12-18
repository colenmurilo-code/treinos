// PAINEL: a aba que sobe de baixo (detalhes e edição de um treino) e o gesto de arrastar.

function show(s){sheet=s;renderSheet()}
function close(){sheet=null;renderSheet();merge()}
function bar(title){const b=el('div','bar'),x=el('button','','Fechar');x.onclick=close;b.append(el('strong','',title),x);return b}

// Detalhes do treino escolhido
function renderSheet(){
  $('veil').hidden=!sheet;if(!sheet||sheet.form)return;
  if(sheet.miss)return renderMissSheet(sheet.miss);
  const{plan,date,item:i}=sheet,sh=$('sheet'),key=keyOf(date,i);sh.textContent='';
  sh.style.setProperty('--c',tone(i.cor));
  const list=el('div','list');
  // "Local" (rua ou esteira) fica guardado no plano, mas não aparece aqui
  const details=i.detalhes.filter(([a])=>a!=='Local');
  details.forEach(([a,b])=>{const k=el('div','kv');k.append(el('span','',a),el('span','',b||''));list.append(k)});
  sh.append(el('div','grab'),bar(i.titulo+(i.resumo?' · '+i.resumo:'')));
  if(details.length)sh.append(list);
  if(i.nota)sh.append(el('h2','note',i.nota));
  sh.append(action(done[key]?'Desmarcar':'Marcar como concluído',()=>toggle(key),done[key]?'':'strong'),action('Editar',()=>edit(plan,date,i)))
}

// Edição de um dia com falta
function renderMissSheet(date){
  const sh=$('sheet');sh.textContent='';sh.style.removeProperty('--c');
  sh.append(el('div','grab'),bar('Falta · '+shortDate(date).slice(0,5)),
    action('Tirar a falta',()=>{undoMiss(date);save();close();render()}),
    el('h2','note','A corrida volta a aparecer como pendente.'))
}

// Formulário de treino: novo (date e item nulos) ou edição
function edit(plan,date,item){
  sheet={form:true};$('veil').hidden=false;
  const sh=$('sheet');sh.textContent='';sh.scrollTop=0;sh.style.removeProperty('--c');
  const form=el('form'),list=el('div','list');
  const field=(label,input,cls)=>{const l=el('label','field'+(cls?' '+cls:''));l.append(el('span','',label),input);list.append(l);return l};
  const input=(type,value)=>{const e=el(type==='area'?'textarea':'input');if(type!=='area')e.type=type;else e.rows=4;e.value=value||'';return e};
  const select=(options,value)=>{const e=el('select');options.forEach(([v,t])=>{const o=el('option','',t);o.value=v;e.append(o)});e.value=value;return e};

  const kind=select([['run','Corrida'],['gym','Musculação']],item&&item.letra?'gym':'run');
  const name=input('text',item&&item.titulo);name.required=true;name.maxLength=40;
  const letter=input('text',item&&item.letra);letter.maxLength=2;
  const summary=input('text',item&&item.resumo);summary.maxLength=40;
  const tint=select(COLORS,item?color(item.cor):'#34c759');
  if(tint.selectedIndex<0)tint.selectedIndex=0;
  const day=input('date',date||sel);day.required=true;
  const details=input('area',item?item.detalhes.map(([a,b])=>b?a+': '+b:a).join('\n'):'');
  details.placeholder='Um por linha\nVelocidade: 9 km/h';
  const note=input('text',item&&item.nota);

  field('Tipo',kind);field('Nome',name);const letterRow=field('Letra',letter);field('Resumo',summary);field('Cor',tint);field('Data',day);
  let repeat,times,all;
  if(!item){
    repeat=select([['0','Não'],['7','Toda semana'],['2','Dia sim, dia não'],['4','A cada 4 dias']],'0');times=input('number','4');times.min=2;times.max=52;
    field('Repetir',repeat);const t=field('Vezes',times);t.hidden=true;repeat.onchange=()=>t.hidden=repeat.value==='0'
  }
  field('Detalhes',details,'tall');field('Observação',note);
  if(item){all=el('input');all.type='checkbox';field('Aplicar aos próximos "'+item.titulo+'"',all)}
  const sync=()=>letterRow.hidden=kind.value!=='gym';kind.onchange=sync;sync();

  const ok=el('button','main strong','Salvar');ok.type='submit';
  form.append(list,ok);
  if(item){
    const del=action('Apagar treino',()=>{
      const targets=matches(plan,date,item,all.checked);
      if(!confirm(targets.length>1?'Apagar '+targets.length+' treinos?':'Apagar este treino?'))return;
      targets.forEach(t=>take(plan,t.d,t.i));save();close();render()
    },'danger');
    del.type='button';form.append(del)
  }

  form.onsubmit=e=>{
    e.preventDefault();
    const title=name.value.trim();if(!title)return;
    const gym=kind.value==='gym';
    const data={titulo:title,resumo:summary.value.trim(),cor:tint.value,nota:note.value.trim(),
      detalhes:details.value.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>{const k=x.indexOf(': ');return k<0?[x,'']:[x.slice(0,k),x.slice(k+2)]})};
    if(gym)data.letra=letter.value.trim()||title[0].toUpperCase();else data.etiqueta=title;
    if(!item){
      const step=+repeat.value,count=step?Math.min(52,Math.max(2,+times.value||2)):1,id=uid();
      for(let k=0;k<count;k++)put(plan,addDays(day.value,k*step),Object.assign({id},data))
    }else{
      // Só o que foi alterado vale para os próximos, preservando a distância e as séries de cada um
      const changed=Object.keys(data).filter(k=>JSON.stringify(data[k])!==JSON.stringify(k==='detalhes'?item.detalhes.map(([a,b])=>[a,b||'']):item[k]||''));
      const shift=Math.round((Date.parse(day.value)-Date.parse(date))/864e5);
      const moved=matches(plan,date,item,all.checked).map(t=>{const mark=done[keyOf(t.d,t.i)];take(plan,t.d,t.i);delete done[keyOf(t.d,t.i)];return{to:addDays(t.d,shift),old:t.i,mark}});
      moved.forEach(t=>{const next=Object.assign({},t.old);changed.forEach(k=>next[k]=data[k]);if('letra'in data)delete next.etiqueta;else delete next.letra;const placed=put(plan,t.to,next);if(t.mark)done[keyOf(t.to,placed)]=true})
    }
    save();sel=day.value;month=monthKey(sel);close();render()
  };
  sh.append(el('div','grab'),bar(item?'Editar treino':'Novo treino'),form)
}

// Tocar fora do painel fecha (menos no formulário, para não perder o que foi digitado)
$('veil').onclick=e=>{if(e.target===$('veil')&&!(sheet&&sheet.form))close()};

// Com o painel aberto, a tela de trás não rola; arrastar o painel para baixo fecha
let drag=null;
const settle=()=>{const sh=$('sheet');sh.style.transition='transform .2s';sh.style.transform=''};
$('veil').addEventListener('touchstart',e=>{
  const sh=$('sheet');sh.style.transition='';
  drag={x:e.touches[0].clientX,y:e.touches[0].clientY,inside:sh.contains(e.target),top:sh.scrollTop<=0,dy:0,pull:false}
},{passive:true});
$('veil').addEventListener('touchmove',e=>{
  if(!drag)return;
  const sh=$('sheet'),dx=e.touches[0].clientX-drag.x,dy=e.touches[0].clientY-drag.y;
  if(!drag.pull&&drag.inside&&drag.top&&dy>0&&dy>Math.abs(dx)&&!(sheet&&sheet.form))drag.pull=true;
  if(drag.pull){e.preventDefault();drag.dy=Math.max(0,dy);sh.style.transform='translateY('+drag.dy+'px)';return}
  // Só deixa passar o gesto que rola o próprio painel ou a caixa de texto
  const t=e.target.closest('textarea'),box=t&&t.scrollHeight>t.clientHeight?t:sh;
  const room=dy<0?box.scrollTop+box.clientHeight<box.scrollHeight-1:box.scrollTop>0;
  if(!drag.inside||!room)e.preventDefault()
},{passive:false});
$('veil').addEventListener('touchend',()=>{
  if(!drag)return;
  const{pull,dy}=drag;drag=null;if(!pull)return;
  if(dy>90){$('sheet').style.transform='';close()}else settle()
});
$('veil').addEventListener('touchcancel',()=>{drag=null;settle()});
