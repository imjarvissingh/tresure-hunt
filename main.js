import {createStreet} from './street.js'
import {createMap} from './map.js'
import L from 'leaflet'
import './style.css'
import {ghats,landing,bank,toLatLng} from './geo.js'

const $=s=>document.querySelector(s)
// Text from the server is only ever inserted as text, never as HTML.
function el(tag,props={},...kids){const n=Object.assign(document.createElement(tag),props);n.append(...kids.filter(k=>k!==null&&k!==undefined));return n}
const touch=matchMedia('(pointer:coarse)').matches
const rupees=n=>'₹'+n.toLocaleString('en-IN')
const when=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+' IST'
function span(ms){const s=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(s/86400),p=n=>String(n).padStart(2,'0');return (d?d+'d ':'')+p(Math.floor(s/3600)%24)+':'+p(Math.floor(s/60)%60)+':'+p(s%60)}

let data={settings:{},events:[],user:null},skew=0,chosen=Number(sessionStorage.getItem('hunt'))||0,busy=false,waitUntil=0,online=false
const now=()=>Date.now()+skew
const hunt=()=>data.events.find(e=>e.id===chosen)
const playing=()=>{const e=hunt();return e?.phase==='live'&&e.me&&!e.me.finished&&!e.me.dq?e:null}
async function api(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:undefined)
 const out=await r.json().catch(()=>({error:'The server did not answer. Try again.'}))
 if(!r.ok)throw Error(out.error||'Something went wrong.')
 return out
}
function accept(state){
 online=true;data=state;skew=state.now-Date.now()
 if(!hunt()){const mine=data.events.filter(e=>e.me&&e.phase==='live'&&!e.me.finished);chosen=mine.length===1?mine[0].id:0}
 const w=hunt()?.me?.wait;waitUntil=w?Date.now()+w:0
 street?.light(data.settings.light);street?.crowd(data.settings.crowd);render()
}
async function reload(){try{accept(await api('state'))}catch(e){online=false;say(e.message)}}
let message='';function say(t){message=t;$('#note').textContent=t}
function choose(id){chosen=id;sessionStorage.setItem('hunt',id);message='';render()}

// ---- Map and boat
const map=createMap('map',$('#layer'))
$('#plus').onclick=()=>map.zoomIn();$('#minus').onclick=()=>map.zoomOut()
const spot=i=>toLatLng(...landing(i)),dock=i=>toLatLng(bank(ghats[i][2])+34,ghats[i][2])
let current=ghats.findIndex(g=>g[0]==='Dashashwamedh'),moving=false
const boat=L.marker(dock(current),{zIndexOffset:2000,interactive:false,icon:L.divIcon({
 className:'boat',iconSize:[38,48],html:'<svg viewBox="0 0 38 48"><circle cx="19" cy="24" r="18" fill="#52eded55" stroke="white"/><path d="M19 2Q36 24 19 46Q2 24 19 2" fill="#a34b23" stroke="white" stroke-width="2"/><path d="M12 19h14v11H12z" fill="#ffc34d"/></svg>'
})}).addTo(map)
const pins=ghats.map(([name],i)=>{
 const b=el('button',{className:'pin',onclick:()=>sail(i),ariaLabel:'Sail to '+name+' Ghat'},el('b',{textContent:'◆'}),el('span',{textContent:name+' Ghat'}))
 L.marker(spot(i),{keyboard:false,icon:L.divIcon({html:b,className:'',iconSize:[32,32]})}).addTo(map);return b
})
const MAIN=['Assi','Tulsi','Chet Singh','Kedar','Darbhanga','Dashashwamedh','Manikarnika','Scindia','Panchganga']
function layoutPins(){const z=map.getZoom();pins.forEach((b,i)=>{const main=MAIN.includes(ghats[i][0]);b.lastChild.hidden=z<16?!main:z<17?i%2&&!main:false;b.classList.toggle('minor',z<17&&!main)})}
map.on('zoomend',layoutPins)
function padding(){const mobile=innerWidth<=780;return {paddingTopLeft:[mobile?132:460,105],paddingBottomRight:[mobile?40:130,mobile?$('section').offsetHeight+58:65],animate:false}}
function focus(){
 const p=padding();map.setView(boat.getLatLng(),17,{animate:false})
 map.panBy([(p.paddingBottomRight[0]-p.paddingTopLeft[0])/2,(p.paddingBottomRight[1]-105)/2],{animate:false})
}
$('#home').onclick=focus
const walker=L.circleMarker(spot(current),{pane:'dots',radius:7,fillOpacity:1,color:'white',fillColor:'#df6526'})
let street,walking=false
function switchView(on,arrive){
 if(moving)return
 if(on){
  try{const first=!street;street??=createStreet(search,()=>switchView(false));street.light(data.settings.light||'real');street.crowd(data.settings.crowd);arrive||first?street.enter(current):street.resume()}
  catch(error){console.error(error);say('This game needs WebGL 2. Try the latest Chrome, Edge, Firefox or Safari.');return}
 }else{street.leave();walker.setLatLng(street.location()).addTo(map);map.setView(street.location(),17)}
 walking=on;document.body.classList.toggle('walking',on);$('#world').hidden=!on;$('#mode').textContent=on?'Map':'Walk 3D'
 if(!on){map.invalidateSize();layoutPins()}
 render()
}
$('#mode').onclick=()=>switchView(!walking)
$('#sound').onclick=()=>{const on=street?.sound();$('#sound').textContent=on?'Sound on':'Sound off';$('#sound').ariaPressed=!!on}
function sail(i){
 if(moving)return
 walker.remove();moving=true;say('Sailing to '+ghats[i][0]+' Ghat…')
 const a=ghats[current][2],b=ghats[i][2],start=performance.now(),time=500+Math.abs(b-a)*.9
 requestAnimationFrame(function frame(t){
  const k=Math.min(1,Math.max(0,t-start)/time),z=a+(b-a)*k;boat.setLatLng(toLatLng(bank(z)+34,z))
  if(k<1)return requestAnimationFrame(frame)
  current=i;moving=false;message='';switchView(true,true)
 })
}

