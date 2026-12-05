import test from 'node:test';
import assert from 'node:assert/strict';
import {materials} from '../dist/catalog.js';
import {materialLooksFor,unknownMaterialLook,describeMaterialLooks} from '../dist/material-looks.js';
import {groupsFor,typesFor,fitsFor,garmentFromChoices,newGarmentType,rememberGarmentChoices,findGarmentChoice,garmentChoicesForItem,mergeGarmentDetails,customCategoryAvailable,outfitRoles} from '../dist/garments.js';

test('garment options are selected for the wardrobe before showing categories',()=>{
  assert.deepEqual(groupsFor('all'),[]);
  assert.ok(groupsFor('women').some(group=>group.id==='dress'));
  assert.ok(!groupsFor('men').some(group=>group.id==='dress'));
  const shoes=groupsFor('women').find(group=>group.id==='shoes');
  assert.ok(typesFor(shoes,'women').some(([label])=>label==='Pumps'));
  assert.ok(!typesFor(shoes,'men').some(([label])=>label==='Pumps'));
  assert.deepEqual(typesFor(undefined,'men'),[]);
});
test('a coat and trousers have model-specific cuts and shoes have no fit question',()=>{
  const material={fabric:'Katoen',shade:'Donkerblauw'};
  const chino=garmentFromChoices({...material,groupId:'trousers',type:'Chino',cut:'Tapered'},'men');
  assert.equal(chino.suggestedName,'Chino · Donkerblauw · Katoen · Tapered');
  assert.equal(chino.cat,'bottom');
  assert.equal(chino.fit,'Recht');
  assert.equal(chino.color,'navy');
  const parka=garmentFromChoices({...material,groupId:'coat',type:'Parka',cut:'Oversized'},'women');
  assert.equal(parka.warmth,2);
  assert.equal(parka.fit,'Ruim');
  const shoes=garmentFromChoices({fabric:'Leer',shade:'Cognac',groupId:'shoes',type:'Loafers'},'men');
  assert.equal(shoes.cat,'shoes');
  assert.equal(shoes.suggestedName,'Loafers · Cognac · Leer');
  assert.equal(garmentFromChoices({...material,groupId:'shoes',type:'Loafers',cut:'Tapered'},'men'),null);
});
test('fit is optional and a custom model is supported with a usable default name',()=>{
  const draft={fabric:'Weet ik niet',shade:'Ecru',groupId:'shoes',type:newGarmentType,customType:' Klompsneakers '};
  const item=garmentFromChoices(draft,'women');
  assert.equal(item.suggestedName,'Klompsneakers · Ecru');
  assert.equal(item.fit,'Recht');
  assert.equal(item.material,'Anders');
  assert.equal(garmentFromChoices({...draft,customType:'   '},'women'),null);
});

test('visual cut is offered only for models that can have different silhouettes',()=>{
  const find=id=>groupsFor('women').find(group=>group.id===id);
  assert.deepEqual(fitsFor(find('shoes'),'Sneakers'),[]);
  assert.deepEqual(fitsFor(find('trousers'),'Legging'),[]);
  assert.ok(fitsFor(find('trousers'),'Jeans').some(([label])=>label==='Flared'));
  assert.ok(!fitsFor(find('trousers'),'Chino').some(([label])=>label==='Flared'));
  assert.deepEqual(fitsFor(find('skirt'),'Kokerrok'),[]);
  assert.ok(fitsFor(find('skirt'),'Midi-rok').some(([label])=>label==='A-lijn'));
});


test('a personal category requires a model and remembers both choices with all visual fits',()=>{
  const customGroup={id:'custom-dance',label:'Dansoutfits voor een feest',cat:'dress'};
  const draft={customGroup,groupId:customGroup.id,type:newGarmentType,
    customType:'  Franjejurk ',fabric:'Zijde',shade:'Bordeaux',cut:'A-lijn'};
  const pending={groups:[customGroup]};
  assert.equal(garmentFromChoices(draft,'women'),null);
  assert.equal(garmentFromChoices({...draft,customType:''},'women',pending),null);
  const item=garmentFromChoices(draft,'women',pending);
  assert.equal(item.suggestedName,'Franjejurk · Bordeaux · Zijde · A-lijn');
  assert.equal(item.cat,'dress');
  const saved=JSON.parse(JSON.stringify(rememberGarmentChoices(undefined,draft,item)));
  assert.deepEqual(rememberGarmentChoices(saved,draft,item),saved);
  const group=groupsFor('women',saved).find(entry=>entry.id===customGroup.id);
  for(const standard of groupsFor('women')){
    for(const [type] of typesFor(standard,'women')){
      for(const [label] of fitsFor(standard,type)){
        assert.ok(fitsFor(group,'Franjejurk').some(([fit])=>fit===label),label);
      }
    }
  }
  assert.deepEqual(findGarmentChoice(typesFor(group,'women',saved),'franjejurk'),['Franjejurk',1,1]);
  assert.deepEqual(garmentFromChoices({...draft,type:'Franjejurk',customType:''},'women',saved),item);
});

