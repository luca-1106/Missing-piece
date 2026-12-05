import {isEverydayGarment} from './garment-scope.js';
import {materialLooksFor,unknownMaterialLook} from './material-looks.js';

const tops=[['Slim fit','Aansluitend'],['Regular fit','Recht'],['Relaxed fit','Ruim'],['Oversized','Ruim']];
const bottoms=[['Skinny','Aansluitend'],['Slim fit','Aansluitend'],['Straight leg','Recht'],['Tapered','Recht'],['Wide leg','Ruim'],['Relaxed fit','Ruim'],['Flared','Recht']];
const dresses=[['Aansluitend','Aansluitend'],['Recht','Recht'],['A-lijn','Recht'],['Losvallend','Ruim']];
const tailored=[['Getailleerd','Aansluitend'],['Recht','Recht'],['Oversized','Ruim']];
const skirtCuts=[['Recht','Recht'],['A-lijn','Recht'],['Wijd uitlopend','Ruim']];
const shortCuts=[['Aansluitend','Aansluitend'],['Rechte pijpen','Recht'],['Wijde pijpen','Ruim']];
const trouserCuts=[['Slim fit','Aansluitend'],['Straight leg','Recht'],['Tapered','Recht'],['Wide leg','Ruim']];
const fitProfiles={tops,bottoms,dresses,tailored,skirtCuts,shortCuts,trouserCuts,none:[]};

