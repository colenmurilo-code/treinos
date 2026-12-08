// Sincronização entre aparelhos (Firebase). O aparelho continua guardando tudo;
// "base" é o último estado que a nuvem confirmou e permite saber quem mudou o quê.
const SDK='https://www.gstatic.com/firebasejs/10.12.5/firebase-';
const cloud={auth:null,user:null,ref:null,plans:null,done:null,pending:[false,false],stop:[],error:'',starting:false};

const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});

async function startCloud(){
if(!self.FIREBASE||cloud.auth||cloud.starting)return;
cloud.starting=true;
try{
await script(SDK+'app-compat.js');
await Promise.all([script(SDK+'auth-compat.js'),script(SDK+'firestore-compat.js')]);
if(!firebase.apps.length)firebase.initializeApp(self.FIREBASE);
cloud.auth=firebase.auth();
cloud.auth.onAuthStateChanged(connect)}
catch(e){/* sem internet: tenta de novo quando voltar */}
cloud.starting=false}

function connect(user){
cloud.stop.forEach(f=>f());cloud.stop=[];
cloud.user=user;cloud.plans=cloud.done=null;cloud.pending=[false,false];cloud.error='';
if(user){
const ref=cloud.ref=firebase.firestore().collection('users').doc(user.uid);
const fail=e=>{cloud.error=e.code==='permission-denied'?'Esta conta não tem acesso.':'Não foi possível sincronizar.';render()};
// A primeira leitura precisa vir do servidor: um cache vazio pareceria "tudo apagado"
const listen=(target,k,field,read)=>cloud.stop.push(target.onSnapshot({includeMetadataChanges:true},snap=>{
if(snap.metadata.fromCache&&!cloud[field])return;
cloud[field]=read(snap);cloud.pending[k]=snap.metadata.hasPendingWrites;merge()},fail));
listen(ref.collection('planos'),0,'plans',s=>{const o={};s.forEach(d=>o[d.id]=d.data().json);return o});
listen(ref.collection('dados').doc('marcas'),1,'done',s=>Object.assign({},s.exists&&s.data().m))}
render()}

function merge(){
if(!cloud.user||!cloud.plans||!cloud.done||(sheet&&sheet.form))return;
let base=load('nuvem');
if(!base||base.uid!==cloud.user.uid)base={uid:cloud.user.uid,plans:{},done:{}};
const confirmed=!cloud.pending[0]&&!cloud.pending[1];
let changed=false;
const sends=[];
// Compara as três versões de cada item: aparelho, nuvem e última confirmada
const three=(mine,theirs,last,take,send)=>{
const keep=(k,v)=>{if(!confirmed)return;if(v===undefined)delete last[k];else last[k]=v};
new Set([...Object.keys(mine),...Object.keys(theirs),...Object.keys(last)]).forEach(k=>{
const l=mine[k],r=theirs[k],b=last[k];
if(l===r)keep(k,r);
else if(l===b||(b===undefined&&r!==undefined)){take(k,r);changed=true;keep(k,r)}
else send(k,l)})};

const mine={};
plans.forEach(p=>{if(/^[\w-]+$/.test(p.id))mine[p.id]=JSON.stringify(p)});
three(mine,cloud.plans,base.plans,(id,json)=>{
const k=plans.findIndex(p=>p.id===id);
if(json===undefined){if(k>=0)plans.splice(k,1);return}
let p=null;try{p=JSON.parse(json)}catch(e){}
if(!validPlan(p)||p.id!==id)return;
if(k<0)plans.push(p);else plans[k]=p},
(id,json)=>sends.push(()=>{const doc=cloud.ref.collection('planos').doc(id);return json===undefined?doc.delete():doc.set({json})}));

const marks={};
three(done,cloud.done,base.done,(key,v)=>{if(v===undefined)delete done[key];else done[key]=v},
(key,v)=>marks[key]=v===undefined?firebase.firestore.FieldValue.delete():v);
if(Object.keys(marks).length)sends.push(()=>cloud.ref.collection('dados').doc('marcas').set({m:marks},{merge:true}));

localStorage.setItem('nuvem',JSON.stringify(base));
if(changed){
store();
if(current&&!plans.some(p=>p.id===current))current=null;
sheet=null;render()}
// Por último: gravar dispara uma nova leitura, que chama merge de novo
sends.forEach(f=>f().catch(()=>{}))}

// Botões da aba Planos e da tela inicial
function account(box){
if(!self.FIREBASE)return;
if(cloud.user){
box.append(el('h2','note',cloud.error||'Sincronizando com '+cloud.user.email),
action('Sair',()=>{if(confirm('Parar de sincronizar neste aparelho? Os planos continuam aqui.'))cloud.auth.signOut()}))}
else box.append(action('Entrar com Google',signIn))}

function signIn(){
if(!cloud.auth){startCloud();return alert('Sem conexão com o Google. Tente de novo em instantes.')}
// A janela precisa abrir direto no toque, senão o iPhone bloqueia
cloud.auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(e=>{
if(e.code!=='auth/popup-closed-by-user'&&e.code!=='auth/cancelled-popup-request')alert('Não foi possível entrar ('+e.code+').')})}

addEventListener('online',startCloud);
