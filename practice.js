// The free practice hunt created on first start. Real hunts are made in the dashboard and are never stored in this public repo.
import {landing,ghats} from './geo.js'
const at=(name,dx=0,dz=0)=>{const [x,z]=landing(ghats.findIndex(g=>g[0]===name));return {x:x+dx,z:z+dz}}
export const practice=now=>({
 title:'The lost seals of Kashi',status:'published',starts:now,ends:now+365*864e5,prizes:[],prize_note:'Practice hunt. No prize, play any time.',sponsor:'',sponsor_url:'',max_players:0,
 story:'A boatman’s diary, wrapped in oilcloth, has turned up at Narad Ghat. He hid a golden lotus somewhere on this river and left a trail only a careful walker could follow.',
 ending:'Under the last step sits a brass chest. Inside is a golden lotus, engraved with the course of the Ganga.',
 stages:[
  {title:'The mountain shrine',clue:'“I began where the Himalaya comes down to the river. Pilgrims who cannot climb to Shiva’s snowbound shrine greet him here instead.”',...at('Kedar'),
   found:'A clay lamp hides a strip of palm leaf.',riddle:'The palm leaf asks: which river do these steps go down to? Locals call her “Maa”.',answer:'ganga|ganges|गंगा|maa ganga|ganga river',hints:['Think of Kedarnath, high in Uttarakhand.','The ghat shares the shrine’s name: Kedar.']},
  {title:'The poet’s steps',clue:'“Then south, to the poet who gave Rama’s story to ordinary people in their own tongue. His name is on the steps.”',...at('Tulsi'),
   found:'Scratched under a step is a line of verse and an arrow pointing north.',riddle:'',answer:'',hints:['He wrote the Ramcharitmanas.','Tulsidas lived here. Look for Tulsi Ghat.']},
  {title:'Ten horses, a thousand flames',clue:'“Ten horses were given here, so the old story says. Come when the lamps climb into the dark and every boat turns to look.”',...at('Dashashwamedh'),
   found:'A brass bell with a number stamped inside.',riddle:'The bell asks: how many horses are in this ghat’s name?',answer:'10|ten|das|dasha|दस',hints:['Dasha means ten and ashva means horse.','It is famous for the evening Ganga aarti.']},
  {title:'The king who measured the sky',clue:'“A Rajput king built stairs that lead nowhere, to catch the shadow of the sun. Stand below his palace.”',...at('Man Mandir'),
   found:'The shadow of a flagpole falls on a loose brick. Behind it is one last page.',riddle:'',answer:'',hints:['Jai Singh of Jaipur built stone observatories called Jantar Mantar.','The palace is Man Mandir, just north of Dashashwamedh.']},
  {title:'Five rivers',clue:'“Four of the rivers you cannot see. They meet the fifth in secret, at the far northern end of my trail. Dig there.”',...at('Panchganga'),
   found:'Your fingers touch cold brass.',riddle:'',answer:'',hints:['Panch means five.','Go north past Manikarnika and Scindia, to Panchganga Ghat.']}
 ]})