// ---- Playing
async function act(verb,body={}){
 const e=playing();if(!e||busy)return null
 busy=true
 try{const r=await api('events/'+e.id+'/'+verb,body);accept(r.state);return r}
 catch(error){say(error.message);return null}
 finally{busy=false;tick()}
}
async function search(x,z){
 if(waitUntil>Date.now())return
 const r=await act('search',{x,z});if(!r)return
 if(r.result==='nothing')return say('You search carefully. Nothing is hidden here.')
 if(r.result==='close')return say('Something feels right about this place. You are very close.')
 street.reveal();say(r.result==='riddle'?'You found it! Now solve the riddle.':r.result==='next'?(r.found||'You found it!')+' A new clue is in your hands.':'You found the treasure!')
}
$('#riddle').onsubmit=async ev=>{ev.preventDefault();const r=await act('answer',{answer:$('#answer').value});if(!r)return
 if(r.result==='wrong')return say('That is not the answer.')
 $('#answer').value='';street?.reveal();say(r.result==='treasure'?'You found the treasure!':'Correct! A new clue is in your hands.')}
$('#hint').onclick=()=>{const cost=data.settings.hint_penalty;ask('Open a hint?',cost?'This adds '+(cost%60?cost+' seconds':cost/60+' minutes')+' to your finishing time.':'Hints are free in this hunt.','Open hint',()=>act('hint'))}