export const garmentGroups=[
  {id:'coat',label:'Jas',cat:'layer',fits:tops,types:[
    ['Parka',2,1],['Pufferjack',2,1],['Wollen mantel',2,3],['Trenchcoat',1,3],['Spijkerjack',1,1],
    ['Bomberjack',1,1],['Leren jas',1,2],['Softshelljas',1,0],['Gewatteerd jack',2,1],['Overgangsjas',1,2],['Dufflecoat',2,2],['Peacoat',2,3],['Anorak',1,1],['Windjack',1,0],['Harringtonjack',1,2],['Imitatieleren jas',1,2],['Imitatiefurjas',2,2],['Cape',1,3,null,'none']]},
  {id:'shoes',label:'Schoenen',cat:'shoes',fits:[],types:[
    ['Sneakers',1,1],['Loafers',1,3],['Nette veterschoenen',1,4],['Enkellaarzen',2,2],['Hoge laarzen',2,2],
    ['Chelsea boots',1,2],['Wandelschoenen',2,0],['Sandalen',0,1],['Slippers',0,0],
    ['Pumps',1,4,'women'],['Ballerina’s',1,2,'women'],['Muiltjes',0,2,'women'],['Espadrilles',0,1],['Clogs',1,1],['Bootschoenen',1,2],['Derby’s',1,3],['Oxfords',1,4],['Monk straps',1,3],['Chukka boots',1,2],['Hardloopschoenen',1,0],['Haksandalen',0,3,'women'],['Overknee-laarzen',2,3,'women']]},
  {id:'trousers',label:'Broek',cat:'bottom',fits:bottoms,types:[
    ['Jeans',1,1],['Chino',1,2,null,'trouserCuts'],['Pantalon',1,3,null,'trouserCuts'],['Joggingbroek',1,0,null,'trouserCuts'],['Cargobroek',1,1,null,'trouserCuts'],
    ['Linnen broek',0,2,null,'trouserCuts'],['Korte broek',0,1,null,'shortCuts'],['Bermuda',0,2,null,'shortCuts'],['Legging',0,0,'women','none'],['Corduroybroek',2,2],['Culotte',1,2,'women','none'],['Palazzobroek',1,2,'women','none'],['Fietsbroek',0,0,null,'none'],['Trainingsbroek',1,0,null,'trouserCuts']]},
  {id:'tee',label:'T-shirt of top',menLabel:'T-shirt',cat:'top',fits:tops,types:[
    ['T-shirt met ronde hals',0,1],['T-shirt met V-hals',0,1],['Longsleeve',1,1],['Mouwloos shirt',0,1,'men'],['Tanktop',0,1,'women'],
    ['Polo',0,2],['Sportshirt',0,0],['Top',0,1,'women'],['Cropped top',0,1,'women'],['Spaghettitop',0,2,'women'],['Haltertop',0,2,'women'],['Bandeautop',0,2,'women'],['Peplumtop',0,2,'women','none'],['Bodysuit',0,2,'women','none'],['Henley',1,1],['Rugbyshirt',1,1],['Grafisch T-shirt',0,1]]},
  {id:'shirt',label:'Overhemd',cat:'top',fits:tops,types:[
    ['Oxfordoverhemd',1,2],['Popeline overhemd',0,3],['Flanellen overhemd',2,1],['Linnen overhemd',0,2],
    ['Overhemd met korte mouwen',0,2],['Casual overhemd',1,1],['Klassiek overhemd',1,3],['Denim overhemd',1,1],['Smokingoverhemd',1,4,'men'],['Overhemd met camp-kraag',0,2],['Overhemd met opstaande kraag',0,2]]},
  {id:'blouse',label:'Blouse',cat:'top',audience:'women',fits:tops,types:[
    ['Klassieke blouse',0,3],['Satijnen blouse',0,3],['Wikkelblouse',0,2],['Tunicablouse',0,2],['Blouse met pofmouwen',0,2],['Strikblouse',0,3],['Peplumblouse',0,2,null,'none'],['Mouwloze blouse',0,2]]},
  {id:'knit',label:'Trui of sweater',cat:'top',fits:tops,types:[
    ['Trui met ronde hals',2,2],['Trui met V-hals',2,2],['Coltrui',2,2],['Kabeltrui',2,2],
    ['Sweatshirt',1,1],['Hoodie',2,1],['Fijngebreide trui',1,2],['Quarter-zip',1,2],['Spencer',1,2],['Gebreide polo',1,2],['Fleece trui',2,0]]},
  {id:'cardigan',label:'Vest of overshirt',cat:'layer',fits:tops,types:[
    ['Gebreid vest',2,2],['Casual overshirt',1,1],['Ritsvest',1,1],['Bodywarmer',2,1],['Gilet',1,3,null,'tailored'],['Capuchonvest',1,1],['Lang vest',2,2],['Bolero',1,3,'women']]},
  {id:'blazer',label:'Blazer of colbert',cat:'layer',fits:tailored,types:[
    ['Blazer',1,3],['Colbert',1,3],['Double-breasted blazer',1,3],['Smokingjasje',1,4,'men']]},
  {id:'skirt',label:'Rok',cat:'bottom',audience:'women',fits:skirtCuts,types:[
    ['Minirok',0,1],['Midi-rok',1,2],['Maxirok',1,2],['Kokerrok',1,3,null,'none'],['Plooirok',1,2],['Wikkelrok',0,2],['A-lijnrok',1,2,null,'none'],['Denim rok',1,1],['Satijnen rok',0,3],['Skort',0,1]]},
  {id:'dress',label:'Jurk',cat:'dress',audience:'women',fits:dresses,types:[
    ['Mini-jurk',0,2],['Midi-jurk',1,2],['Maxi-jurk',1,2],['Blousejurk',1,2],['Wikkeljurk',0,2],
    ['Gebreide jurk',2,2],['Cocktailjurk',0,3],['Avondjurk',1,4],['Slipdress',0,3],['Kokerjurk',1,3,null,'none'],['A-lijnjurk',1,2,null,'none'],['Strandjurk',0,1],['Trui-jurk',2,1]]},
  {id:'set',label:'Pak, set of jumpsuit',menLabel:'Pak of set',cat:'dress',fits:tops,types:[
    ['Pak',1,3,null,'tailored'],['Smoking',1,4,'men','tailored'],['Bijpassende set',1,2,null,'none'],['Jumpsuit',1,2,'women','dresses'],['Tuinbroek',1,1,null,'trouserCuts'],['Playsuit',0,1,'women','dresses'],['Tuniekset',1,2,null,'dresses'],['Abaya',1,3,'women','dresses'],['Salwar kameez',1,3,null,'dresses'],['Sari',0,3,'women','none'],['Kaftan',0,2,null,'dresses'],['Kimono',1,2,null,'none'],['Jilbab',1,2,'women','dresses']]},
  {id:'accessory',label:'Accessoire',cat:'accessory',fits:[],types:[
    ['Riem',0,2],['Tas',0,2],['Sjaal',1,2],['Muts',1,1],['Pet',0,1],['Hoed',0,2],['Stropdas',0,4],['Pochet',0,4],['Zonnebril',0,2],['Handschoenen',1,2],['Sieraden',0,3],['Horloge',0,3],
    ['Hoofddoek',0,2],['Panty',1,2],['Sokken',1,1],['Vlinderdas',0,4],['Bretels',0,3],
    ['Schoudertas',0,2],['Rugzak',0,1],['Handtas',0,2],['Clutch',0,3],['Heuptas',0,1]]},
  {id:'active',label:'Sportkleding',cat:'dress',fits:[],types:[
    ['Trainingspak',1,0,null,'tops'],['Sportieve set',0,0],['Hardloopset',0,0],['Ski-outfit',2,0,null,'tops'],['Fietsoutfit',0,0],['Tennisoutfit',0,0]]},
  {id:'swim',label:'Zwemkleding',cat:'dress',wardrobeOnly:true,fits:[],types:[
    ['Zwembroek',0,0,'men','shortCuts'],['Zwembroekslip',0,0,'men'],['Badpak',0,0,'women'],['Bikini',0,0,'women'],
    ['Tankini',0,0,'women'],['Rashguard',0,0,null,'tops'],['Wetsuit',1,0]]},
  {id:'sleep',label:'Nacht- en loungekleding',cat:'dress',wardrobeOnly:true,fits:[],types:[
    ['Pyjama',1,1,null,'tops'],['Nachthemd',0,1,null,'dresses'],['Badjas',1,1,null,'tops'],['Loungeset',1,1,null,'tops'],['Onesie',2,1,null,'tops']]},
  {id:'underwear',label:'Ondergoed en thermokleding',cat:'accessory',wardrobeOnly:true,fits:[],types:[
    ['Boxershort',0,0,'men'],['Slip',0,0],['Bh',0,0,'women'],['Sport-bh',0,0,'women'],['Bralette',0,0,'women'],['String',0,0,'women'],
    ['Thermoshirt',2,0,null,'tops'],['Thermobroek',2,0],['Ondershirt',0,0,null,'tops'],['Onderjurk',0,0,'women']]},
  {id:'other',label:'Overige kleding',cat:'accessory',wardrobeOnly:true,fits:[],types:[
    ['Kostuum',1,2,null,'tops'],['Schort',0,1],['Uniform',1,2,null,'tops']]}
];

