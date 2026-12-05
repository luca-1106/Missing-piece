import {materialLooksFor,unknownMaterialLook} from './material-looks.js';
import {blank,catalog,categories,collections,colors,materials,occasions,sample,seasons,styles} from './catalog.js';
import {garmentReadiness} from './engine.js';
import {exactOffers} from './shop.js';
import {garmentGroups,groupsFor,typesFor,fitsFor,fabricChoices,colorChoices,garmentFromChoices,garmentColorLabel,
  newGarmentGroup,newGarmentType,customLabel,findGarmentChoice,rememberGarmentChoices,garmentChoicesForItem,mergeGarmentDetails,outfitRoles,customCategoryAvailable,customModelAvailable} from './garments.js';

const storageKey = 'missing-piece.v1';
const fresh = () => ({items:[],prefs:structuredClone(blank),rejected:{}});
function readWardrobe(saved) {
  return {...saved,prefs:Object.fromEntries(Object.keys(blank).map(key=>[key,saved.prefs?.[key]??blank[key]]))};
}
const restore = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved?.own && saved?.demo ? {...saved,own:readWardrobe(saved.own),demo:readWardrobe(saved.demo)} : {own:fresh(),demo:{...fresh(),items:structuredClone(sample)},mode:'own'};
  } catch {
    return {own:fresh(),demo:{...fresh(),items:structuredClone(sample)},mode:'own'};
  }
};
let data = restore();
let localWardrobe = data.own;
const account = {state:'loading', tag:null, saving:false, pending:null, conflict:false, hasRemote:false};
const accountMessage = document.querySelector('#account-message');
let page = '';
let trends = [];
let offersRequest;
let aiAvailable=null;
let setupAllowed=false;
let advising=null;
let adviceError='';
const photoJobs=new Map();
let photosInProgress=0;
const aiPhotos=new Map();
let previousTrigger = null;
let undoRejected = null;
let garmentDraft = null;
let materialPhotoRequest = null;
let garmentFollowUp = null;
const state = () => data[data.mode];
let googleAccount=null;
const root = document.querySelector('#view');
const guide = document.querySelector('#guide');
const dialog = document.querySelector('#modal');
const notice = document.querySelector('#notice');
const area = document.querySelector('#workspace');
const paths = {
  top:'M9 10 16 6h8l7 4 5 9-6 3-3-4v16H13V18l-3 4-6-3 5-9Zm7-4c0 5 8 5 8 0',
  bottom:'M12 7h16l3 27h-8l-3-16-3 16H9l3-27Zm0 5h16M20 12v6',
  dress:'M15 5h3l2 5 2-5h3l-1 10 8 19H8l8-19-1-10Zm1 10h8',
  shoes:'M6 22c5-1 7-5 9-10l5 4c3 2 6 6 10 7l4 1 1 6H5l1-8Zm0 5h29m-19-9 4 1m-6 2 4 1',
  layer:'M12 8 17 5l3 6 3-6 5 3 6 8 2 15-6 1-3-12v14H13V20l-3 12-6-1 2-15 6-8Zm8 3v23m-6-9h3m6 0h3',
  accessory:'M8 11h20l5 8-5 7H8l-4-7 4-8Zm2 5h14m-14 5h10m8-5h2m-5 5h5'
};
const reasons = ['Te netjes','Niet netjes genoeg','Te strak','Te ruim','Kleur spreekt me niet aan','Materiaal spreekt me niet aan','Ik heb al iets vergelijkbaars','Om een andere reden'];
const escape = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const list = values => new Intl.ListFormat('nl').format(values);
const icon = category => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${paths[category]}"/></svg>`;
const eur = amount => new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(amount);
const optionHTML = (choices,current) => Object.entries(choices).map(([v,l])=>`<option value="${escape(v)}"${String(current)===v?' selected':''}>${escape(l)}</option>`).join('');
const chips = (name,values,selected)=>values.map(v=>`<label class="chip"><input type="checkbox" name="${name}" value="${escape(v)}"${selected.includes(v)?' checked':''}><span>${escape(v)}</span></label>`).join('');
const button = (label, action, className='secondary', extra='') => `<button type="button" class="button ${className}" data-action="${action}" ${extra}>${label}</button>`;
const notify = (message, action) => {
  notice.innerHTML = `<span>${escape(message)}</span>${action?'<button type="button" data-action="undo">Ongedaan maken</button>':''}<button type="button" data-action="dismiss" aria-label="Melding sluiten">×</button>`;
  notice.hidden = false;
};
function writeBrowser() {
  try {
    localStorage.setItem(storageKey,JSON.stringify({...data,own:localWardrobe}));
    return true;
  } catch {
    notify('Opslaan in deze browser lukt niet.');
    return false;
  }
}
function accountStatus() {
  if(account.state==='loading') return 'Je accountgegevens worden geladen…';
  if(account.state==='local') return 'Je werkt in deze browser. Log in om je gegevens op meerdere apparaten te bewaren.';
  if(account.state==='unavailable') return 'Je accountgegevens zijn tijdelijk niet bereikbaar.';
  if(account.conflict) return 'Je garderobe is op een ander apparaat gewijzigd. Jouw nieuwe wijzigingen zijn nog niet opgeslagen.';
  if(account.saving) return 'Wijzigingen worden opgeslagen…';
  if(account.pending) return account.saveError||'Opslaan bij je account is nog niet gelukt.';
  return account.hasRemote ? 'Je garderobe is opgeslagen bij je account.' : 'Nieuwe wijzigingen worden opgeslagen bij je account.';
}
function drawAccount() {
  const active = account.state==='signed';
  const warning = account.conflict || account.state==='unavailable' || (active && account.pending);
  document.querySelector('#account-control').textContent=active?'Mijn account':'Inloggen';
  accountMessage.hidden=!warning;
  accountMessage.className=warning?'callout account-message':'';
  accountMessage.innerHTML=warning?escape(accountStatus())+(account.saving?'':' '+button(
    account.conflict?'Bekijk herstelopties':'Probeer opnieuw',
    account.conflict?'account':account.state==='unavailable'?'reload-account':'retry-account','text-button')):'';
  const text = document.querySelector('#account-status');
  if(text) text.textContent=accountStatus();
}
async function loadAccount() {
  account.state='loading';
  drawAccount();
  try {
    const [response,auth]=await Promise.all([
      fetch('./api/wardrobe',{cache:'no-store',credentials:'same-origin'}),
      fetch('./api/auth/config',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)
    ]);
    googleAccount=auth?.provider==='google'?auth:null;
    if([401,404,501].includes(response.status)){
      account.state='local';
    }else{
      if(!response.ok)throw Error('load');
      const snapshot=await response.json();
      const tag=response.headers.get('etag');
      if(!tag)throw Error('revision');
      account.tag=tag;
      account.hasRemote=Boolean(snapshot);
      account.state='signed';
      data.own=snapshot?readWardrobe(snapshot):fresh();
      account.conflict=false;
      account.pending=null;
    }
  }catch{
    account.state='unavailable';
  }
  render();
  if (new URLSearchParams(location.search).get('login')==='failed') {
    notify('Inloggen met Google is niet gelukt. Probeer het opnieuw.');
    history.replaceState(null,'',location.pathname+location.hash);
  }
  void checkAi();
}
async function flushAccount() {
  if(account.state!=='signed'||account.saving||account.conflict||!account.pending)return;
  account.saving=true;
  account.saveError='';
  drawAccount();
  try {
    while(account.pending){
      const writing=account.pending;
      const message=account.pendingMessage;
      const response=await fetch('./api/wardrobe',{method:'PUT',credentials:'same-origin',
        headers:{'content-type':'application/json','if-match':account.tag},body:writing});
      if(response.status===409){account.conflict=true;break;}
      if(response.status===413){
        account.saveError='Deze garderobe is te groot om in één keer op te slaan. Download je wijzigingen om ze te bewaren.';
        break;
      }
      if(!response.ok)throw Error('save');
      const tag=response.headers.get('etag');
      if(!tag)throw Error('revision');
      account.tag=tag;
      account.hasRemote=true;
      if(account.pending===writing){
        account.pending=null;
        account.pendingMessage='';
        if(message)notify(message);
      }
    }
  }catch{
    // Keep the latest snapshot available for a retry.
  }finally{
    account.saving=false;
    drawAccount();
  }
}
function save(message) {
  if(data.mode==='own'&&account.state==='signed'){
    account.pending=JSON.stringify(data.own);
    if(message)account.pendingMessage=message;
    void flushAccount();
    return true;
  }
  if(data.mode==='own'&&account.state==='local')localWardrobe=data.own;
  const saved=writeBrowser();
  if(saved&&message)notify(message);
  return saved;
}
function accountDialog() {
  const active=account.state==='signed';
  const pending=Boolean(account.pending);
  const localExists=localWardrobe.items.length||Object.keys(localWardrobe.rejected).length
    ||JSON.stringify({...blank,...localWardrobe.prefs})!==JSON.stringify(blank);
  const returnPath=encodeURIComponent(location.pathname+location.hash);
  showDialog(active?'Mijn account':'Inloggen',`<div class="dialog-body"><p id="account-status">${escape(accountStatus())}</p>
    ${active?`<p>Open Missing Piece op een ander apparaat en meld je aan met hetzelfde account om je garderobe en voorkeuren terug te zien.</p>
    <div class="actions">
    ${!account.hasRemote&&localExists&&!pending?button('Importeer garderobe uit deze browser','import-local','primary'):''}
    ${account.conflict?`${button('Laad opgeslagen versie','confirm-reload','secondary')}${button('Download mijn wijzigingen','download-local','text-button')}`:''}
    ${pending&&!account.conflict&&!account.saving?`${button('Opslaan opnieuw proberen','retry-account','secondary')}${button('Download mijn wijzigingen','download-local','text-button')}`:''}
    ${setupAllowed?button('OpenAI instellen','ai-setup','secondary'):''}
    ${!pending?(googleAccount?`<form id="vercel-logout" method="post" action="/api/auth/logout"><input type="hidden" name="return_to" value="${escape(location.pathname+location.hash)}"><button class="button secondary" type="submit">Uitloggen</button></form>`:
    `<a class="button secondary" href="/signout-with-chatgpt?return_to=${returnPath}" target="_top">Uitloggen</a>`):''}</div>`
    :account.state==='loading'?'':googleAccount?(googleAccount.available?
    `<a class="button primary" href="/api/auth/start?return_to=${returnPath}">Doorgaan met Google</a>`:
    '<p>Google-inloggen is nog niet ingesteld voor deze deployment.</p>'):
    `<p>Gebruik ‘Doorgaan met Google’ op het inlogscherm als je ChatGPT-account aan Google is gekoppeld.</p>
    <a class="button primary" href="/signin-with-chatgpt?return_to=${returnPath}" target="_top">Naar het inlogscherm</a>`}
  </div>`);
}
function downloadPending() {
  if(!account.pending)return;
  const url=URL.createObjectURL(new Blob([account.pending],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='missing-piece-wijzigingen.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function currentView() {
  return ['advies','voorkeuren'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'garderobe';
}
function navigate(view) {
  const hash = '#'+view;
  if (location.hash !== hash) history.pushState(null,'',hash);
  render();
  area.scrollIntoView({block:'start'});
  root.querySelector('h2')?.focus({preventScroll:true});
}
function itemVisual(item) {
  const photo = /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(item.photo??'');
  return `<span class="item-visual" style="--swatch:${colors[item.color]??colors.grijs}">${photo?`<img src="${escape(item.photo)}" alt="">`:icon(item.cat)}</span>`;
}
const demoBar = () => data.mode==='demo' ? `<div class="callout">Je bekijkt een voorbeeldgarderobe. <button class="clear" data-action="own">Naar mijn garderobe</button></div>` : '';
function wardrobe() {
  const {items} = state();
  const followUp=garmentFollowUp===state();
  const missing = garmentReadiness(items);
  const labels=new Map([...garmentGroups,...groupsFor(wardrobeCollection(),state().customGarments)].map(({id,label})=>[id,label]));
  return `<section class="panel">${demoBar()}<div class="panel-heading"><h2 tabindex="-1">${data.mode==='demo'?'Voorbeeldgarderobe':'Jouw garderobe'}</h2>
  ${items.length&&!followUp?button('Kleding toevoegen','add','secondary'):''}</div>
  ${followUp?`<div class="garment-follow-up actions">${button('Nog een kledingstuk toevoegen','add','primary')}
    ${button('Naar mijn garderobe','garment-finish','secondary')}</div>`:''}
  ${wardrobeCollection()?button('Garderobe: '+collections[wardrobeCollection()],'garment-profile','text-button'):''}
  <p class="panel-intro">${items.length?`${items.length} ${items.length===1?'kledingstuk':'kledingstukken'} · Tik of klik op een item om het aan te passen.`:'Voeg kleding toe die je al hebt. Begin met een volledige outfit zodat je meteen advies kunt krijgen.'}</p>
  ${!items.length?`<div class="empty"><h3>Wat draag je graag?</h3><p>Begin met een bovenstuk, een broek of rok en schoenen. Een jurk, jumpsuit of set met schoenen kan ook.</p><div class="actions">${button('Kleding toevoegen','add','primary')}${button('Probeer een voorbeeld','demo','text-button')}</div></div>`:
    `<div class="item-grid">${items.map(item=>`<button class="item-card" data-action="edit" data-id="${escape(item.id)}" aria-label="Bewerk ${escape(item.name)}">${itemVisual(item)}<span class="item-meta"><strong>${escape(item.name)}</strong><small>${escape(labels.get(item.groupId)??categories[item.cat])} · ${escape(garmentColorLabel(item.shade??item.color,item.multicolor))}</small></span></button>`).join('')}</div>
    <div class="footer-actions">${missing.length?`<p class="tip">Voeg nog ${list(missing)} toe om een volledige outfit te maken.</p>`:button('Kies seizoen en stijl','prefs','primary')}</div>`}
  </section>`;
}
function collectionForAdvice(wardrobe){
  if(wardrobe.collectionOverride===true)return wardrobe.prefs.collection??'all';
  if(wardrobe.collectionOverride===undefined&&['men','women'].includes(wardrobe.prefs.collection))return wardrobe.prefs.collection;
  const previous=wardrobe.prefs.collection;
  return wardrobe.wardrobeCollection??previous??'all';
}
const advicePreferences=wardrobe=>({...wardrobe.prefs,collection:collectionForAdvice(wardrobe)});
function preferences() {
  const p = advicePreferences(state());
  return `<section class="panel">${demoBar()}<div class="panel-heading"><h2 tabindex="-1">Waar zoek je iets voor?</h2></div>
  <p class="panel-intro">Je keuzes bepalen welke outfits meetellen in je top 10.</p>
  <form id="preferences" class="prefs-form">
    <fieldset><legend>In welke collectie wil je zoeken?</legend>${wardrobeCollection()?'<p class="tip">Standaard gebruiken we je garderobekeuze. Je kunt hier iets anders kiezen voor je advies.</p>':''}<div class="choices">${Object.entries(collections).map(([v,label])=>`<label class="chip"><input type="radio" name="collection" value="${v}"${(p.collection??'all')===v?' checked':''}><span>${label}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Voor welk seizoen zoek je iets?</legend><div class="choices">${chips('seasons',[...seasons,'Hele jaar'],p.seasons)}</div></fieldset>
    <fieldset><legend>Waar wil je het dragen?</legend><div class="choices">${chips('occasions',Object.keys(occasions),p.occasions)}</div></fieldset>
    <fieldset><legend>Welke stijlen passen bij je? <small>Optioneel</small></legend><div class="choices">${chips('styles',styles,p.styles)}</div></fieldset>
    <details class="prefs-extra"${p.budget||p.exclusions.length?' open':''}>
      <summary>Budget en materialen</summary>
      <div class="fields">
        <label>Maximumbudget per item (€)<input type="number" inputmode="numeric" name="budget" min="0" max="100000" step="1" value="${escape(p.budget)}" placeholder="Geen maximum"></label>
      </div>
      <fieldset><legend>Materialen overslaan</legend><div class="choices">${chips('exclusions',materials,p.exclusions)}</div></fieldset>
    </details>
    <div class="actions"><button class="button primary" type="submit">Bekijk mijn aanbevelingen</button>${button('Terug naar garderobe','wardrobe','text-button')}</div>
    <p class="form-error" id="prefs-error" role="alert" hidden></p>
  </form></section>`;
}
const amount = (n,one,multiple)=>`${n} ${n===1?one:multiple}`;
async function checkAi() {
  if(account.state!=='signed'){
    aiAvailable=false;
    if(page==='advies')render();
    return;
  }
  try{
    const response=await fetch('./api/ai/status',{cache:'no-store'});
    if(!response.ok)throw Error('ai-status');
    const config=await response.json();
    aiAvailable=config.configured===true;
    setupAllowed=config.setup===true;
  }catch{aiAvailable=false;}
  if(page==='advies')render();
  if(setupAllowed&&(location.hash==='#ai-setup'||new URLSearchParams(location.search).get('setup')==='ai'))aiSetupDialog();
}
function aiSetupDialog() {
  if(!setupAllowed)return;
  showDialog('OpenAI instellen',`<form id="ai-setup" class="modal-form">
    <p>Voer je eenmalige installatiecode en je OpenAI API-sleutel in. De sleutel wordt versleuteld opgeslagen en na deze stap nooit weergegeven.</p>
    <div class="fields">
    <label>Installatiecode<input name="code" type="password" required autocomplete="off" maxlength="100"></label>
    <label>OpenAI API-sleutel<input name="key" type="password" required autocomplete="off" spellcheck="false" maxlength="400"></label></div>
    <p id="setup-error" class="form-error" hidden role="alert"></p>
    <button class="button primary" type="submit">Verbind OpenAI</button>
  </form>`);
}
const currentFingerprint=wardrobe=>JSON.stringify([wardrobe.items.map(({photo,...item})=>item),advicePreferences(wardrobe)]);
const lookupItem=id=>state().advice?.items.find(i=>i.id===id)??catalog.find(i=>i.id===id);
const aiErrorCopy={
  'provider-key':'OpenAI accepteert de ingestelde sleutel niet.',
  'provider-access':'De OpenAI-sleutel heeft geen toegang tot het gekozen model.',
  'provider-limit':'Het OpenAI-budget of de aanvraaglimiet is bereikt.',
  'ai-unconfigured':'De OpenAI-koppeling moet nog worden ingesteld.'
};
async function requestAdvice() {
  if(advising||!aiAvailable)return;
  const wardrobe=state();
  if(garmentReadiness(wardrobe.items).length)return;
  const tag=currentFingerprint(wardrobe);
  const rejectedTag=JSON.stringify(wardrobe.rejected);
  const mode=data.mode;
  advising=wardrobe;
  adviceError='';
  if(page==='advies')render();
  try{
    const response=await fetch('./api/advice',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({items:wardrobe.items.map(({photo,...i})=>i),prefs:advicePreferences(wardrobe),rejected:Object.values(wardrobe.rejected)})});
    const result=await response.json();
    if(!response.ok)throw Error(aiErrorCopy[result.error]??'Er kon geen nieuw AI-advies worden gemaakt. Je kunt het opnieuw proberen.');
    if(tag!==currentFingerprint(wardrobe)||rejectedTag!==JSON.stringify(wardrobe.rejected))return;
    wardrobe.advice={fingerprint:tag,items:result.items};
    if(data.mode===mode&&state()===wardrobe)save();
  }catch(error){
    adviceError=error.message==='Failed to fetch'?'De verbinding viel weg. Je kunt het opnieuw proberen.':error.message;
  }finally{
    advising=null;
    if(page==='advies')render();
  }
}
function photoHtml(item,className,alt='') {
  if(!item.id.startsWith('a'))return `<span class="photo-frame ${className}" aria-hidden="true">${icon(item.cat)}</span>`;
  const src=aiPhotos.get(item.id);
  return `<span class="photo-frame ${className}" data-photo-id="${item.id}">${src?`<img src="${src}" alt="${escape(alt)}">`:`<span class="photo-state">${photoJobs.get(item.id)==='error'?'Foto tijdelijk onbeschikbaar':'Foto in de maak'}</span>`}</span>`;
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function fetchPhoto(id) {
  const endpoint='./api/advice-photo/'+id;
  let response=await fetch(endpoint);
  if(response.status===404)response=await fetch(endpoint,{method:'POST'});
  for(let tries=0;response.status===202;tries++){
    if(tries>=30)throw Error('photo-timeout');
    await delay(3000);
    response=await fetch(endpoint,{method:'POST'});
  }
  if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))throw Error('photo');
  return URL.createObjectURL(await response.blob());
}
function pumpPhotoQueue() {
  if(photosInProgress>=2)return;
  for(const [id,status] of photoJobs){
    if(status!=='queued')continue;
    photosInProgress++;
    photoJobs.set(id,'loading');
    void fetchPhoto(id).then(src=>{
      const previous=aiPhotos.get(id);
      if(previous)URL.revokeObjectURL(previous);
      aiPhotos.set(id,src);
      photoJobs.set(id,'done');
      document.querySelectorAll(`[data-photo-id="${id}"]`).forEach(frame=>{
        const img=document.createElement('img');
        img.src=src;img.alt='';
        frame.replaceChildren(img);
      });
    }).catch(()=>{
      photoJobs.set(id,'error');
      document.querySelectorAll(`[data-photo-id="${id}"] .photo-state`).forEach(label=>{label.textContent='Foto tijdelijk onbeschikbaar';});
    }).finally(()=>{photosInProgress--;pumpPhotoQueue();});
    if(photosInProgress>=2)break;
  }
}
function queuePhotos(items) {
  for(const {item} of items)if(item.id.startsWith('a')&&!photoJobs.has(item.id))photoJobs.set(item.id,'queued');
  pumpPhotoQueue();
}
function recordHTML(row) {
  const i = row.item;
  const counts = [row.ownNew?amount(row.ownNew,'nieuwe look','nieuwe looks'):'',row.ownImproved?amount(row.ownImproved,'verbeterde look','verbeterde looks'):''].filter(Boolean).join(' · ');
  const added = [row.addedNew?amount(row.addedNew,'nieuwe look','nieuwe looks'):'',row.addedImproved?amount(row.addedImproved,'verbeterde look','verbeterde looks'):''].filter(Boolean).join(' · ');
  return `<li class="rec"><div class="rec-top"><span class="rec-rank" aria-label="Plek ${row.rank}">${row.rank}.</span>
  <button type="button" class="rec-item" data-action="shop" data-id="${i.id}" aria-label="Bekijk foto en winkels: ${escape(i.name)}">
  ${photoHtml(i,'rec-photo')}
  <span><span class="rec-title">${escape(i.name)}</span><span class="meta">Richtprijs circa ${eur(i.price)} · ${escape(list(row.covered))}</span><span class="rec-link">Bekijk foto en winkels</span></span></button></div>
  <p class="caption"><strong>${counts}</strong> met je huidige garderobe. ${escape(row.examples[0].reason)}</p>
  ${i.detail?`<p class="meta rec-detail">${escape(i.shade)} · ${escape(i.construction)} · ${escape(i.detail)}</p>`:''}
  <div class="rec-actions"><button class="clear" data-action="feedback" data-id="${i.id}" aria-label="Past niet bij mij: ${escape(i.name)}">Past niet bij mij</button></div>
  <details><summary>Bekijk outfits en uitleg</summary>
  <ul class="looks">${row.examples.map(look=>`<li>${look.pieces.map(item=>item===i?`<strong>${escape(item.name)}</strong>`:escape(item.name)).join(' + ')}<small>${escape(look.season)} · ${escape(list(look.occasions))} · ${escape(look.reason)}</small></li>`).join('')}</ul>
  <p class="tip">${row.rank===1?'Dit item levert de hoogste gewogen winst van de beschikbare suggesties op.':`Na de hoger geplaatste suggesties voegt dit item nog ${added} toe in de gekozen periode.`}${row.effect?' Eerdere feedback over vergelijkbare items telt mee.':''}${row.trend?' Een actueel, passend trendsignaal heeft beperkt meegewogen.':''}</p>
  </details></li>`;
}
let ranking={key:null,status:'idle',result:null,worker:null};
function cancelRanking(){
  ranking.worker?.terminate();
  ranking={key:null,status:'idle',result:null,worker:null};
}
function rankWardrobe(wardrobe,candidates){
  const key=JSON.stringify([currentFingerprint(wardrobe),wardrobe.rejected,trends,candidates]);
  if(key===ranking.key)return ranking;
  cancelRanking();
  const task={key,status:'pending',result:null,worker:null};
  ranking=task;
  try{
    const worker=new Worker(new URL('./ranking-worker.js',import.meta.url),{type:'module'});
    task.worker=worker;
    function finish(result){
      if(ranking!==task)return;
      worker.terminate();
      task.worker=null;
      task.status=result.error?'error':'done';
      task.result=result;
      if(page==='advies')render();
    }
    worker.addEventListener('message',event=>finish(event.data),{once:true});
    worker.addEventListener('error',()=>finish({error:true}),{once:true});
    worker.addEventListener('messageerror',()=>finish({error:true}),{once:true});
    worker.postMessage({items:wardrobe.items.map(({photo,...item})=>item),prefs:advicePreferences(wardrobe),
      rejected:wardrobe.rejected,trends,candidates});
  }catch{
    task.worker?.terminate();
    task.status='error';
  }
  return task;
}

function results() {
  const {items,rejected} = state();
  const prefs=advicePreferences(state());
  if (garmentReadiness(items).length) return `<section class="panel">${demoBar()}<div class="panel-heading"><h2 tabindex="-1">Je aankoopadvies</h2></div><div class="empty"><h3>Voeg eerst een volledige outfit toe</h3><p>Je mist nog ${list(garmentReadiness(items))}.</p><div class="actions">${button('Naar mijn garderobe','wardrobe','primary')}${button('Probeer een voorbeeld','demo','text-button')}</div></div></section>`;
  const readyAdvice=state().advice?.fingerprint===currentFingerprint(state())?state().advice:null;
  const calculation=rankWardrobe(state(),readyAdvice?.items??[]);
  const {rows=[],baseline=0}=calculation.result??{};
  if(rows.length)queueMicrotask(()=>queuePhotos(rows));
  const scope = [
    collections[prefs.collection??'all'], list(prefs.seasons), list(prefs.occasions),
    ...(prefs.styles.length ? [list(prefs.styles)] : []),
    ...(prefs.budget !== '' ? ['Maximaal '+eur(prefs.budget)+' per item'] : []),
    ...(prefs.exclusions.length ? ['Zonder '+list(prefs.exclusions)] : [])
  ];
  return `<section class="panel">${demoBar()}<div class="results-header"><div><h2 tabindex="-1">Je aankoopadvies</h2><p>${escape(scope.join(' · '))}</p></div>${button('Voorkeuren aanpassen','prefs','secondary')}</div>
  <p class="tip">${amount(baseline,'sterke look','sterke looks')} met je huidige garderobe in deze selectie.${rows.length?` ${amount(rows.length,'aanbeveling','aanbevelingen')} met aantoonbare outfitwinst.`:''}</p>
  ${Object.keys(rejected).length?button('Afgewezen items bekijken','history','text-button'):''}
  ${aiAvailable&&readyAdvice&&!advising?button('Maak nieuw AI-advies','generate','text-button'):''}
  ${adviceError?`<p class="form-error" role="alert">${escape(adviceError)}</p>`:''}
  ${advising?`<div class="callout" role="status">De AI bekijkt je kleding, voorkeuren en feedback. Daarna worden de foto's gemaakt. Dit kan even duren.</div>`:''}
  ${rows.length?`<ol class="results-list">${rows.map(recordHTML).join('')}</ol>`:advising||(readyAdvice&&calculation.status!=='done')?'':`<div class="empty"><h3>${readyAdvice?'Geen passende toevoeging gevonden':'Jouw AI-advies'}</h3>
    <p>${readyAdvice?'Voeg meer kleding toe of pas je voorkeuren aan.':aiAvailable?'De AI stelt nieuwe kledingstukken voor die werken met jouw garderobe.':aiAvailable===null?'De AI-koppeling wordt gecontroleerd.':'De AI-koppeling moet beschikbaar zijn om nieuwe aanbevelingen te maken.'}</p>
    <div class="actions">${aiAvailable?button('Maak AI-advies','generate','primary'):setupAllowed?button('OpenAI instellen','ai-setup','primary'):''}${button('Naar mijn garderobe','wardrobe','text-button')}</div></div>`}
  </section>`;
}
function render() {
  page = currentView();
  if(page!=='garderobe')garmentFollowUp=null;
  if(page!=='advies'&&ranking.status==='pending')cancelRanking();
  document.querySelector('.hero').hidden = page!=='garderobe';
  document.querySelectorAll('nav a').forEach(a => a.dataset.view===(page==='garderobe'?'garderobe':'advies')
    ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
  const ready = !garmentReadiness(state().items).length;
  guide.innerHTML = `<h2>Zo werkt het</h2><ol>
    <li class="${page==='garderobe'?'active':''}"><button data-action="wardrobe"><span class="step-number">1</span><span><strong>Voeg kleding toe</strong><small>Begin met een volledige outfit.</small></span></button></li>
    <li class="${page==='voorkeuren'?'active':''}"><button data-action="prefs"><span class="step-number">2</span><span><strong>Kies seizoen en stijl</strong><small>Geef aan wanneer je het wilt dragen.</small></span></button></li>
    <li class="${page==='advies'?'active':''}"><button data-action="${ready?'results':'prefs'}"><span class="step-number">3</span><span><strong>Bekijk je aanbevelingen</strong><small>Ontdek de outfits achter elk advies.</small></span></button></li></ol><small class="privacy">Je garderobe, voorkeuren en feedback worden opgeslagen bij je account wanneer je bent ingelogd.</small>`;
  root.innerHTML = page==='garderobe'?wardrobe():page==='voorkeuren'?preferences():results();
  drawAccount();
}

function showDialog(title,content) {
  materialPhotoRequest?.abort();
  materialPhotoRequest=null;
  if(!dialog.open)previousTrigger = document.activeElement;
  dialog.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${escape(title)}</h2><button class="close" type="button" data-action="close" aria-label="Sluiten">×</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  materialPhotoRequest?.abort();
  materialPhotoRequest=null;
  previousTrigger?.focus();
});
function wardrobeCollection(){
  const profile=state().wardrobeCollection??state().prefs.collection;
  return ['men','women'].includes(profile)?profile:null;
}
function garmentProfile(){
  showDialog('Welke garderobe wil je opbouwen?',`<p class="panel-intro">Kies dit eerst. Daarna krijg je kledingcategorieën die bij je garderobe passen.</p>
    <div class="garment-options">${['men','women'].map(value=>button(collections[value],'set-garment-profile','secondary',`data-value="${value}"`)).join('')}</div>`);
}
function startGarment(item){
  if(garmentFollowUp){
    garmentFollowUp=null;
    render();
    root.querySelector('[data-action="add"]')?.focus();
  }
  garmentDraft=item?{...garmentChoicesForItem(item),step:'review',name:item.name,file:null,prior:item,reviewStored:true}:
    {step:'groupId',name:'',file:null,materialLook:''};
  if(item&&item.name===draftDetails()?.suggestedName)garmentDraft.name='';
  if(item||wardrobeCollection())renderGarmentStep();
  else garmentProfile();
}
const garmentSteps=['groupId','type','fabric','shade','cut','review'];
const garmentLabels={groupId:'Categorie',type:'Model',fabric:'Materiaaluitstraling',shade:'Kleur',cut:'Pasvorm'};
const draftDetails=()=>garmentFromChoices(garmentDraft,wardrobeCollection(),draftLibrary());
function draftLibrary(){
  const personal=state().customGarments??{};
  const group=garmentDraft?.customGroup;
  const groups=Array.isArray(personal.groups)?personal.groups:[];
  return group?{...personal,groups:[...groups,group]}:personal;
}
function draftGroup(){
  return groupsFor(wardrobeCollection(),draftLibrary()).find(group=>group.id===garmentDraft.groupId);
}
function draftSteps(){
  const group=draftGroup();
  return garmentDraft.type&&!fitsFor(group,garmentDraft.type).length?garmentSteps.filter(step=>step!=='cut'):garmentSteps;
}
function garmentOptions(values){
  return `<div class="garment-options">${values.map(([value,label])=>button(escape(label),'garment-choice','secondary',
    `data-value="${escape(value)}"${garmentDraft[garmentDraft.step]===value?' aria-pressed="true"':''}`)).join('')}</div>`;
}
const searchableGarmentLabel=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
function garmentPicker(values,other,label,form=''){
  return `<div class="garment-picker">
    ${values.length>=10?`<label class="field">Zoek ${label}<input type="search" data-garment-search></label>`:''}
    ${button('Anders','garment-choice','secondary',`data-value="${other}"`)}
    </div>${form}
    ${values.length?garmentOptions(values):''}
    <p class="tip" data-garment-no-results role="status" hidden>Geen resultaten. Kies Anders om je eigen keuze toe te voegen.</p>`;
}
function currentMaterialLooks(){
  const group=draftGroup();
  const kind=garmentDraft.type===newGarmentType?garmentDraft.customType:garmentDraft.type;
  return materialLooksFor(group?.id,group?.cat,kind);
}
function materialLookOptions(draft){
  const options=currentMaterialLooks().map(label=>button(escape(label),'garment-look','secondary',
    `data-value="${escape(label)}" aria-pressed="${draft.materialLook===label}"`)).join('');
  return `<div class="garment-options">${options}${button(unknownMaterialLook,'garment-look-help','secondary')}</div>
    ${draft.lookHelp?`<div class="callout garment-look-help">
      ${account.state==='signed'?`<label class="field">Maak een foto van dichtbij
        <input type="file" name="materialPhoto" accept="image/*" capture="environment"></label>
        <label class="field">Of kies een bestaande foto<input type="file" name="materialPhoto" accept="image/*"></label>
        <p>We sturen de foto naar AI voor analyse. Missing Piece slaat hem niet op bij je garderobe.</p>`:
        '<p>Log in om de materiaaluitstraling met een foto te laten herkennen. Je kunt ook doorgaan zonder foto.</p>'}
      <p data-look-status role="status" hidden></p>
      <div class="actions">
        <button type="button" class="button primary" data-action="garment-look" data-look-suggestion hidden></button>
        ${button('Ga verder zonder herkenning','garment-look','text-button',`data-value="${unknownMaterialLook}"`)}
      </div>
    </div>`:''}
    <details class="garment-material-label"><summary>Materiaal op het label toevoegen (optioneel)</summary>
      <label class="field">Materiaal op het label<select name="labelFabric"><option value="">Niet opgegeven</option>
      ${optionHTML(Object.fromEntries(fabricChoices.filter(([label])=>label!==unknownMaterialLook).map(([label])=>[label,label])),draft.fabric)}</select></label>
    </details>`;
}
function renderGarmentStep(){
  const draft=garmentDraft;
  const collection=wardrobeCollection();
  if(!draft||(!collection&&!draft.reviewStored))return;
  const group=draftGroup();
  const steps=draftSteps();
  const number=steps.indexOf(draft.step)+1;
  let title,body;
  switch(draft.step){
    case 'groupId': {
      title='Wat voor kledingstuk voeg je toe?';
      const form=draft.groupId===newGarmentGroup?`<form id="garment-custom-group" class="modal-form">
        <label class="field">Naam van de categorie<input name="categoryName" maxlength="40" required value="${escape(draft.customGroup?.label)}" placeholder="Bijv. Traditionele kleding"></label>
        <label class="field">Hoe draag je dit kledingstuk?<select name="outfitCategory" required><option value="">Maak een keuze</option>${optionHTML(outfitRoles,draft.customGroup?.cat)}</select></label>
        <button class="button primary" type="submit">Verder</button></form>`:'';
      body=garmentPicker(groupsFor(collection,state().customGarments).map(({id,label})=>[id,label]),newGarmentGroup,'een categorie',form);
      break;
    }
    case 'type': {
      title='Welk model is het?';
      const form=draft.type===newGarmentType?`<form id="garment-custom" class="modal-form">
        <label class="field">Naam van het model<input name="customType" maxlength="40" required value="${escape(draft.customType)}" placeholder="Bijv. kimono"></label>
        <button class="button primary" type="submit">Verder</button></form>`:'';
      const values=typesFor(group,collection,draftLibrary()).filter(([label])=>label!==newGarmentType).map(([label])=>[label,label]);
      body=values.length?garmentPicker(values,newGarmentType,'een model',form):form;
      break;
    }
    case 'fabric':
      title='Hoe oogt het materiaal?';
      body=materialLookOptions(draft);
      break;
    case 'shade':
      title=draft.multicolor?'Welke kleur valt het meest op?':'Welke kleur heeft het?';
      body=draft.multicolor?`<p class="panel-intro">We gebruiken de hoofdkleur om outfits te combineren.</p>
        ${button('Eén kleur kiezen','garment-single-color','text-button')}`:
        button('Meerkleurig','garment-multicolor','secondary');
      body+=garmentOptions(colorChoices.map(([label])=>[label,label]));
      break;
    case 'cut':
      title='Hoe ziet de pasvorm eruit?';
      body=garmentOptions([...fitsFor(group,draft.type).map(([label])=>[label,label]),['','Pasvorm overslaan']]);
      break;
    case 'review':{
      const details=draftDetails();
      const item=draft.reviewStored?draft.prior:details;
      if(!item){draft.step='type';renderGarmentStep();return;}
      const groupLabel=group?.label??garmentGroups.find(entry=>entry.id===item.groupId)?.label??categories[item.cat];
      title=draft.prior?'Kledingstuk bewerken':'Controleer je kledingstuk';
      const values={groupId:groupLabel,type:item.kind,fabric:item.materialLook??(item.fabric||item.material),shade:garmentColorLabel(item.shade??item.color,item.multicolor),cut:item.cut||'Overgeslagen'};
      const fields=Object.entries(garmentLabels).filter(([step])=>step!=='cut'||fitsFor(group,draft.type).length);
      body=`<dl class="garment-summary">${fields.map(([step,label])=>`<div><dt>${label}</dt><dd>${escape(values[step]||'Nog niet gekozen')}</dd>
        ${details?button('Wijzig '+label.toLowerCase(),'garment-edit-detail','text-button',`data-value="${step}"`):''}</div>`).join('')}</dl>
        ${item.materialLook&&item.fabric?`<p class="tip">Materiaal op het label · ${escape(item.fabric)}</p>`:''}
        ${details?'':button('Kenmerken aanvullen','garment-edit-detail','secondary','data-value="groupId"')}
        <form id="garment-review" class="modal-form">
        <label class="field">Naam van het kledingstuk<input name="name" required maxlength="80" value="${escape(draft.name||details?.suggestedName||draft.prior?.name)}"></label>
        ${draft.prior?'':'<p class="tip">Deze naam is gebaseerd op je keuzes. Pas hem aan als je wilt.</p>'}
        <label class="field">Foto (optioneel)<input type="file" name="photo" accept="image/*"></label>
        <div id="garment-photo-controls">${garmentPhotoControls(draft)}</div>
        <div class="actions"><button class="button primary" type="submit">${draft.prior?'Wijzigingen opslaan':'Voeg toe aan mijn garderobe'}</button>
        ${draft.prior?button('Verwijder dit item','remove','text-button',`data-id="${escape(draft.prior.id)}"`):''}</div>
        <p role="alert" class="form-error" id="item-error" hidden></p>
        </form>`;
      break;
    }
  }
  showDialog(title,`${draft.reviewStored||draft.adjustment?'':`<p class="garment-progress">Stap ${number} van ${steps.length}</p>`}${body}
    ${draft.adjustment?button('Annuleer wijziging','garment-cancel-detail','text-button'):number>1&&!draft.reviewStored?button('Vorige stap','garment-back','text-button'):''}`);
  const heading=dialog.querySelector('#dialog-title');
  heading.tabIndex=-1;
  heading.focus();
}
function garmentPhotoControls(draft){
  if(draft.file||(!draft.removePhoto&&draft.prior?.photo)){
    return `<p class="tip">${escape(draft.file?.name??'Huidige foto')}</p>${button('Foto verwijderen','garment-remove-photo','text-button')}`;
  }
  return draft.removePhoto&&draft.prior?.photo?button('Huidige foto behouden','garment-restore-photo','text-button'):'';
}
function advanceGarment(){
  const draft=garmentDraft;
  if(draft.adjustment&&draftDetails()){
    draft.adjustment=null;
    draft.step='review';
  }else{
    const steps=draftSteps();
    draft.step=steps[steps.indexOf(draft.step)+1];
  }
  renderGarmentStep();
}
function chooseGarment(value){
  const draft=garmentDraft;
  if(!draft)return;
  if(draft.step==='groupId'&&draft.groupId!==value){
    draft.type='';draft.customType='';draft.cut='';draft.materialLook='';draft.fabric='';draft.lookHelp=false;
  }
  draft[draft.step]=value;
  if(draft.step==='groupId'&&value===newGarmentGroup){
    renderGarmentStep();
    dialog.querySelector('[name="categoryName"]').focus();
    return;
  }
  if(draft.step==='type'){
    const group=draftGroup();
    if(!fitsFor(group,value).some(([label])=>label===draft.cut))draft.cut='';
    if(draft.materialLook&&draft.materialLook!==unknownMaterialLook&&!currentMaterialLooks().includes(draft.materialLook)){
      draft.materialLook='';draft.fabric='';
    }
  }
  if(draft.step==='type'&&value===newGarmentType){
    renderGarmentStep();
    dialog.querySelector('[name="customType"]').focus();
    return;
  }
  advanceGarment();
}
async function saveGarment(form,fields){
  const draft=garmentDraft;
  const wardrobe=state();
  const details=draft&&!draft.reviewStored?garmentFromChoices(draft,wardrobeCollection(),draftLibrary()):null;
  const item=draft&&mergeGarmentDetails(draft.prior,details);
  const name=String(fields.get('name')??'').trim();
  const error=form.querySelector('#item-error');
  if(!name||!item||(!draft.reviewStored&&!details)){error.textContent='Controleer de naam en de gekozen kenmerken.';error.hidden=false;return;}
  const submit=form.querySelector('[type=submit]');
  submit.disabled=true;
  error.hidden=true;
  const {file,removePhoto}=draft;
  try{
    const photo=file?await readPhoto(file):removePhoto?'':draft.prior?.photo??'';
    if(garmentDraft!==draft||draft.file!==file||draft.removePhoto!==removePhoto||!form.isConnected||!dialog.open||wardrobe!==state())return;
    if(details)wardrobe.customGarments=rememberGarmentChoices(wardrobe.customGarments,draft,item);
    const saved={...item,id:draft.prior?.id??crypto.randomUUID(),name,photo,styles:item.styles??[]};
    wardrobe.items=draft.prior?wardrobe.items.map(entry=>entry.id===saved.id?saved:entry):[...wardrobe.items,saved];
    garmentDraft=null;
    dialog.close();
    if(!draft.prior)garmentFollowUp=wardrobe;
    save(draft.prior?'Kledingstuk bijgewerkt.':'Toegevoegd aan je garderobe.');
    render();
    if(draft.prior)root.querySelector('h2')?.focus({preventScroll:true});
    else root.querySelector('.garment-follow-up [data-action="add"]')?.focus();
  }catch{
    error.textContent='Deze foto kan niet worden geopend. Kies een andere foto of sla het kledingstuk zonder foto op.';
    error.hidden=false;
  }finally{submit.disabled=false;}
}

async function shopDialog(id) {
  const item=lookupItem(id);
  if(!item)return;
  const prefs=advicePreferences(state());
  showDialog(item.name,`<div class="dialog-body shop-dialog">
    <figure>${photoHtml(item,'shop-photo',item.name)}<figcaption>${item.id.startsWith('a')?'Gegenereerde foto van de aanbevolen uitvoering':'Voorbeeldfoto van het aanbevolen kledingtype'}</figcaption></figure>
    ${item.detail?`<p>${escape([item.shade,item.construction,item.detail].join(' · '))}</p>`:''}
    <p>${escape([collections[item.collection]==='Maakt niet uit'?'Unisex':collections[item.collection],item.color,item.material,...(['shoes','accessory'].includes(item.cat)?[]:[item.fit])].join(' · '))}</p>
    ${photoJobs.get(id)==='error'?button('Foto opnieuw maken','retry-photo','secondary',`data-id="${id}"`):''}
    <section aria-label="Winkels"><h3>Waar te koop</h3><div id="shop-results" role="status"><p>Wij zoeken naar een bevestigd artikel…</p></div></section>
  </div>`);
  const result=dialog.querySelector('#shop-results');
  if(item.id.startsWith('a')){
    try{
      const response=await fetch('./api/advice-shop/'+id,{method:'POST'});
      if(!response.ok)throw Error('shop');
      const offers=await response.json();
      const budget=prefs.budget===''?Infinity:Number(prefs.budget);
      const matches=offers.filter(offer=>offer.price<=budget&&offer.url.startsWith('https://'));
      if(result.isConnected)result.innerHTML=matches.length?`<ul class="shop-results">${matches.map(offer=>`<li><strong>${escape(offer.title)}</strong><small>${escape(offer.retailer)} · ${eur(offer.price)} bij controle</small><a class="button secondary" href="${escape(offer.url)}" target="_blank" rel="noopener noreferrer">Bekijk exact artikel</a></li>`).join('')}</ul><p class="tip">De winkel toont de actuele prijs en voorraad per maat.</p>`:'<p>Voor deze specifieke uitvoering is geen exact winkelartikel bevestigd binnen je budget.</p>';
    }catch{
      if(result.isConnected)result.innerHTML='<p>Het zoeken naar winkelartikelen is tijdelijk niet gelukt.</p>'+button('Probeer opnieuw','shop','secondary',`data-id="${id}"`);
    }
    return;
  }
  try {
    const live=await fetch('./api/shop?item='+encodeURIComponent(id),{cache:'no-store'});
    if(!live.ok&&live.status!==404)throw Error('offers');
    if(live.status===404){
      offersRequest??=fetch(new URL('shop-offers.json',import.meta.url),{cache:'no-cache'}).then(response=>{
        if(!response.ok)throw Error('offers');
        return response.json();
      });
    }
    const data=live.ok?await live.json():await offersRequest;
    if(!result.isConnected)return;
    const matches=exactOffers(data,item,prefs);
    result.innerHTML=matches.length?`<ul class="shop-results">${matches.map(offer=>`<li><strong>${escape(offer.title)}</strong><small>${escape(offer.details)}</small><small>${escape(offer.retailer)} · ${eur(offer.price)} bij controle</small><a class="button secondary" href="${escape(offer.url)}" target="_blank" rel="noopener noreferrer">Bekijk dit artikel bij ${escape(offer.retailer)}</a></li>`).join('')}</ul><p class="tip">De winkel toont de actuele prijs en voorraad per maat.</p>`
      :'<p>Er is nog geen bevestigd winkelartikel dat past bij deze aanbeveling en je keuzes.</p>';
  }catch{
    offersRequest=undefined;
    if(result.isConnected)result.innerHTML='<p>Winkels laden lukt even niet.</p>'+button('Probeer opnieuw','shop','secondary',`data-id="${id}"`);
  }
}
function feedbackDialog(id) {
  const item = lookupItem(id);
  if (!item) return;
  showDialog('Waarom past dit item niet?',`<form id="feedback" class="modal-form" data-id="${item.id}">
    <p><strong>${escape(item.name)}</strong>. Je keuze verwijdert deze suggestie en helpt om vergelijkbare aankopen beter te beoordelen.</p>
    <fieldset><legend>Kies de belangrijkste reden</legend><div class="reason-list">${reasons.map((reason,index)=>`<label class="reason"><input required type="radio" name="reason" value="${index}">${escape(reason)}</label>`).join('')}</div></fieldset>
    <div class="actions"><button type="submit" class="button primary">Verwijder en werk advies bij</button>${button('Annuleren','close','text-button')}</div>
  </form>`);
}
function historyDialog() {
  const entries = Object.values(state().rejected);
  showDialog('Afgewezen suggesties',`<div class="dialog-body">${entries.length?`<p>Zet een item terug om het opnieuw mee te laten doen. De bijbehorende feedback vervalt.</p><ul class="looks">${entries.map(({item,reason})=>`<li><strong>${escape(item.name)}</strong><small>${escape(reason)}</small><button class="clear" data-action="restore" data-id="${item.id}" aria-label="Zet ${escape(item.name)} terug">Zet terug</button></li>`).join('')}</ul>`:'<p>Je hebt op dit moment geen afgewezen suggesties.</p>'}</div>`);
}
function explain() {
  showDialog('Hoe wordt je advies gemaakt?',`<div class="dialog-body">
    <p><strong>1. We beginnen bij je eigen outfits.</strong> Kleur, silhouet, materiaal en formaliteit bepalen samen welke combinaties bij je stijl en gelegenheid passen.</p>
    <p><strong>2. We houden rekening met je keuzes.</strong> De gekozen kledingcollectie bepaalt welke nieuwe items in aanmerking komen. Een look telt alleen mee als hij draagbaar is in een gekozen seizoen. Budget en uitgesloten materialen begrenzen de aankopen.</p>
    <p><strong>3. We rangschikken op extra outfits.</strong> We proberen ieder kandidaat-item met je eigen kleding. Nieuwe looks tellen zwaarder mee dan kleine verbeteringen. Vanaf plek 2 rekenen we ook met eerdere aanbevelingen, zodat hetzelfde voordeel minder vaak wordt beloond.</p>
    <p><strong>4. Je feedback werkt meteen door.</strong> Een afwijzing verbergt het item. Je reden kan vergelijkbare items lager zetten. Je kunt je keuze altijd terugdraaien.</p>
  </div>`);
}
function updateRejections(id, reason) {
  const item = lookupItem(id);
  if (!item || !reason) return;
  state().rejected[id] = {item,reason};
  undoRejected = {id,mode:data.mode};
  dialog.close();
  if (save()) notify('Suggestie verwijderd. Je advies is bijgewerkt.',true);
  render();
  root.querySelector('h2')?.focus({preventScroll:true});
}
function restoreRejected(id, mode = data.mode) {
  if (!data[mode].rejected[id]) return;
  delete data[mode].rejected[id];
  undoRejected = null;
  if (save()) notify('Suggestie kan weer meedoen. Je advies is bijgewerkt.');
  render();
}
document.addEventListener('click', event => {
  const link = event.target.closest('header a[href^="#"]');
  if (link) {
    event.preventDefault();
    navigate(link.getAttribute('href').slice(1));
    return;
  }
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const {action,id} = target.dataset;
  if (data.mode==='own'&&['loading','unavailable'].includes(account.state)&&['start','add','edit','prefs','feedback','garment-profile','set-garment-profile'].includes(action)){
    notify(accountStatus());return;
  }
  switch (action) {
    case 'start': if(data.mode!=='own'){data.mode='own';writeBrowser();} navigate('garderobe');startGarment();break;
    case 'add': startGarment();break;
    case 'garment-finish':
      garmentFollowUp=null;
      render();
      root.querySelector('h2')?.focus();
      break;
    case 'garment-profile': garmentDraft=null;garmentProfile();break;
    case 'set-garment-profile':
      if(!['men','women'].includes(target.dataset.value))break;
      state().wardrobeCollection=target.dataset.value;
      save();
      render();
      if(garmentDraft)renderGarmentStep();
      else dialog.close();
      break;
    case 'garment-choice': chooseGarment(target.dataset.value);break;
    case 'garment-look-help':
      garmentDraft.lookHelp=true;
      renderGarmentStep();
      dialog.querySelector('[name="materialPhoto"]')?.focus();
      break;
    case 'garment-look':
      garmentDraft.materialLook=target.dataset.value;
      garmentDraft.lookHelp=false;
      advanceGarment();
      break;
    case 'garment-multicolor':
    case 'garment-single-color':
      garmentDraft.multicolor=action==='garment-multicolor';
      renderGarmentStep();
      break;
    case 'garment-back':
      if(garmentDraft){
        const steps=draftSteps();
        garmentDraft.step=steps[Math.max(0,steps.indexOf(garmentDraft.step)-1)];
        renderGarmentStep();
      }
      break;
    case 'edit': {
      const item=state().items.find(entry=>entry.id===id);
      if(item)startGarment(item);
      break;
    }
    case 'garment-edit-detail':
      if(garmentDraft){
        garmentDraft.adjustment={...garmentDraft};
        garmentDraft.reviewStored=false;
        garmentDraft.step=target.dataset.value;
        if(wardrobeCollection())renderGarmentStep();
        else garmentProfile();
      }
      break;
    case 'garment-cancel-detail':
      garmentDraft=garmentDraft.adjustment;
      renderGarmentStep();
      break;
    case 'garment-remove-photo':
      garmentDraft.file=null;
      garmentDraft.removePhoto=true;
      dialog.querySelector('[name="photo"]').value='';
      dialog.querySelector('#garment-photo-controls').innerHTML=garmentPhotoControls(garmentDraft);
      dialog.querySelector('[name="photo"]').focus();
      break;
    case 'garment-restore-photo':
      garmentDraft.removePhoto=false;
      dialog.querySelector('#garment-photo-controls').innerHTML=garmentPhotoControls(garmentDraft);
      dialog.querySelector('[name="photo"]').focus();
      break;
    case 'own': data.mode='own';writeBrowser();navigate('garderobe');break;
    case 'demo': data.mode='demo';writeBrowser();navigate('voorkeuren');break;
    case 'prefs': navigate('voorkeuren');break;
    case 'wardrobe': navigate('garderobe');break;
    case 'results': navigate('advies');break;
    case 'how': explain();break;
    case 'account': accountDialog();break;
    case 'ai-setup': aiSetupDialog();break;
    case 'generate': void requestAdvice();break;
    case 'retry-ranking': cancelRanking();render();break;
    case 'retry-photo':
      if(photoJobs.get(id)==='error'){
        photoJobs.set(id,'queued');
        document.querySelectorAll(`[data-photo-id="${id}"] .photo-state`).forEach(label=>{label.textContent='Foto in de maak';});
        target.remove();
        pumpPhotoQueue();
      }
      break;
    case 'retry-account': void flushAccount();break;
    case 'reload-account': void loadAccount();break;
    case 'import-local':
      if(account.state==='signed'&&!account.hasRemote&&!account.pending){
        data.own=structuredClone(localWardrobe);
        data.mode='own';
        save();writeBrowser();dialog.close();render();
      }
      break;
    case 'confirm-reload':
      showDialog('Opgeslagen versie laden?',`<p class="panel-intro">Je wijzigingen in dit tabblad worden vervangen door de versie in je account.</p><div class="actions">${button('Laad opgeslagen versie','discard-reload','primary')}${button('Annuleren','account','text-button')}</div>`);break;
    case 'discard-reload': dialog.close();void loadAccount();break;
    case 'download-local': downloadPending();break;
    case 'history': historyDialog();break;
    case 'feedback': feedbackDialog(id);break;
    case 'shop': void shopDialog(id);break;
    case 'restore': restoreRejected(id);historyDialog();break;
    case 'undo': if(undoRejected) restoreRejected(undoRejected.id,undoRejected.mode);break;
    case 'dismiss': notice.hidden=true;break;
    case 'close': dialog.close();break;
    case 'remove': {
      const item = state().items.find(entry=>entry.id===id);
      if (item) showDialog('Kledingstuk verwijderen?',`<p class="panel-intro">${escape(item.name)} verdwijnt uit je garderobe en telt niet meer mee voor je advies.</p><div class="actions">${button('Verwijder kledingstuk','confirm-remove','primary',`data-id="${escape(id)}"`)}${button('Annuleren','close','text-button')}</div>`);
      break;
    }
    case 'confirm-remove': state().items=state().items.filter(item=>item.id!==id);dialog.close();if(save())notify('Kledingstuk verwijderd.');render();break;
  }
});
root.addEventListener('change', event=>{
  const field = event.target;
  const form = field.closest('#preferences');
  if (form && field.name==='seasons') {
    const year = form.querySelector('[value="Hele jaar"]');
    if (field===year && year.checked) form.querySelectorAll('[name="seasons"]:checked').forEach(option=>{if(option!==year)option.checked=false;});
    if (field!==year && field.checked) year.checked=false;
    if (!form.querySelector('[name="seasons"]:checked')) year.checked=true;
  }
});
async function readPhoto(file,maxSide=420) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src=url;
    await img.decode();
    const scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}
const materialPhotoFallback='De foto herkennen lukt nu niet. Probeer een andere foto of ga verder zonder herkenning.';
const materialPhotoErrors={
  'ai-unconfigured':'Fotoherkenning is nog niet ingesteld. Kies zelf een optie of ga verder zonder herkenning.',
  'ai-access':'Fotoherkenning is niet beschikbaar voor dit account.',
  'invalid-image':'Deze foto kan niet worden gebruikt. Probeer een andere foto.',
  'image-size':'Deze foto is te groot. Probeer een kleinere foto.',
  'provider-limit':'Fotoherkenning is tijdelijk niet beschikbaar. Probeer het later opnieuw.'
};
async function recognizeMaterial(input){
  const file=input.files?.[0];
  if(!file)return;
  materialPhotoRequest?.abort();
  const controller=new AbortController();
  materialPhotoRequest=controller;
  const status=dialog.querySelector('[data-look-status]');
  const suggestion=dialog.querySelector('[data-look-suggestion]');
  suggestion.hidden=true;
  status.hidden=false;
  status.textContent='AI bekijkt de foto…';
  const group=draftGroup();
  const kind=garmentDraft.type===newGarmentType?garmentDraft.customType:garmentDraft.type;
  try{
    const photo=await readPhoto(file,768);
    if(controller.signal.aborted)return;
    const response=await fetch('./api/ai/material-look',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({photo,groupId:group.id,category:group.cat,kind}),signal:controller.signal});
    const result=await response.json();
    if(controller.signal.aborted)return;
    if(!response.ok){
      status.textContent=Object.hasOwn(materialPhotoErrors,result.error)?materialPhotoErrors[result.error]:materialPhotoFallback;
      return;
    }
    const {look,evidence}=result;
    if(!currentMaterialLooks().includes(look)){
      status.textContent='De structuur is niet duidelijk genoeg. Probeer een scherpere foto of kies zelf.';
      return;
    }
    status.textContent=evidence?'Zichtbare aanwijzing · '+evidence:'Voorgestelde materiaaluitstraling';
    suggestion.dataset.value=look;
    suggestion.textContent='Gebruik '+look;
    suggestion.hidden=false;
  }catch{
    if(!controller.signal.aborted)status.textContent=materialPhotoFallback;
  }finally{
    if(!controller.signal.aborted)input.value='';
    if(materialPhotoRequest===controller)materialPhotoRequest=null;
  }
}
dialog.addEventListener('input',event=>{
  if(garmentDraft&&event.target.matches('#garment-review [name="name"]'))garmentDraft.name=event.target.value;
});
dialog.addEventListener('change',event=>{
  if(!garmentDraft)return;
  if(event.target.name==='labelFabric'){garmentDraft.fabric=event.target.value;return;}
  if(event.target.name==='materialPhoto'){void recognizeMaterial(event.target);return;}
  if(!event.target.matches('#garment-review [name="photo"]'))return;
  garmentDraft.file=event.target.files?.[0]??null;
  if(garmentDraft.file)garmentDraft.removePhoto=false;
  dialog.querySelector('#garment-photo-controls').innerHTML=garmentPhotoControls(garmentDraft);
});

dialog.addEventListener('input',event=>{
  const field=event.target;
  if(['categoryName','customType'].includes(field.name))field.setCustomValidity('');
  if(!field.matches('[data-garment-search]'))return;
  const terms=searchableGarmentLabel(field.value).split(/\s+/);
  const choices=[...dialog.querySelectorAll('.garment-options button')];
  for(const choice of choices){
    const label=searchableGarmentLabel(choice.textContent);
    choice.hidden=!terms.every(term=>label.includes(term));
  }
  dialog.querySelector('[data-garment-no-results]').hidden=choices.some(choice=>!choice.hidden);
});

document.addEventListener('submit',async event=>{
  if(event.target.id==='vercel-logout')return;
  event.preventDefault();
  const form=event.target;
  if(data.mode==='own'&&['loading','unavailable'].includes(account.state)){notify(accountStatus());return;}
  const f=new FormData(form);
  if(form.id==='garment-custom-group'){
    const draft=garmentDraft;
    if(!draft)return;
    const label=customLabel(f.get('categoryName'));
    const cat=f.get('outfitCategory');
    if(!customCategoryAvailable(label,wardrobeCollection())){
      form.elements.categoryName.setCustomValidity(label?'Deze categorie is niet beschikbaar voor je garderobe.':'Vul de naam van de categorie in.');
      form.elements.categoryName.reportValidity();
      return;
    }
    if(!Object.hasOwn(outfitRoles,cat))return;
    const known=findGarmentChoice(groupsFor(wardrobeCollection(),state().customGarments),label,group=>group.label);
    draft.customGroup=known?null:{id:draft.customGroup?.id??'custom-'+crypto.randomUUID(),label,cat};
    draft.groupId=known?.id??draft.customGroup.id;
    draft.step='type';
    if(typesFor(draftGroup(),wardrobeCollection(),draftLibrary()).length===1)draft.type=newGarmentType;
    renderGarmentStep();
    if(draft.type===newGarmentType)dialog.querySelector('[name="customType"]').focus();
    return;
  }
  if(form.id==='garment-custom'){
    const draft=garmentDraft;
    if(!draft)return;
    const name=customLabel(f.get('customType'));
    if(!customModelAvailable(name,wardrobeCollection())){
      const message=name&&name!==newGarmentType?'Dit model is niet beschikbaar voor je garderobe.':'Vul de naam van het model in.';
      form.elements.customType.setCustomValidity(message);
      form.elements.customType.reportValidity();
      return;
    }
    const known=findGarmentChoice(typesFor(draftGroup(),wardrobeCollection(),draftLibrary())
      .filter(([type])=>type!==newGarmentType),name);
    draft.type=known?.[0]??newGarmentType;
    draft.customType=name;
    if(draft.materialLook&&draft.materialLook!==unknownMaterialLook&&!currentMaterialLooks().includes(draft.materialLook)){
      draft.materialLook='';draft.fabric='';
    }
    if(!fitsFor(draftGroup(),draft.type).some(([label])=>label===draft.cut))draft.cut='';
    advanceGarment();
    return;
  }
  if(form.id==='garment-review'){await saveGarment(form,f);return;}
  if(form.id==='ai-setup'){
    const submit=form.querySelector('button[type="submit"]');
    const error=form.querySelector('#setup-error');
    submit.disabled=true;
    error.hidden=true;
    try{
      const response=await fetch('./api/ai/setup',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({code:String(f.get('code')).trim(),key:String(f.get('key')).trim()})});
      if(!response.ok)throw Error(response.status===409?'OpenAI is al gekoppeld.':'De installatiecode of sleutel kon niet worden opgeslagen.');
      form.reset();dialog.close();history.replaceState(null,'',location.pathname+'#garderobe');
      notify('OpenAI is gekoppeld. Je kunt nu AI-advies aanvragen.');
      await checkAi();
      render();
    }catch(cause){error.textContent=cause.message;error.hidden=false;}
    finally{submit.disabled=false;}
    return;
  }
  if (form.id==='preferences') {
    if (!f.getAll('occasions').length) {
      const error=form.querySelector('#prefs-error');
      error.textContent='Kies minstens één gelegenheid om je advies te berekenen.';
      error.hidden=false;
      form.querySelector('[name="occasions"]').focus();
      return;
    }
    const collection=f.get('collection')??'all';
    state().collectionOverride=collection!==wardrobeCollection();
    state().prefs={collection,seasons:f.getAll('seasons'),occasions:f.getAll('occasions'),styles:f.getAll('styles'),exclusions:f.getAll('exclusions'),
      budget:f.get('budget')};
    save();navigate('advies');void requestAdvice();
  }
  if(form.id==='feedback') updateRejections(form.dataset.id,reasons[Number(f.get('reason'))]);
});
window.addEventListener('popstate',render);
window.addEventListener('hashchange',render);
render();
void loadAccount();
window.addEventListener('online',()=>{if(account.state==='unavailable')void loadAccount();else void flushAccount();});
fetch(new URL('trends.json',import.meta.url),{cache:'no-cache'}).then(response=>response.ok?response.json():[]).then(entries=>{
  if(Array.isArray(entries)&&entries.length){trends=entries;if(page==='advies')render();}
}).catch(()=>{});
