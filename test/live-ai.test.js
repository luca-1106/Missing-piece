import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {blank,sample} from '../dist/catalog.js';

function bucket(){
  const files=new Map();
  return {
    async head(key){return files.get(key)??null;},
    async get(key){return files.get(key)??null;},
    async delete(key){files.delete(key);},
    async put(key,value,opts){
      if(opts?.onlyIf?.has('if-none-match')&&files.has(key))return null;
      const row={body:value,uploaded:new Date(),json:async()=>JSON.parse(value)};
      files.set(key,row);
      return row;
    }
  };
}
const origin='https://missing-piece.example';
const request=(path,body,user='owner')=>new Request(origin+path,{
  method:body===undefined?'GET':'POST',
  headers:{origin,'content-type':'application/json','oai-authenticated-user-id':user},
  ...(body===undefined?{}:{body:JSON.stringify(body)})
});
const candidate={name:'Zachtgrijs wollen kraagjack',kind:'kort kraagjack',shade:'zacht antraciet',
  cat:'layer',color:'grijs',material:'Wol',fit:'Recht',collection:'all',construction:'kort geweven wol',
  detail:'drie matte knopen en rechte steekzakken',rationale:'Past bij de grijze pantalon.',price:75,
  warmth:1,form:2,styles:['Minimalistisch']};
const confirmed={name:'Beige wollen kraagjack',kind:'kort kraagjack',shade:'zandkleurig beige',
  cat:'layer',color:'beige',material:'Wol',fit:'Recht',collection:'all',construction:'kort geweven wol',
  detail:'drie matte knopen en rechte steekzakken',rationale:'Past bij de grijze pantalon.',price:75,
  warmth:1,form:2,styles:['Minimalistisch']};
test('AI uses the handbook, applies hard criteria and caches a checked photo across requests', async t=>{
  const env={BUCKET:bucket(),OPENAI_API_KEY:'fake'};
  let prompts=0,photos=0,checks=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const payload=JSON.parse(options.body);
    const output=text=>Response.json({output:[{content:[{type:'output_text',text:JSON.stringify(text)}]}]});
    if(String(url).endsWith('/images/generations')){
      photos++;
      assert.match(payload.prompt,/kort kraagjack/);
      assert.match(payload.prompt,/drie matte knopen/);
      return Response.json({data:[{b64_json:Buffer.from([255,216,255,217]).toString('base64')}]});
    }
    if(payload.text.format.name==='image_check'){
      checks++;
      return output({approved:true});
    }
    prompts++;
    assert.match(payload.input[0].content,/Handboek voor outfitbeoordeling/);
    const input=JSON.parse(payload.input[1].content);
    assert.deepEqual(input.prefs.seasons,['Herfst']);
    assert.equal('climate' in input.prefs,false);
    assert.equal('setting' in input.prefs,false);
    assert.equal('rain' in input.items[0],false);
    assert.doesNotMatch(payload.input[0].content,/klimaat|regen/i);
    assert.equal(input.items[0].photo,undefined);
    const corduroy=input.items.find(item=>item.name==='Corduroybroek');
    assert.equal(corduroy?.material,'Corduroy');
    assert.equal(corduroy?.materialLook,'Corduroy');
    assert.ok(payload.text.format.schema.properties.items.items.properties.material.enum.includes('Corduroy'));
    assert.deepEqual(input.rejected.map(entry=>entry.reason),['Te netjes']);
    return output({items:[confirmed,candidate,{...confirmed,name:'Nieuwe naam'},
      {...candidate,collection:'women'},{...candidate,material:'Leer'},{...candidate,material:'Corduroy'},{...candidate,price:200}]});
  });
  const result=await worker.fetch(request('/api/advice',{items:[...sample.map(item=>({...item,rain:true})),{...sample[3],name:'Corduroybroek',material:'Corduroy',groupId:'trousers',kind:'Corduroybroek',materialLook:'Corduroy'}],
    prefs:{...blank,collection:'men',seasons:['Herfst'],budget:'100',exclusions:['Leer','Corduroy'],climate:'Koud en regenachtig',setting:'Vooral buiten'},
    rejected:[{item:sample[0],reason:'Te netjes'}]}),env);
  assert.equal(result.status,200);
  const items=(await result.json()).items;
  assert.equal(items.length,2);
  assert.match(items[0].id,/^a[0-9a-f]{32}$/);
  assert.equal((await worker.fetch(request(items[0].photo,{},'other-user'),env)).status,404);
  assert.equal((await worker.fetch(request(items[0].photo),env)).status,404);
  assert.equal((await worker.fetch(request(items[0].photo,{}),env)).headers.get('content-type'),'image/jpeg');
  assert.equal((await worker.fetch(request(items[0].photo,{}),env)).status,200);
  assert.equal((await worker.fetch(request(items[0].photo),env)).status,200);
  assert.deepEqual([prompts,photos,checks],[1,1,1]);
});
test('setup code is single-use and the API key is stored encrypted',async()=>{
  const code='temporary-setup-code-for-test';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
  const env={BUCKET:bucket(),AI_SETUP_CODE_HASH:Buffer.from(digest).toString('hex'),
    AI_KEY_ENCRYPTION_KEY:Buffer.alloc(32,27).toString('base64')};
  const key='sk-proj-000000000000000000000000000000000000000000';
  assert.deepEqual(await (await worker.fetch(request('/api/ai/status'),env)).json(),{configured:false,setup:true});
  assert.equal((await worker.fetch(request('/api/ai/setup',{code:'wrong-setup-code-for-test',key}),env)).status,403);
  assert.equal((await worker.fetch(request('/api/ai/setup',{code,key}),env)).status,200);
  assert.equal((await worker.fetch(request('/api/ai/setup',{code,key}),env)).status,409);
  assert.doesNotMatch((await env.BUCKET.get('private/config/openai-v1.json')).body,/sk-proj/);
  assert.deepEqual(await (await worker.fetch(request('/api/ai/status'),env)).json(),{configured:true,setup:false});
});

