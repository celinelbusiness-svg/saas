(()=>{
const $=s=>document.querySelector(s);
const AL=window.AL={views:{},$,LAWS:window.LAWS};
const KEY='alignement.v1';
let S;
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
S=S||{intention:'',checks:{},texts:{},entries:[]};
const YTD=()=>({key:'',channelId:'',handle:'oeildejung',videos:[],watched:{},at:0});
S.yt=S.yt||YTD();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const iso=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const today=()=>iso(new Date());
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const doy=d=>Math.floor((new Date(d)-new Date(new Date(d).getFullYear(),0,0))/864e5);
const lawOf=d=>LAWS[doy(d)%12];
const jungOf=d=>JUNG[new Date(d).getDay()%7];
// phase de lune (approx.)
function moon(d){const p=((new Date(d)-new Date('2000-01-06T18:14:00Z'))/864e5%29.530588+29.530588)%29.530588;
 const n=['🌑 Nouvelle lune — poser ses intentions','🌒 Croissante — passer à l\'action','🌓 Premier quartier — surmonter les obstacles','🌔 Gibbeuse — affiner','🌕 Pleine lune — célébrer et lâcher','🌖 Décroissante — remercier','🌗 Dernier quartier — pardonner','🌘 Balsamique — se reposer'];
 return n[Math.floor(p/29.530588*8+.5)%8]}
const TASKS=[
 {id:'m1',when:'Matin',t:'Respiration consciente (3 min)',d:'Cohérence cardiaque : inspire 4s, expire 6s.',type:'breath'},
 {id:'m2',when:'Matin',t:'3 gratitudes',d:'Écris 3 choses pour lesquelles tu es reconnaissant(e) — ressens-les.',type:'text'},
 {id:'m3',when:'Matin',t:'Intention du jour',d:'Une phrase au présent : « Aujourd\'hui, je… »',type:'text'},
 {id:'m4',when:'Matin',t:'Visualisation (2 min)',d:'Vois ton intention déjà réalisée et ressens l\'émotion associée.',type:'timer'},
 {id:'m5',when:'Matin',t:'Lire la loi du jour',d:'Lis la loi ci-dessus et choisis comment l\'incarner.',type:'check'},
 {id:'j1',when:'Journée',t:'Action alignée',d:'Une action concrète vers ton intention (loi de l\'Action).',type:'text'},
 {id:'j2',when:'Journée',t:'Pratique de la loi du jour',d:'Applique l\'exercice proposé.',type:'check'},
 {id:'j3',when:'Journée',t:'Synchronicité remarquée',d:'Signe, coïncidence, rencontre : note ce que tu as observé.',type:'text'},
 {id:'s1',when:'Soir',t:'3 victoires du jour',d:'Même petites. Célèbre-les.',type:'text'},
 {id:'s2',when:'Soir',t:'Réflexion jungienne',d:'',type:'text',jung:true},
 {id:'s3',when:'Soir',t:'Lâcher-prise',d:'Écris ce que tu déposes avant de dormir (peur, rancune, contrôle).',type:'text'},
 {id:'s4',when:'Soir',t:'Gratitude & confiance',d:'Remercie l\'univers/la vie pour la journée.',type:'check'}
];
let tab='today';
const navs=[['today','☀','Aujourd\'hui'],['laws','✺','Les 12 lois'],['videos','▶','Vidéos'],['journal','✎','Journal'],['progress','◔','Progrès']];
$('#nav').innerHTML=navs.map(n=>`<button data-t="${n[0]}"><span>${n[1]}</span>${n[2]}</button>`).join('');
$('#nav').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.dataset.t;render()}};
const day=d=>S.checks[d]||{};
function done(d){return Object.values(day(d)).filter(Boolean).length}
function streak(){let n=0,d=new Date();if(!done(iso(d)))d.setDate(d.getDate()-1);
 while(done(iso(d))>=Math.ceil(TASKS.length/2)){n++;d.setDate(d.getDate()-1)}return n}