test('a personal model inherits its category fits and is only shown in that category',()=>{
  const draft={type:newGarmentType,customType:'Zomers model',fabric:'Canvas',shade:'Ecru'};
  const shoe=garmentFromChoices({...draft,groupId:'shoes'},'men');
  assert.ok(shoe);
  const saved=rememberGarmentChoices(undefined,draft,shoe);
  const groups=groupsFor('men',saved);
  const shoes=groups.find(group=>group.id==='shoes');
  const trousers=groups.find(group=>group.id==='trousers');
  assert.deepEqual(fitsFor(shoes,'Zomers model'),[]);
  assert.ok(findGarmentChoice(typesFor(shoes,'men',saved),'Zomers model'));
  assert.equal(findGarmentChoice(typesFor(trousers,'men',saved),'Zomers model'),undefined);
  assert.ok(garmentFromChoices({...draft,groupId:'trousers',cut:'Wide leg'},'men'));
  assert.equal(garmentFromChoices({...draft,groupId:'shoes',cut:'Wide leg'},'men'),null);
});

test('daily outfits retain casual models and omit sportswear, swimwear and costumes',()=>{
  const groups=groupsFor('women');
  assert.ok(!groups.some(group=>['active','swim'].includes(group.id)));
  for(const [id,present,excluded] of [
    ['shoes','Sneakers','Hardloopschoenen'],
    ['trousers','Joggingbroek','Fietsbroek'],
    ['tee','Rugbyshirt','Sportshirt']
  ]){
    const choices=typesFor(groups.find(group=>group.id===id),'women');
    assert.ok(findGarmentChoice(choices,present));
    assert.equal(findGarmentChoice(choices,excluded),undefined);
  }
  assert.equal(garmentFromChoices({groupId:'other',type:newGarmentType,customType:' Verkleedkostuum ',fabric:'Katoen',shade:'Zwart'},'women'),null);
});


test('editing round-trips the exact garment choices and preserves independent metadata',()=>{
  const details=garmentFromChoices({groupId:'knit',type:'Fijngebreide trui',fabric:'Kasjmier',shade:'Ecru',cut:'Relaxed fit'},'men');
  const prior={...mergeGarmentDetails(null,details),id:'old',name:'Mijn trui',photo:'image',styles:['Casual'],warmth:1,form:3};
  const choices=garmentChoicesForItem(prior);
  assert.deepEqual(mergeGarmentDetails(prior,garmentFromChoices(choices,'men')),prior);
  const updated=mergeGarmentDetails(prior,garmentFromChoices({...choices,fabric:'Linnen',shade:'Antraciet',cut:'Slim fit'},'men'));
  assert.equal(updated.fabric,'Linnen');
  assert.equal(updated.shade,'Antraciet');
  assert.equal(updated.fit,'Aansluitend');
  assert.equal(updated.form,3);
  assert.equal(updated.id,'old');
  assert.equal(updated.photo,'image');
  assert.deepEqual(updated.styles,['Casual']);
});

test('legacy clothing retains its record and can be classified using the shared choices',()=>{
  const legacy={id:'legacy',name:'Mijn schoenen',cat:'shoes',color:'bruin',material:'Leer',fit:'Ruim',warmth:0,form:2};
  assert.deepEqual(mergeGarmentDetails(legacy,null),legacy);
  const details=garmentFromChoices({...garmentChoicesForItem(legacy),groupId:'shoes',type:'Loafers',shade:'Cognac'},'men');
  const item=mergeGarmentDetails(legacy,details);
  assert.equal(item.fit,'Recht');
  assert.equal(item.kind,'Loafers');
  assert.equal(item.shade,'Cognac');
});


test('a multicolored garment needs a main shade and keeps it for outfit matching',()=>{
  const draft={groupId:'tee',type:'Grafisch T-shirt',fabric:'Katoen',multicolor:true};
  assert.equal(garmentFromChoices(draft,'men'),null);
  const item=garmentFromChoices({...draft,shade:'Kobaltblauw'},'men');
  assert.equal(item.suggestedName,'Grafisch T-shirt · Meerkleurig (Kobaltblauw) · Katoen');
  assert.equal(item.multicolor,true);
  assert.equal(item.color,'blauw');
  assert.equal(item.shade,'Kobaltblauw');
  const choices=garmentChoicesForItem(item);
  assert.equal(choices.multicolor,true);
  const changed=garmentFromChoices({...choices,multicolor:false,shade:'Bordeaux'},'men');
  assert.equal(mergeGarmentDetails(item,changed).multicolor,false);
  assert.equal(changed.color,'bordeaux');
});


test('both wardrobes omit the removed categories, including equivalent custom choices',()=>{
  const customAccessory={id:'custom-jewelry',label:'Sieraden',cat:'accessory'};
  for(const profile of ['women','men']){
    const groups=groupsFor(profile,{groups:[customAccessory]});
    for(const id of ['accessory','underwear','sleep','other',customAccessory.id]){
      assert.ok(!groups.some(group=>group.id===id),id);
    }
    assert.ok(!Object.hasOwn(outfitRoles,'accessory'));
    for(const label of ['Accessoire','Accessoires','Ondergoed','Thermokleding','Nachtkleding','Overige kleding']){
      assert.equal(customCategoryAvailable(label,profile),false,label);
    }
  }
});

