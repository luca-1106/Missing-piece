import {createRemoteJWKSet,jwtVerify,SignJWT} from 'jose';
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {json} from '../worker/http.js';

const googleKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const sessionCookie='__Host-missing-piece-session';
const loginCookie='__Host-missing-piece-oauth';
const issuer='missing-piece';
const hash=value=>createHash('sha256').update(value).digest('base64url');
const random=()=>randomBytes(32).toString('base64url');
const safeEqual=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length
  &&timingSafeEqual(Buffer.from(hash(a)),Buffer.from(hash(b)));
const cookie=(name,value,maxAge)=>`${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
const readCookie=(request,name)=>request.headers.get('cookie')?.split(';').map(s=>s.trim())
  .find(s=>s.startsWith(name+'='))?.slice(name.length+1);

export function authReady(env){
  return Boolean(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET&&env.AUTH_SESSION_SECRET?.length>=32);
}

function appOrigin(request,env){
  const origin=new URL(request.url).origin;
  if(!origin.startsWith('https://'))return null;
  try {
    return !env.APP_ORIGIN||new URL(env.APP_ORIGIN).origin===origin ? origin:null;
  }catch{return null;}
}

function returnPath(raw){
  if(typeof raw!=='string'||raw.length>256||!raw.startsWith('/')||raw.startsWith('//')||raw.includes('\\'))return '/';
  try {
    const base='https://missing-piece.invalid';
    const target=new URL(raw,base);
    return target.origin===base?target.pathname+target.search+target.hash:'/';
  }catch{return '/';}
}

function redirect(location, cookies=[]){
  const headers=new Headers({location,'cache-control':'private, no-store','referrer-policy':'no-referrer'});
  for(const entry of cookies)headers.append('set-cookie',entry);
  return new Response(null,{status:303,headers});
}

async function sign(payload,kind,ttl,secret){
  return new SignJWT(payload).setProtectedHeader({alg:'HS256'}).setIssuer(issuer)
    .setAudience(kind).setIssuedAt().setExpirationTime(ttl).sign(new TextEncoder().encode(secret));
}
async function verify(value,kind,secret){
  if(!value)return null;
  try {
    const {payload}=await jwtVerify(value,new TextEncoder().encode(secret),{issuer,audience:kind,algorithms:['HS256']});
    return payload;
  }catch{return null;}
}

export async function identity(request,env){
  if(!authReady(env))return null;
  const session=await verify(readCookie(request,sessionCookie),'session',env.AUTH_SESSION_SECRET);
  return typeof session?.sub==='string'?session:null;
}

export async function googleAuth(request,env,services={fetch:globalThis.fetch,keys:googleKeys}){
  const url=new URL(request.url);
  const origin=appOrigin(request,env);
  if(url.pathname==='/api/auth/config'&&request.method==='GET'){
    return json({provider:'google',available:Boolean(origin&&authReady(env)&&env.BLOB_READ_WRITE_TOKEN)});
  }
  if(!origin||!authReady(env)||!env.BLOB_READ_WRITE_TOKEN)
    return json({error:'authentication-unavailable'},503);
  const callback=origin+'/api/auth/callback';
  const secret=env.AUTH_SESSION_SECRET;
  if(url.pathname==='/api/auth/start'&&request.method==='GET'){
    const state=random(),nonce=random(),verifier=random();
    const flow=await sign({state,nonce,verifier,returnTo:returnPath(url.searchParams.get('return_to'))},'oauth','10m',secret);
    const query=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:callback,response_type:'code',
      scope:'openid email profile',state,nonce,code_challenge:hash(verifier),code_challenge_method:'S256',prompt:'select_account'});
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+query,[cookie(loginCookie,flow,600)]);
  }
  if(url.pathname==='/api/auth/callback'&&request.method==='GET'){
    const clean=cookie(loginCookie,'',0);
    const failed=()=>redirect('/?login=failed',[clean]);
    const flow=await verify(readCookie(request,loginCookie),'oauth',secret);
    const code=url.searchParams.get('code');
    if(!flow||!code||!safeEqual(url.searchParams.get('state'),flow.state))return failed();
    try {
      const body=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,
        grant_type:'authorization_code',redirect_uri:callback,code_verifier:flow.verifier});
      const result=await services.fetch('https://oauth2.googleapis.com/token',{method:'POST',body,signal:AbortSignal.timeout(10000)});
      if(!result.ok)return failed();
      const tokens=await result.json();
      const {payload}=await jwtVerify(tokens.id_token,services.keys,{
        audience:env.GOOGLE_CLIENT_ID,issuer:['https://accounts.google.com','accounts.google.com'],algorithms:['RS256']
      });
      if(typeof payload.sub!=='string'||payload.email_verified!==true||!safeEqual(payload.nonce,flow.nonce))return failed();
      const session=await sign({sub:payload.sub,email:payload.email},'session','7d',secret);
      return redirect(returnPath(flow.returnTo),[clean,cookie(sessionCookie,session,604800)]);
    }catch{return failed();}
  }
  if(url.pathname==='/api/auth/logout'&&request.method==='POST'){
    if(request.headers.get('origin')!==origin)return json({error:'origin'},403);
    const body=await request.formData();
    return redirect(returnPath(body.get('return_to')),[cookie(sessionCookie,'',0)]);
  }
  return json({error:'not-found'},404);
}
