import test from 'node:test';
import assert from 'node:assert/strict';
import {groupsFor,typesFor,fitsFor,garmentFromChoices} from '../dist/garments.js';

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
  const draft={fabric:'Weet ik niet',shade:'Ecru',groupId:'accessory',type:'Ander model',customType:' Haarband '};
  const item=garmentFromChoices(draft,'women');
  assert.equal(item.suggestedName,'Haarband · Ecru');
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
  for(const id of ['active','swim','sleep','underwear','other'])assert.ok(find(id));
});
