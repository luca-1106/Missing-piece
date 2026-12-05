export const unknownMaterialLook='Weet ik niet';

const matte='Glad en mat';
const sheen='Glad met glans';
const linen='Linnenlook';
const denim='Denim';
const cord='Corduroy';
const fine='Fijngebreid';
const chunky='Grofgebreid';
const jersey='Soepele jersey';
const fleece='Zacht en pluizig';
const woven='Geweven met structuur';
const quilted='Gewatteerd';
const smoothLeather='Glad leerachtig';
const suede='Suèdeachtig';

const materialLookProfiles={
  coat:[matte,woven,quilted,fleece,cord,smoothLeather,denim],
  shoes:[smoothLeather,suede,'Lakglans','Canvas of geweven','Mesh','Rubberachtig'],
  trousers:[matte,denim,cord,linen,woven,jersey],
  tee:[matte,jersey,'Geribd',fine,sheen],
  shirt:[matte,woven,linen,denim,cord,'Zacht geborsteld'],
  blouse:[matte,linen,sheen,'Licht doorschijnend',woven],
  knit:[fine,chunky,'Kabelgebreid','Geribd','Gladde sweatstof',fleece],
  cardigan:[fine,chunky,matte,woven,cord,quilted,denim],
  blazer:[matte,woven,linen,cord,'Fluweelachtig',sheen],
  skirt:[matte,denim,cord,linen,sheen,woven],
  dress:[matte,linen,sheen,fine,jersey,'Licht doorschijnend'],
  set:[matte,woven,linen,denim,sheen,jersey]
};

const modelLookProfiles={
  coat:[
    [['Pufferjack','Gewatteerd jack'],[quilted,matte,sheen]],
    [['Spijkerjack'],[denim,matte,woven]],
    [['Leren jas','Imitatieleren jas'],[smoothLeather,suede,'Lakglans']],
    [['Imitatiefurjas'],[fleece,'Fluweelachtig',woven]],
    [['Wollen mantel','Peacoat','Dufflecoat'],[matte,woven,'Zacht geborsteld']]
  ],
  shoes:[
    [['Sneakers','Wandelschoenen'],['Canvas of geweven','Mesh',smoothLeather,suede]],
    [['Loafers','Nette veterschoenen','Derby’s','Oxfords','Monk straps','Pumps','Haksandalen','Chelsea boots','Chukka boots','Overknee-laarzen'],[smoothLeather,suede,'Lakglans','Canvas of geweven']],
    [['Slippers','Sandalen','Clogs','Espadrilles'],[smoothLeather,suede,'Canvas of geweven','Rubberachtig','Gevlochten']]
  ],
  trousers:[
    [['Jeans'],[denim,matte,woven]],
    [['Corduroybroek'],[cord,woven,matte]],
    [['Linnen broek'],[linen,matte,woven]],
    [['Pantalon','Chino'],[matte,woven,linen,cord]],
    [['Joggingbroek','Legging'],[jersey,'Gladde sweatstof',fleece,matte]]
  ],
  tee:[[['Polo','Rugbyshirt'],['Piqué met structuur',matte,jersey,fine]]],
  shirt:[
    [['Linnen overhemd'],[linen,woven,matte]],
    [['Denim overhemd'],[denim,woven,matte]],
    [['Flanellen overhemd'],['Zacht geborsteld',woven,matte]],
    [['Popeline overhemd','Klassiek overhemd','Smokingoverhemd','Oxfordoverhemd'],[matte,woven,sheen]]
  ],
  blouse:[[['Satijnen blouse'],[sheen,matte,'Licht doorschijnend']]],
  knit:[
    [['Hoodie','Sweatshirt','Fleece trui'],['Gladde sweatstof',fleece,fine,jersey]],
    [['Kabeltrui'],['Kabelgebreid',chunky,fine]]
  ],
  cardigan:[
    [['Gebreid vest','Lang vest','Bolero'],[fine,chunky,'Kabelgebreid','Geribd',fleece]],
    [['Casual overshirt'],[matte,woven,cord,denim,linen,'Zacht geborsteld']],
    [['Bodywarmer'],[quilted,matte,fleece]]
  ],
  blazer:[[['Smokingjasje'],[matte,sheen,'Fluweelachtig',woven]]],
  skirt:[
    [['Denim rok'],[denim,matte,woven]],
    [['Satijnen rok'],[sheen,matte,'Licht doorschijnend']]
  ],
  dress:[
    [['Gebreide jurk','Trui-jurk'],[fine,chunky,'Geribd',jersey]],
    [['Avondjurk','Cocktailjurk','Slipdress'],[sheen,matte,'Fluweelachtig','Licht doorschijnend']]
  ],
  set:[
    [['Pak','Smoking'],[matte,woven,linen,'Fluweelachtig',sheen]],
    [['Tuinbroek'],[denim,matte,cord,woven]]
  ]
};

const fallbackProfile={top:'shirt',bottom:'trousers',dress:'set',shoes:'shoes',layer:'coat'};

export function materialLooksFor(groupId,category,kind){
  const special=Object.hasOwn(modelLookProfiles,groupId)&&modelLookProfiles[groupId].find(([models])=>models.includes(kind));
  if(special)return special[1];
  if(Object.hasOwn(materialLookProfiles,groupId))return materialLookProfiles[groupId];
  return Object.hasOwn(fallbackProfile,category)?materialLookProfiles[fallbackProfile[category]]:[matte,woven,sheen];
}
