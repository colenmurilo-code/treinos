// TELAS: desenha o calendário, o resumo da semana, a lista do dia e a aba Planos.

const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};

// Botão largo e linha clicável, usados em várias telas
function action(text,fn,cls){const b=el('button','main'+(cls?' '+cls:''),text);b.onclick=fn;return b}
function link(title,detail,fn){const b=el('button','kv nav');b.append(el('span','',title),el('span','',(detail?detail+'  ':'')+'›'));b.onclick=fn;return b}

// Redesenha tudo a partir do estado em dados.js
function render(){
  $('cal').hidden=tab!=='cal';$('plans').hidden=tab!=='plans';
  $('tabCal').setAttribute('aria-current',tab==='cal');$('tabPlans').setAttribute('aria-current',tab==='plans');
  if(tab==='cal')renderCalendar();else renderPlans();
  renderSheet()
}

function renderCalendar(){
  const y=Math.floor(month/12),m=month%12,[first,last]=range();
  $('title').textContent=MONTHS[m]+' ';$('title').append(el('span','',y));
  $('prev').disabled=month<=first;$('next').disabled=month>=last;
  const g=$('grid');g.textContent='';
  const blank=(new Date(Date.UTC(y,m,1)).getUTCDay()+6)%7,n=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  for(let k=0;k<blank;k++)g.append(el('div','cell'));
  for(let d=1;d<=n;d++)g.append(dayCell(y+'-'+pad(m+1)+'-'+pad(d),d,MONTHS[m]));
  for(let k=(blank+n)%7;k>0&&k<7;k++)g.append(el('div','cell'));
  renderProgress();
  renderDay()
}

function dayCell(day,number,monthName){
  const list=items(day);
  const c=el('button','cell'+(day===today?' today':'')+(day===sel?' sel':''));
  c.setAttribute('aria-label',[number+' de '+monthName].concat(list.map(x=>x.item.titulo)).join(', '));
  c.append(el('span','num',number));
  list.forEach(({item:i})=>{
    const ok=done[keyOf(day,i)]?' done':'';
    if(i.etiqueta){const p=el('span','pill'+ok,i.etiqueta);p.style.setProperty('--c',tone(i.cor));c.append(p)}
    else if(i.letra)c.append(el('span','g'+ok,i.letra))
  });
  if(missed(day).length)c.append(el('span','miss','falta'));
  c.onclick=()=>{sel=day;render()};
  return c
}

// Progresso da corrida, até o último treino do plano (o teste). A musculação não entra.
function renderProgress(){
  const box=$('progress');box.textContent='';
  const days=[...new Set(plans.filter(p=>p.ativo).flatMap(p=>Object.keys(p.dias)))].sort();
  const all=days.flatMap(d=>items(d).filter(({item})=>item.id==='run').map(({item})=>({d,item,ok:!!done[keyOf(d,item)]})));
  box.hidden=!all.length;if(box.hidden)return;
  const count=all.filter(x=>x.ok).length;
  const top=el('div','total-top'),total=el('strong','',count);
  total.append(el('small','',' de '+all.length+(all.length===1?' corrida':' corridas')));
  top.append(el('span','',shortDate(all[0].d).slice(0,5)+' a '+shortDate(all[all.length-1].d).slice(0,5)+' · '+Math.round(count/all.length*100)+'%'),total);
  const squares=el('div','squares');
  all.forEach(({d,item,ok})=>{const b=el('i',(ok?'on':'')+(d===today?' now':''),ok?'✓':'');b.title=item.titulo+' · '+shortDate(d).slice(0,5);b.style.setProperty('--c',tone(item.cor));squares.append(b)});
  box.append(top,squares)
}