test('both wardrobe profiles show their own models and share everyday basics',()=>{
  const options=profile=>groupsFor(profile).flatMap(group=>typesFor(group,profile).map(([label])=>label));
  const men=options('men'),women=options('women');
  for(const label of ['Legging','Top','Tanktop','Cropped top','Pumps','Muiltjes','Jumpsuit','Playsuit']){
    assert.ok(women.includes(label),label);
    assert.ok(!men.includes(label),label);
  }
  for(const label of ['Mouwloos shirt','Smoking','Smokingjasje','Smokingoverhemd']){
    assert.ok(men.includes(label),label);
    assert.ok(!women.includes(label),label);
  }
  for(const label of ['Jeans','Sneakers','Linnen overhemd','Blazer','Pak','Polo']){
    assert.ok(men.includes(label)&&women.includes(label),label);
  }
  assert.equal(groupsFor('men').find(group=>group.id==='tee').label,'T-shirt');
  assert.equal(groupsFor('men').find(group=>group.id==='set').label,'Pak of set');
  assert.equal(groupsFor('women').find(group=>group.id==='tee').label,'T-shirt of top');
  assert.equal(customCategoryAvailable('Top','men'),false);
  assert.equal(customCategoryAvailable('T-shirt of top','men'),false);
  const draft={groupId:'trousers',type:newGarmentType,customType:'legging',fabric:'Katoen',shade:'Zwart'};
  assert.equal(garmentFromChoices(draft,'men'),null);
  const own={models:[{groupId:'tee',label:'Smokingoverhemd'}]};
  const tee=groupsFor('women',own).find(group=>group.id==='tee');
  assert.ok(!typesFor(tee,'women',own).some(([label])=>label==='Smokingoverhemd'));
});


test('corduroy is a selectable fabric and an independent advice material',()=>{
  assert.ok(materials.includes('Corduroy'));
  for(const [groupId,type,collection] of [
    ['trousers','Corduroybroek','men'],['shirt','Casual overhemd','men'],['cardigan','Casual overshirt','women'],
    ['blazer','Blazer','women'],['coat','Overgangsjas','men'],['skirt','Midi-rok','women']
  ]){
    const item=garmentFromChoices({groupId,type,fabric:'Corduroy',shade:'Donkerbruin'},collection);
    assert.equal(item?.material,'Corduroy',type);
    assert.match(item.suggestedName,/Corduroy$/);
    assert.equal(garmentChoicesForItem(item).fabric,'Corduroy');
  }
});


test('every selectable model has a short material look list and distinctive models get their own options',()=>{
  for(const collection of ['men','women']){
    for(const group of groupsFor(collection)){
      for(const [kind] of typesFor(group,collection)){
        const options=materialLooksFor(group.id,group.cat,kind);
        assert.ok(options.length>=3&&options.length<=7,kind);
        assert.equal(new Set(options).size,options.length,kind);
        assert.ok(!options.includes(unknownMaterialLook),kind);
        assert.ok(describeMaterialLooks(options).every(({visibleCues})=>visibleCues?.length>10),kind);
      }
    }
  }
  assert.equal(materialLooksFor('trousers','bottom','Corduroybroek')[0],'Corduroy');
  assert.equal(materialLooksFor('shirt','top','Linnen overhemd')[0],'Linnenlook');
  assert.equal(materialLooksFor('knit','top','Kabeltrui')[0],'Kabelgebreid');
  assert.ok(!materialLooksFor('shoes','shoes','Loafers').includes('Mesh'));
  assert.ok(materialLooksFor('shoes','shoes','Sneakers').includes('Mesh'));
  assert.deepEqual(materialLooksFor('custom-1','bottom','Eigen model'),materialLooksFor('trousers','bottom'));
});

test('a visual look and a label are stored independently, and an unknown look is valid',()=>{
  const draft={groupId:'knit',type:'Trui met ronde hals',shade:'Ecru',materialLook:'Fijngebreid'};
  const wool=garmentFromChoices({...draft,fabric:'Wol'},'men');
  const polyester=garmentFromChoices({...draft,fabric:'Polyester'},'men');
  assert.equal(wool.suggestedName,polyester.suggestedName);
  assert.equal(wool.material,'Wol');
  assert.equal(polyester.material,'Synthetisch');
  assert.equal(garmentFromChoices(draft,'men').material,'Anders');
  assert.equal(garmentChoicesForItem(polyester).materialLook,'Fijngebreid');
  assert.equal(garmentFromChoices({...draft,materialLook:unknownMaterialLook},'men').materialLook,unknownMaterialLook);
  assert.equal(garmentFromChoices({...draft,materialLook:'Lakglans'},'men'),null);
});
