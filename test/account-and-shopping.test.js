import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {blank,catalog,sample} from '../dist/catalog.js';
import {recommendations} from '../dist/engine.js';
import {exactOffers} from '../dist/shop.js';
import worker from '../worker/index.js';

const prefs=collection=>({...structuredClone(blank),collection});
test('collections include shared garments and exclude items sold for the other collection',()=>{
  const results=Object.fromEntries(['men','women','all'].map(collection=>[collection,recommendations(sample,prefs(collection)).rows]));
  for(const collection of ['men','women']){
    assert.ok(results[collection].length);
    assert.ok(results[collection].every(row=>['all',collection].includes(row.item.collection)));
  }
  assert.ok(results.men.some(row=>row.item.collection==='men'));
  assert.ok(results.women.some(row=>row.item.collection==='women'));
  assert.ok(results.all.some(row=>row.item.collection!=='all'));
});
test('the shopping panel only links a verified SKU with matching variant and budget', async()=>{
  const entries=JSON.parse(await readFile(new URL('../dist/shop-offers.json',import.meta.url)));
  const now=new Date('2026-12-03T00:00:00Z');
  for(const entry of entries){
    const item=catalog.find(candidate=>candidate.id===entry.itemId);
    assert.deepEqual(exactOffers(entries,item,prefs(item.collection),now),[entry]);
    assert.deepEqual(exactOffers(entries,item,{...prefs(item.collection),budget:String(entry.price-1)},now),[]);
    assert.deepEqual(exactOffers([{...entry,sku:'other'}],item,prefs('all'),now),[]);
    assert.deepEqual(exactOffers([{...entry,color:'fout'}],item,prefs('all'),now),[]);
    assert.deepEqual(exactOffers(entries,item,prefs('all'),new Date('2027-02-01')),[]);
  }
});

function memoryBucket() {
  const values=new Map();
  let rev=0;
  return {
    async put(key,body,{onlyIf}){
      const existing=values.get(key);
      if(onlyIf.get('if-none-match')==='*'&&existing)return null;
      if(onlyIf.has('if-match')&&onlyIf.get('if-match')!==existing?.httpEtag)return null;
      const saved={body,httpEtag:'"etag-'+(++rev)+'"'};
      values.set(key,saved);
      return saved;
    },
    async get(key){return values.get(key)??null;}
  };
}
test('cloud wardrobe is isolated per account and rejects stale or cross-origin writes', async()=>{
  const env={BUCKET:memoryBucket()};
  const origin='https://missing-piece.example';
  const snapshot={items:sample.slice(0,1),prefs:prefs('women'),rejected:{}};
  const get=id=>worker.fetch(new Request(origin+'/api/wardrobe',{
    headers:id?{'oai-authenticated-user-id':id}:{}
  }),env);
  const put=(id,tag,requestOrigin=origin)=>worker.fetch(new Request(origin+'/api/wardrobe',{
    method:'PUT',headers:{'oai-authenticated-user-id':id,'origin':requestOrigin,'content-type':'application/json','if-match':tag},
    body:JSON.stringify(snapshot)
  }),env);
  assert.equal((await get()).status,401);
  const empty=await get('user-a');
  assert.equal(await empty.json(),null);
  const tag=empty.headers.get('etag');
  assert.equal((await put('user-a',tag,'https://different.example')).status,403);
  const saved=await put('user-a',tag);
  assert.equal(saved.status,200);
  assert.deepEqual(await (await get('user-a')).json(),snapshot);
  assert.equal(await (await get('user-b')).json(),null);
  assert.equal((await put('user-a',tag)).status,409);
  assert.equal((await put('user-a',saved.headers.get('etag'))).status,200);
});