function renderDay(){
  const s=$('day');s.textContent='';
  if(!plans.length){s.append(el('h2','','Nenhum plano ainda.'),action('Importar plano',()=>$('file').click(),'strong'),action('Criar plano',newPlan));account(s);return}
  const d=new Date(sel+'T00:00:00Z');
  s.append(el('h2','',(sel===today?'Hoje · ':'')+WEEK[d.getUTCDay()]+', '+d.getUTCDate()+' de '+MONTHS[d.getUTCMonth()].toLowerCase()));
  const list=el('div','list');
  items(sel).forEach(({plan,item:i})=>{
    const key=keyOf(sel,i),w=el('div','row');w.style.setProperty('--c',tone(i.cor));
    const c=el('button','check');c.setAttribute('aria-label','Concluído');c.setAttribute('aria-pressed',!!done[key]);c.append(el('i','',done[key]?'✓':''));c.onclick=()=>toggle(key);
    const o=el('button','open');o.append(el('b','',i.titulo),el('small','',i.resumo||''),el('em','','›'));
    o.onclick=()=>show({plan,date:sel,item:i});w.append(c,o);list.append(w)
  });
  if(!list.children.length)list.append(el('div','kv',plans.some(p=>p.ativo&&sel in p.dias)?'Descanso':'Sem treino'));
  s.append(list);
  if(missed(sel).length){
    s.append(el('h2','note','Falta neste dia. Os treinos foram um dia para frente.'));
    if(canUndo(sel))s.append(action('Editar',()=>show({miss:sel})))
  }
  if(sel<=today&&items(sel).some(({item})=>!done[keyOf(sel,item)]))s.append(action('Faltei neste dia',()=>skip(sel)))
}

function skip(date){
  if(!confirm('Marcar falta em '+shortDate(date).slice(0,5)+'?\n\nTudo o que não está marcado como feito, deste dia em diante, passa um dia para frente (corrida e musculação).'))return;
  addMiss(date);save();render()
}

function toggle(key){done[key]=!done[key];save();render()}

// Aba Planos: lista de planos ou, com um escolhido, os treinos dele
function renderPlans(){
  const s=$('plans');s.textContent='';
  const p=plans.find(x=>x.id===current);
  if(p)return renderPlan(s,p);
  s.append(el('h1','','Planos'));
  if(plans.length){
    const list=el('div','list');
    plans.forEach(plan=>{
      const row=el('div','row plan'),name=el('button','open');
      name.append(el('b','',plan.nome),el('em','','›'));name.onclick=()=>{current=plan.id;render();scrollTo(0,0)};
      const sw=el('button','switch');sw.setAttribute('role','switch');sw.setAttribute('aria-checked',!!plan.ativo);sw.setAttribute('aria-label','Mostrar '+plan.nome+' no calendário');
      sw.onclick=()=>{plan.ativo=!plan.ativo;save();render()};
      row.append(name,sw);list.append(row)
    });
    s.append(list,el('h2','note','Planos ligados aparecem no calendário.'))
  }
  s.append(action('Criar plano',newPlan),action('Importar',()=>$('file').click()));
  if(plans.length)s.append(action('Salvar cópia',backup));
  account(s)
}

function renderPlan(s,p){
  const back=el('button','back','‹ Planos');back.onclick=()=>{current=null;render()};
  s.append(back,el('h1','',p.nome),action('Novo treino',()=>edit(p,null,null),'strong'));
  const all=Object.keys(p.dias).sort().flatMap(d=>p.dias[d].map(i=>({d,i})));
  const group=(title,rows)=>{
    if(!rows.length)return;
    const list=el('div','list');
    rows.forEach(({d,i})=>list.append(link(shortDate(d).slice(0,5)+'  '+i.titulo,i.resumo,()=>edit(p,d,i))));
    s.append(el('h2','group',title),list)
  };
  group('Próximos',all.filter(x=>x.d>=today));
  group('Anteriores',all.filter(x=>x.d<today).reverse());
  s.append(
    action('Renomear',()=>{const n=(prompt('Nome do plano',p.nome)||'').trim();if(n){p.nome=n;save();render()}}),
    action('Apagar plano',()=>{if(!confirm('Apagar "'+p.nome+'" e todos os treinos dele?'))return;plans=plans.filter(x=>x!==p);current=null;save();render()},'danger'))
}

function newPlan(){
  const n=(prompt('Nome do plano','Treino '+(plans.length+1))||'').trim();if(!n)return;
  const p={id:uid(),nome:n,ativo:true,dias:{}};plans.push(p);current=p.id;tab='plans';save();render()
}