function render(){
 $('#hdate').textContent=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
 $('#streak').textContent='🔥 '+streak()+' j';
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
 ({today:vToday,laws:vLaws,journal:vJournal,progress:vProgress,...AL.views})[tab]();
}
function vToday(){
 const d=today(),L=lawOf(d),J=jungOf(d),c=day(d),tx=S.texts[d]||{};
 const pct=Math.round(done(d)/TASKS.length*100);
 let h='';
 if(!S.intention)h+=`<div class="card"><h2>Ton intention principale</h2><p class="mut">Que veux-tu créer dans ta vie ? Formule-la au présent.</p><input id="int" placeholder="Ex : Je vis une vie alignée, sereine et abondante"><button class="btn" id="saveint">Enregistrer</button></div>`;
 else h+=`<div class="card"><h3>Mon intention</h3><p>${esc(S.intention)}</p><button class="btn sec" id="editint">Modifier</button></div>`;
 h+=`<div class="card law"><div class="ic">${L.icon}</div><h2>${esc(L.name)}</h2><p>${L.principle}</p><p><b>Pratique :</b> ${L.practice}</p><p class="mut">❓ ${L.question}</p><p><i>« ${L.affirmation} »</i></p><p class="mut">${moon(d)}</p></div>`;
 h+=(AL.suggest?AL.suggest(L):'');
 h+=`<div class="card"><div class="bar"><i style="width:${pct}%"></i></div><p class="mut">${done(d)}/${TASKS.length} pratiques · ${pct}%</p></div>`;
 for(const w of ['Matin','Journée','Soir']){
  h+=`<div class="card"><h2>${w==='Matin'?'🌅':w==='Journée'?'🌞':'🌙'} ${w}</h2>`;
  for(const t of TASKS.filter(t=>t.when===w)){
   const on=!!c[t.id];
   h+=`<div class="task ${on?'done':''}"><button class="chk ${on?'on':''}" data-id="${t.id}">${on?'✓':''}</button><div style="flex:1"><b>${t.t}</b><span class="mut">${t.jung?`<u>${J.t}</u> — ${J.q}`:t.d}</span>`;
   if(t.type==='text')h+=`<textarea rows="2" data-tx="${t.id}" placeholder="Écris ici…">${esc(tx[t.id]||'')}</textarea>`;
   if(t.type==='breath')h+=`<div class="breath" id="br" data-id="${t.id}">Démarrer</div>`;
   if(t.type==='timer')h+=`<button class="btn sec" data-timer="${t.id}">▶ Lancer 2 min</button> <span id="tm"></span>`;
   h+=`</div></div>`;
  }
  h+='</div>';
 }
 $('#view').innerHTML=h;
 const si=$('#saveint');if(si)si.onclick=()=>{S.intention=$('#int').value.trim();save();render()};
 const ei=$('#editint');if(ei)ei.onclick=()=>{S.intention='';save();render()};
 document.querySelectorAll('.chk').forEach(b=>b.onclick=()=>toggle(b.dataset.id));
 document.querySelectorAll('[data-tx]').forEach(t=>t.oninput=()=>{(S.texts[d]=S.texts[d]||{})[t.dataset.tx]=t.value;
   if(t.value.trim())S.checks[d]=Object.assign(S.checks[d]||{},{[t.dataset.tx]:true});save()});
 document.querySelectorAll('[data-tx]').forEach(t=>t.onchange=render);
 AL.bindPlay();
 const br=$('#br');if(br)br.onclick=()=>breathe(br);
 const tm=document.querySelector('[data-timer]');if(tm)tm.onclick=()=>timer(tm.dataset.timer);
}
function toggle(id){const d=today();S.checks[d]=S.checks[d]||{};S.checks[d][id]=!S.checks[d][id];save();render()}
let bt;
function breathe(el){if(bt){clearInterval(bt);bt=null;el.textContent='Démarrer';el.style.transform='';return}
 let t=0,cycles=0;const step=()=>{const inh=t%2===0;el.style.transition='transform '+(inh?4:6)+'s ease-in-out';el.style.transform=inh?'scale(1.4)':'scale(1)';el.textContent=inh?'Inspire…':'Expire…';
  if(!inh&&++cycles>=18){clearInterval(bt);bt=null;el.textContent='Terminé ✓';toggleOn(el.dataset.id);return}t++};
 step();bt=setInterval(step,5000)}