export const fabricChoices=[
  ['Katoen','Katoen'],['Linnen','Linnen'],['Denim','Denim'],['Corduroy','Corduroy'],['Wol','Wol'],['Merinowol','Wol'],['Kasjmier','Wol'],
  ['Leer','Leer'],['Suède','Suède'],['Zijde','Zijde'],['Viscose','Synthetisch'],['Lyocell','Synthetisch'],
  ['Polyester','Synthetisch'],['Nylon','Synthetisch'],['Kunstleer','Synthetisch'],['Canvas','Katoen'],
  ['Rubber','Synthetisch'],['Materiaalmix','Anders'],['Anders','Anders'],['Weet ik niet','Anders']
];
export const colorChoices=[
  ['Zwart','zwart'],['Wit','wit'],['Ecru','ecru'],['Beige','beige'],['Lichtgrijs','grijs'],['Antraciet','grijs'],
  ['Donkerblauw','navy'],['Lichtblauw','blauw'],['Kobaltblauw','blauw'],['Donkerbruin','bruin'],['Cognac','bruin'],
  ['Olijfgroen','groen'],['Donkergroen','groen'],['Bordeaux','bordeaux'],['Rood','rood'],['Roze','roze'],
  ['Oranje','oranje'],['Geel','geel'],['Paars','paars']
];

