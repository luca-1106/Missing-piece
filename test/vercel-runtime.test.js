import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT} from 'jose';
import {googleAuth,identity} from '../server/google-auth.js';
import {blobBucket} from '../server/blob-bucket.js';
import {vercelRequest} from '../api/runtime.js';
import {BlobNotFoundError,BlobPreconditionFailedError} from '@vercel/blob';
import {blank,sample} from '../dist/catalog.js';

const origin='https://missing-piece.example';
const env={APP_ORIGIN:origin,GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'fixture',
  AUTH_SESSION_SECRET:'test-secret-long-enough-to-sign-a-session',BLOB_READ_WRITE_TOKEN:'fixture'};
const request=(path,init)=>new Request(origin+path,init);
const cookiePart=header=>header.split(';',1)[0];

test('Google login validates state, PKCE and the ID token and keeps the original app view',async()=>{
  const keys=await generateKeyPair('RS256');
  const begin=await googleAuth(request('/api/auth/start?return_to=%2F%23advies'),env);
  assert.equal(begin.status,303);
  const loginCookie=cookiePart(begin.headers.get('set-cookie'));
  assert.match(begin.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);
  const google=new URL(begin.headers.get('location'));
  assert.equal(google.hostname,'accounts.google.com');
  assert.equal(google.searchParams.get('code_challenge_method'),'S256');
  const token=await new SignJWT({nonce:google.searchParams.get('nonce'),email:'owner@example.com',email_verified:true})
    .setProtectedHeader({alg:'RS256'}).setAudience(env.GOOGLE_CLIENT_ID).setIssuer('https://accounts.google.com')
    .setSubject('google-uid').setIssuedAt().setExpirationTime('5m').sign(keys.privateKey);
  let exchanges=0;
  const services={keys:keys.publicKey,fetch:async(url,{body})=>{
    exchanges++;
    assert.equal(url,'https://oauth2.googleapis.com/token');
    assert.equal(body.get('redirect_uri'),origin+'/api/auth/callback');
    const challenge=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.get('code_verifier')))).toString('base64url');
    assert.equal(challenge,google.searchParams.get('code_challenge'));
    return Response.json({id_token:token});
  }};
  const wrong=await googleAuth(request('/api/auth/callback?code=ok&state=wrong',{headers:{cookie:loginCookie}}),env,services);
  assert.equal(wrong.headers.get('location'),'/?login=failed');
  assert.equal(exchanges,0);
  const result=await googleAuth(request('/api/auth/callback?code=ok&state='+google.searchParams.get('state'),{
    headers:{cookie:loginCookie}
  }),env,services);
  assert.equal(result.headers.get('location'),'/#advies');
  const sessionCookie=result.headers.getSetCookie().map(cookiePart).find(value=>value.startsWith('__Host-missing-piece-session='));
  assert.equal((await identity(request('/api/wardrobe',{headers:{cookie:sessionCookie}}),env)).sub,'google-uid');
  assert.equal(await identity(request('/api/wardrobe',{headers:{cookie:sessionCookie+'tampered'}}),env),null);
});

test('Blob persistence rejects duplicate creation and stale versions, and stays private',async()=>{
  const entries=new Map();
  let rev=0;
  const sdk={
    async head(path){if(!entries.has(path))throw new BlobNotFoundError();return entries.get(path);},
    async put(path,body,options){
      assert.equal(options.access,'private');
      assert.equal(options.addRandomSuffix,false);
      if(!options.allowOverwrite&&entries.has(path))throw Error('This blob already exists');
      if(options.ifMatch&&entries.get(path)?.etag!==options.ifMatch)throw new BlobPreconditionFailedError();
      const entry={etag:'"t-'+(++rev)+'"',uploadedAt:new Date(),body};
      entries.set(path,entry);return entry;
    },
    async get(path,options){
      assert.equal(options.access,'private');
      assert.equal(options.useCache,false);
      const entry=entries.get(path);
      return entry?{statusCode:200,blob:entry,stream:new Response(entry.body).body}:null;
    }
  };
  const bucket=blobBucket('fake-token',sdk);
  const key='accounts/wardrobe/example';
  const create={onlyIf:new Headers({'if-none-match':'*'})};
  const first=await bucket.put(key,'{"items":[]}',create);
  assert.equal(await bucket.put(key,'{}',create),null);
  const replace={onlyIf:new Headers({'if-match':first.httpEtag})};
  const second=await bucket.put(key,'{"items":[1]}',replace);
  assert.notEqual(first.httpEtag,second.httpEtag);
  assert.equal(await bucket.put(key,'{}',replace),null);
  assert.deepEqual(await (await bucket.get(key)).json(),{items:[1]});
});