// ---- Dialogs
const dialog=$('#dialog');dialog.querySelector('.close').onclick=()=>dialog.close()
function show(...kids){$('#content').replaceChildren(...kids);if(!dialog.open)dialog.showModal()}
function ask(title,body,yes,go){show(el('h2',{textContent:title}),el('p',{textContent:body}),el('div',{className:'row'},el('button',{textContent:'Not now',onclick:()=>dialog.close()}),el('button',{className:'gold',textContent:yes,onclick:()=>{dialog.close();go()}})))}
function field(label,props){return el('label',{},label,el('input',{required:true,...props}))}
function accountForm(signup,after){
 const err=el('div',{className:'error',role:'alert'}),name=field('Name shown on the leaderboard',{maxLength:30,minLength:2,autocomplete:'nickname'}),who=field('Mobile number or email',{maxLength:120,autocomplete:'username'}),
  pass=field('Password'+(signup?' (8 characters or more)':''),{type:'password',minLength:signup?8:1,maxLength:200,autocomplete:signup?'new-password':'current-password'}),
  adult=el('input',{type:'checkbox',required:true}),send=el('button',{className:'gold',textContent:signup?'Create account':'Log in'})
 const form=el('form',{onsubmit:async ev=>{ev.preventDefault();send.disabled=true
  try{await api(signup?'signup':'login',{name:name.lastChild.value,contact:who.lastChild.value,password:pass.lastChild.value,adult:adult.checked});await reload();dialog.close();after?.()}
  catch(e){err.textContent=e.message}finally{send.disabled=false}}},signup?name:null,who,pass,signup?el('label',{className:'check'},adult,'I am 18 or older and accept the rules below.'):null,err,send)
 show(el('h2',{textContent:signup?'Join the hunt':'Welcome back'}),signup?el('p',{textContent:'Entry is free. We contact winners on this mobile or email, so use a real one.'}):null||'',form,
  el('button',{className:'link',textContent:signup?'I already have an account':'Create a free account',onclick:()=>accountForm(!signup,after)}),
  signup?el('p',{className:'fine',textContent:data.settings.rules}):el('p',{className:'fine',textContent:data.settings.support?'Forgot your password? '+data.settings.support:''}))
}
$('#account').onclick=()=>{if(!data.user)return accountForm(false)
 show(el('h2',{textContent:data.user.name}),el('p',{className:'fine',textContent:data.settings.rules}),data.settings.support?el('p',{className:'fine',textContent:'Help: '+data.settings.support}):'',el('button',{textContent:'Log out',onclick:async()=>{try{await api('logout',{});chosen=0;await reload();dialog.close()}catch(e){say(e.message)}}}))}
$('#ranks').onclick=async()=>{
 const e=hunt();if(!e)return
 try{const {rows,confirmed}=await api('events/'+e.id+'/board')
  const table=el('table',{},el('thead',{},el('tr',{},...['#','Player','Progress','Time'].map(t=>el('th',{textContent:t})))),el('tbody',{},...rows.map(r=>el('tr',{className:r.me?'me':''},el('td',{textContent:r.rank}),el('td',{textContent:r.name}),
   el('td',{textContent:r.finished?'Treasure found':r.stage+' of '+e.steps}),el('td',{textContent:r.finished?span(r.finished-e.starts+r.penalty*1000):r.penalty?'+'+span(r.penalty*1000):'–'})))))
  show(el('h2',{textContent:e.title}),el('p',{className:'fine',textContent:confirmed?'Final results, confirmed by the organiser.':'Live standings. Time counts from the start of the hunt and includes hint penalties. Winners are final once the organiser confirms them.'}),rows.length?table:el('p',{textContent:'No players yet.'}))
 }catch(error){say(error.message)}
}
$('#log').onclick=()=>{const j=hunt()?.me?.journal||[];show(el('h2',{textContent:'Your journal'}),...(j.length?j.map((s,i)=>el('article',{},el('h3',{textContent:i+1+'. '+s.title}),el('p',{textContent:s.clue}),s.found?el('p',{className:'fine',textContent:s.found}):'')):[el('p',{textContent:'Clues you solve are kept here.'})]))}
async function join(e){if(!data.user)return accountForm(true,()=>{const f=data.events.find(x=>x.id===e.id);if(f&&!f.me)join(f);else choose(e.id)})
 try{accept((await api('events/'+e.id+'/join',{})).state);choose(e.id)}catch(error){say(error.message)}}

