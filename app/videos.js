// Module Vidéos : liste complète de la chaîne via l'API YouTube Data v3 (appelée depuis le navigateur).
(()=>{
const A=window.AL,$=A.$,esc=A.esc;
const KW={1:['unité','unite','conscience','relié'],2:['vibration','fréquence','frequence','énergie','energie'],3:['action','passer à l','agir'],4:['miroir','reflet','correspondance'],5:['karma','cause','effet','semer'],6:['abondance','compensation','argent','donner'],7:['attraction','manifest','visualis','intention'],8:['transmut','alchimie','transformer','émotion','emotion'],9:['relativité','perspective','point de vue'],10:['polarité','polarite','dualité','ombre'],11:['rythme','cycle','lune','saison'],12:['masculin','féminin','feminin','yin','yang','anima']};
const lawsFor=v=>{const t=(v.title+' '+(v.desc||'')).toLowerCase();return Object.keys(KW).filter(n=>KW[n].some(k=>t.includes(k))).map(Number)};
const YT=()=>A.S().yt;
A.suggest=L=>{const v=YT().videos.filter(v=>lawsFor(v).includes(L.n));if(!v.length)return '';
 const x=v[A.doy(A.today())%v.length];return `<div class="card"><h3>▶ Vidéo suggérée pour cette loi</h3><p>${esc(x.title)}</p><button class="btn sec" data-play="${x.id}">Regarder</button></div>`};
async function api(path){const r=await fetch('https://www.googleapis.com/youtube/v3/'+path+'&key='+encodeURIComponent(YT().key));const j=await r.json();if(!r.ok)throw new Error(j.error&&j.error.message||r.status);return j}
async function sync(msg){
 msg('Recherche de la chaîne…');
 const id=YT().channelId;
 const c=id?await api('channels?part=contentDetails&id='+id):await api('channels?part=contentDetails&forHandle='+encodeURIComponent(YT().handle));
 if(!c.items||!c.items.length)throw new Error('Chaîne introuvable (vérifie le @pseudo).');
 YT().channelId=c.items[0].id;const up=c.items[0].contentDetails.relatedPlaylists.uploads;
 const out=[];let tok='';
 do{msg('Chargement… '+out.length+' vidéos');
  const j=await api('playlistItems?part=snippet&maxResults=50&playlistId='+up+(tok?'&pageToken='+tok:''));
  j.items.forEach(i=>{const s=i.snippet;if(s.title==='Private video'||s.title==='Deleted video')return;out.push({id:s.resourceId.videoId,title:s.title,desc:(s.description||'').slice(0,400),date:(s.publishedAt||'').slice(0,10),thumb:(s.thumbnails.medium||s.thumbnails.default||{}).url||''})});
  tok=j.nextPageToken||''}while(tok);
 YT().videos=out;YT().at=Date.now();A.save();return out.length}
let vq='',vf=0,vsel='';
const SEL='width:100%;margin-top:8px;padding:10px;border-radius:10px;background:var(--card2);color:var(--tx);border:0';
function vVideos(){
 const y=YT(),v=y.videos;let h='';
 if(!y.key&&!y.channelId)h+=`<div class="card"><h2>Accéder à toutes les vidéos</h2><p class="mut">Pour charger la liste complète de la chaîne, colle une clé API YouTube Data v3 (gratuite) : console.cloud.google.com → nouveau projet → activer « YouTube Data API v3 » → Identifiants → Clé API (restreins-la à ce site). Elle reste stockée uniquement sur cet appareil. Sans clé, tu peux coller l'ID de chaîne (UC…) pour un lecteur intégré.</p></div>`;
 h+=`<div class="card"><h3>Réglages</h3><input id="hd" placeholder="@pseudo de la chaîne" value="${esc(y.handle)}"><input id="ky" type="password" placeholder="Clé API YouTube" value="${esc(y.key)}"><input id="ci" placeholder="(optionnel) ID de chaîne UC…" value="${esc(y.channelId)}"><button class="btn" id="sy">${v.length?'Actualiser':'Charger les vidéos'}</button> <a class="btn sec" style="text-decoration:none;display:inline-block;margin-top:8px" href="https://www.youtube.com/@${esc(y.handle)}" target="_blank" rel="noopener">Ouvrir la chaîne ↗</a><p class="mut" id="ms">${v.length?v.length+' vidéos · maj '+new Date(y.at).toLocaleDateString('fr-FR'):''}</p></div>`;
 if(!v.length&&/^UC/.test(y.channelId))h+=`<div class="card"><h3>Lecteur de la chaîne</h3><iframe style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px" src="https://www.youtube-nocookie.com/embed/videoseries?list=UU${esc(y.channelId.slice(2))}" allowfullscreen></iframe></div>`;
 if(vsel)h+=`<div class="card"><iframe style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px" src="https://www.youtube-nocookie.com/embed/${esc(vsel)}?autoplay=1" allow="autoplay;encrypted-media;fullscreen" allowfullscreen></iframe></div>`;
 if(v.length){
  const list=v.filter(x=>(!vq||(x.title+' '+x.desc).toLowerCase().includes(vq.toLowerCase()))&&(!vf||lawsFor(x).includes(+vf)));
  h+=`<div class="card"><input id="q" placeholder="Rechercher une vidéo…" value="${esc(vq)}"><select id="f" style="${SEL}"><option value="0">Toutes les lois</option>${A.LAWS.map(L=>`<option value="${L.n}" ${vf==L.n?'selected':''}>${L.n}. ${esc(L.name)}</option>`).join('')}</select>`;
  h+=`<p class="mut">${list.length} vidéo(s) · ${Object.values(y.watched).filter(Boolean).length} vue(s)</p>`;
  h+=list.slice(0,100).map(x=>`<div class="entry" style="display:flex;gap:10px"><img src="${esc(x.thumb)}" width="120" style="border-radius:8px;cursor:pointer;align-self:flex-start" data-play="${x.id}" alt=""><div style="flex:1"><b data-play="${x.id}" style="cursor:pointer">${esc(x.title)}</b><br><span class="mut">${x.date}</span> ${lawsFor(x).map(n=>`<span class="tag">Loi ${n}</span>`).join(' ')}<br><label class="mut"><input type="checkbox" style="width:auto;margin:6px 6px 0 0" data-w="${x.id}" ${y.watched[x.id]?'checked':''}>Vue</label></div></div>`).join('');
  if(list.length>100)h+='<p class="mut">Affine ta recherche pour voir le reste.</p>';
  h+='</div>';
 }
 $('#view').innerHTML=h;
 const ms=m=>{const e=$('#ms');if(e)e.textContent=m};
 $('#sy').onclick=async()=>{y.handle=$('#hd').value.replace('@','').trim()||'oeildejung';y.key=$('#ky').value.trim();const ci=$('#ci').value.trim();if(ci)y.channelId=ci;A.save();
  if(!y.key){if(y.channelId)return vVideos();return ms('Colle une clé API, ou un ID de chaîne pour le lecteur intégré.')}
  try{const n=await sync(ms);ms(n+' vidéos chargées');vVideos()}catch(e){ms('Erreur : '+e.message)}};
 const q=$('#q');if(q)q.oninput=()=>{vq=q.value;const p=q.selectionStart;vVideos();const n=$('#q');n.focus();n.setSelectionRange(p,p)};
 const f=$('#f');if(f)f.onchange=()=>{vf=f.value;vVideos()};
 A.bindPlay();
 document.querySelectorAll('[data-w]').forEach(c=>c.onchange=()=>{y.watched[c.dataset.w]=c.checked;A.save()});
}
A.views.videos=vVideos;
A.play=id=>{vsel=id};
})();
