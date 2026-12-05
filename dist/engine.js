import {catalog, occasions, seasons} from './catalog.js';
import {isEverydayGarment} from './garment-scope.js';

const neutral = new Set(['zwart','navy','grijs','ecru','wit','beige','bruin']);
const light = new Set(['wit','ecru','beige','geel','roze']);
const accentPairs = new Set(['blauw/oranje','bordeaux/groen','geel/paars','groen/paars','groen/roze','paars/roze','rood/roze']);
const warmth = {Lente:[2,6], Zomer:[0,4], Herfst:[3,7], Winter:[5,9]};
const fitLevel = {Aansluitend:0,Recht:1,Ruim:2};
const fitRange = (x, y, z) => x >= y && x <= z;
const signature = i => [i.cat, i.color, i.fit, i.form <= 1 ? 0 : i.form === 2 ? 1 : 2].join(':');
const rangeDistance = (x, [min,max]) => Math.max(min-x, x-max, 0);
const alphabetic = (a,b) => a.localeCompare(b,'nl');

export function garmentReadiness(items) {
  const has = key => items.some(item => !item.wardrobeOnly&&isEverydayGarment(item)&&item.cat === key);
  return [
    ...(!has('shoes') ? ['schoenen'] : []),
    ...(!has('dress') && !has('top') ? ['een bovenstuk'] : []),
    ...(!has('dress') && !has('bottom') ? ['een broek of rok'] : [])
  ];
}

function colorRating(a,b, expressive) {
  if (a === b) return 1.2;
  if (neutral.has(a) || neutral.has(b)) return light.has(a) === light.has(b) ? 1.45 : 1.85;
  if (accentPairs.has([a,b].sort().join('/'))) return expressive ? 1.9 : 1.25;
  return expressive ? 1.25 : .45;
}

function visibleMaterial(item){
  if(item.materialLook==='Weet ik niet')return '';
  return item.materialLook??item.material;
}

function outfitQuality(items, context) {
  const {styles, occasions: selected} = context;
  const expressive = styles.some(style => ['Expressief','Streetwear','Vintage'].includes(style));
  const main = items.filter(item => item.cat !== 'accessory');
  const layer = main.find(item => item.cat === 'layer');
  const base = main.filter(item => item.cat !== 'layer');
  const silhouette = base.filter(item => item.cat !== 'shoes');
  const shoes = base.find(item => item.cat === 'shoes');
  const pairs = items.flatMap((a,index) => items.slice(index+1).map(b => colorRating(a.color,b.color,expressive)));
  const color = pairs.reduce((a,b) => a+b,0)/pairs.length;
  const formal = base.reduce((sum,i) => sum+i.form,0)/base.length;
  const dressedFormality = main.reduce((sum,i) => sum+i.form,0)/main.length;
  const formGap = Math.max(...main.map(i => i.form))-Math.min(...main.map(i => i.form));
  const relevant = selected.filter(name => rangeDistance(name==='Formele gelegenheid'?dressedFormality:formal,occasions[name]) <= .55
    && (name !== 'Formele gelegenheid' || main.every(i => i.form >= 2))
    && (name !== 'Buiten' || shoes.form <= 2));
  if (!relevant.length || formGap > (expressive ? 3 : 2)) return null;

  let shape = silhouette.length === 2 && silhouette.every(i => i.fit === 'Ruim') && !expressive ? -.2 : .25;
  if (layer && styles.includes('Streetwear') && layer.fit === 'Ruim') shape += .3;
  const texture = new Set(items.map(visibleMaterial).filter(Boolean)).size > 1 ? .2 : .05;
  const fitToStyle = items.reduce((sum,i) => sum + styleAffinity(i,styles),0) / items.length;
  const score = color + shape + texture + 1.4 - formGap*.18 + fitToStyle*.65;
  if (score < 2.75) return null;
  return {
    score,
    occasions:relevant,
    reason: color > 1.62 ? 'Het kleurcontrast geeft de combinatie samenhang.'
      : (shape > .4 ? 'De ruime laag sluit aan op het gekozen silhouet.'
        : 'De formaliteit en materialen sluiten op elkaar aan.')
  };
}