export function garmentColorLabel(shade,multicolor){
  return multicolor?`Meerkleurig (${shade})`:shade;
}

const visualCuts=[...new Map(Object.values(fitProfiles).flat().map(option=>[option[0],option])).values()];
export const newGarmentGroup='__new_group';
export const newGarmentType='__new_type';
export const customLabel=value=>String(value??'').trim().replace(/\s+/g,' ').slice(0,40);
const sameLabel=(a,b)=>a.localeCompare(b,'nl',{sensitivity:'base'})===0;
const libraryList=(library,key)=>Array.isArray(library?.[key])?library[key]:[];
const removedGroups=new Set(['accessory','sleep','underwear','other']);
export const outfitRoles={top:'Als bovenstuk',bottom:'Als broek of rok',dress:'Als complete outfit',
  shoes:'Als schoenen',layer:'Als jas of extra laag'};
const removedCategoryNames=['Accessoires','Nachtkleding','Loungekleding','Ondergoed','Thermokleding','Ondergoed/thermo'];
const groupAvailable=(group,collection)=>!removedGroups.has(group.id)
  &&isEverydayGarment({groupId:group.id})&&(!group.audience||group.audience===collection);
const modelAvailable=(kind,audience,collection)=>isEverydayGarment({kind})&&(!audience||audience===collection);

export function customCategoryAvailable(label,collection){
  if(!customModelAvailable(label,collection)
    ||removedCategoryNames.some(name=>sameLabel(name,label)))return false;
  return !garmentGroups.some(group=>sameLabel(group.label,label)&&(!groupAvailable(group,collection)||(collection==='men'&&group.menLabel)));
}

export function customModelAvailable(kind,collection){
  if(!kind||kind===newGarmentType||sameLabel(kind,'Anders')||!isEverydayGarment({kind}))return false;
  const known=garmentGroups.flatMap(group=>group.types.filter(([label])=>sameLabel(label,kind)).map(model=>({group,model})));
  return !known.length||known.some(({group,model})=>groupAvailable(group,collection)&&modelAvailable(kind,model[3],collection));
}

export function groupsFor(collection,library={}){
  if(!['men','women'].includes(collection))return [];
  const personal=libraryList(library,'groups').filter(group=>typeof group?.id==='string'&&group.id.startsWith('custom-')
    &&typeof group.label==='string'&&customCategoryAvailable(group.label,collection)&&Object.hasOwn(outfitRoles,group.cat));
  const standard=garmentGroups.filter(group=>groupAvailable(group,collection));
  return [...standard.map(group=>collection==='men'&&group.menLabel?{...group,label:group.menLabel}:group),
    ...personal.map(group=>({...group,fits:visualCuts,types:[]}))];
}
export function typesFor(group,collection,library={}){
  if(!group||!['men','women'].includes(collection)||!groupAvailable(group,collection))return [];
  const stored=libraryList(library,'models').filter(entry=>entry?.groupId===group.id&&typeof entry.label==='string');
  const types=group.types.filter(([kind,,,audience])=>modelAvailable(kind,audience,collection));
  for(const entry of stored){
    if(customModelAvailable(entry.label,collection)&&!types.some(([label])=>sameLabel(label,entry.label)))types.push([entry.label,1,1]);
  }
  return [...types,[newGarmentType,1,1]];
}

export function findGarmentChoice(choices,label,labelOf=value=>value[0]){
  return choices.find(value=>sameLabel(labelOf(value),label));
}
export function rememberGarmentChoices(library={},draft,item){
  const groups=[...libraryList(library,'groups')];
  const models=[...libraryList(library,'models')];
  if(draft.customGroup?.id===item.groupId&&!groups.some(group=>group.id===item.groupId)){
    groups.push(draft.customGroup);
  }
  if(draft.type===newGarmentType&&!models.some(model=>model.groupId===item.groupId&&sameLabel(model.label,item.kind))){
    models.push({groupId:item.groupId,label:item.kind});
  }
  return {groups,models};
}