function toggleOn(id){const d=today();S.checks[d]=S.checks[d]||{};S.checks[d][id]=true;save();setTimeout(render,800)}
function timer(id){let s=120;const el=$('#tm');const i=setInterval(()=>{s--;el.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s<=0){clearInterval(i);el.textContent='✨ Terminé';toggleOn(id)}},1000)}
function vLaws(){
 $('#view').innerHTML=LAWS.map(L=>`<div class="card"><details><summary>${L.icon} ${L.n}. ${esc(L.name)}</summary><p>${L.principle}</p><p><b>Pratique :</b> ${L.practice}</p><p class="mut">❓ ${L.question}</p><p><i>« ${L.affirmation} »</i></p></details></div>`).join('')+
 `<div class="card"><h2>Les concepts de Jung</h2>${JUNG.map(j=>`<p><b>${j.t}</b><br><span class="mut">${j.q}</span></p>`).join('')}</div>`;
}
function vJournal(){
 const kinds=['Réflexion','Rêve','Synchronicité','Manifestation'];
 $('#view').innerHTML=`<div class="card"><h2>Nouvelle entrée</h2><select id="k" style="width:100%;padding:10px;border-radius:10px;background:var(--card2);color:var(--tx);border:0">${kinds.map(k=>`<option>${k}</option>`).join('')}</select><textarea id="e" rows="5" placeholder="Écris librement…"></textarea><button class="btn" id="add">Ajouter</button></div>
 <div class="card"><h2>Mes entrées</h2>${S.entries.length?S.entries.slice().reverse().map(e=>`<div class="entry"><span class="tag">${e.k}</span> <span class="mut">${e.d}</span><p>${esc(e.x)}</p></div>`).join(''):'<p class="mut">Rien pour l\'instant.</p>'}</div>`;
 $('#add').onclick=()=>{const x=$('#e').value.trim();if(!x)return;S.entries.push({d:today(),k:$('#k').value,x});save();vJournal()};
}
function vProgress(){
 const cells=[];for(let i=34;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const n=done(iso(d));cells.push(`<div class="${n>=Math.ceil(TASKS.length/2)?'f':n?'p':''}" title="${iso(d)}">${d.getDate()}</div>`)}
 const total=Object.keys(S.checks).reduce((a,k)=>a+done(k),0);
 $('#view').innerHTML=`<div class="card"><h2>35 derniers jours</h2><div class="grid">${cells.join('')}</div><p class="mut">Vert = jour aligné (≥ moitié des pratiques) · Or = commencé</p></div>
 <div class="card"><h2>Statistiques</h2><p>🔥 Série : <b>${streak()}</b> jours<br>✓ Pratiques accomplies : <b>${total}</b><br>✎ Entrées de journal : <b>${S.entries.length}</b></p></div>
 <div class="card"><h2>Données</h2><p class="mut">Tout est stocké sur cet appareil uniquement.</p><button class="btn sec" id="exp">Exporter (JSON)</button> <button class="btn sec" id="rst">Tout effacer</button></div>`;
 $('#exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,2)],{type:'application/json'}));a.download='alignement.json';a.click()};
 $('#rst').onclick=()=>{if(confirm('Effacer toutes les données ?')){S={intention:'',checks:{},texts:{},entries:[],yt:YTD()};save();render()}};
}
Object.assign(AL,{S:()=>S,save,render,esc,doy,today,bindPlay(){document.querySelectorAll('[data-play]').forEach(e=>e.onclick=()=>{AL.play&&AL.play(e.dataset.play);tab='videos';render();window.scrollTo(0,0)})}});
addEventListener('DOMContentLoaded',render);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
