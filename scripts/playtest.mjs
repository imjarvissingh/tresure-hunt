// Full browser walkthrough against a throwaway database. Run: npm run build && node scripts/playtest.mjs [admin|player]
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {practice} from '../practice.js'
const which=process.argv[2]||'player',shots=process.env.SHOTS,port=which==='admin'?3401:3402,base='http://127.0.0.1:'+port
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kashi-play-')),PASS=randomUUID()
const server=spawn(process.execPath,[path.join(import.meta.dirname,'../server.js')],{env:{...process.env,DB:path.join(dir,'t.db'),ADMIN_PASSWORD:PASS,PORT:port,HOST:'127.0.0.1'},stdio:'pipe'})
await new Promise((r,x)=>{server.stdout.once('data',r);server.once('exit',x);server.stderr.pipe(process.stderr)})
const b=await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--use-angle=metal','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader']})
const errors=[]
async function open(url,options){const p=await b.newPage(options);p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>/Content Security|violates/i.test(m.text())&&errors.push(m.text()));p.on('dialog',d=>d.accept(d.type()==='prompt'?'UPI 12345':undefined));await p.goto(base+url);return p}
const shot=(p,n)=>shots&&p.screenshot({path:path.join(shots,n+'.png')})
try{
 if(which==='admin'){
  const p=await open('/admin',{viewport:{width:1280,height:900}})
  await p.getByLabel('Admin password').fill(PASS);await p.getByRole('button',{name:'Log in'}).click()
  await p.getByRole('button',{name:'+ New hunt'}).click()
  await p.getByLabel('Title').first().fill('Sunday hunt');await p.getByLabel('Cash prizes').fill('5000, 2000')
  const ist=ms=>new Date(Date.now()+ms+5.5*36e5).toISOString().slice(0,16)
  await p.getByLabel('Starts').fill(ist(-3600e3));await p.getByLabel('Ends').fill(ist(3600e3));await p.getByLabel('Status').selectOption('published')
  await p.getByRole('button',{name:'Save',exact:true}).click();await p.getByText('Clue 1 has no place on the map.').waitFor()
  const c=p.locator('.stage').first();await c.getByLabel('Title').fill('Gold above the lanes');await c.getByLabel('Clue that leads here').fill('Look for gold over the rooftops.')
  await c.getByLabel('Quick place').selectOption({label:'Kashi Vishwanath Temple'});await c.getByText('m from Kashi Vishwanath Temple').waitFor()
  // Click the map itself for clue 2, at a ghat.
  await p.getByRole('button',{name:'+ Add clue'}).click();const c2=p.locator('.stage').nth(1);await c2.getByLabel('Title').fill('End');await c2.getByLabel('Clue that leads here').fill('Back to the river.')
  await c2.getByLabel('Quick place').selectOption({label:'Assi Ghat'});await c2.getByText('0 m from Assi Ghat').waitFor()
  await p.waitForTimeout(800);await shot(p,'admin-edit')
  await p.getByRole('button',{name:'Save',exact:true}).click();await p.getByText('Sunday hunt').waitFor();await shot(p,'admin-list')
  await p.getByRole('button',{name:'Settings'}).click();await p.getByLabel('Search radius').fill('9');await p.getByLabel('Announcement').fill('Namaste!');await p.getByRole('button',{name:'Save settings'}).click();await p.getByText('Settings saved').waitFor()
  const s=await (await fetch(base+'/api/state')).json();assert.equal(s.settings.radius,9);assert.equal(s.settings.announcement,'Namaste!');assert.deepEqual(s.events.find(e=>e.title==='Sunday hunt').prizes,[5000,2000])
  await p.getByRole('button',{name:'Hunts'}).click();const card=p.locator('.card',{hasText:'Sunday hunt'});await card.getByRole('button',{name:'Copy to next week'}).click();await p.getByRole('button',{name:'Save',exact:true}).click();await p.getByText('draft').first().waitFor()
  await p.locator('.card',{hasText:'Sunday hunt'}).first().getByRole('button',{name:'Players & results'}).click();await p.getByText('No players yet.').waitFor()
 }else{
  const p=await open('/',{viewport:{width:390,height:844},hasTouch:true,isMobile:true});await p.locator('.hunt').click();await p.getByRole('button',{name:'Join free'}).click()
  await p.getByLabel('Name shown').fill('Asha');await p.getByLabel('Mobile number').fill('9876543210');await p.getByLabel('Password').fill(PASS);await p.getByLabel('I am 18').check();await shot(p,'join')
  await p.getByRole('button',{name:'Create account'}).click();await p.getByRole('heading',{name:'The mountain shrine'}).waitFor()
  const trail=['Kedar','Tulsi','Dashashwamedh','Man Mandir','Panchganga'],stages=practice(Date.now()).stages
  for(const [i,name] of trail.entries()){
   await p.locator('#mode').click();await p.waitForTimeout(150);await p.locator('.pin').filter({has:p.locator('span',{hasText:new RegExp('^'+name+' Ghat$')})}).dispatchEvent('click')
   await p.waitForFunction(()=>document.body.classList.contains('walking'));await p.waitForTimeout(200);if(i===0)await shot(p,'arrive')
   await p.keyboard.down('KeyW');await p.waitForFunction(n=>document.querySelector('#where').textContent===n+' Ghat',name,{timeout:9000,polling:50});await p.waitForTimeout(1900);await p.keyboard.up('KeyW')
   await p.keyboard.press('KeyE')
   if(stages[i].riddle){await p.locator('#answer').waitFor();if(i===0)await shot(p,'riddle');await p.locator('#answer').fill(stages[i].answer.split('|')[0]);await p.getByRole('button',{name:'Answer'}).click()}
   if(i===1){await p.waitForFunction(()=>/CLUE 3/.test(document.querySelector('#stage').textContent));await p.reload()} // progress survives a reload
   await p.waitForFunction(n=>document.querySelector('#stage').textContent===(n===5?'TREASURE FOUND':'CLUE '+(n+1)+' OF 5'),i+1);console.log('solved',name)
  }
  await shot(p,'treasure');await p.getByRole('button',{name:'Leaderboard'}).click();await p.getByRole('cell',{name:'Treasure found'}).waitFor();await shot(p,'board')
 }
 assert.deepEqual(errors,[]);console.log(which,'walkthrough passed')
}finally{await b.close();server.kill();fs.rmSync(dir,{recursive:true,force:true})}
