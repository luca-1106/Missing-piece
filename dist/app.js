import {blank,catalog,categories,climates,colors,fits,materials,occasions,sample,seasons,styles,weights} from './catalog.js';
import {garmentReadiness,recommendations} from './engine.js';

const storageKey = 'missing-piece.v1';
const fresh = () => ({items:[],prefs:structuredClone(blank),rejected:{}});
const restore = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved?.own && saved?.demo ? saved : {own:fresh(),demo:{...fresh(),items:structuredClone(sample)},mode:'own'};
  } catch {
    return {own:fresh(),demo:{...fresh(),items:structuredClone(sample)},mode:'own'};
  }
};
let data = restore();
let page = '';
let trends = [];
let previousTrigger = null;
let undoRejected = null;
const state = () => data[data.mode];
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
const levels = ['Sportief','Casual','Verzorgd','Zakelijk','Formeel'];
const escape = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const list = values => new Intl.ListFormat('nl').format(values);
const icon = category => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${paths[category]}"/></svg>`;
const eur = amount => new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(amount);
const optionHTML = (choices,current) => Object.entries(choices).map(([v,l])=>`<option value="${escape(v)}"${String(current)===v?' selected':''}>${escape(l)}</option>`).join('');
const options = (values,current)=>optionHTML(Object.fromEntries(values.map(v=>[v,v])),current);
const chips = (name,values,selected)=>values.map(v=>`<label class="chip"><input type="checkbox" name="${name}" value="${escape(v)}"${selected.includes(v)?' checked':''}><span>${escape(v)}</span></label>`).join('');
const button = (label, action, className='secondary', extra='') => `<button type="button" class="button ${className}" data-action="${action}" ${extra}>${label}</button>`;
const notify = (message, action) => {
  notice.innerHTML = `<span>${escape(message)}</span>${action?'<button type="button" data-action="undo">Ongedaan maken</button>':''}<button type="button" data-action="dismiss" aria-label="Melding sluiten">×</button>`;
  notice.hidden = false;
};
function save() {
  try {
    localStorage.setItem(storageKey,JSON.stringify(data));
    return true;
  } catch {
    notify('Opslaan lukt niet. Je wijzigingen blijven beschikbaar zolang dit tabblad openstaat.');
    return false;
  }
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
  const missing = garmentReadiness(items);
  return `<section class="panel">${demoBar()}<div class="panel-heading"><h2 tabindex="-1">${data.mode==='demo'?'Voorbeeldgarderobe':'Jouw garderobe'}</h2>
  ${items.length?button('Kleding toevoegen','add','secondary'):''}</div>
  <p class="panel-intro">${items.length?`${items.length} ${items.length===1?'kledingstuk':'kledingstukken'} · Tik of klik op een item om het aan te passen.`:'Voeg kleding toe die je al hebt. Begin met een volledige outfit zodat je meteen advies kunt krijgen.'}</p>
  ${!items.length?`<div class="empty"><h3>Wat draag je graag?</h3><p>Begin met een bovenstuk, een broek of rok en schoenen. Een jurk, jumpsuit of set met schoenen kan ook.</p><div class="actions">${button('Kleding toevoegen','add','primary')}${button('Probeer een voorbeeld','demo','text-button')}</div></div>`:
    `<div class="item-grid">${items.map(item=>`<button class="item-card" data-action="edit" data-id="${escape(item.id)}" aria-label="Bewerk ${escape(item.name)}">${itemVisual(item)}<span class="item-meta"><strong>${escape(item.name)}</strong><small>${categories[item.cat]} · ${escape(item.color)}</small></span></button>`).join('')}</div>
    <div class="footer-actions">${missing.length?`<p class="tip">Voeg nog ${list(missing)} toe om een volledige outfit te maken.</p>`:button('Kies seizoen en stijl','prefs','primary')}</div>`}
  </section>`;
}
function preferences() {
  const p = state().prefs;
  return `<section class="panel">${demoBar()}<div class="panel-heading"><h2 tabindex="-1">Waar zoek je iets voor?</h2></div>
  <p class="panel-intro">Je keuzes bepalen welke outfits meetellen in je top 10.</p>
  <form id="preferences" class="prefs-form">
    <fieldset><legend>Voor welk seizoen zoek je iets?</legend><div class="choices">${chips('seasons',[...seasons,'Hele jaar'],p.seasons)}</div></fieldset>
    <fieldset><legend>Waar wil je het dragen?</legend><div class="choices">${chips('occasions',Object.keys(occasions),p.occasions)}</div></fieldset>
    <fieldset><legend>Welke stijlen passen bij je? <small>Optioneel</small></legend><div class="choices">${chips('styles',styles,p.styles)}</div></fieldset>
    <details class="prefs-extra"${p.budget||p.exclusions.length||p.climate!=='Gematigd'||p.setting!=='Binnen en buiten'?' open':''}>
      <summary>Budget, klimaat en materialen</summary>
      <div class="fields">
        <label>Maximumbudget per item (€)<input type="number" inputmode="numeric" name="budget" min="0" max="100000" step="1" value="${escape(p.budget)}" placeholder="Geen maximum"></label>
        <label>Verwacht klimaat<select name="climate">${options(Object.keys(climates),p.climate)}</select></label>
        <label>Vooral binnen of buiten?<select name="setting">${options(['Binnen en buiten','Vooral binnen','Vooral buiten'],p.setting)}</select></label>
      </div>
      <fieldset><legend>Materialen overslaan</legend><div class="choices">${chips('exclusions',materials,p.exclusions)}</div></fieldset>
    </details>
    <div class="actions"><button class="button primary" type="submit">Bekijk mijn aanbevelingen</button>${button('Terug naar garderobe','wardrobe','text-button')}</div>
    <p class="form-error" id="prefs-error" role="alert" hidden></p>
  </form></section>`;
}
const amount = (n,one,multiple)=>`${n} ${n===1?one:multiple}`;
function recordHTML(row) {
  const i = row.item;
  const counts = [row.ownNew?amount(row.ownNew,'nieuwe look','nieuwe looks'):'',row.ownImproved?amount(row.ownImproved,'verbeterde look','verbeterde looks'):''].filter(Boolean).join(' · ');
  const added = [row.addedNew?amount(row.addedNew,'nieuwe look','nieuwe looks'):'',row.addedImproved?amount(row.addedImproved,'verbeterde look','verbeterde looks'):''].filter(Boolean).join(' · ');
  return `<li class="rec"><div class="rec-top"><span class="rec-rank" aria-label="Plek ${row.rank}">${row.rank}.</span><span class="rec-icon" style="--swatch:${colors[i.color]}">${icon(i.cat)}</span><div><h3>${escape(i.name)}</h3><p class="meta">Richtprijs circa ${eur(i.price)} · ${escape(list(row.covered))}</p></div></div>
  <p class="caption"><strong>${counts}</strong> met je huidige garderobe. ${escape(row.examples[0].reason)}</p>
  <div class="rec-actions"><button class="clear" data-action="feedback" data-id="${i.id}" aria-label="Past niet bij mij: ${escape(i.name)}">Past niet bij mij</button></div>
  <details><summary>Bekijk outfits en uitleg</summary>
  <ul class="looks">${row.examples.map(look=>`<li>${look.pieces.map(item=>item===i?`<strong>${escape(item.name)}</strong>`:escape(item.name)).join(' + ')}<small>${escape(look.season)} · ${escape(list(look.occasions))} · ${escape(look.reason)}</small></li>`).join('')}</ul>
  <p class="tip">${row.rank===1?'Dit item levert de hoogste gewogen winst van de beschikbare suggesties op.':`Na de hoger geplaatste suggesties voegt dit item nog ${added} toe in de gekozen periode.`}${row.effect?' Eerdere feedback over vergelijkbare items telt mee.':''}${row.trend?' Een actueel, passend trendsignaal heeft beperkt meegewogen.':''}</p>
  </details></li>`;
}
function results() {
  const {items,prefs,rejected} = state();
  if (garmentReadiness(items).length) return `<section class="panel">${demoBar()}<div class="panel-heading"><h2 tabindex="-1">Je aankoopadvies</h2></div><div class="empty"><h3>Voeg eerst een volledige outfit toe</h3><p>Je mist nog ${list(garmentReadiness(items))}.</p><div class="actions">${button('Naar mijn garderobe','wardrobe','primary')}${button('Probeer een voorbeeld','demo','text-button')}</div></div></section>`;
  const {rows,baseline} = recommendations(items,prefs,rejected,trends);
  const scope = [
    list(prefs.seasons), prefs.climate, prefs.setting, list(prefs.occasions),
    ...(prefs.styles.length ? [list(prefs.styles)] : []),
    ...(prefs.budget !== '' ? ['Maximaal '+eur(prefs.budget)+' per item'] : []),
    ...(prefs.exclusions.length ? ['Zonder '+list(prefs.exclusions)] : [])
  ];
  return `<section class="panel">${demoBar()}<div class="results-header"><div><h2 tabindex="-1">Je aankoopadvies</h2><p>${escape(scope.join(' · '))}</p></div>${button('Voorkeuren aanpassen','prefs','secondary')}</div>
  <p class="tip">${amount(baseline,'sterke look','sterke looks')} met je huidige garderobe in deze selectie.${rows.length?` ${amount(rows.length,'aanbeveling','aanbevelingen')} met aantoonbare outfitwinst.`:''}</p>
  ${Object.keys(rejected).length?button('Afgewezen items bekijken','history','text-button'):''}
  ${rows.length?`<ol class="results-list">${rows.map(recordHTML).join('')}</ol>`:`<div class="empty"><h3>Geen passende toevoeging gevonden</h3><p>Voeg meer eigen kleding toe of pas je filters aan voor nieuwe mogelijkheden.</p><div class="actions">${button('Voorkeuren aanpassen','prefs','primary')}${button('Naar mijn garderobe','wardrobe','text-button')}</div></div>`}
  </section>`;
}
function render() {
  page = currentView();
  document.querySelector('.hero').hidden = page!=='garderobe';
  document.querySelectorAll('nav a').forEach(a => a.dataset.view===(page==='garderobe'?'garderobe':'advies')
    ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
  const ready = !garmentReadiness(state().items).length;
  guide.innerHTML = `<h2>Zo werkt het</h2><ol>
    <li class="${page==='garderobe'?'active':''}"><button data-action="wardrobe"><span class="step-number">1</span><span><strong>Voeg kleding toe</strong><small>Begin met een volledige outfit.</small></span></button></li>
    <li class="${page==='voorkeuren'?'active':''}"><button data-action="prefs"><span class="step-number">2</span><span><strong>Kies seizoen en stijl</strong><small>Geef aan wanneer je het wilt dragen.</small></span></button></li>
    <li class="${page==='advies'?'active':''}"><button data-action="${ready?'results':'prefs'}"><span class="step-number">3</span><span><strong>Bekijk je aanbevelingen</strong><small>Ontdek de outfits achter elk advies.</small></span></button></li></ol><small class="privacy">Je garderobe en feedback worden bewaard in deze browser.</small>`;
  root.innerHTML = page==='garderobe'?wardrobe():page==='voorkeuren'?preferences():results();
}

function showDialog(title,content) {
  previousTrigger = document.activeElement;
  dialog.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${escape(title)}</h2><button class="close" type="button" data-action="close" aria-label="Sluiten">×</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('close',()=>previousTrigger?.focus());
function itemDialog(item) {
  showDialog(item?'Kledingstuk bewerken':'Kleding toevoegen',`<form id="garment" class="modal-form" data-id="${escape(item?.id)}">
    <p>Een naam, categorie en kleur zijn genoeg om te beginnen. Met extra details wordt je advies preciezer.</p>
    <label class="field">Naam van het kledingstuk<input autofocus name="name" required maxlength="80" placeholder="Bijv. donkerblauwe jeans" value="${escape(item?.name)}"></label>
    <div class="fields">
      <label>Categorie<select name="cat" required><option value="">Kies een categorie</option>${optionHTML(categories,item?.cat)}</select></label>
      <label>Kleur<select name="color" required><option value="">Kies een kleur</option>${options(Object.keys(colors),item?.color)}</select></label>
    </div>
    <details ${item?'open':''}><summary>Pasvorm, materiaal, warmte en foto</summary>
    <div class="fields">
      <label>Pasvorm<select name="fit">${options(fits,item?.fit??'Recht')}</select></label>
      <label>Materiaal<select name="material">${options(materials,item?.material??'Anders')}</select></label>
      <label>Warmte<select name="warmth">${optionHTML(weights,item?.warmth??1)}</select></label>
      <label>Hoe netjes is het?<select name="form">${optionHTML(levels,item?.form??1)}</select></label>
      <label>Foto (optioneel)<input type="file" name="photo" accept="image/*"></label>
    </div>
    <label class="reason"><input type="checkbox" name="rain"${item?.rain?' checked':''}> Waterbestendig</label>
    ${item?.photo?'<label class="reason"><input type="checkbox" name="removePhoto">Huidige foto verwijderen</label>':''}
    </details>
    <div class="actions"><button class="button primary" type="submit">${item?'Wijzigingen opslaan':'Voeg toe aan mijn garderobe'}</button>
    ${item?button('Verwijder dit item','remove','text-button',`data-id="${escape(item.id)}"`):''}</div>
    <p role="alert" class="form-error" id="item-error" hidden></p>
  </form>`);
}
function feedbackDialog(id) {
  const item = catalog.find(entry=>entry.id===id);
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
    <p><strong>2. We houden rekening met je keuzes.</strong> Een look telt alleen mee als hij draagbaar is in een gekozen seizoen. Budget en uitgesloten materialen begrenzen de aankopen. Zonder eigen klimaatkeuze rekenen we met een gematigd klimaat.</p>
    <p><strong>3. We rangschikken op extra outfits.</strong> We proberen ieder kandidaat-item met je eigen kleding. Nieuwe looks tellen zwaarder mee dan kleine verbeteringen. Vanaf plek 2 rekenen we ook met eerdere aanbevelingen, zodat hetzelfde voordeel minder vaak wordt beloond.</p>
    <p><strong>4. Je feedback werkt meteen door.</strong> Een afwijzing verbergt het item. Je reden kan vergelijkbare items lager zetten. Je kunt je keuze altijd terugdraaien.</p>
  </div>`);
}
function updateRejections(id, reason) {
  const item = catalog.find(entry=>entry.id===id);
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
  switch (action) {
    case 'start': if(data.mode!=='own'){data.mode='own';save();} navigate('garderobe');itemDialog();break;
    case 'add': itemDialog();break;
    case 'edit': itemDialog(state().items.find(item=>item.id===id));break;
    case 'own': data.mode='own';save();navigate('garderobe');break;
    case 'demo': data.mode='demo';save();navigate('voorkeuren');break;
    case 'prefs': navigate('voorkeuren');break;
    case 'wardrobe': navigate('garderobe');break;
    case 'results': navigate('advies');break;
    case 'how': explain();break;
    case 'history': historyDialog();break;
    case 'feedback': feedbackDialog(id);break;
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
async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src=url;
    await img.decode();
    const scale=Math.min(1,420/Math.max(img.naturalWidth,img.naturalHeight));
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
document.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target;
  const f=new FormData(form);
  if (form.id==='preferences') {
    if (!f.getAll('occasions').length) {
      const error=form.querySelector('#prefs-error');
      error.textContent='Kies minstens één gelegenheid om je advies te berekenen.';
      error.hidden=false;
      form.querySelector('[name="occasions"]').focus();
      return;
    }
    state().prefs={seasons:f.getAll('seasons'),occasions:f.getAll('occasions'),styles:f.getAll('styles'),exclusions:f.getAll('exclusions'),
      climate:f.get('climate'),setting:f.get('setting'),budget:f.get('budget')};
    save();navigate('advies');
  }
  if(form.id==='feedback') updateRejections(form.dataset.id,reasons[Number(f.get('reason'))]);
  if(form.id==='garment'){
    const name=String(f.get('name')).trim();
    const error=form.querySelector('#item-error');
    if(!name){error.textContent='Vul een naam in.';error.hidden=false;form.elements.name.focus();return;}
    const current=state();
    const prior=current.items.find(item=>item.id===form.dataset.id);
    let photo=f.has('removePhoto')?'':prior?.photo??'';
    const file=f.get('photo');
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    try {
      if(file?.size) photo=await readPhoto(file);
      if (!form.isConnected || !dialog.open) return;
      const item={id:prior?.id??crypto.randomUUID(),name,cat:f.get('cat'),color:f.get('color'),material:f.get('material'),fit:f.get('fit'),
        warmth:Number(f.get('warmth')),form:Number(f.get('form')),rain:f.has('rain'),photo,styles:[]};
      current.items=prior?current.items.map(entry=>entry.id===prior.id?item:entry):[...current.items,item];
      dialog.close();
      if(save())notify(prior?'Kledingstuk bijgewerkt.':'Toegevoegd aan je garderobe.');
      render();
      root.querySelector('h2')?.focus({preventScroll:true});
    }catch{
      error.textContent='Deze foto kan niet worden geopend. Kies een andere foto of sla het item zonder foto op.';
      error.hidden=false;
    }finally{
      submit.disabled=false;
    }
  }
});
window.addEventListener('popstate',render);
window.addEventListener('hashchange',render);
render();
fetch(new URL('trends.json',import.meta.url),{cache:'no-cache'}).then(response=>response.ok?response.json():[]).then(entries=>{
  if(Array.isArray(entries)&&entries.length){trends=entries;if(page==='advies')render();}
}).catch(()=>{});
