import {kinds,validateGraph} from './model.js';
import {createSession,readSession,verifyPassword,sessionCookie,clearSessionCookie,cookieHeader} from './auth.js';

const json=(v,status=200,headers={})=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const validId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
const amount=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100000000;
const date=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
const month=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const str=(s,n=200)=>typeof s==='string'&&s.length<=n;
const named=s=>str(s,80)&&s.trim().length>0;
const whole=v=>Number.isInteger(v)&&v>=1&&v<=1000000;
const nums=(x,ks)=>ks.every(k=>amount(x[k]));
const note=v=>v.note===undefined||str(v.note);
function valid(op){
 if(!op||!kinds.includes(op.kind)||!validId(op.id))return false;
 if(op.value===null)return true;const v=op.value;if(!v||typeof v!=='object'||Array.isArray(v))return false;
 if(op.kind==='plan')return month(op.id)&&nums(v,['limit','otherDebt','target','extra','living','paid'])&&(date(v.due)||v.due==='');
 if(v.id!==op.id)return false;
 if(op.kind==='record')return named(v.name)&&month(v.month)&&nums(v,['cost','price','shipping','fees','affiliate'])&&amount(v.repaid??0)&&whole(v.qty)&&Number.isInteger(v.sold)&&v.sold>=0&&v.sold<=v.qty&&(v.repaid??0)<=v.qty*v.cost&&['paylater','cash'].includes(v.source);
 if(op.kind==='product')return named(v.name)&&str(v.sku??'',200)&&amount(v.price);
 if(!date(v.date)||!note(v))return false;
 switch(op.kind){
 case'stock':return validId(v.productId)&&whole(v.qty)&&nums(v,['cost','extra'])&&['tunai','paylater'].includes(v.method);
 case'sale':return validId(v.productId)&&whole(v.qty)&&nums(v,['price','fee'])&&str(v.channel,40);
 case'capital':return named(v.name)&&amount(v.amount)&&['masuk','keluar'].includes(v.direction);
 case'debt':return named(v.name)&&nums(v,['principal','total','monthly'])&&v.total>=v.principal&&date(v.due)&&['tunai','paylater'].includes(v.mode);
 case'payment':return validId(v.debtId)&&amount(v.amount);
 case'affiliate':return str(v.platform,40)&&amount(v.amount);
 case'expense':return named(v.name)&&amount(v.amount);
 default:return false;
 }
}
async function pull(env,owner){const {results}=await env.DB.prepare('SELECT kind,item_id,payload FROM modal_items WHERE owner=?').bind(owner).all();return results.map(r=>({kind:r.kind,id:r.item_id,value:JSON.parse(r.payload)}))}

export async function handle(request,env,assets){
 const u=new URL(request.url),p=u.pathname;
 if(p==='/api/login'){
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  const origin=request.headers.get('origin');
  if(origin&&origin!==u.origin)return json({error:'Invalid origin'},403);
  if(!env.APP_PASSWORD_HASH||!env.SESSION_SECRET)return json({error:'Auth not configured'},503);
  let data;try{data=await request.json()}catch{return json({error:'Bad request'},400)}
  if(!await verifyPassword(data?.password,env.APP_PASSWORD_HASH))return json({error:'Password salah'},401);
  const token=await createSession(env.SESSION_SECRET,'owner');
  return json({id:'owner'},200,{'set-cookie':sessionCookie(token)});
 }
 if(p==='/api/logout'){
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  return json({ok:true},200,{'set-cookie':clearSessionCookie()});
 }
 if(!env.SESSION_SECRET)return json({error:'Auth not configured'},503);
 const owner=await readSession(env.SESSION_SECRET,cookieHeader(request));
 if(p==='/api/session'){
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  if(!owner)return json({error:'Log masuk dahulu'},401);
  return json({id:owner,legacyAllowed:false});
 }
 if(p==='/api/sync'){
  if(!owner)return json({error:'Log masuk dahulu'},401);
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  if(request.headers.get('origin')!==u.origin)return json({error:'Invalid origin'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid content type'},415);
  try{
   const raw=await request.text();if(raw.length>512000)return json({error:'Terlalu banyak data'},413);
   const data=JSON.parse(raw);if(data.expectedOwner!==owner)return json({error:'Sesi berubah. Buka semula app.'},409);
   if(!Array.isArray(data.ops)||data.ops.length>100||!data.ops.every(valid))return json({error:'Data tidak sah'},400);
   const before=await pull(env,owner),map=new Map(before.map(x=>[x.kind+':'+x.id,x]));
   for(const op of data.ops){const key=op.kind+':'+op.id;if(op.value===null)map.delete(key);else map.set(key,op)}
   const issue=validateGraph([...map.values()]);if(issue)return json({error:issue},422);
   const changes=data.ops.map(op=>op.value===null?env.DB.prepare('DELETE FROM modal_items WHERE owner=? AND kind=? AND item_id=?').bind(owner,op.kind,op.id):env.DB.prepare('INSERT INTO modal_items(owner,kind,item_id,payload) VALUES(?,?,?,?) ON CONFLICT(owner,kind,item_id) DO UPDATE SET payload=excluded.payload').bind(owner,op.kind,op.id,JSON.stringify(op.value)));
   if(changes.length)await env.DB.batch(changes);return json({owner,items:await pull(env,owner)});
  }catch(e){return json({error:'Cloud belum dapat dihubungi. Cuba lagi.'},503)}
 }
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
 const asset=assets[p];if(!asset)return new Response('Not found',{status:404});const body=asset.base64?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;
 return new Response(request.method==='HEAD'?null:body,{headers:{'content-type':asset.type,'cache-control':'no-cache','x-pusing-shell':'3','x-content-type-options':'nosniff','referrer-policy':'same-origin'}});
}