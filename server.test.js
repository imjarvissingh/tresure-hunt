// node --test server.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {practice} from './practice.js'
const SECRET=randomUUID(),PIN=randomUUID()
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kashi-'))
Object.assign(process.env,{DB:path.join(dir,'t.db'),ADMIN_PASSWORD:SECRET,PORT:'0'})
const {server}=await import('./server.js')
if(!server.listening)await new Promise(r=>server.once('listening',r))
const base='http://127.0.0.1:'+server.address().port
function client(){let jar={};return async(p,b)=>{
 const r=await fetch(base+'/api/'+p,{method:b?'POST':'GET',headers:{'content-type':'application/json',cookie:Object.entries(jar).map(e=>e.join('=')).join('; ')},body:b&&JSON.stringify(b)})
 for(const c of r.headers.getSetCookie()){const [k,v]=c.split(';')[0].split('=');jar[k]=v}
 return {status:r.status,...await r.json()}}}
const admin=client(),asha=client(),ravi=client(),P=practice(Date.now())
const signup=(c,name,contact)=>c('signup',{name,contact,password:PIN,adult:true})
let id
test('admin is locked until login',async()=>{
 assert.equal((await admin('admin/data')).status,401);assert.equal((await admin('admin/event',{})).status,401)
 assert.equal((await admin('admin/login',{password:PIN})).status,401);assert.equal((await admin('admin/login',{password:SECRET})).status,200)
 assert.equal((await admin('admin/settings',{wrong_wait:3,hint_penalty:100,site_title:'Kashi'})).status,200)
 assert.equal((await admin('admin/settings',{radius:9999})).status,400)
})
test('unreachable treasure is refused',async()=>{
 const river={...P,stages:[{...P.stages[0],x:1900,z:1000}]}
 assert.match((await admin('admin/event',river)).error,/cannot walk/)
 id=(await admin('admin/event',{...P,title:'Weekly',prizes:[5000,1000],starts:Date.now()+3600e3})).id;assert.ok(id)
})
test('accounts',async()=>{
 assert.equal((await asha('signup',{name:'Asha',contact:'9876543210',password:PIN})).status,400)
 assert.equal((await signup(asha,'Asha','+91 98765 43210')).status,200);assert.equal((await signup(client(),'Copy','09876543210')).status,400)
 assert.equal((await signup(ravi,'Ravi','ravi@example.com')).status,200);assert.equal((await client()('login',{contact:'9876543210',password:SECRET})).status,401)
})
test('failed logins lock out the attacker, not the player',async()=>{
 const attacker=client(),codes=(await Promise.all(Array.from({length:14},()=>attacker('login',{contact:'ravi@example.com',password:SECRET})))).map(r=>r.status)
 assert.equal(codes.filter(c=>c===401).length,10);assert.equal(codes.filter(c=>c===429).length,4)
 assert.equal((await attacker('login',{contact:'ravi@example.com',password:PIN})).status,429)
 process.env.IP_HEADER='x-test-ip';const r=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json','x-test-ip':'10.0.0.2'},body:JSON.stringify({contact:'ravi@example.com',password:PIN})})
 delete process.env.IP_HEADER;assert.equal(r.status,200)
})
const view=async c=>(await c('state')).events.find(e=>e.id===id)
const go=(c,verb,b={})=>c('events/'+id+'/'+verb,b)
test('nothing leaks before the start',async()=>{
 await go(asha,'join');await go(ravi,'join');const v=await view(asha)
 assert.equal(v.phase,'upcoming');assert.equal(v.me.clue,undefined);assert.equal((await go(asha,'search',{x:1,z:1})).status,400)
})
test('playing',async()=>{
 await admin('admin/event',{...P,id,title:'Weekly',prizes:[5000,1000],starts:Date.now()-1000})
 let r=JSON.stringify(await asha('state'));for(const s of P.stages.slice(1))assert.ok(!r.includes(s.clue))
 assert.ok(!r.includes(P.stages[0].answer)&&!r.includes(P.stages[0].hints[0])&&!r.includes(P.stages[0].found)&&!r.includes('"x"'))
 const [a,b,...rest]=P.stages
 assert.equal((await go(asha,'answer',{answer:'ganga'})).status,400)
 assert.equal((await go(asha,'search',{x:a.x+30,z:a.z})).result,'close');assert.equal((await go(asha,'search',{x:a.x,z:a.z})).status,429)
 for(const s of P.stages){
  const f=await go(ravi,'search',{x:s.x+2,z:s.z});if(s.answer){assert.equal(f.result,'riddle');r=await go(ravi,'answer',{answer:' '+s.answer.split('|')[0].toUpperCase()+'! '})}else r=f
 }
 assert.equal(r.result,'treasure');assert.equal((await view(ravi)).me.rank,1);assert.equal((await go(ravi,'search',{x:1,z:1})).status,400)
 await new Promise(r=>setTimeout(r,3100))
 await go(asha,'hint');assert.equal((await view(asha)).me.penalty,100);assert.equal((await view(asha)).me.hints.length,1)
})
test('repeated misses wait longer',async()=>{
 const db=new DatabaseSync(process.env.DB),me=db.prepare("SELECT id FROM users WHERE name='Asha'").get().id;let wait
 for(let i=0;i<6;i++){db.prepare('UPDATE entries SET next_try=0 WHERE user_id=?').run(me);wait=(await go(asha,'search',{x:20,z:0})).state.events.find(e=>e.id===id).me.wait}
 db.close();assert.ok(wait>3000&&wait<=6000,'waited '+wait)
})
test('clue count is frozen once play starts',async()=>assert.match((await admin('admin/event',{...P,id,stages:P.stages.slice(1)})).error,/cannot be added/))
test('results and payout',async()=>{
 const users=(await admin('admin/data')).users,uid=n=>users.find(u=>u.name===n).id
 assert.equal((await admin('admin/confirm',{id})).status,400)
 await admin('admin/event',{...P,id,prizes:[5000,1000],starts:Date.now()-9000,ends:Date.now()-1})
 assert.equal((await admin('admin/paid',{event:id,user:uid('Ravi'),note:'UPI 1'})).status,400);assert.equal((await admin('admin/confirm',{id})).status,200)
 assert.equal((await admin('admin/paid',{event:id,user:uid('Asha'),note:'UPI 1'})).status,400);assert.equal((await admin('admin/paid',{event:id,user:uid('Ravi'),note:'UPI 1'})).status,200)
 const board=await asha('events/'+id+'/board');assert.equal(board.rows[0].name,'Ravi');assert.ok(!JSON.stringify(board).includes('example.com'))
 await admin('admin/block',{user:uid('Ravi'),blocked:true});assert.equal((await ravi('state')).user,null)
})
test('files outside dist are not served',async()=>{for(const p of ['/..%2fserver.js','/%2e%2e/data/hunt.db','/server.js'])assert.equal((await fetch(base+p)).status,404)})
test.after(()=>{server.close();server.closeAllConnections();fs.rmSync(dir,{recursive:true})})
test('one IPv6 home counts as one address',async()=>{
 const {sameHome}=await import('./server.js')
 assert.equal(sameHome('2001:db8:1:2:aaaa::1'),sameHome('2001:db8:1:2:bbbb:c:d:e'))
 assert.notEqual(sameHome('2001:db8:1:2::1'),sameHome('2001:db8:1:3::1'))
 assert.equal(sameHome('::1'),'0:0:0:0');assert.equal(sameHome('::ffff:1.2.3.4'),'::ffff:1.2.3.4');assert.equal(sameHome('a:b, junk'),'a:b, junk')
})