test('Vercel forwards only the authenticated identity to wardrobe and AI',async()=>{
  const storage=new Map();
  const fakeBucket={
    async get(key){return storage.get(key)??null;},
    async put(key,value){
      const record={httpEtag:'"etag-1"',body:value};
      storage.set(key,record);return record;
    }
  };
  const services={googleAuth,blobBucket:()=>fakeBucket,identity:async req=>{
    const token=req.headers.get('cookie');
    return token==='signed=A'||token==='signed=B'?{sub:token.at(-1),email:token.at(-1)+'@example.test'}:null;
  }};
  const get=(cookie)=>vercelRequest(request('/api/runtime?__route=wardrobe',{
    headers:{...(cookie?{cookie}:{}),'oai-authenticated-user-id':'forged'}
  }),env,services);
  assert.equal((await get()).status,401);
  assert.deepEqual(await (await get('signed=A')).json(),null);
  const snapshot={items:sample.slice(0,1),prefs:blank,rejected:{}};
  const saved=await vercelRequest(request('/api/runtime?__route=wardrobe',{
    method:'PUT',body:JSON.stringify(snapshot),headers:{cookie:'signed=A',origin,
      'content-type':'application/json','if-match':'"empty"'}
  }),env,services);
  assert.equal(saved.status,200);
  assert.deepEqual(await (await get('signed=A')).json(),snapshot);
  assert.equal(await (await get('signed=B')).json(),null);
  const forbidden=await vercelRequest(request('/api/runtime?__route=ai/status',{headers:{cookie:'signed=B'}}),{
    ...env,OPENAI_API_KEY:'test',AI_ALLOWED_EMAILS:'A@example.test'
  },services);
  assert.equal(forbidden.status,403);
});

test('Vercel material recognition only uses the server key and works without Blob',async t=>{
  const services={identity:async req=>req.headers.get('cookie')==='signed=A'?{sub:'A',email:'a@example.test'}:null,
    blobBucket:()=>assert.fail('recognition must not need Blob')};
  const scan=(cookie,requestOrigin=origin)=>request('/api/runtime?__route=ai/material-look',{
    method:'POST',headers:{origin:requestOrigin,cookie,'content-type':'application/json','oai-authenticated-user-id':'forged'},
    body:JSON.stringify({groupId:'shoes',category:'shoes',kind:'Loafers',photo:'data:image/jpeg;base64,/9j/2Q=='})
  });
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls++;
    assert.equal(options.headers.authorization,'Bearer server-test-key');
    const payload=JSON.parse(options.body);
    assert.equal(payload.store,false);
    assert.deepEqual(payload.text.format.schema.properties.look.enum,
      ['Glad leerachtig','Suèdeachtig','Lakglans','Canvas of geweven',null]);
    return Response.json({status:'completed',output:[{content:[{type:'output_text',
      text:'{"look":"Suèdeachtig","evidence":"Korte matte pool."}'}]}]});
  });
  assert.equal((await vercelRequest(scan(''),{OPENAI_API_KEY:'server-test-key'},services)).status,401);
  assert.equal((await vercelRequest(scan('signed=A','https://other.example'),{OPENAI_API_KEY:'server-test-key'},services)).status,403);
  assert.equal((await vercelRequest(scan('signed=A'),{OPENAI_API_KEY:'server-test-key',AI_ALLOWED_EMAILS:'other@example.test'},services)).status,403);
  assert.deepEqual(await (await vercelRequest(scan('signed=A'),{},services)).json(),{error:'ai-unconfigured'});
  assert.equal(calls,0);
  const success=await vercelRequest(scan('signed=A'),{OPENAI_API_KEY:'server-test-key'},services);
  assert.equal(success.status,200);
  assert.equal(success.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await success.json(),{look:'Suèdeachtig',evidence:'Korte matte pool.'});
  assert.equal(calls,1);
});
