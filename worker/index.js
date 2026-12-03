import {aiRoute} from './advice.js';
import {json,requestText} from './http.js';

function validSnapshot(value) {
  return value && typeof value==='object' && Array.isArray(value.items) && value.items.length<=400
    && value.items.every(item=>item&&typeof item.id==='string'&&typeof item.name==='string'
      && ['top','bottom','dress','shoes','layer','accessory'].includes(item.cat))
    && value.prefs && Array.isArray(value.prefs.seasons) && Array.isArray(value.prefs.styles)
    && Array.isArray(value.prefs.occasions) && Array.isArray(value.prefs.exclusions)
    && value.rejected && typeof value.rejected==='object' && !Array.isArray(value.rejected);
}

async function wardrobe(request, env) {
  const identity=request.headers.get('oai-authenticated-user-id');
  if(!identity)return json({error:'sign-in-required'},401);
  if(!env.BUCKET)return json({error:'storage-unavailable'},503);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity));
  const owner=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  const key='accounts/wardrobe/v1/'+owner+'.json';
  if(request.method==='GET'){
    const existing=await env.BUCKET.get(key);
    return existing ? new Response(existing.body, {headers:{
      'content-type':'application/json; charset=utf-8','cache-control':'private, no-store',
      'x-content-type-options':'nosniff',etag:existing.httpEtag
    }}) : json(null,200,{etag:'"empty"'});
  }
  if(request.method!=='PUT')return json({error:'method'},405,{allow:'GET, PUT'});
  if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'origin'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'media-type'},415);
  const revision=request.headers.get('if-match');
  if(!revision||!/^"(?:empty|[a-zA-Z0-9-]+)"$/.test(revision))return json({error:'revision-required'},428);
  const payload=await requestText(request,env.BODY_LIMIT);
  if(payload===null)return json({error:'size'},413);
  let snapshot;
  try {snapshot=JSON.parse(payload);} catch {return json({error:'invalid-json'},400);}
  if(!validSnapshot(snapshot))return json({error:'invalid-wardrobe'},400);
  const condition=new Headers(revision==='"empty"'?{'if-none-match':'*'}:{'if-match':revision});
  const result=await env.BUCKET.put(key,JSON.stringify(snapshot),{
    onlyIf:condition,httpMetadata:{contentType:'application/json; charset=utf-8'}
  });
  return result ? json({saved:true},200,{etag:result.httpEtag}) : json({error:'different-version'},409);
}

async function shop(request,env) {
  if(request.method!=='GET')return json({error:'method'},405,{allow:'GET'});
  const item=new URL(request.url).searchParams.get('item');
  if(!/^c[0-9]{1,4}$/.test(item??''))return json({error:'item'},400);
  const known=JSON.parse(env.ASSETS.get('/shop-offers.json')[1]).filter(offer=>offer.itemId===item);
  const results=await Promise.all(known.map(async offer=>{
    const url=new URL(offer.url);
    if(url.protocol!=='https:'||!['www2.hm.com','johnhenric.com'].includes(url.hostname))return null;
    try{
      const response=await fetch(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(2200)});
      if([404,410].includes(response.status))return null;
      if(response.status>=300&&response.status<400&&response.status!==304){
        const location=response.headers.get('location');
        if(!location)return null;
        const target=new URL(location,url);
        if(target.hostname!==url.hostname||!target.pathname.toLowerCase().includes(offer.sku.toLowerCase()))return null;
      }
    }catch{
      // The confirmed product URL remains usable when a retailer declines server checks.
    }
    return offer;
  }));
  return json(results.filter(Boolean));
}

export default {
  async fetch(request,env) {
    const {pathname}=new URL(request.url);
    if(pathname==='/api/wardrobe'){
      try{return await wardrobe(request,env);}catch{return json({error:'storage-unavailable'},503);}
    }
    if(pathname==='/api/shop')return await shop(request,env);
    if(pathname==='/api/advice'||pathname.startsWith('/api/advice-photo/')||pathname.startsWith('/api/advice-shop/')||pathname.startsWith('/api/ai/'))return await aiRoute(request,env);
    const asset=env.ASSETS?.get(pathname==='/'?'/index.html':pathname);
    if(!asset)return new Response('Pagina niet gevonden',{status:404});
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
    const [type,body,encoding]=asset;
    return new Response(request.method==='HEAD'?null:encoding==='base64' ? Uint8Array.from(atob(body),c=>c.charCodeAt(0)) : body,{
      headers:{'content-type':type,'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin',
        'cache-control':pathname.startsWith('/images/')?'public, max-age=86400':'no-cache'}
    });
  }
};