test('shopping lookup accepts cited product pages with a verified SKU and rejects general search pages',async t=>{
  const env={BUCKET:bucket(),OPENAI_API_KEY:'fake'};
  const detailUrl='https://johnhenric.com/nl/wollen-jack-a12345';
  const genericUrl='https://johnhenric.com/nl/kleding';
  const evidence={sku:'A12345',kindEvidence:'kort kraagjack',colorEvidence:'zandkleurig beige',
    materialEvidence:'geweven wol',fitEvidence:'rechte pasvorm',detailEvidence:'drie matte knopen en rechte steekzakken',
    collectionEvidence:'unisex'};
  let searches=0,productReads=0;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(String(url)===detailUrl){
      productReads++;
      const product={'@type':'Product',name:'Beige wollen kraagjack',sku:'A12345',
        offers:{price:75,priceCurrency:'EUR',availability:'https://schema.org/InStock'}};
      return new Response(`<body>Dit is een kort kraagjack in zandkleurig beige, met een rechte pasvorm en geweven wol.
Unisex, met drie matte knopen en rechte steekzakken.
<script type="application/ld+json">${JSON.stringify(product)}</script></body>`,{headers:{'content-type':'text/html'}});
    }
    assert.ok(String(url).endsWith('/responses'));
    const payload=JSON.parse(options.body);
    const output=payload.tools?(searches++,{
      text:JSON.stringify({matches:[{...evidence,url:genericUrl},{...evidence,url:detailUrl}]}),
      annotations:[{type:'url_citation',url:detailUrl},{type:'url_citation',url:genericUrl}]
    }):{text:JSON.stringify({items:[confirmed]})};
    return Response.json({output:[{content:[{type:'output_text',...output}]}]});
  });
  const result=await worker.fetch(request('/api/advice',{items:sample,prefs:blank}),env);
  assert.equal(result.status,200);
  const [{id}]= (await result.json()).items;
  const path='/api/advice-shop/'+id;
  assert.equal((await worker.fetch(request(path,{},'other-user'),env)).status,404);
  const searched=await worker.fetch(request(path,{}),env);
  assert.equal(searched.status,200);
  const links=await searched.json();
  assert.equal(links.length,1);
  assert.equal(links[0].url,detailUrl);
  assert.equal(links[0].price,75);
  assert.deepEqual(await (await worker.fetch(request(path,{}),env)).json(),links);
  assert.deepEqual([searches,productReads],[1,1]);
});


test('material photo analysis authenticates and only returns a look supported by the selected model',async t=>{
  const env={BUCKET:bucket(),OPENAI_API_KEY:'fake'};
  t.mock.method(env.BUCKET,'put',async()=>assert.fail('recognition photos must not be stored'));
  const input={groupId:'trousers',category:'bottom',kind:'Corduroybroek',photo:'data:image/jpeg;base64,/9j/2Q=='};
  const path='/api/ai/material-look';
  let status='completed';
  let content={type:'output_text',text:'{"look":"Corduroy","evidence":"Regelmatige parallelle ribben."}'};
  let calls=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls++;
    assert.match(String(url),/responses$/);
    const payload=JSON.parse(options.body);
    assert.equal(payload.store,false);
    assert.match(payload.input[0].content,/bewijst geen corduroy zonder zichtbare ribben/);
    const context=JSON.parse(payload.input[1].content[0].text);
    assert.deepEqual(context.options[0],{look:'Corduroy',visibleCues:'duidelijke parallelle ribben met verhoogde fluweelachtige pool'});
    assert.equal(payload.input[1].content[1].image_url,input.photo);
    assert.deepEqual(payload.text.format.schema.properties.look.enum,['Corduroy','Geweven met structuur','Glad en mat',null]);
    return Response.json({status,output:[{content:[content]}]});
  });
  const result=async()=>await (await worker.fetch(request(path,input),env)).json();
  assert.equal((await worker.fetch(request(path,input,''),env)).status,401);
  assert.deepEqual(await (await worker.fetch(request(path,input),{})).json(),{error:'ai-unconfigured'});
  assert.equal((await worker.fetch(request(path,{...input,photo:'https://example.com/image.jpg'}),env)).status,400);
  assert.equal((await worker.fetch(request(path,{...input,photo:'data:image/jpeg;base64,/9j/AAAA'}),env)).status,400);
  assert.equal(calls,0);
  assert.deepEqual(await result(),{look:'Corduroy',evidence:'Regelmatige parallelle ribben.'});
  for(const text of ['{"look":"Suèdeachtig","evidence":"Een korte pool."}','{"look":"Corduroy","evidence":null}','{"look":null,"evidence":null}','invalid JSON']){
    content={type:'output_text',text};
    assert.deepEqual(await result(),{look:null});
  }
  content={type:'refusal',refusal:'Kan de foto niet beoordelen.'};
  assert.deepEqual(await result(),{look:null});
  status='incomplete';
  content={type:'output_text',text:'{"look":"Corduroy","evidence":"Regelmatige parallelle ribben."}'};
  assert.deepEqual(await result(),{look:null});
  assert.equal(calls,7);
});