// ---- Panel
function prizeLine(e){return e.prizes.length?'Prize: '+e.prizes.map((p,i)=>(e.prizes.length>1?['1st','2nd','3rd'][i]||i+1+'th':'')+' '+rupees(p)).join(' · ').trim():''}
let listed=''
function render(){
 const s=data.settings,e=hunt(),me=e?.me,on=playing()
 $('#site').textContent=s.site_title||'Kashi';document.title=(s.site_title||'Kashi')+' • Treasure hunt';$('#tagline').textContent=s.tagline||''
 $('#account').textContent=data.user?data.user.name:'Log in';$('#ranks').hidden=!e
 $('#collect').hidden=!on||!!me.atSpot;$('#riddle').hidden=!(on&&me.riddle);if(on&&me.riddle)$('#riddle label').textContent=me.riddle
 $('#hints').replaceChildren(...(on?me.hints.map(h=>el('li',{textContent:h})):[]))
 $('#hint').hidden=!(on&&me.hintsLeft&&!me.atSpot);$('#hint').textContent='Hint ('+(me?.hintsLeft||0)+')';$('#log').hidden=!me?.journal?.length
 $('#seals').textContent=me&&e.steps<=12?'◆'.repeat(me.stage)+'◇'.repeat(e.steps-me.stage):''
 let title,text,label,go
 const body=$('#body');body.replaceChildren()
 if(!e){
  title=data.events.length?'Choose your hunt':'The river is quiet';text=s.announcement||(data.events.length?'':online?'No hunt is open right now. Walk the ghats and come back soon.':'Loading…')
  body.append(text,...data.events.map(h=>el('button',{className:'hunt',onclick:()=>choose(h.id)},el('b',{textContent:h.title}),el('span',{textContent:h.phase==='live'?'Open now':h.phase==='upcoming'?when(h.starts):'Ended'}),h.prizes.length?el('span',{textContent:prizeLine(h)}):'')))
  $('#stage').textContent='TREASURE HUNTS';label='View map';go=()=>walking&&switchView(false)
 }else{
  title=e.title;$('#stage').textContent=on?'CLUE '+(me.stage+1)+' OF '+e.steps:{live:'OPEN NOW',upcoming:'STARTS SOON',ended:'HUNT ENDED'}[e.phase]
  const facts=[prizeLine(e),e.prizeNote,e.steps+' clues · '+e.players+' playing',e.phase==='upcoming'?when(e.starts):e.phase==='live'?'Closes '+when(e.ends):''].filter(Boolean)
  const sponsor=e.sponsor?el('div',{className:'fact'},'Prize by ',e.sponsorUrl?el('a',{href:e.sponsorUrl,target:'_blank',rel:'noopener',textContent:e.sponsor}):e.sponsor):null
  if(me?.dq)text='You were removed from this hunt: '+me.dq
  else if(me?.finished){title='The treasure is yours';$('#stage').textContent='TREASURE FOUND';text=e.me.ending+(me.rank?' You are number '+me.rank+(e.confirmed?'.':' so far.'):'')}
  else if(on){title=me.title;text=me.atSpot?me.found||'You found the hiding place.':me.clue}
  else text=e.story
  body.append(text||'');if(!on)body.append(...facts.map(f=>el('div',{className:'fact',textContent:f})),sponsor||'')
  if(!me&&e.phase!=='ended'){label='Join free';go=()=>join(e)}
  else{label=on?'View ghats ↗':'All hunts';go=()=>{if(!on)return choose(0);if(walking)switchView(false);map.fitBounds(ghats.map((_,i)=>spot(i)),{...padding(),maxZoom:16})}}
  if(on&&!me.stage&&!message)message=touch?'Drag to look. Walk with the joystick. Tap Search here when you think you are at the spot.':'Drag to look. Walk with WASD, hold Shift to run, press E to search.'
 }
 $('h1').textContent=title;$('#action').textContent=label;$('#action').onclick=go
 // A way back to the list while a hunt is open.
 $('#stage').onclick=e?()=>choose(0):null;$('#stage').classList.toggle('back',!!e)
 tick()
}
function tick(){
 const e=hunt(),left=waitUntil-Date.now(),b=$('#collect')
 b.disabled=busy||left>0;b.textContent=left>0?'Search again in '+Math.ceil(left/1000)+'s':touch?'Search here':'Search here (E)'
 $('#riddle button').disabled=busy||left>0
 if(message)$('#note').textContent=message
 else $('#note').textContent=e?.phase==='upcoming'?(e.me?'You are in! ':'')+'Starts in '+span(e.starts-now()):e?.phase==='live'&&e.me&&e.ends-now()<864e5?'Closes in '+span(e.ends-now()):''
}
let lastLoad=Date.now()
setInterval(()=>{
 tick();if(document.hidden||busy)return
 const turned=data.events.some(e=>e.phase==='upcoming'&&now()>=e.starts||e.phase==='live'&&now()>=e.ends)
 // Spread refreshes so everyone does not hit the server in the same second.
 if(turned&&Date.now()-lastLoad>1500||Date.now()-lastLoad>30000+Math.random()*15000){lastLoad=Date.now();reload()}
},500)
render();focus();layoutPins();switchView(true,true);reload()
if(import.meta.env.DEV)window.kashi={look:(...a)=>street.look(...a),light:m=>street.light(m),stats:()=>street.stats()}