function styleAffinity(i, styles) {
  if (!styles.length) return .5;
  if (i.styles?.length) return i.styles.some(style => styles.includes(style)) ? 1 : .15;
  const traits = {
    'Minimalistisch':neutral.has(i.color) && i.fit !== 'Ruim',
    'Casual':i.form <= 2, 'Smart casual':fitRange(i.form,1,3), 'Zakelijk':i.form >= 3,
    'Streetwear':i.fit === 'Ruim' || visibleMaterial(i) === 'Denim', 'Sportief':i.form <= 1 || visibleMaterial(i) === 'Synthetisch'||visibleMaterial(i)==='Mesh',
    'Outdoor':i.form <= 1, 'Vintage':['Denim','Corduroy','Wol','Suède','Suèdeachtig','Kabelgebreid'].includes(visibleMaterial(i)),
    'Expressief':!neutral.has(i.color), 'Formeel':i.form >= 3, 'Bescheiden':i.fit === 'Ruim',
    'Ceremonieel':i.form >= 3
  };
  return styles.some(style => traits[style]) ? .8 : .25;
}

function seasonMatches(items, season) {
  const layer=items.find(item=>item.cat==='layer');
  const shoes=items.find(item=>item.cat==='shoes');
  const baseHeat=items.reduce((sum,item)=>sum+(item.cat==='accessory'?Math.min(item.warmth,1):item.warmth),0);
  const heat=baseHeat+Number(Boolean(layer))+Number(items.some(item=>item.cat==='dress'));
  if(!fitRange(heat,...warmth[season]))return false;
  if(season==='Zomer'&&layer?.warmth===2)return false;
  return season!=='Winter'||(Boolean(layer)&&shoes.warmth>0);
}

function lookKey(items) {
  const main = items.filter(i => i.cat !== 'accessory');
  const accessory = items.find(i => i.cat === 'accessory');
  const meaningfulAccent = accessory && !main.some(i => i.color === accessory.color)
    && (!neutral.has(accessory.color) || (accessory.warmth > 0 && main.every(i => i.warmth < 2)));
  return (meaningfulAccent ? [...main,accessory] : main).map(signature).join('|');
}

function wardrobeGroups(items) {
  const groups = {top:[],bottom:[],dress:[],shoes:[],layer:[],accessory:[]};
  const seen = new Set();
  for (const item of items) {
    const key = [signature(item),item.material,item.warmth,item.form,item.styles?.join()].join('|');
    if (!seen.has(key)) {
      groups[item.cat].push(item);
      seen.add(key);
    }
  }
  return groups;
}

function buildLooks(items, prefs, targetSeasons, candidate) {
  const groups = wardrobeGroups(items);
  if (candidate) groups[candidate.cat] = [candidate];
  const result = new Map();
  const bases = candidate?.cat === 'dress' ? [[candidate]] : [
    ...groups.top.flatMap(top => groups.bottom.map(bottom=>[top,bottom])),
    ...(['top','bottom'].includes(candidate?.cat) ? [] : groups.dress.map(dress=>[dress]))
  ];
  const layers = candidate?.cat === 'layer' ? groups.layer : [null,...groups.layer];
  const extras = candidate?.cat === 'accessory' ? groups.accessory : [null,...groups.accessory];
  for (const base of bases) for (const shoes of groups.shoes) for (const layer of layers) for (const extra of extras) {
    const pieces = [...base,shoes,layer,extra].filter(Boolean);
    const key = lookKey(pieces);
    if (candidate?.cat === 'accessory' && key === lookKey(pieces.filter(i => i !== candidate))) continue;
    const compatible = targetSeasons.filter(season=>seasonMatches(pieces,season));
    if (!compatible.length) continue;
    const quality = outfitQuality(pieces,prefs);
    if (!quality) continue;
    const look = {pieces,...quality,key};
    for (const season of compatible) {
      const seasonalKey = season+'|'+key;
      if ((result.get(seasonalKey)?.score ?? 0) < look.score) result.set(seasonalKey,{...look,season});
    }
  }
  return result;
}

function countLooks(looks) {
  return new Set(looks.map(look=>look.key)).size;
}

function gain(next, before) {
  return [...next.entries()].flatMap(([key, look]) => {
    const prior = before.get(key);
    if (!prior) return [{...look, type:'new'}];
    return look.score - prior.score >= .35 ? [{...look,type:'improved'}] : [];
  });
}

function feedbackEffect(candidate, feedback) {
  let total = 0;
  for (const {item,reason} of Object.values(feedback)) {
    const sameCat = candidate.cat === item.cat;
    const candidateFit = fitLevel[candidate.fit];
    const previousFit = fitLevel[item.fit];
    if (reason === 'Te netjes' && candidate.form >= item.form) total += sameCat ? .42 : .12;
    if (reason === 'Niet netjes genoeg' && candidate.form <= item.form) total += sameCat ? .42 : .12;
    if (reason === 'Te strak' && candidateFit <= previousFit) total += sameCat ? .42 : .12;
    if (reason === 'Te ruim' && candidateFit >= previousFit) total += sameCat ? .42 : .12;
    if (reason === 'Kleur spreekt me niet aan' && candidate.color === item.color) total += .50;
    if (reason === 'Materiaal spreekt me niet aan' && candidate.material === item.material) total += .45;
    if (reason === 'Ik heb al iets vergelijkbaars' && signature(candidate) === signature(item)) total += .55;
  }
  return Math.min(total,.8);
}

