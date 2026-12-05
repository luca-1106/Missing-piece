import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,catalog,sample} from '../dist/catalog.js';
import {garmentReadiness,recommendations} from '../dist/engine.js';

const settings = overrides => ({...structuredClone(blank),...overrides});
const assess = (overrides = {}, feedback = {}, items = sample) => recommendations(items,settings(overrides),feedback);

test('incomplete closets have no advice, while a dress plus shoes is a valid start', () => {
  assert.deepEqual(garmentReadiness(sample.slice(0,1)),['schoenen','een broek of rok']);
  assert.deepEqual(assess({}, {}, sample.slice(0,1)),{rows:[],baseline:0});
  assert.deepEqual(garmentReadiness([catalog.find(i=>i.cat==='dress'),sample.find(i=>i.cat==='shoes')]),[]);
});
test('season changes the advice, and every example combines the purchase with owned items', () => {
  const summer = assess({seasons:['Zomer']});
  const winter = assess({seasons:['Winter']});
  assert.ok(summer.rows.length && winter.rows.length);
  assert.notEqual(summer.rows[0].item.id,winter.rows[0].item.id);
  for (const [result,season] of [[summer,'Zomer'],[winter,'Winter']]) {
    const ids = result.rows.map(row=>row.item.id);
    assert.ok(ids.length <= 10);
    assert.equal(new Set(ids).size,ids.length);
    result.rows.forEach((row,index)=>{
      assert.equal(row.rank,index+1);
      assert.deepEqual(row.covered,[season]);
      assert.ok(row.examples.length);
      for (const outfit of row.examples) {
        assert.equal(outfit.season,season);
        assert.equal(outfit.pieces.filter(piece=>piece.id===row.item.id).length,1);
        assert.ok(outfit.pieces.filter(piece=>piece.id!==row.item.id).every(piece=>sample.includes(piece)));
      }
    });
  }
});
test('budget and material exclusions are hard boundaries, including a zero budget', () => {
  const result = assess({budget:'85',exclusions:['Leer','Linnen','Suède']});
  assert.ok(result.rows.length);
  assert.ok(result.rows.every(({item})=>item.price<=85 && !['Leer','Linnen','Suède'].includes(item.material)));
  assert.equal(assess({budget:'0'}).rows.length,0);
});
test('reasoned feedback removes the piece, learns a contextual preference and can be reverted', () => {
  const initial = assess();
  const rejected = initial.rows[0].item;
  const selection = assess({}, {[rejected.id]:{item:rejected,reason:'Kleur spreekt me niet aan'}});
  assert.ok(selection.rows.length);
  assert.ok(!selection.rows.some(row=>row.item.id===rejected.id));
  for (const row of selection.rows.filter(row=>row.item.color===rejected.color)) assert.ok(row.effect>0);
  assert.deepEqual(assess().rows.map(row=>row.item.id),initial.rows.map(row=>row.item.id));
  const affected = catalog.find(i=>i.id==='c9');
  const other = {id:'old',cat:affected.cat,color:affected.color,form:affected.form,fit:affected.fit};
  const summer = assess({seasons:['Zomer']}).rows;
  const after = assess({seasons:['Zomer']},{old:{item:other,reason:'Kleur spreekt me niet aan'}}).rows;
  assert.ok(summer.some(row=>row.item.color===other.color));
  assert.ok(summer.filter(row=>row.item.color===other.color).every(before=>{
    const same = after.find(row=>row.item.id===before.item.id);
    return !same || (same.effect > 0 && same.rank >= before.rank);
  }));
});
test('multi-season totals deduplicate appearances', () => {
  const result = assess({seasons:['Lente','Herfst']});
  assert.ok(result.rows.length);
  for (const row of result.rows) {
    assert.ok(row.covered.every(season=>['Lente','Herfst'].includes(season)));
    assert.equal(row.addedNew,new Set(row.fresh.map(look=>look.key)).size);
  }
});

test('formal recommendations apply the dress code to the outer layer',()=>{
  const wardrobe=[sample[1],sample[4],sample[7]];
  const rows=assess({seasons:['Herfst'],occasions:['Formele gelegenheid'],budget:'65'}, {}, wardrobe).rows;
  assert.ok(rows.length);
  assert.ok(!rows.some(row=>row.item.id==='c27'));
  for(const row of rows)for(const look of row.examples){
    assert.ok(look.pieces.filter(piece=>piece.cat!=='accessory').every(piece=>piece.form>=2));
  }
});

test('saved climate, setting and waterproof flags have no effect on seasonal advice',()=>{
  const prefs={seasons:['Herfst'],occasions:['Buiten']};
  const current=assess(prefs);
  const old=assess({...prefs,setting:'Vooral buiten',climate:'Koud en regenachtig'},{},
    sample.map(item=>({...item,rain:false})));
  assert.ok(current.rows.length);
  assert.equal(current.baseline,old.baseline);
  assert.deepEqual(current.rows.map(row=>[row.item.id,row.score]),old.rows.map(row=>[row.item.id,row.score]));
});

test('summer excludes warm outerwear even if paired with light pieces',()=>{
  const wardrobe=[
    {id:'dress',name:'Lichte jurk',cat:'dress',color:'wit',material:'Linnen',fit:'Recht',warmth:0,form:1},
    {id:'shoes',name:'Sandalen',cat:'shoes',color:'bruin',material:'Leer',fit:'Recht',warmth:0,form:1}
  ];
  const summer=recommendations(wardrobe,settings({seasons:['Zomer']}),{},[],[catalog[30]]);
  assert.ok(summer.baseline);
  assert.equal(summer.rows.length,0);
});

test('private clothing types and legacy shoe width do not influence visible outfits',()=>{
  const wardrobe=sample.map(item=>item.cat==='shoes'?{...item,fit:'Ruim',cut:'Breed'}:item);
  wardrobe.push({...sample[0],id:'underwear',wardrobeOnly:true});
  wardrobe.push({...sample[0],id:'sports',groupId:'active',cat:'dress',kind:'Fietsoutfit'});
  const old=assess({}, {}, wardrobe);
  const current=assess();
  assert.equal(current.baseline,old.baseline);
  assert.deepEqual(current.rows.map(row=>[row.item.id,row.score]),old.rows.map(row=>[row.item.id,row.score]));
});
