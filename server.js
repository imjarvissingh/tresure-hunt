// Weekly hunt server. Run: ADMIN_PASSWORD=... node server.js
import http from 'node:http'
import {isIPv6} from 'node:net'
import fs from 'node:fs'
import path from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {reachable,landing,ghats,shrines} from './geo.js'
import {practice} from './practice.js'

const root=import.meta.dirname,dist=path.join(root,'dist')
const DB=process.env.DB||path.join(root,'data/hunt.db')
const ADMIN=process.env.ADMIN_PASSWORD||''
if(ADMIN.length<12){console.error('Set ADMIN_PASSWORD (12+ characters) before starting.');process.exit(1)}
fs.mkdirSync(path.dirname(DB),{recursive:true})
const db=new DatabaseSync(DB)
db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,contact TEXT NOT NULL UNIQUE,pass TEXT NOT NULL,created INTEGER NOT NULL,blocked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,title TEXT NOT NULL,story TEXT NOT NULL,starts INTEGER NOT NULL,ends INTEGER NOT NULL,prizes TEXT NOT NULL,prize_note TEXT NOT NULL,sponsor TEXT NOT NULL,sponsor_url TEXT NOT NULL,max_players INTEGER NOT NULL,ending TEXT NOT NULL,status TEXT NOT NULL,confirmed INTEGER);
CREATE TABLE IF NOT EXISTS stages(event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,pos INTEGER NOT NULL,title TEXT NOT NULL,clue TEXT NOT NULL,x REAL NOT NULL,z REAL NOT NULL,found TEXT NOT NULL,riddle TEXT NOT NULL,answer TEXT NOT NULL,hints TEXT NOT NULL,PRIMARY KEY(event_id,pos));
CREATE TABLE IF NOT EXISTS entries(event_id INTEGER NOT NULL REFERENCES events(id),user_id INTEGER NOT NULL REFERENCES users(id),joined INTEGER NOT NULL,stage INTEGER NOT NULL DEFAULT 0,at_spot INTEGER NOT NULL DEFAULT 0,hints INTEGER NOT NULL DEFAULT 0,penalty INTEGER NOT NULL DEFAULT 0,wrong INTEGER NOT NULL DEFAULT 0,next_try INTEGER NOT NULL DEFAULT 0,progress INTEGER,finished INTEGER,dq TEXT,paid INTEGER,paid_note TEXT,PRIMARY KEY(event_id,user_id));
CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY,event_id INTEGER,user_id INTEGER,at INTEGER NOT NULL,kind TEXT NOT NULL,stage INTEGER,x REAL,z REAL,detail TEXT);
CREATE INDEX IF NOT EXISTS log_entry ON log(event_id,user_id,stage);`)
const q=sql=>db.prepare(sql)
const all=(sql,...a)=>q(sql).all(...a),one=(sql,...a)=>q(sql).get(...a),run=(sql,...a)=>q(sql).run(...a)
function tx(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}

// Every setting here is editable from the dashboard. [default, min, max] for numbers.
const DEFAULTS={
 site_title:'Kashi',tagline:'VARANASI / INDIA',announcement:'',
 rules:'Entry is free. One account per person, 18 or older. The first player to reach the treasure wins; hint penalties are added to finishing time. Prizes are paid after the organiser verifies the winner.',
 support:'',light:'real',
 radius:[6,2,30],close_radius:[40,0,150],wrong_wait:[20,3,600],hint_penalty:[180,0,3600],crowd:[100,0,200]}
const LIGHTS=['real','morning','day','evening','night']
function settings(){
 const saved=Object.fromEntries(all('SELECT * FROM settings').map(r=>[r.key,r.value]))
 return Object.fromEntries(Object.entries(DEFAULTS).map(([k,d])=>[k,Array.isArray(d)?Number(saved[k]??d[0]):saved[k]??d]))
}

class Bad extends Error{constructor(message,status=400){super(message);this.status=status}}
const need=(ok,message,status)=>{if(!ok)throw new Bad(message,status)}
function text(v,label,max,min=0){
 need(v===undefined||v===null||typeof v==='string',label+' must be text.')
 v=(v||'').trim();need(v.length>=min,label+' is required.');need(v.length<=max,label+' is too long (max '+max+').');return v
}
function int(v,label,min,max){v=Number(v);need(Number.isInteger(v)&&v>=min&&v<=max,label+' must be a whole number from '+min+' to '+max+'.');return v}
const hash=t=>createHash('sha256').update(t).digest('hex')
const kdf=promisify(scrypt)
async function seal(p){const s=randomBytes(16);return s.toString('hex')+':'+(await kdf(p,s,64)).toString('hex')}
async function opens(p,stored){const [s,h]=stored.split(':');return timingSafeEqual(await kdf(p,Buffer.from(s,'hex'),64),Buffer.from(h,'hex'))}
const DUMMY=await seal(randomBytes(8).toString('hex'))
const plain=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'')
function contact(v){
 v=text(v,'Mobile number or email',120,1).toLowerCase()
 if(v.includes('@')){need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),'Enter a valid email address.');return v}
 const d=v.replace(/\D/g,'').replace(/^(?:0|91)(?=\d{10}$)/,'')
 need(/^[6-9]\d{9}$/.test(d),'Enter a 10-digit Indian mobile number or an email address.');return d
}

// ponytail: in-memory limits, fine for one process; move to SQLite if you ever run several.
const hits=new Map()
function limit(key,max,ms){
 const now=Date.now(),h=(hits.get(key)||[]).filter(t=>t>now-ms)
 need(h.length<max,'Too many attempts. Wait a few minutes and try again.',429)
 h.push(now);hits.set(key,h)
}
setInterval(()=>{const old=Date.now()-3600e3;for(const [k,h] of hits)if(h.at(-1)<old)hits.delete(k)
 run('DELETE FROM sessions WHERE expires<?',Date.now())},600e3).unref()

const note=(e,u,kind,stage,x,z,detail)=>run('INSERT INTO log(event_id,user_id,at,kind,stage,x,z,detail) VALUES(?,?,?,?,?,?,?,?)',e,u,Date.now(),kind,stage??null,x??null,z??null,detail??null)
const stagesOf=id=>all('SELECT * FROM stages WHERE event_id=? ORDER BY pos',id).map(s=>({...s,hints:JSON.parse(s.hints)}))
const RANK='ORDER BY CASE WHEN finished IS NULL THEN 1 ELSE 0 END, CASE WHEN finished IS NOT NULL THEN finished+penalty*1000 END, stage DESC, at_spot DESC, progress, joined'
const board=id=>all('SELECT n.*,u.name,u.contact,u.blocked FROM entries n JOIN users u ON u.id=n.user_id WHERE event_id=? AND dq IS NULL AND blocked=0 '+RANK,id)
const phase=(e,now=Date.now())=>e.status!=='published'?e.status:now<e.starts?'upcoming':now<e.ends?'live':'ended'

function publicEvent(e,user){
 const stages=stagesOf(e.id),n=user&&one('SELECT * FROM entries WHERE event_id=? AND user_id=?',e.id,user.id)
 const out={id:e.id,title:e.title,story:e.story,starts:e.starts,ends:e.ends,phase:phase(e),prizes:JSON.parse(e.prizes),prizeNote:e.prize_note,
  sponsor:e.sponsor,sponsorUrl:e.sponsor_url,steps:stages.length,max:e.max_players,confirmed:!!e.confirmed,
  players:one('SELECT count(*) c FROM entries WHERE event_id=?',e.id).c}
 if(!n)return out
 const s=stages[n.stage],live=out.phase==='live'
 out.me={stage:n.stage,penalty:n.penalty,wrong:n.wrong,wait:Math.max(0,n.next_try-Date.now()),finished:n.finished,dq:n.dq,atSpot:!!n.at_spot,
  // The current clue only: later clues, answers and locations never leave the server.
  journal:live||n.finished||out.phase==='ended'?stages.slice(0,n.stage).map(p=>({title:p.title,clue:p.clue,found:p.found})):[]}
 if(n.finished){out.me.ending=e.ending;out.me.rank=board(e.id).findIndex(b=>b.user_id===user.id)+1}
 else if(live&&s&&!n.dq){
  Object.assign(out.me,{title:s.title,clue:s.clue,hints:s.hints.slice(0,n.hints),hintsLeft:s.hints.length-n.hints})
  if(n.at_spot)Object.assign(out.me,{found:s.found,riddle:s.riddle})
 }
 return out
}
function state(user){
 const now=Date.now()
 const events=all("SELECT * FROM events WHERE status='published' AND ends>? ORDER BY starts",now-14*864e5)
 return {now,settings:settings(),user:user?{name:user.name}:null,events:events.map(e=>publicEvent(e,user))}
}
function playing(id,user){
 need(user,'Log in first.',401)
 const e=one('SELECT * FROM events WHERE id=?',id);need(e&&e.status==='published','Hunt not found.',404)
 need(phase(e)==='live',phase(e)==='upcoming'?'This hunt has not started yet.':'This hunt has ended.')
 const n=one('SELECT * FROM entries WHERE event_id=? AND user_id=?',id,user.id)
 need(n,'Join this hunt first.');need(!n.dq,'You have been removed from this hunt.',403);need(!n.finished,'You already found the treasure!')
 return {e,n,s:one('SELECT * FROM stages WHERE event_id=? AND pos=?',id,n.stage)}
}
function advance(e,n,user){
 const now=Date.now(),last=n.stage+1===one('SELECT count(*) c FROM stages WHERE event_id=?',e.id).c
 run('UPDATE entries SET stage=stage+1,at_spot=0,hints=0,next_try=0,progress=?,finished=? WHERE event_id=? AND user_id=?',now,last?now:null,e.id,user.id)
 if(last)note(e.id,user.id,'treasure',n.stage)
 return last?'treasure':'next'
}
function wrong(e,n,user,kind,x,z,detail){
 // The wait grows after every five misses on the same clue, up to ten times, so sweeping the map does not pay.
 const misses=one("SELECT count(*) c FROM log WHERE event_id=? AND user_id=? AND stage=? AND kind LIKE 'wrong%'",e.id,user.id,n.stage).c
 run('UPDATE entries SET wrong=wrong+1,next_try=? WHERE event_id=? AND user_id=?',Date.now()+settings().wrong_wait*1000*Math.min(10,1+Math.floor(misses/5)),e.id,user.id)
 note(e.id,user.id,kind,n.stage,x,z,detail)
}
const ready=n=>need(Date.now()>=n.next_try,'Wait '+Math.ceil((n.next_try-Date.now())/1000)+' seconds before trying again.',429)

const play={
 join(id,user){
  need(user,'Log in first.',401)
  const e=one('SELECT * FROM events WHERE id=?',id);need(e&&['upcoming','live'].includes(phase(e)),'This hunt is not open.',404)
  if(one('SELECT 1 FROM entries WHERE event_id=? AND user_id=?',id,user.id))return {}
  need(!e.max_players||one('SELECT count(*) c FROM entries WHERE event_id=?',id).c<e.max_players,'This hunt is full.')
  run('INSERT INTO entries(event_id,user_id,joined) VALUES(?,?,?)',id,user.id,Date.now());note(+id,user.id,'join');return {}
 },
 search(id,user,b){
  const {e,n,s}=playing(id,user);need(!n.at_spot,'You are at the right spot. Solve the riddle.')
  need(Number.isFinite(b.x)&&Number.isFinite(b.z),'Bad position.');ready(n)
  const d=Math.hypot(b.x-s.x,b.z-s.z),{radius,close_radius}=settings()
  if(d>radius){wrong(e,n,user,'wrong place',b.x,b.z,Math.round(d)+' m away');return {result:d<=close_radius?'close':'nothing'}}
  note(e.id,user.id,'found',n.stage,b.x,b.z)
  if(s.answer){run('UPDATE entries SET at_spot=1,progress=? WHERE event_id=? AND user_id=?',Date.now(),id,user.id);return {result:'riddle'}}
  return {result:advance(e,n,user),found:s.found}
 },
 answer(id,user,b){
  const {e,n,s}=playing(id,user);need(n.at_spot,'Find the spot first.');ready(n)
  const a=text(b.answer,'Answer',200,1)
  if(!s.answer.split('|').some(ok=>plain(ok)===plain(a))){wrong(e,n,user,'wrong answer',null,null,a);return {result:'wrong'}}
  return {result:advance(e,n,user),found:s.found}
 },
 hint(id,user){
  const {e,n,s}=playing(id,user);need(n.hints<JSON.parse(s.hints).length,'No more hints for this clue.')
  run('UPDATE entries SET hints=hints+1,penalty=penalty+? WHERE event_id=? AND user_id=?',settings().hint_penalty,id,user.id)
  note(e.id,user.id,'hint',n.stage);return {}
 }
}

function readEvent(b){
 const e={title:text(b.title,'Title',100,1),story:text(b.story,'Story',2000),starts:int(b.starts,'Start time',1,9e12),ends:int(b.ends,'End time',1,9e12),
  prize_note:text(b.prize_note,'Prize note',300),sponsor:text(b.sponsor,'Sponsor',100),sponsor_url:text(b.sponsor_url,'Sponsor link',300),
  max_players:int(b.max_players||0,'Maximum players',0,1e6),ending:text(b.ending,'Treasure text',2000),status:b.status}
 need(['draft','published','cancelled'].includes(e.status),'Bad status.')
 need(e.ends>e.starts,'The end must be after the start.');need(!e.sponsor_url||/^https?:\/\//.test(e.sponsor_url),'Sponsor link must start with https://')
 need(Array.isArray(b.prizes)&&b.prizes.length<=20,'Prizes must be a list of up to 20 amounts.')
 e.prizes=JSON.stringify(b.prizes.map((p,i)=>int(p,'Prize '+(i+1),1,1e8)))
 need(Array.isArray(b.stages)&&b.stages.length<=50,'Up to 50 clues.')
 const stages=b.stages.map((s,i)=>{
  const at='Clue '+(i+1)+': ',o={title:text(s.title,at+'title',100,1),clue:text(s.clue,at+'clue text',2000,1),x:Number(s.x),z:Number(s.z),
   found:text(s.found,at+'found text',2000),riddle:text(s.riddle,at+'riddle',1000),answer:text(s.answer,at+'answer',300)}
  need(reachable(o.x,o.z),at+'players cannot walk to this spot. Pick a street, lane or ghat, not a building or the river.')
  need(!o.riddle===!o.answer,at+'a riddle needs both a question and an answer.')
  need(!o.answer||o.answer.split('|').every(a=>plain(a)),at+'an answer is empty.')
  need(Array.isArray(s.hints)&&s.hints.length<=5,at+'up to 5 hints.');o.hints=JSON.stringify(s.hints.map(h=>text(h,at+'hint',500,1)))
  return o})
 need(e.status!=='published'||stages.length,'Add at least one clue before publishing.')
 return {e,stages}
}
function saveEvent(b){
 const {e,stages}=readEvent(b);let id=b.id&&int(b.id,'Event',1,1e12)
 return tx(()=>{
  if(id){
   const old=one('SELECT * FROM events WHERE id=?',id);need(old,'Hunt not found.',404)
   if(Date.now()>=old.starts&&one('SELECT 1 FROM entries WHERE event_id=?',id))
    need(one('SELECT count(*) c FROM stages WHERE event_id=?',id).c===stages.length,'Players have started, so clues cannot be added or removed. You can still edit their text.')
   run(`UPDATE events SET ${Object.keys(e).map(k=>k+'=?').join()} WHERE id=?`,...Object.values(e),id);run('DELETE FROM stages WHERE event_id=?',id)
  }else id=Number(run(`INSERT INTO events(${Object.keys(e)}) VALUES(${Object.keys(e).map(()=>'?')})`,...Object.values(e)).lastInsertRowid)
  stages.forEach((s,i)=>run(`INSERT INTO stages(event_id,pos,${Object.keys(s)}) VALUES(?,?,${Object.keys(s).map(()=>'?')})`,id,i,...Object.values(s)))
  return {id}
 })
}
const entry=b=>{const n=one('SELECT * FROM entries WHERE event_id=? AND user_id=?',int(b.event,'Event',1,1e12),int(b.user,'Player',1,1e12));need(n,'Entry not found.',404);return n}
const admin={
 data:()=>({now:Date.now(),settings:settings(),limits:Object.fromEntries(Object.entries(DEFAULTS).filter(([,d])=>Array.isArray(d)).map(([k,d])=>[k,d.slice(1)])),lights:LIGHTS,
  events:all('SELECT * FROM events ORDER BY starts DESC').map(e=>({...e,prizes:JSON.parse(e.prizes),phase:phase(e),stages:stagesOf(e.id),players:one('SELECT count(*) c FROM entries WHERE event_id=?',e.id).c})),
  users:all('SELECT id,name,contact,created,blocked,(SELECT count(*) FROM entries WHERE user_id=users.id) hunts FROM users ORDER BY id DESC LIMIT 1000')}),
 settings(b){
  for(const [k,v] of Object.entries(b)){
   need(Object.hasOwn(DEFAULTS,k),'Unknown setting '+k);const d=DEFAULTS[k]
   const value=Array.isArray(d)?String(int(v,k,d[1],d[2])):text(v,k,3000)
   need(k!=='light'||LIGHTS.includes(value),'Unknown light setting.')
   run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',k,value)
  }return {}},
 event:saveEvent,
 remove(b){const id=int(b.id,'Event',1,1e12);need(!one('SELECT 1 FROM entries WHERE event_id=?',id),'Players have joined, so cancel this hunt instead of deleting it.');run('DELETE FROM events WHERE id=?',id);return {}},
 entries(b){const id=int(b.id,'Event',1,1e12);return {board:board(id),removed:all('SELECT n.*,u.name,u.contact,u.blocked FROM entries n JOIN users u ON u.id=n.user_id WHERE event_id=? AND (dq IS NOT NULL OR blocked=1)',id),
  log:all('SELECT l.*,u.name FROM log l LEFT JOIN users u ON u.id=l.user_id WHERE event_id=? ORDER BY l.id DESC LIMIT 500',id)}},
 dq(b){entry(b);const why=b.reason?text(b.reason,'Reason',300,1):null;run('UPDATE entries SET dq=? WHERE event_id=? AND user_id=?',why,b.event,b.user);note(b.event,b.user,why?'removed':'restored',null,null,null,why);return {}},
 confirm(b){const e=one('SELECT * FROM events WHERE id=?',int(b.id,'Event',1,1e12));need(e&&phase(e)==='ended','Confirm results after the hunt ends.');run('UPDATE events SET confirmed=? WHERE id=?',Date.now(),e.id);return {}},
 paid(b){const n=entry(b),e=one('SELECT * FROM events WHERE id=?',b.event);need(e.confirmed,'Confirm the results first.')
  const rank=board(b.event).findIndex(r=>r.user_id===b.user);need(n.finished&&rank>=0&&rank<JSON.parse(e.prizes).length,'This player did not win a prize.')
  run('UPDATE entries SET paid=?,paid_note=? WHERE event_id=? AND user_id=?',Date.now(),text(b.note,'Payment reference',200,1),b.event,b.user);note(b.event,b.user,'paid',null,null,null,b.note);return {}},
 block(b){const id=int(b.user,'Player',1,1e12);run('UPDATE users SET blocked=? WHERE id=?',b.blocked?1:0,id);if(b.blocked)run('DELETE FROM sessions WHERE user_id=?',id);return {}},
 async password(b){const p=text(b.password,'New password',200,1);need(p.length>=8,'Use at least 8 characters.');const id=int(b.user,'Player',1,1e12);run('UPDATE users SET pass=? WHERE id=?',await seal(p),id);run('DELETE FROM sessions WHERE user_id=?',id);return {}}
}

function cookie(req,name){return req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(name+'='))?.slice(name.length+1)}
const secure=process.env.COOKIE_SECURE==='1'
const setCookie=(res,name,v,age)=>res.appendHeader('set-cookie',`${name}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure?'; Secure':''}`)
function login(res,id,name='kashi',days=30){
 const t=randomBytes(32).toString('hex');run('INSERT INTO sessions VALUES(?,?,?)',hash(t),id,Date.now()+days*864e5);setCookie(res,name,t,days*86400)
}
const session=(req,name)=>{const t=cookie(req,name);return t&&one('SELECT * FROM sessions WHERE token=? AND expires>?',hash(t),Date.now())}
// Behind a proxy, name the header it sets (for example cf-connecting-ip). Only do this if the port is not public.
// One IPv6 customer owns a whole /64, so the first four groups count as one address.
export function sameHome(ip){
 if(!isIPv6(ip)||ip.includes('.'))return ip
 const [a,b]=new URL('http://['+ip.split('%')[0]+']').hostname.slice(1,-1).split('::'),left=a?a.split(':'):[],right=b?b.split(':'):[]
 return [...left,...Array(8-left.length-right.length).fill('0'),...right].slice(0,4).join(':')
}
let warned=false
function ipOf(req){
 const name=process.env.IP_HEADER?.toLowerCase()
 if(!name&&!warned&&(req.headers['x-forwarded-for']||req.headers['cf-connecting-ip'])){warned=true;console.warn('Behind a proxy without IP_HEADER: all players share one login limit. See README.')}
 return sameHome(String(name&&req.headers[name]||req.socket.remoteAddress))
}
async function body(req){
 need((req.headers['content-type']||'').startsWith('application/json'),'Send JSON.',415)
 let s='';req.setEncoding('utf8');for await(const c of req){s+=c;need(s.length<400000,'Too large.',413)}
 let b;try{b=JSON.parse(s||'{}')}catch{throw new Bad('Bad JSON.')}
 need(b&&typeof b==='object'&&!Array.isArray(b),'Bad JSON.');return b
}
async function api(req,res,parts){
 const ip=ipOf(req),sid=session(req,'kashi'),user=sid&&one('SELECT * FROM users WHERE id=? AND blocked=0',sid.user_id)
 const get=req.method==='GET';need(get||req.method==='POST','Not allowed.',405)
 const [a,b,c]=parts
 if(get){
  if(a==='state'&&!b)return state(user)
  if(a==='events'&&c==='board'){
   const e=one("SELECT * FROM events WHERE id=? AND status='published'",b);need(e,'Hunt not found.',404)
   return {confirmed:!!e.confirmed,rows:board(e.id).slice(0,100).map((r,i)=>({rank:i+1,name:r.name,stage:r.stage,finished:r.finished,penalty:r.penalty,me:r.user_id===user?.id}))}
  }
  if(a==='admin'&&b==='data'){need(session(req,'kashi_admin')?.user_id===0,'Admin login needed.',401);return admin.data()}
  throw new Bad('Not found.',404)
 }
 const data=await body(req)
 if(a==='signup'){
  limit('signup'+ip,10,3600e3);need(data.adult===true,'You must be 18 or older and accept the rules.')
  const name=text(data.name,'Display name',30,2),who=contact(data.contact),p=text(data.password,'Password',200,1);need(p.length>=8,'Use at least 8 characters for the password.')
  const pass=await seal(p);need(!one('SELECT 1 FROM users WHERE contact=?',who),'An account already uses that mobile or email. Log in instead.')
  login(res,run('INSERT INTO users(name,contact,pass,created) VALUES(?,?,?,?)',name,who,pass,Date.now()).lastInsertRowid);return {}
 }
 if(a==='login'){
  const who=contact(data.contact);limit('login'+ip,30,900e3)
  // Every try is counted before the slow password check, then given back on success, so parallel tries cannot slip through.
  // Only failures stay counted, mostly per address, so a stranger cannot easily lock a player out of their account.
  const tries=[['fail'+who+' '+ip,10,900e3],['fail'+who,100,900e3]];for(const t of tries)limit(...t)
  const u=one('SELECT * FROM users WHERE contact=?',who),ok=await opens(String(data.password||'').trim(),u?.pass||DUMMY)
  need(u&&ok,'Wrong mobile/email or password.',401);for(const [k] of tries)hits.get(k)?.pop()
  need(!u.blocked,'This account is blocked.',403);login(res,u.id);return {}
 }
 if(a==='logout'){if(sid)run('DELETE FROM sessions WHERE token=?',sid.token);setCookie(res,'kashi','',0);return {}}
 if(a==='events'&&Object.hasOwn(play,c)){if(user)limit('play'+user.id,120,60e3);return {...tx(()=>play[c](b,user,data)),state:state(user)}}
 if(a==='admin'){
  if(b==='login'){
   limit('admin'+ip,8,900e3);need(timingSafeEqual(Buffer.from(hash(String(data.password||''))),Buffer.from(hash(ADMIN))),'Wrong password.',401)
   login(res,0,'kashi_admin',1);return {}
  }
  const s=session(req,'kashi_admin');need(s?.user_id===0,'Admin login needed.',401)
  if(b==='logout'){run('DELETE FROM sessions WHERE token=?',s.token);setCookie(res,'kashi_admin','',0);return {}}
  need(b!=='data'&&Object.hasOwn(admin,b),'Not found.',404);return admin[b](data)
 }
 throw new Bad('Not found.',404)
}

const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.pbf':'application/x-protobuf','.txt':'text/plain'}
function file(url,res){
 let p=path.normalize(path.join(dist,url==='/'?'index.html':url==='/admin'?'admin.html':url))
 if(!p.startsWith(dist+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'content-type':TYPES[path.extname(p)]||'application/octet-stream','cache-control':url.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'})
 fs.createReadStream(p).pipe(res)
}
export const server=http.createServer(async(req,res)=>{
 res.setHeader('x-content-type-options','nosniff');res.setHeader('referrer-policy','strict-origin-when-cross-origin')
 res.setHeader('content-security-policy',"default-src 'self';img-src 'self' data: https://server.arcgisonline.com;style-src 'self' 'unsafe-inline';frame-ancestors 'none';base-uri 'none';form-action 'self'")
 try{
  const url=decodeURIComponent(new URL(req.url,'http://x').pathname)
  if(!url.startsWith('/api/'))return file(url,res)
  const out=await api(req,res,url.slice(5).split('/'))
  res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(out))
 }catch(e){
  const known=e instanceof Bad||e instanceof URIError;if(!known)console.error(e)
  if(res.headersSent)return res.destroy()
  res.writeHead(known?e.status||400:500,{'content-type':'application/json','cache-control':'no-store'})
  res.end(JSON.stringify({error:known?e.message:'Something went wrong on the server.'}))
 }
})
if(!one('SELECT 1 FROM events')&&!one("SELECT 1 FROM settings WHERE key='site_title'")){
 saveEvent(practice(Date.now()));admin.settings({site_title:DEFAULTS.site_title})
}
server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('Kashi hunt on http://localhost:'+server.address().port+'  (dashboard: /admin)'))