function assess(candidate, current, baseline, prefs, target, feedback, trendSignals) {
  const candidateLooks = buildLooks(current,prefs,target,candidate);
  const looks = gain(candidateLooks,baseline);
  const fresh = looks.filter(i=>i.type==='new');
  const newKeys=new Set(fresh.map(look=>look.key));
  const enhanced = looks.filter(i=>i.type==='improved' && !newKeys.has(i.key));
  const effect = feedbackEffect(candidate,feedback);
  const seasonalWeight = target.reduce((sum,season)=>{
    const entries = looks.filter(i=>i.season===season);
    const weighted = entries.reduce((acc,i)=>
      acc+(i.type==='new' ? 1 : .38)*(1+(i.score-2.75)*.25)*(1+.12*(i.occasions.length-1)),0);
    return sum+Math.sqrt(weighted);
  },0)/target.length;
  const trend = Math.max(0,...trendSignals.filter(s=>s.expires >= new Date().toISOString().slice(0,10)
    && s.material === candidate.material && target.includes(s.season)
    && (!prefs.styles.length || prefs.styles.some(style=>s.styles?.includes(style)))).map(s=>Math.min(.06,s.weight)));
  return {
    item:candidate, looks, fresh, enhanced, effect, trend, candidateLooks,
    score:seasonalWeight*(candidate.cat==='accessory' ? .50 : 1)*(1+styleAffinity(candidate,prefs.styles)*.23)*(1-effect)*(1+trend)
  };
}

export function recommendations(items, prefs, feedback = {}, trendSignals = [], poolOfItems = catalog) {
  items=items.filter(item=>!item.wardrobeOnly&&isEverydayGarment(item)).map(item=>item.cat==='shoes'&&item.fit!=='Recht'?{...item,fit:'Recht'}:item);
  if (garmentReadiness(items).length) return {rows:[],baseline:0};
  const target = prefs.seasons.includes('Hele jaar') ? seasons : prefs.seasons;
  const budget = prefs.budget === '' ? Infinity : Number(prefs.budget);
  const collection = prefs.collection ?? 'all';
  const candidates = poolOfItems.filter(candidate=>(collection === 'all' || candidate.collection === 'all' || candidate.collection === collection)
    && !feedback[candidate.id] && candidate.price <= budget
    && !prefs.exclusions.includes(candidate.material)
    && !items.some(owned=> signature(owned) === signature(candidate) && owned.material === candidate.material
      && owned.warmth === candidate.warmth));
  const baseline = buildLooks(items,prefs,target);
  const baselineCount = countLooks([...baseline.values()]);
  const rows = [];
  const virtual = [...items];
  const pool = [];
  let winner;
  for (const candidate of candidates) {
    const current=assess(candidate,items,baseline,prefs,target,feedback,trendSignals);
    if(!current.looks.length)continue;
    const order=current.looks.sort((a,b)=>Number(b.type==='new')-Number(a.type==='new') || b.score-a.score);
    const examples=[];
    const shown=new Set();
    for(const look of order){
      if(shown.has(look.key))continue;
      shown.add(look.key);
      examples.push(look);
      if(examples.length===3)break;
    }
    pool.push({item:candidate,examples,ownNew:countLooks(current.fresh),ownImproved:countLooks(current.enhanced),
      covered:target.filter(season=>current.looks.some(look=>look.season===season))});
    if(!winner||better(current,winner))winner=current;
  }
  while(winner&&rows.length<10){
    const index=pool.findIndex(row=>row.item.id===winner.item.id);
    const [standalone]=pool.splice(index,1);
    rows.push({...standalone,rank:rows.length+1,score:winner.score,effect:winner.effect,trend:winner.trend,
      fresh:winner.fresh,addedNew:countLooks(winner.fresh),addedImproved:countLooks(winner.enhanced)});
    virtual.push(winner.item);
    for(const [key,look] of winner.candidateLooks){
      if((baseline.get(key)?.score??0)<look.score)baseline.set(key,look);
    }
    winner=undefined;
    if(rows.length===10)break;
    for(const {item} of pool){
      const current=assess(item,virtual,baseline,prefs,target,feedback,trendSignals);
      if(current.looks.length&&(!winner||better(current,winner)))winner=current;
    }
  }
  return {rows,baseline:baselineCount};
}

function better(a,b){
  return a.score>b.score || (a.score===b.score&&alphabetic(a.item.name,b.item.name)<0);
}
