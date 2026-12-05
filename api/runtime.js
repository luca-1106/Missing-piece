import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import worker from '../worker/index.js';
import {json} from '../worker/http.js';
import {blobBucket} from '../server/blob-bucket.js';
import {googleAuth,identity} from '../server/google-auth.js';

const handbook=readFile(join(process.cwd(),'outfit-handboek.md'),'utf8');
const shops=readFile(join(process.cwd(),'dist/shop-offers.json'),'utf8');
const allowed=/^(?:wardrobe|shop|advice|auth\/(?:config|start|callback|logout)|ai\/(?:status|setup|material-look)|advice-photo\/a[0-9a-f]{32}|advice-shop\/a[0-9a-f]{32})$/;

export async function vercelRequest(request,env=process.env,services={googleAuth,identity,blobBucket}){
  const url=new URL(request.url);
  const route=url.pathname==='/api/runtime'?url.searchParams.get('__route'):url.pathname.slice(5);
  if(!route||!allowed.test(route))return json({error:'not-found'},404);
  url.pathname='/api/'+route;
  url.searchParams.delete('__route');
  const headers=new Headers(request.headers);
  headers.delete('oai-authenticated-user-id');
  headers.delete('oai-authenticated-user-email');
  const session=route.startsWith('auth/')?null:await services.identity(request,env);
  if(session)headers.set('oai-authenticated-user-id','google:'+session.sub);
  const rewritten=new Request(url,{method:request.method,headers,body:request.body,duplex:'half'});
  if(route.startsWith('auth/'))return services.googleAuth(rewritten,env);
  if(route==='ai/setup')return json({error:'use-vercel-environment-variables'},404);
  const apiKey=env.OPENAI_API_KEY;
  const eligible=String(env.AI_ALLOWED_EMAILS??'').toLowerCase().split(',').map(value=>value.trim()).filter(Boolean);
  if(eligible.length&&session&&!eligible.includes(String(session.email??'').toLowerCase())
    && route!=='wardrobe'&&route!=='shop')return json({error:'ai-access'},403);
  const bucket=env.BLOB_READ_WRITE_TOKEN?services.blobBucket(env.BLOB_READ_WRITE_TOKEN):undefined;
  return worker.fetch(rewritten,{
    BUCKET:bucket,OPENAI_API_KEY:apiKey,BODY_LIMIT:4*1024*1024,HANDBOOK:await handbook,
    ASSETS:new Map([['/shop-offers.json',['application/json',await shops]]])
  });
}

export default {fetch(request){return vercelRequest(request);}};
