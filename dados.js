// DADOS: o que o app guarda e as contas feitas com isso. Nada aqui desenha tela.
// Chaves no localStorage (não renomear, senão o aparelho "perde" os treinos):
//   planos  = [{id, nome, ativo, dias:{'AAAA-MM-DD':[treino]}}]
//   treinos = {'AAAA-MM-DD_<id do treino>': true}   (concluídos)
//   treino  = {id, titulo, resumo, cor, etiqueta (corrida) ou letra (musculação), detalhes:[[nome,valor]], nota}

const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const WEEK=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
// O código à esquerda é o que fica gravado no treino; na tela ele aparece com o tom da direita
const COLORS=[['#34c759','Jade','#1f9e7a'],['#007aff','Cobalto','#2b50e0'],['#af52de','Ameixa','#7b4bb7'],['#ff9500','Âmbar','#d08700'],['#ff2d55','Coral','#e5484d'],['#8e8e93','Ardósia','#6f7f90']];
const tone=c=>{const k=color(c).toLowerCase(),found=COLORS.find(x=>x[0]===k);return found?found[2]:k};

// Datas sempre como texto 'AAAA-MM-DD'
const pad=n=>String(n).padStart(2,'0');
const todayIso=()=>{const n=new Date();return n.getFullYear()+'-'+pad(n.getMonth()+1)+'-'+pad(n.getDate())};
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const weekDay=d=>new Date(d+'T00:00:00Z').getUTCDay();   // 0 = domingo
const shortDate=d=>d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
const monthKey=d=>+d.slice(0,4)*12+(+d.slice(5,7))-1;

const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const color=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#8e8e93';

// Só entra no app o que tem o formato esperado (vale para arquivo importado e para a nuvem)
const validDays=days=>!!days&&typeof days==='object'&&!Array.isArray(days)&&
  Object.entries(days).every(([d,l])=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Array.isArray(l)&&
    l.every(i=>i&&typeof i.id==='string'&&typeof i.titulo==='string'&&Array.isArray(i.detalhes)&&i.detalhes.every(Array.isArray)));
const validPlan=p=>!!p&&typeof p.id==='string'&&typeof p.nome==='string'&&validDays(p.dias);

// Estado do app
let plans=(load('planos')||[]).filter(validPlan);
let done=load('treinos')||{};
let today=todayIso(),sel=today,month=monthKey(today),tab='cal',current=null,sheet=null;

// save = grava no aparelho e envia à nuvem; store = só grava no aparelho
function save(){const ok=store();if(ok)merge();return ok}
function store(){
  try{localStorage.setItem('planos',JSON.stringify(plans));localStorage.setItem('treinos',JSON.stringify(done));return true}
  catch(e){alert('Não foi possível salvar neste aparelho.');return false}
}

// Treinos de um dia, somando os planos ligados
const items=d=>plans.filter(p=>p.ativo).flatMap(p=>(p.dias[d]||[]).map(i=>({plan:p,item:i})));
const keyOf=(d,i)=>d+'_'+i.id;
// Primeiro e último mês que o calendário deixa ver
function range(){
  const k=plans.filter(p=>p.ativo).flatMap(p=>Object.keys(p.dias)).concat(today).sort();
  return[monthKey(k[0])-12,monthKey(k[k.length-1])+12]
}

// Operações nos planos
function matches(plan,date,item,following){
  if(!following)return[{d:date,i:item}];
  return Object.keys(plan.dias).filter(d=>d>=date).sort().flatMap(d=>plan.dias[d].filter(i=>i.titulo===item.titulo).map(i=>({d,i})))
}
function take(plan,d,item){plan.dias[d]=plan.dias[d].filter(i=>i!==item)}
// Corrida = id 'run'. Musculação = id 'gym' ou treino com letra (A, B, C)
const isGym=i=>i.id==='gym'||!!i.letra;
// FALTA: só registra que a corrida do dia não foi feita (plan.faltas guarda os dias). Nada muda de lugar.
// Falta de musculação não é registrada.
const pending=(plan,d)=>(plan.dias[d]||[]).filter(i=>i.id==='run'&&!done[keyOf(d,i)]);
const missed=d=>plans.filter(p=>p.ativo&&Array.isArray(p.faltas)&&p.faltas.includes(d));
const canUndo=d=>missed(d).length>0;
function addMiss(date){
  plans.filter(p=>p.ativo&&pending(p,date).length).forEach(p=>{p.faltas=(p.faltas||[]).filter(f=>f!==date).concat(date)})
}
function undoMiss(date){
  missed(date).forEach(p=>{p.faltas=p.faltas.filter(f=>f!==date)})
}
// Passa as corridas ainda não feitas de um dia para outro (usado no longão perdido)
function moveRuns(from,to){
  plans.filter(p=>p.ativo).forEach(p=>{
    const m=pending(p,from);
    p.dias[from]=(p.dias[from]||[]).filter(i=>!m.includes(i));
    m.forEach(i=>put(p,to,i))
  })
}
// Última musculação marcada como feita, até hoje
function lastGym(){
  let last=null;
  plans.filter(p=>p.ativo).forEach(p=>Object.keys(p.dias).forEach(d=>{
    if(d<=today)p.dias[d].forEach(i=>{if(isGym(i)&&done[keyOf(d,i)]&&(!last||d>last.d))last={d,i}})
  }));
  return last
}
// Próximo dia com treino, até 7 dias à frente
function nextDay(){
  for(let k=1;k<=7;k++){const d=addDays(today,k),l=items(d);if(l.length)return{d,l:l.map(x=>x.item)}}
  return null
}

// Mantém o id único no dia, para as marcações não se misturarem entre planos
function put(plan,d,item){
  if(plans.some(p=>(p.dias[d]||[]).some(i=>i.id===item.id)))item.id=uid();
  (plan.dias[d]=plan.dias[d]||[]).push(item);return item
}
