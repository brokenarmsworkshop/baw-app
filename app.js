if('serviceWorker' in navigator){
 navigator.serviceWorker.register('sw.js').catch(()=>{});
 navigator.serviceWorker.addEventListener('message',function(m){
  if(m.data!=='baw-update'||document.getElementById('btn-update'))return;
  const banner=document.getElementById('banner');
  banner.textContent='Nouvelle version disponible. Sauvegardez votre lot avant de recharger.';
  banner.style.display='block';
  const button=document.createElement('button');
  button.id='btn-update';
  button.type='button';
  button.className='btn';
  button.textContent='Recharger';
  button.onclick=()=>location.reload();
  banner.appendChild(document.createTextNode(' '));
  banner.appendChild(button);
 });
}
const EMBAX={
u:[['À classer','#9d9d9d'],['Fantasy','#2d6a4f'],['Sci-Fi','#1d3557'],['Contemporain','#6d6875'],['Transverse','#e63946']],
g:[['À classer','#9d9d9d'],['PU Decor','#bc6c25'],['SF Wall / SF Tile','#0aa6b7'],['CDS Cargo Dropship','#4361ee'],['MOP Corridors','#7209b7'],['FROSTGUARD','#48cae4'],['Antigone Miniatures','#9b2226'],['Série partenaire','#606c38'],['Hors gamme','#adb5bd']],
t:[['À classer','#9d9d9d'],['Produit','#b08968'],['Coulisses','#495057'],['Tutoriel','#e9c46a'],['Événement','#b5179e'],['Projet en cours','#2a9d8f']],
e:[['À classer','#9d9d9d'],['15 mm','#8d99ae'],['20 mm (triky)','#a8dadc'],['28 mm','#457b9d'],['32 mm','#1d3557'],['Sans échelle','#adb5bd']],
j:[['HeroQuest'],['Frostgrave'],['Space Hulk'],['D&D'],['Pathfinder'],['Grimdark Future'],['Dungeon Tales FR'],['Hold On'],['sans jeu spécifique']]};
let AX=EMBAX,LIENS={};
function validerAxes(axes){
 if(!axes||typeof axes!=='object'||Array.isArray(axes))return false;
 return ['u','g','t','e','j'].every(ax=>{
  const valeurs=axes[ax];if(!Array.isArray(valeurs)||!valeurs.length)return false;
  const labels=new Set();
  for(const entree of valeurs){
   if(!Array.isArray(entree)||typeof entree[0]!=='string'||!entree[0].trim()||entree[0].length>80||labels.has(entree[0]))return false;
   if(ax!=='j'&&(typeof entree[1]!=='string'||!/^#[0-9a-f]{6}$/i.test(entree[1])))return false;
   labels.add(entree[0]);
  }
  return true;
 });
}
function filtrerLiens(liens,axes){
 const propres=Object.create(null);if(!liens||typeof liens!=='object'||Array.isArray(liens))return propres;
 for(const [jeu,regles] of Object.entries(liens)){
  if(!axes.j.some(([label])=>label===jeu)||!regles||typeof regles!=='object'||Array.isArray(regles))continue;
  const valides=Object.create(null);
  for(const ax of ['u','g','t','e'])if(typeof regles[ax]==='string'&&axes[ax].some(([label])=>label===regles[ax]))valides[ax]=regles[ax];
  if(Object.keys(valides).length)propres[jeu]=valides;
 }
 return propres;
}
function appliquerLiens(jeu){
 const regles=LIENS[jeu];if(!regles)return;
 for(const ax of ['u','g','t','e']){
  if(!regles[ax]||(sel[ax]&&sel[ax]!=='À classer'))continue;
  sel[ax]=regles[ax];chips('chips-'+ax,ax,false);
 }
}
function appliquerReferentiel(j){
 if(!j||!validerAxes(j.axes))return false;
 AX=j.axes;LIENS=filtrerLiens(j.liens,AX);
 chips('chips-u','u');chips('chips-g','g');chips('chips-t','t');chips('chips-e','e');chips('chips-j','j',true);majNom();return true;
}
fetch('referentiel.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(j)appliquerReferentiel(j)}).catch(()=>{});
function slug(s){return (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')}
const sel={u:'À classer',g:'À classer',t:'Coulisses',e:'À classer',j:[]};
let fiche='',lot=[],lotUrls=[],rapportUrls=[],lotRevision=0,ficheRevision=-1,ficheNoms=[],ficheNomBase='';
let gTok=null;
let envoiEnCours=false;
let montageEnCours=false;
['baw_pat_ro','baw_pat_w','baw_gtok','baw_gtok_exp'].forEach(k=>localStorage.removeItem(k));
if(window.innerWidth<700){document.getElementById('banner').style.display='block'}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('nav button').forEach(x=>{x.classList.remove('on');x.removeAttribute('aria-current')});b.classList.add('on');b.setAttribute('aria-current','page');['cap','stock','inbox','regl','obs'].forEach(t=>document.getElementById('s-'+t).hidden=(b.dataset.t!==t))});
function compteRenduObs(){const q=document.getElementById('obs-qui');if(q&&q.value.trim())localStorage.setItem('baw_testeur',q.value.trim());const qui=(localStorage.getItem('baw_testeur')||'non précisé');const txt=(document.getElementById('obs-txt').value||'').trim();if(!txt)return '';const d=new Date();const p=n=>String(n).padStart(2,'0');return 'OBSERVATION TEST — BAW Studio\n'+'Testeur : '+qui+'\n'+'Date : '+p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes())+'\n'+'Appareil : '+navigator.userAgent.slice(0,140)+'\n\n'+txt}
document.getElementById('obs-copier').onclick=function(){const r=compteRenduObs();const e=document.getElementById('obs-état');if(!r){e.textContent='Écrivez d\'abord votre observation.';return}navigator.clipboard.writeText(r).then(()=>{e.textContent='Compte-rendu copié ✓ Collez-le dans le message à l\'atelier.'}).catch(()=>{e.textContent='Copie impossible sur cet appareil : sélectionnez le texte à la main.'})};
try{const q=document.getElementById('obs-qui');if(q)q.value=localStorage.getItem('baw_testeur')||''}catch(e){}
document.getElementById('obs-partager').onclick=function(){const r=compteRenduObs();const e=document.getElementById('obs-état');if(!r){e.textContent='Écrivez d\'abord votre observation.';return}if(navigator.share){navigator.share({title:'Observation BAW Studio',text:r}).catch(()=>{})}else{navigator.clipboard.writeText(r).then(()=>{e.textContent='Partage indisponible : compte-rendu copié, collez-le dans un message.'})}};
function chips(id,ax,multi){
 const c=document.getElementById(id);c.textContent='';
 AX[ax].forEach(([lb,col])=>{
  const actif=multi?sel[ax].includes(lb):sel[ax]===lb,b=document.createElement('button');
  b.type='button';b.className='chip'+(actif?' on':'');b.textContent=lb;b.setAttribute('aria-pressed',String(actif));
  b.onclick=()=>{
   let ajoute=false;
   if(multi){const i=sel[ax].indexOf(lb);if(i>=0)sel[ax].splice(i,1);else{sel[ax].push(lb);ajoute=true}}else sel[ax]=lb;
   chips(id,ax,multi);if(ajoute)appliquerLiens(lb);majNom();
  };
  if(!multi&&actif)b.style.background=col;c.appendChild(b);
 });
}
chips('chips-u','u');chips('chips-g','g');chips('chips-t','t');chips('chips-e','e');chips('chips-j','j',true);
function basculeChip(){const actif=this.classList.toggle('on');this.setAttribute('aria-pressed',String(actif));return actif}
document.getElementById('chip-ia').onclick=function(){basculeChip.call(this)};
document.getElementById('chip-suppr').onclick=function(){basculeChip.call(this);majNom()};
document.getElementById('p-titre').addEventListener('input',majNom);
function cleMedia(f){return [f.name,f.size,f.lastModified||0,f.type].join('|')}
function libererLotUrls(){lotUrls.forEach(url=>URL.revokeObjectURL(url));lotUrls=[]}
function lotChange(){lotRevision++;renderLot();majNom();document.getElementById('btn-media').hidden=!lot.length}
function mediaIn(e){
 const fs=e.target.files&&[...e.target.files];if(!fs||!fs.length)return;
 const connus=new Set(lot.map(m=>cleMedia(m.f)));let ajoutes=0;
 for(const f of fs){const cle=cleMedia(f);if(connus.has(cle))continue;connus.add(cle);lot.push({f,kind:f.type.startsWith('video')?'video':'photo'});ajoutes++}
 if(ajoutes)lotChange();
 e.target.value='';
}
function retirerMedia(i){if(i<0||i>=lot.length)return;lot.splice(i,1);lotChange()}
function deplacerMedia(i,delta){const j=i+delta;if(i<0||i>=lot.length||j<0||j>=lot.length)return;const m=lot[i];lot[i]=lot[j];lot[j]=m;lotChange()}
function commandeLot(texte,label,disabled,onclick){
 const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=texte;b.disabled=disabled;b.setAttribute('aria-label',label);b.onclick=onclick;return b;
}
function renderLot(){
 const d=document.getElementById('media');d.textContent='';libererLotUrls();
 const n=document.createElement('div');n.className='sub';n.textContent=lot.length>1?'Lot de '+lot.length+' médias — UN classement pour TOUS :':(lot.length===1?'1 média — nom d origine : '+lot[0].f.name:'');d.appendChild(n);
 lot.forEach((m,i)=>{
  const w=document.createElement('div');w.className='lot-item';w.style.cssText='display:inline-block;width:120px;margin:4px;vertical-align:top';
  const url=URL.createObjectURL(m.f);lotUrls.push(url);
  if(m.kind==='video'){const v=document.createElement('video');v.src=url;v.muted=true;v.setAttribute('aria-label','Aperçu vidéo : '+m.f.name);v.style.cssText='width:100%;max-height:90px;background:#12121a;border-radius:6px';w.appendChild(v)}else{const im=document.createElement('img');im.src=url;im.alt=m.f.name||'Média '+(i+1);im.style.cssText='width:100%;max-height:90px;object-fit:cover;border-radius:6px';w.appendChild(im)}
  const num=document.createElement('div');num.className='sub';num.textContent=(i+1)+'. '+m.f.name;num.title=m.f.name;num.style.cssText='overflow:hidden;text-overflow:ellipsis;white-space:nowrap';w.appendChild(num);
  const commandes=document.createElement('div');commandes.appendChild(commandeLot('↑','Déplacer '+m.f.name+' vers la gauche',i===0,()=>deplacerMedia(i,-1)));commandes.appendChild(commandeLot('↓','Déplacer '+m.f.name+' vers la droite',i===lot.length-1,()=>deplacerMedia(i,1)));commandes.appendChild(commandeLot('✕','Retirer '+m.f.name,false,()=>retirerMedia(i)));w.appendChild(commandes);d.appendChild(w);
 });
}
const MIME_EXTENSIONS={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/heic':'heic','image/heif':'heif','video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm','video/x-matroska':'mkv'};
function extensionMedia(f,kind){
 const mime=(f&&f.type||'').toLowerCase().split(';')[0];if(MIME_EXTENSIONS[mime])return MIME_EXTENSIONS[mime];
 const m=/\.([a-z0-9]{1,5})$/i.exec(f&&f.name||'');if(m)return m[1].toLowerCase();return kind==='video'?'mp4':'jpg';
}
function nomFichier(idx){
 const m=lot[idx]||{kind:'photo',f:{name:'',type:''}},ignore=v=>!v||v.startsWith('À classer')||v.startsWith('sans jeu')||v.startsWith('Sans échelle');
 const valeurs=[...(sel.j||[]),sel.e,sel.u,sel.g,sel.t],axes=valeurs.filter(v=>!ignore(v)).map(v=>slug(v).slice(0,20)).filter(Boolean);
 const ti=(slug(document.getElementById('p-titre').value)||'sans-titre').slice(0,40),d=new Date(),p=n=>String(n).padStart(2,'0');
 const date=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()),heure=p(d.getHours())+p(d.getMinutes())+p(d.getSeconds()),sup=document.getElementById('chip-suppr').classList.contains('on'),suf=lot.length>1?'-'+(idx+1):'',prefix=axes.length?axes.join('_')+'_':'';
 return prefix+(m.kind==='video'?'video':'photo')+'_'+ti+'_'+date+'_'+heure+suf+(sup?'_asupprimer':'')+'.'+extensionMedia(m.f,m.kind);
}
function nomMediaCourant(i){return fiche&&ficheRevision===lotRevision&&ficheNoms[i]?ficheNoms[i]:nomFichier(i)}
window.addEventListener('pagehide',libererLotUrls);
function majNom(){const nv=document.getElementById('nom-vue');if(!nv)return;nv.textContent=lot.length>1?(nomFichier(0)+' … jusqu à -'+lot.length+' (suffixe d ordre 1 à '+lot.length+')'):(lot.length===1?nomFichier(0):'(choisissez un ou plusieurs médias, le(s) nom(s) apparaîtront ici)')}
['f-lib','f-cam','f-vid'].forEach(id=>document.getElementById(id).onchange=mediaIn);
function generer(){
 const t=document.getElementById('p-titre').value,c=document.getElementById('p-constat').value,et=document.getElementById('p-etape').value,ia=document.getElementById('chip-ia').classList.contains('on'),jeux=sel.j.length?sel.j.join(', '):'sans jeu spécifique';
 ficheNoms=lot.map((m,i)=>nomFichier(i));ficheRevision=lotRevision;ficheNomBase='fiche-'+slug(t||'sans-titre')+'.md';
 fiche='## PUB — '+(t||'sans titre')+' ('+new Date().toLocaleDateString('fr-FR')+') — À FINALISER PAR LA SESSION\n'+(lot.length===1?'Visuel : '+lot[0].f.name+'\nFichier média (nommé) : '+ficheNoms[0]+'\n':'')+(lot.length>1?'Lot de '+lot.length+' médias (nommés) :\n'+ficheNoms.map(n=>'- '+n).join('\n')+'\n':'')+((t?'**'+t+'** — ':'')+'coulisses de l atelier.\n'+(c?c+'\n':'')+(et?'Prochaine étape : '+et+'\n':'')+'\nÉtiquettes : '+sel.u+' / '+sel.g+' / '+jeux+' / '+sel.t+' / '+sel.e+(ia?'\nVisuel généré avec IA.':''));
 const s=document.getElementById('sortie');s.hidden=false;s.textContent=fiche;majNom();document.getElementById('btn-copy').hidden=false;document.getElementById('btn-dl').hidden=false;document.getElementById('btn-drive').hidden=false;document.getElementById('btn-sync').hidden=false;
}
function copierFiche(){navigator.clipboard.writeText(fiche)}
function telechargerBlob(contenu,nom){
 const url=URL.createObjectURL(contenu),a=document.createElement('a');a.href=url;a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function telechargerMediaNomme(){if(!lot.length)return;lot.forEach((m,i)=>setTimeout(()=>telechargerBlob(m.f,nomMediaCourant(i)),i*400))}
function telechargerFiche(){telechargerBlob(new Blob([fiche],{type:'text/markdown'}),'baw-pub-'+Date.now()+'.md')}
function etatGcid(){const v=document.getElementById('gcid').value.trim();const e=document.getElementById('gcid-état');if(!v){e.textContent='';return}const fin=v.endsWith('.apps.googleusercontent.com');const deco=/^https?:\/\//.test(v);let m='Longueur : '+v.length+' caractères (attendu : environ 70)';if(deco)m+=' — ⚠️ « https:// » en trop au début : à supprimer';m+=fin?' — ✅ suffixe correct':' — ❌ doit finir par .apps.googleusercontent.com';e.className=deco||!fin?'err':'ok';e.textContent=m}
function voirGcid(b){const c=document.getElementById('gcid');const visible=c.type==='text';c.type=visible?'password':'text';b.textContent=visible?'Voir l ID':'Masquer l ID'}
document.getElementById('gcid').addEventListener('input',etatGcid);etatGcid();document.getElementById('gcid').value=localStorage.getItem('baw_gcid')||'';const gt=sessionStorage.getItem('baw_gtok'),gx=Number(sessionStorage.getItem('baw_gtok_exp')||0);if(gt&&gx>Date.now()){gTok=gt;document.getElementById('g-état').className='ok';document.getElementById('g-état').textContent='Drive connecté (session restaurée) — valable encore '+Math.max(1,Math.round((gx-Date.now())/60000))+' min'}else{sessionStorage.removeItem('baw_gtok');sessionStorage.removeItem('baw_gtok_exp')}
function getPat(){return sessionStorage.getItem('baw_pat_ro')||''}
function savePat(){
 const input=document.getElementById('pat'),v=input.value.trim(),e=document.getElementById('pat-état');
 if(!v){e.textContent='Saisissez un jeton.';return}
 sessionStorage.setItem('baw_pat_ro',v);
 input.value='';
 vueJeton();
}
function vueJeton(){
 const p=getPat(),e=document.getElementById('pat-état');
 e.textContent='';
 if(!p){e.textContent='Aucun jeton enregistré pour cette session.';return}
 e.appendChild(document.createTextNode('Jeton lecture seule enregistré : '+p.slice(0,7)+'…'+p.slice(-4)+' (session en cours) · '));
 const b=document.createElement('button');
 b.type='button';
 b.className='chip';
 b.textContent='Effacer le jeton';
 b.onclick=effacerJeton;
 e.appendChild(b);
}
function effacerJeton(){
 sessionStorage.removeItem('baw_pat_ro');
 document.getElementById('pat').value='';
 vueJeton();
}
async function testerJeton(){
 const e=document.getElementById('pat-état'),p=getPat();
 if(!p){e.textContent='Saisissez et enregistrez d abord le jeton.';return}
 e.textContent='Test en cours…';
 try{
  const r=await fetch('https://api.github.com/repos/brokenarmsworkshop/baw-com/contents/40_SOCIAL',{headers:{Authorization:'Bearer '+p,Accept:'application/vnd.github+json'}});
  if(r.ok){e.textContent='Jeton valide ✓ — lecture du dépôt confirmée.';return}
  if(r.status===401){e.textContent='Jeton refusé (401) : expiré ou révoqué, générez-en un nouveau sur github.com.';return}
  if(r.status===404){e.textContent='Jeton accepté mais accès refusé au dépôt (404) : vérifiez qu il cible bien baw-com avec Contents: Read only.';return}
  e.textContent='Réponse inattendue : '+r.status+'.';
 }catch(err){e.textContent='Pas de connexion à github.com : réessayez en ligne.'}
}
if(getPat())vueJeton();
async function chargerStock(){if(!getPat()){document.getElementById('stock-view').textContent='Jeton lecture seule requis (Réglages), ou ouvrez le miroir Drive en haut.';return}try{const r=await fetch('https://api.github.com/repos/brokenarmsworkshop/baw-com/contents/40_SOCIAL/STOCK-PUBLICATIONS.md?ref=main',{headers:{Authorization:'Bearer '+getPat(),Accept:'application/vnd.github+json'}});if(!r.ok)throw new Error('GitHub '+r.status);const d=await r.json();const bin=atob(d.content.replace(/\n/g,''));const oct=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)oct[i]=bin.charCodeAt(i);document.getElementById('stock-view').textContent=new TextDecoder('utf-8').decode(oct);document.getElementById('stock-info').textContent='Stock Git chargé (40_SOCIAL, branche main).'}catch(e){document.getElementById('stock-view').textContent=e.message}}

function getPatW(){return sessionStorage.getItem('baw_pat_w')||''}
function savePatW(){
 const input=document.getElementById('patw'),v=input.value.trim(),e=document.getElementById('patw-état');
 if(!v){e.textContent='Saisissez un jeton.';return}
 sessionStorage.setItem('baw_pat_w',v);
 input.value='';
 e.textContent='Jeton de synchronisation enregistré pour cette session.';
}
function effacerPatW(){
 sessionStorage.removeItem('baw_pat_w');
 document.getElementById('patw').value='';
 document.getElementById('patw-état').textContent='Jeton de synchronisation effacé de cette session.';
}
async function monterStock(){
 const e=document.getElementById('sync-état'),btn=document.getElementById('btn-sync');
 if(montageEnCours){e.textContent='Synchronisation déjà en cours.';return}
 const pw=getPatW();
 if(!pw){e.textContent='Jeton de synchronisation absent (onglet Réglages).';return}
 if(!fiche){e.textContent='Générez d abord la fiche.';return}
 montageEnCours=true;
 if(btn)btn.disabled=true;
 e.textContent='Synchronisation en cours…';
 const H={Authorization:'Bearer '+pw,Accept:'application/vnd.github+json'};
 const api=async(url,opt={})=>{
  const options=Object.assign({},opt);
  options.headers=Object.assign({},H,opt.headers||{});
  const r=await fetch(url,options);
  let data={};
  try{data=await r.json()}catch(err){}
  return {r,data};
 };
 try{
  const hash=await sha256Contenu(new Blob([fiche],{type:'text/markdown'}));
  const rf=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/git/ref/heads/main');
  if(!rf.r.ok)throw new Error('Lecture branche main '+rf.r.status);
  const baseSha=rf.data.object.sha;
  const rr=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/contents/40_SOCIAL/STOCK-PUBLICATIONS.md?ref='+encodeURIComponent(baseSha));
  if(!rr.r.ok)throw new Error('Lecture du stock '+rr.r.status);
  const d=rr.data,st=decoderGit(d.content),tit=titreSur(document.getElementById('p-titre').value);
  const n=(st.match(/## PUB /g)||[]).length+1,jeu=titreSur(sel.j.length?sel.j.join(', '):'sans jeu spécifique');
  const vis=lot.length===1?'Visuel : '+nomFichier(0)+' (INBOX Drive)':(lot.length>1?'Visuels : lot de '+lot.length+' médias nommés (INBOX Drive)':'');
  const cn=citationSur(document.getElementById('p-constat').value||'à compléter en relecture');
  const ia=document.getElementById('chip-ia').classList.contains('on'),dt=new Date(),p2=x=>String(x).padStart(2,'0');
  const df=dt.getFullYear()+'-'+p2(dt.getMonth()+1)+'-'+p2(dt.getDate());
  let pending=null;
  try{pending=JSON.parse(sessionStorage.getItem('baw_pub_pending')||'null')}catch(err){}
  const br=pending&&pending.hash===hash&&pending.br?pending.br:'app/pub-'+n+'-'+df+'-'+identifiantMontage();
  sessionStorage.setItem('baw_pub_pending',JSON.stringify({hash,br}));
  const pub='\n\n## PUB '+n+' — '+tit+' — À RELIRE — réseaux\n\nPréparée par : atelier depuis l app. Étiquettes : '+sel.u+' / '+sel.g+' / '+jeu+' / '+sel.t+' / '+sel.e+'. '+vis+'\nTexte :\n\n'+cn+'\n\nBalise : '+(ia?'visuel généré par IA, relu par BAW.':'visuel atelier (pas IA).')+'\n';
  const nv=st.replace(/\s*$/,'')+pub,branchEncoded=encodeURIComponent(br);
  const brCheck=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/git/ref/heads/'+branchEncoded);
  let fileSha=d.sha;
  if(brCheck.r.ok){
   const existing=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/contents/40_SOCIAL/STOCK-PUBLICATIONS.md?ref='+branchEncoded);
   if(!existing.r.ok)throw new Error('Lecture fichier branche '+existing.r.status);
   fileSha=existing.data.sha;
  }else if(brCheck.r.status===404){
   const cr=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/git/refs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:'refs/heads/'+br,sha:baseSha})});
   if(!cr.r.ok)throw new Error('Création branche '+cr.r.status);
  }else throw new Error('Lecture branche '+brCheck.r.status);
  const pu=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/contents/40_SOCIAL/STOCK-PUBLICATIONS.md',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Montée depuis l app : PUB '+n+' — '+slug(tit)+' ('+df+')',content:encoderGit(nv),branch:br,sha:fileSha})});
  if(!pu.r.ok)throw new Error('Écriture '+pu.r.status);
  let pr=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/pulls',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Montée app : PUB '+n+' — '+slug(tit)+' ('+df+')',head:br,base:'main',body:'Ouverte depuis l application BAW Studio, sur appel. État À RELIRE. Fusion uniquement sur accord explicite.'})}),pj=pr.data;
  if(!pr.r.ok&&pr.r.status===422){
   const existing=await api('https://api.github.com/repos/brokenarmsworkshop/baw-com/pulls?head='+encodeURIComponent('brokenarmsworkshop:'+br)+'&base=main&state=open');
   if(existing.r.ok&&Array.isArray(existing.data)&&existing.data.length){pr=existing;pj=existing.data[0]}
  }
  if(!pr.r.ok)throw new Error('Ouverture PR '+pr.r.status);
  sessionStorage.removeItem('baw_pub_pending');
  e.textContent='PR ouverte ✓ — ';
  const link=document.createElement('a');
  link.href=pj.html_url;
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.textContent='relire et fusionner';
  e.appendChild(link);
 }catch(err){e.textContent=(err.message||String(err))+' — réessayez : la même fiche réutilisera la branche de reprise.'}
 finally{montageEnCours=false;if(btn)btn.disabled=false}
}
function texteSur(v,max=5000){
 return String(v||'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').slice(0,max);
}
function titreSur(v){
 return texteSur(v,160).replace(/[#<>\[\]`|_~*]/g,'').replace(/\s*\n\s*/g,' ').trim()||'sans titre';
}
function citationSur(v){
 return texteSur(v,5000).split('\n').map(l=>'> '+l).join('\n');
}
function identifiantMontage(){
 return crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
function decoderGit(content){
 const bin=atob(content.replace(/\n/g,'')),oct=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)oct[i]=bin.charCodeAt(i);
 return new TextDecoder('utf-8').decode(oct);
}
function encoderGit(texte){
 const bytes=new TextEncoder().encode(texte);
 let binary='';
 for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(binary);
}

let inboxGalerie=true,inboxFichiers=[],inboxVignettes={},inboxVignettesEnCours={},inboxGeneration=0,inboxCacheGeneration=0;
function libererVignettes(){
 inboxGeneration++;inboxCacheGeneration++;
 Object.values(inboxVignettes).forEach(url=>{if(url)URL.revokeObjectURL(url)});
 inboxVignettes={};inboxVignettesEnCours={};
}
async function vignetteDrive(x){
 if(Object.prototype.hasOwnProperty.call(inboxVignettes,x.id))return inboxVignettes[x.id];
 if(inboxVignettesEnCours[x.id])return inboxVignettesEnCours[x.id];
 const generation=inboxCacheGeneration;
 const promesse=(async()=>{
  let url=null;
  try{
   if(x.thumbnailLink){
    const r=await fetch(x.thumbnailLink,{headers:{Authorization:'Bearer '+gTok}});
    if(r.ok)url=URL.createObjectURL(await r.blob());
   }else if((x.mimeType||'').startsWith('image/')&&Number(x.size||0)<=8*1024*1024){
    const r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(x.id)+'?alt=media',{headers:{Authorization:'Bearer '+gTok}});
    if(r.ok)url=URL.createObjectURL(await r.blob());
   }
  }catch(err){url=null}
  if(generation!==inboxCacheGeneration){if(url)URL.revokeObjectURL(url);return null}
  inboxVignettes[x.id]=url;
  return url;
 })();
 inboxVignettesEnCours[x.id]=promesse;
 try{return await promesse}finally{if(inboxVignettesEnCours[x.id]===promesse)delete inboxVignettesEnCours[x.id]}
}
async function chargerVignettes(tasks,limit=3){
 let index=0;
 const workers=Array.from({length:Math.min(limit,tasks.length)},async()=>{
  while(index<tasks.length){const task=tasks[index++];await task()}
 });
 await Promise.all(workers);
}
async function renderInbox(){
 const e=document.getElementById('inbox-vue'),n=document.getElementById('inbox-nb'),mdE=document.getElementById('inbox-mode'),generation=++inboxGeneration;
 inboxGalerie=!mdE||mdE.checked;
 if(!gTok){n.textContent='Connectez d’abord le Drive (onglet Réglages).';return}
 e.textContent='';
 const f=inboxFichiers.slice().sort((a,b)=>a.modifiedTime<b.modifiedTime?-1:1),medias=f.filter(x=>x.name.slice(-3)!=='.md'),nbF=f.length-medias.length,tasks=[];
 n.textContent=medias.length?medias.length+' média(s) sur le Drive'+(nbF?' + '+nbF+' fiche(s)':'')+'. Vérifiez chaque fichier dans le Drive avant toute suppression locale.':'Aucun média dans l’INBOX.';
 for(const x of medias){
  const d=document.createElement('button');d.type='button';d.className='inbox-item';d.setAttribute('aria-label','Ouvrir '+x.name+' dans Drive');
  d.style.cssText='display:block;width:100%;text-align:left;margin:10px 0;padding:8px;border:1px solid #2c2c3a;border-radius:8px;cursor:pointer;background:var(--card);color:var(--txt)';
  d.onclick=()=>window.open('https://drive.google.com/file/d/'+x.id+'/view','_blank','noopener,noreferrer');
  if(inboxGalerie){
   const wrap=document.createElement('span'),image=document.createElement('img'),placeholder=document.createElement('span');
   wrap.style.cssText='position:relative;display:inline-block';
   image.alt=x.name;
   image.hidden=true;
   image.style.cssText='max-width:45%;border-radius:8px;display:block;margin-bottom:6px';
   placeholder.textContent=x.mimeType&&x.mimeType.indexOf('video')===0?'🎥':'🖼';
   placeholder.style.cssText='display:block;font-size:2rem;min-width:80px;min-height:80px;text-align:center;line-height:80px';
   wrap.appendChild(placeholder);
   wrap.appendChild(image);
   d.appendChild(wrap);
   tasks.push(async()=>{
    const url=await vignetteDrive(x);
    if(generation!==inboxGeneration)return;
    if(url){image.src=url;image.hidden=false;placeholder.hidden=true}
   });
  }
  const label=document.createElement('span'),strong=document.createElement('b');
  label.textContent=x.mimeType&&x.mimeType.indexOf('video')===0?'🎥 Vidéo — ':'🖼 Image — ';
  strong.textContent=x.name;
  d.appendChild(label);
  d.appendChild(strong);
  e.appendChild(d);
 }
 await chargerVignettes(tasks,3);
}
async function voirInbox(){
 const n=document.getElementById('inbox-nb');
 if(!gTok){n.textContent='Connectez d’abord le Drive (onglet Réglages).';return}
 n.textContent='Lecture de l’INBOX en cours…';
 document.getElementById('inbox-vue').textContent='';
 libererVignettes();
 try{
  inboxFichiers=await listerInbox();
  await renderInbox();
 }catch(err){n.textContent=err.message||String(err)}
}
window.addEventListener('pagehide',libererVignettes);

function saveG(){
 const v=document.getElementById('gcid').value.trim();
 if(v)localStorage.setItem('baw_gcid',v);
 document.getElementById('g-état').textContent='ID client enregistré sur cet appareil.';
}
function deconnecterG(){
 sessionStorage.removeItem('baw_gtok');
 sessionStorage.removeItem('baw_gtok_exp');
 localStorage.removeItem('baw_folder');
 gTok=null;
 inboxFichiers=[];
 libererVignettes();
 document.getElementById('inbox-vue').textContent='';
 document.getElementById('g-état').textContent='Drive déconnecté pour cette session.';
}
async function connecterG(){const cf=document.getElementById('gcid').value.trim();if(cf){localStorage.setItem('baw_gcid',cf)}const cid=localStorage.getItem('baw_gcid');const e=document.getElementById('g-état');if(!cid){e.textContent='Collez d abord l ID client OAuth (voir ci-dessus).';return}try{const tc=google.accounts.oauth2.initTokenClient({client_id:cid,scope:'https://www.googleapis.com/auth/drive.file',callback:async(r)=>{if(r.access_token){gTok=r.access_token;localStorage.removeItem('baw_folder');sessionStorage.setItem('baw_gtok',gTok);sessionStorage.setItem('baw_gtok_exp',String(Date.now()+3300000));e.textContent='Connectée ✓ — je prépare le dossier BAW…';await idDossier();e.className='ok';e.textContent='Drive connecté, dossier BAW/INBOX prêt ✓'}else{e.textContent='Connexion refusée.'}}});tc.requestAccessToken()}catch(err){e.textContent='Google indisponible : '+err}}
async function reqG(url,opt){opt=opt||{};opt.headers=Object.assign(opt.headers||{},{'Authorization':'Bearer '+gTok});const r=await fetch(url,opt);if(!r.ok)throw new Error('Drive '+r.status);return r.json()}
async function sousDossier(nom,parent){const q=await reqG('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent('name=\''+nom+'\' and mimeType=\'application/vnd.google-apps.folder\' and trashed=false'+(parent?' and \''+parent+'\' in parents':''))+'&fields=files(id,name)');if(q.files&&q.files.length)return q.files[0].id;const c=await reqG('https://www.googleapis.com/drive/v3/files',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:nom,mimeType:'application/vnd.google-apps.folder',parents:parent?[parent]:undefined})});return c.id}
async function idDossier(){let fol=localStorage.getItem('baw_folder');if(fol)return fol;const baw=await sousDossier('BAW',null);const inbox=await sousDossier('INBOX',baw);localStorage.setItem('baw_folder',inbox);return inbox}
const UPLOAD_CHUNK=8*1024*1024,UPLOAD_TIMEOUT=30000,UPLOAD_RETRIES=4,UPLOAD_RETRY_DELAY=500;
function uploadHeader(reponse,nom){return reponse.headers&&reponse.headers.get?reponse.headers.get(nom):null}
function uploadOffset(reponse,total){
 const range=uploadHeader(reponse,'Range')||'',m=/bytes=0-(\d+)/i.exec(range);
 return m?Math.min(total,Number(m[1])+1):0;
}
async function fetchUpload(url,opt={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),UPLOAD_TIMEOUT);
 try{return await fetch(url,Object.assign({},opt,{signal:controller.signal}))}
 finally{clearTimeout(timer)}
}
async function uploadPause(ms){await new Promise(resolve=>setTimeout(resolve,ms))}
function uploadRetryable(message){const e=new Error(message);e.retryable=true;return e}
function uploadFatal(message){const e=new Error(message);e.fatal=true;return e}
async function uploadVide(nom,mime,contenu,idD,proprietes){
 const frontier='baw-studio-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 const meta=JSON.stringify({name:nom,parents:[idD],appProperties:proprietes||undefined});
 const body=new Blob(['--'+frontier+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+meta+'\r\n--'+frontier+'\r\nContent-Type: '+mime+'\r\n\r\n',contenu,'\r\n--'+frontier+'--'],{type:'multipart/related; boundary='+frontier});
 const r=await fetchUpload('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',{method:'POST',headers:{Authorization:'Bearer '+gTok,'Content-Type':'multipart/related; boundary='+frontier},body});
 if(!r.ok)throw new Error('Envoi '+r.status);
 return r.json();
}
async function uploadFichier(nom,mime,contenu,idD,proprietes,onProgress){
 const total=Number(contenu.size||0),progress=onProgress||(()=>{});
 if(total===0){
  const recu=await uploadVide(nom,mime,contenu,idD,proprietes);
  progress({charge:0,total:0,ratio:1});
  return recu;
 }
 const meta=await fetchUpload('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name',{method:'POST',headers:{Authorization:'Bearer '+gTok,'Content-Type':'application/json','X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(total)},body:JSON.stringify({name:nom,parents:[idD],appProperties:proprietes||undefined})});
 if(!meta.ok)throw new Error('Session Drive '+meta.status);
 const loc=uploadHeader(meta,'Location');
 if(!loc)throw new Error('Session Drive introuvable');
 let offset=0,essais=0,reprise=false;
 while(true){
  try{
   if(reprise||offset>=total){
    const statut=await fetchUpload(loc,{method:'PUT',headers:{Authorization:'Bearer '+gTok,'Content-Range':'bytes */'+total},body:null});
    if(statut.ok)return statut.json();
    if(statut.status!==308)throw uploadFatal('Reprise Drive '+statut.status);
    const position=uploadOffset(statut,total);
    if(position!==offset){offset=position;essais=0;progress({charge:offset,total,ratio:offset/total})}
    reprise=false;
    if(offset>=total)throw uploadRetryable('Finalisation Drive incomplète');
   }
   const fin=Math.min(offset+UPLOAD_CHUNK,total)-1,chunk=contenu.slice(offset,fin+1);
   const r=await fetchUpload(loc,{method:'PUT',headers:{Authorization:'Bearer '+gTok,'Content-Type':mime,'Content-Range':'bytes '+offset+'-'+fin+'/'+total},body:chunk});
   if(r.ok){progress({charge:total,total,ratio:1});return r.json()}
   if(r.status===308){
    const position=uploadOffset(r,total);
    if(position!==offset){offset=position;essais=0;progress({charge:offset,total,ratio:offset/total});continue}
    throw uploadRetryable('Chunk Drive non confirmé');
   }
   if([429,500,502,503,504].includes(r.status))throw uploadRetryable('Envoi Drive '+r.status);
   throw uploadFatal('Envoi '+r.status);
  }catch(err){
   if(err.fatal)throw err;
   essais++;
   if(essais>UPLOAD_RETRIES)throw new Error('Envoi Drive impossible après '+UPLOAD_RETRIES+' reprises : '+(err.message||err));
   await uploadPause(UPLOAD_RETRY_DELAY*Math.pow(2,essais-1));
   reprise=true;
  }
 }
}

async function listerInbox(idD){
 idD=idD||await idDossier();
 const q=String.fromCharCode(39)+idD+String.fromCharCode(39)+' in parents and trashed=false';
 const base='https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&fields=nextPageToken,files(id,name,modifiedTime,thumbnailLink,appProperties,mimeType,size,md5Checksum)&pageSize=200';
 const fichiers=[];
 let token='';
 do{
  const r=await reqG(base+(token?'&pageToken='+encodeURIComponent(token):''));
  fichiers.push(...(r.files||[]));
  token=r.nextPageToken||'';
 }while(token);
 return fichiers;
}
async function sha256Contenu(contenu){
 const tampon=await contenu.arrayBuffer();
 const empreinte=await crypto.subtle.digest('SHA-256',tampon);
 return [...new Uint8Array(empreinte)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function correspondContenu(x,empreinte){
 const props=x.appProperties||{};
 if(props.sha)return props.sha===empreinte;
 if(!x.id)return false;
 const r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(x.id)+'?alt=media',{headers:{Authorization:'Bearer '+gTok}});
 if(!r.ok)throw new Error('Lecture de '+(x.name||x.id)+' : Drive '+r.status);
 return await sha256Contenu(await r.blob())===empreinte;
}
function nomVersionFiche(base,existants,date=new Date()){
 const noms=new Set(existants.map(x=>x.name));
 if(!noms.has(base))return base;
 const radical=base.slice(0,-3),p=n=>String(n).padStart(2,'0');
 const stamp=''+date.getFullYear()+p(date.getMonth()+1)+p(date.getDate())+'-'+p(date.getHours())+p(date.getMinutes())+p(date.getSeconds());
 let candidate=radical+'-'+stamp+'.md',compteur=2;
 while(noms.has(candidate)){candidate=radical+'-'+stamp+'-'+compteur+'.md';compteur++}
 return candidate;
}
async function preparerMedia(lot,existants){
 const plans=[];
 for(let i=0;i<lot.length;i++){
  const f=lot[i].f,empreinte=await sha256Contenu(f);
  let dup=existants.find(x=>x.appProperties&&x.appProperties.sha===empreinte);
  if(!dup){
   const candidats=existants.filter(x=>!(x.appProperties&&x.appProperties.sha)&&x.appProperties&&x.appProperties.o===f.name&&x.appProperties.s===String(f.size));
   for(const x of candidats){
    if(await correspondContenu(x,empreinte)){dup=x;break}
   }
  }
  plans.push({i,empreinte,dup});
 }
 return plans;
}
async function preparerFiche(fiche,existants){
 if(!fiche)return null;
 const blob=new Blob([fiche],{type:'text/markdown'}),empreinte=await sha256Contenu(blob);
 if(existants.some(x=>x.appProperties&&x.appProperties.sha===empreinte))return {ignore:true};
 const base=ficheNomBase||'fiche-'+slug(document.getElementById('p-titre').value||'sans-titre')+'.md',radical=base.slice(0,-3);
 const candidats=existants.filter(x=>!(x.appProperties&&x.appProperties.sha)&&(x.name===base||x.name.startsWith(radical+'-')));
 for(const x of candidats){
  if(await correspondContenu(x,empreinte))return {ignore:true};
 }
 return {ignore:false,blob,empreinte,nom:nomVersionFiche(base,existants),proprietes:{o:'fiche',s:String(blob.size),sha:empreinte}};
}
function libererRapportUrls(){rapportUrls.forEach(url=>URL.revokeObjectURL(url));rapportUrls=[]}
async function envoyerDrive(){
 const e=document.getElementById('drive-etat'),btn=document.getElementById('btn-drive');
 if(envoiEnCours){e.textContent='Envoi déjà en cours.';return}
 if(!gTok){e.textContent='Connectez d’abord le Drive (onglet Réglages).';return}
 if(!lot.length&&!fiche){e.textContent='Générez d’abord la fiche ou choisissez des médias.';return}
 if(fiche&&ficheRevision!==lotRevision){e.textContent='Le lot a été modifié : régénérez la fiche avant l’envoi.';return}
 envoiEnCours=true;
 if(btn)btn.disabled=true;
 const progress=document.getElementById('drive-progress');
 if(progress){progress.hidden=false;progress.value=0}
 const progression=nom=>({charge,total})=>{
  if(progress)progress.value=total?Math.round(charge/total*100):100;
  e.textContent='Envoi de '+nom+' : '+(total?Math.round(charge/total*100):100)+' %';
 };
 e.textContent='Envoi en cours…';
 try{
  const idD=await idDossier();
  let existants;
  try{existants=await listerInbox(idD)}catch(err){e.textContent='INBOX illisible — aucun envoi effectué : '+(err.message||err);return}
  let plans,planFiche;
  try{
   plans=await preparerMedia(lot,existants);
   planFiche=await preparerFiche(fiche,existants);
  }catch(err){e.textContent='Préparation impossible — aucun envoi effectué : '+(err.message||err);return}
  let attendus=0,reussis=0,ignores=0;
  const echecs=[];
  for(const plan of plans){
   const i=plan.i,f=lot[i].f;
   if(plan.dup){ignores++;lot[i].stat='ignoré';continue}
   attendus++;
   const nom=nomMediaCourant(i),proprietes={o:f.name,s:String(f.size),sha:plan.empreinte};
   try{
    const recu=await uploadFichier(nom,f.type||'application/octet-stream',f,idD,proprietes,progression(nom));
    reussis++;
    lot[i].stat='envoyé';
    existants.push({id:recu&&recu.id,name:nom,appProperties:proprietes});
    e.textContent='Envoi : '+reussis+'/'+attendus+' élément(s) traité(s)…';
   }catch(err){lot[i].stat='échec';echecs.push(nom+' : '+(err.message||err))}
  }
  if(planFiche&&planFiche.ignore){ignores++}
  if(planFiche&&!planFiche.ignore){
   attendus++;
   try{
    const recu=await uploadFichier(planFiche.nom,'text/markdown',planFiche.blob,idD,planFiche.proprietes,progression(planFiche.nom));
    reussis++;
    existants.push({id:recu&&recu.id,name:planFiche.nom,appProperties:planFiche.proprietes});
   }catch(err){echecs.push(planFiche.nom+' : '+(err.message||err))}
  }
  const succes=echecs.length===0&&reussis===attendus;
  let message;
  if(succes){
   message=attendus===0?'Aucun nouvel envoi : '+ignores+' élément(s) déjà présent(s). Vérifiez les fichiers dans l’INBOX.':'Envoi terminé : '+reussis+'/'+attendus+' élément(s) envoyé(s)'+(ignores?', '+ignores+' déjà présent(s) ignoré(s)':'')+'. Vérifiez les fichiers dans l’INBOX.';
  }else{
   message='Envoi incomplet : '+reussis+'/'+attendus+' réussi(s), '+ignores+' ignoré(s). Échecs : '+echecs.join(' ; ');
  }
  e.textContent=message;
  const link=document.createElement('a');
  link.href='https://drive.google.com/drive/folders/'+encodeURIComponent(idD);
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.textContent='Ouvrir l INBOX';
  e.appendChild(document.createTextNode(' '));
  e.appendChild(link);
  let rp=document.getElementById('lot-rapport');
  if(!rp){rp=document.createElement('div');rp.id='lot-rapport';e.parentNode.appendChild(rp)}
  rp.textContent='';libererRapportUrls();
  for(let i=0;i<lot.length;i++){
   const stat=lot[i].stat;
   if(!stat)continue;
   const coul=stat==='envoyé'?'#2a9d8f':(stat==='ignoré'?'#7fb4d6':'#e76f51'),estVid=(lot[i].f.type||'').indexOf('video')===0;
   const w=document.createElement('div');
   w.style.cssText='display:inline-block;margin:4px;text-align:center;vertical-align:top';
   if(estVid){
    const v=document.createElement('div');
    v.style.cssText='width:120px;height:80px;background:#262633;border-radius:8px;line-height:80px;font-size:2rem';
    v.textContent='🎥';
    w.appendChild(v);
   }else{
    const image=document.createElement('img');
    const url=URL.createObjectURL(lot[i].f);rapportUrls.push(url);image.src=url;
    image.alt='Média '+(i+1);
    image.style.cssText='max-width:120px;border-radius:8px;display:block';
    w.appendChild(image);
   }
   const status=document.createElement('span');
   status.style.color=coul;
   status.style.fontWeight='700';
   status.textContent=stat==='envoyé'?'✓ envoyé':(stat==='ignoré'?'⏭ déjà présent':'✗ échec');
   w.appendChild(status);
   rp.appendChild(w);
  }
 }catch(err){e.textContent=(err.message||String(err))+' — envoi interrompu. Vérifiez l’INBOX avant toute nouvelle tentative.'}
 finally{envoiEnCours=false;if(btn)btn.disabled=false;if(progress)progress.hidden=true}
}

window.addEventListener('pagehide',libererRapportUrls);