export function fitsFor(group,type){
  if(!group||!type)return [];
  const profile=group.types.find(entry=>entry[0]===type)?.[4];
  return profile?fitProfiles[profile]:group.fits;
}
const modelFits={
  Legging:'Aansluitend',Fietsbroek:'Aansluitend',Bodysuit:'Aansluitend',Kokerjurk:'Aansluitend',Kokerrok:'Aansluitend',
  Culotte:'Ruim',Palazzobroek:'Ruim',Cape:'Ruim'
};
export const defaultFitFor=type=>Object.hasOwn(modelFits,type)?modelFits[type]:'Recht';

export function garmentFromChoices(draft,collection,library={}){
  const group=groupsFor(collection,library).find(entry=>entry.id===draft.groupId);
  const type=typesFor(group,collection,library).find(entry=>entry[0]===draft.type);
  const fabric=fabricChoices.find(entry=>entry[0]===draft.fabric);
  const color=colorChoices.find(entry=>entry[0]===draft.shade);
  if(!type||!color||(!draft.materialLook&&(draft.materialLook!==undefined||!fabric)))return null;
  const cut=fitsFor(group,draft.type).find(entry=>entry[0]===draft.cut);
  if(draft.cut&&!cut)return null;
  const kind=type[0]===newGarmentType?customLabel(draft.customType):type[0];
  if(type[0]===newGarmentType&&!customModelAvailable(kind,collection))return null;
  const {materialLook}=draft;
  if(materialLook&&materialLook!==unknownMaterialLook&&!materialLooksFor(group.id,group.cat,kind).includes(materialLook))return null;
  const multicolor=draft.multicolor===true;
  const materialName=materialLook&&materialLook!==unknownMaterialLook?materialLook:fabric?.[0];
  const nameParts=[kind,garmentColorLabel(color[0],multicolor),...(!materialName||[unknownMaterialLook,'Anders'].includes(materialName)?[]:[materialName]),...(cut?[cut[0]]:[])];
  const suggestedName=nameParts.reduce((name,part)=>name.length+part.length+3<=80?(name?name+' · ':'')+part:name,'');
  const warmth=type[1]===1&&['Linnen','Zijde'].includes(fabric?.[1])&&['top','bottom','dress'].includes(group.cat)?0:type[1];
  return {suggestedName,cat:group.cat,wardrobeOnly:group.wardrobeOnly===true,groupId:group.id,kind,fabric:fabric?.[0]??'',...(materialLook?{materialLook}:{}),shade:color[0],multicolor,
    cut:cut?.[0]??'',material:fabric?.[1]??'Anders',color:color[1],fit:cut?.[1]??defaultFitFor(type[0]),warmth,form:type[2]};
}


export function garmentChoicesForItem(item){
  return {
    groupId:item.groupId??'',type:item.kind??'',cut:item.cut??'',multicolor:item.multicolor===true,
    materialLook:item.materialLook,
    fabric:item.fabric??fabricChoices.find(([label])=>label===item.material)?.[0]??'',
    shade:item.shade??colorChoices.find(([,color])=>color===item.color)?.[0]??''
  };
}

export function mergeGarmentDetails(prior,details){
  if(!details)return prior;
  const {suggestedName,...item}=details;
  if(!prior)return item;
  const sameModel=prior.groupId===item.groupId&&prior.kind===item.kind&&prior.cat===item.cat;
  return {...prior,...item,
    ...(sameModel?{form:prior.form}:{}),
    ...(sameModel&&prior.fabric===item.fabric?{warmth:prior.warmth}:{}),
    ...(sameModel&&prior.cut===item.cut?{fit:prior.fit}:{})
  };
}
