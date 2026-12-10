/* Fallowborn — events queued by the 1241 daily focuses and deeds
   (data/actions_1241.js). Each event is a literal record in the shared event
   schema (docs/MODDING.md); its trigger names the bookmark or period it
   belongs to. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];
FBDATA.events.push(
/* Opened by Seek a blessing for a leader of the old steppe faith
   (deed variant steppe_shamans_1241). */
{ id:'steppe_shamans_1241', bookmarkIds:['1241'], title:'Before the shamans', trigger:{ never:true },
  text:'Smoke rises from the felt tent. The shamans lay a sheep’s shoulder blade in the fire, wait for it to crack and ask what you would have of Eternal Heaven.',
  options:[
    { label:'Read the bones before the next battle. (30 piety)', require:{ pietyMin:30 },
      desc:'Heaven’s favor rides with you into your next battle.',
      effects:{ piety:-30, setFlag:'blessed_war', log:'The shamans read the bones before battle.' } },
    { label:'Drive the sickness from your tent. (40 piety)', require:{ pietyMin:40, healthMax:6 },
      desc:'The shamans drum and chant over your bed through the night.',
      effects:{ piety:-40, health:2, log:'The shamans drove the sickness from your tent.' } },
    { label:'Make offerings to the ancestors. (25 piety)', require:{ pietyMin:25 },
      desc:'The riders hear that their leader keeps the rites of the forefathers.',
      effects:{ piety:-25, prestige:8, log:'Offerings were made to the ancestors.' } },
    { label:'Only a quiet offering.', desc:'Pour out milk to Heaven and ask for nothing.', effects:{ piety:2 } }
  ] }
);
