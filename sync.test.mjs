import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';import worker from '../dist/server/index.js';
const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync(new URL('../drizzle/0000_sync.sql',import.meta.url),'utf8'));
const DB={prepare(sql){const st=db.prepare(sql);return{bind(...args){return{run:()=>st.run(...args),all:()=>({results:st.all(...args)})}}}},async batch(stmts){db.exec('BEGIN');try{for(const st of stmts)st.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};const env={DB,LEGACY_OWNER_EMAIL:'owner@example.test'};
const origin='https://example.test',request=(owner,ops,expectedOwner=owner,reqOrigin=origin)=>worker.fetch(new Request(origin+'/api/sync',{method:'POST',headers:{'oai-authenticated-user-id':owner,origin:reqOrigin,'content-type':'application/json'},body:JSON.stringify({expectedOwner,ops})}),env);
const v=(kind,id,value)=>({kind,id,value}),p={id:'p',name:'Berus',sku:'',price:10},s={id:'s',productId:'p',date:'2027-01-01',qty:6,cost:5,extra:0,method:'tunai',note:''},a={id:'a',productId:'p',date:'2027-01-02',qty:4,price:10,fee:0,channel:'COD'};
const old={id:'old',name:'Berus',month:'2027-01',cost:5,price:10,qty:6,sold:6,shipping:0,fees:0,affiliate:0,source:'paylater',repaid:0};
let r=await request('A',[v('product','p',p),v('stock','s',s),v('sale','a',a),v('record','old',old)]);assert.equal(r.status,200);assert.equal((await r.json()).items.length,4);
assert.equal((await(await request('B',[])).json()).items.length,0);
assert.equal((await request('B',[],'A')).status,409);
assert.equal((await request('A',[],'A','https://outside.test')).status,403);
assert.equal((await request('',[])).status,401);
assert.equal((await request('A',[v('sale','a',{...a,qty:7})])).status,422);
assert.equal((await request('A',[v('product','p',null)])).status,422);
r=await request('A',[v('sale','a',{...a,qty:5})]);assert.equal((await r.json()).items.find(x=>x.id==='a').value.qty,5);
r=await request('A',[v('sale','a',null)]);assert.equal((await r.json()).items.length,3);
assert.equal((await(await request('A',[])).json()).items.find(x=>x.kind==='record').value.id,'old');
for(const [uid,email,allowed] of [['A','owner@example.test',true],['B','other@example.test',false]]){const res=await worker.fetch(new Request(origin+'/api/session',{headers:{'oai-authenticated-user-id':uid,'oai-authenticated-user-email':email}}),env);assert.deepEqual(await res.json(),{id:uid,legacyAllowed:allowed})}
for(const path of ['/','/app.js','/model.js','/sw.js','/manifest.json','/icon-192.png','/icon-512.png']){const res=await worker.fetch(new Request(origin+path),env);assert.equal(res.status,200);assert.equal(res.headers.get('x-pusing-shell'),'3');assert.ok((await res.arrayBuffer()).byteLength>0)}
console.log('PASS: migration, user isolation, identity mismatch, CSRF, CRUD, stock rules, legacy data, offline assets');
