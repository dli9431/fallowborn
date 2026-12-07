/* Faith life. Events here use the life packs declared in
   data/events_household_life.js. */
(function () {
  'use strict';

  /* Bishops outside papal obedience. A faith that enables the papacy keeps
     the papal bishop events instead, so no bishop sees both sets. Each event
     is written once for late antiquity; its medieval twin below shares the
     same trigger, text and choices. */
  const firstBishopEvent = FBDATA.events.length;
  FBDATA.events.push(
    { id:'bishop_local_sanctuary', pack:'late_life', systems:['episcopal_sees'],
      title:'Refuge at the Altar',
      trigger:{ flags:['bishop'], notFaithProps:{ 'systems.papacy':true }, chance:0.15 }, weight:7, cooldown:10,
      text:'A fugitive clings to the altar of your {term:temple} while armed men wait at the door and demand him. Refuge, justice and your {term:liege}’s patience pull apart.',
      options:[
        { label:'Refuse to give him up.', desc:'The refuge holds, even against the {term:liege}’s officers.',
          effects:{ piety:10, popularOpinion:5, opinionLiege:-10 } },
        { label:'Hand him over.', desc:'The officers are satisfied. Your people remember it.',
          effects:{ opinionLiege:10, piety:-8, popularOpinion:-5 } },
        { label:'Bargain for his safety.', desc:'Diplomacy may win an oath that spares his life.', chance:'skill_dip',
          success:{ text:'The officers swear to spare his life, and he walks out under your eye.',
            effects:{ prestige:6, opinionLiege:5, popularOpinion:5 } },
          failure:{ text:'The talks collapse, and each side believes you favored the other.',
            effects:{ opinionLiege:-5, popularOpinion:-5 } } }
      ]},
    { id:'bishop_local_misconduct', pack:'late_life', systems:['episcopal_sees'],
      title:'Scandal Among the {Term:clergy}',
      trigger:{ flags:['bishop'], notFaithProps:{ 'systems.papacy':true }, chance:0.14 }, weight:7, cooldown:12,
      text:'Complaints reach you that one of your {term:cleric.other} has been taking gifts for favors and neglecting his people. His patrons call it gossip. His neighbors call it common knowledge.',
      options:[
        { label:'Remove him from office.', desc:'Discipline is restored, and his friends resent it.',
          effects:{ piety:8, prestige:4, popularOpinion:-5 } },
        { label:'Bury the matter for a gift.', desc:'His patrons offer {money:5}. Your name and conscience pay for it.',
          effects:{ gold:5, piety:-10, prestige:-5 } },
        { label:'Order penance and restitution.', desc:'A gentler correction wins affection, if not awe.',
          effects:{ popularOpinion:6, piety:3 } }
      ]},
    { id:'bishop_local_clergy_resistance', pack:'late_life', systems:['episcopal_sees'],
      title:'The Senior {Term:clergy} Resist',
      trigger:{ flags:['bishop'], notFaithProps:{ 'systems.papacy':true }, chance:0.14 }, weight:6, cooldown:12,
      text:'Your senior {term:clergy} answer your latest order with old customs, older grievances and the calm of men who expect to outlast you.',
      options:[
        { label:'Negotiate over the custom.', desc:'Diplomacy may turn obstruction into consent.', chance:'skill_dip',
          success:{ text:'A narrower order passes with everyone’s dignity intact.',
            effects:{ prestige:8, piety:4 } },
          failure:{ text:'Weeks of talk end where they began.',
            effects:{ prestige:-5 } } },
        { label:'Insist on your authority.', desc:'Win the contest and leave hard feelings behind.',
          effects:{ prestige:10, piety:-4, popularOpinion:-5 } },
        { label:'Pay for new books. ({money:10})', require:{ goldMin:10 },
          desc:'Patronage makes learned allies where argument could not.',
          effects:{ gold:-10, research:15, piety:4 } }
      ]},
    { id:'bishop_local_dues_dispute', pack:'late_life', systems:['episcopal_sees'],
      title:'The Dues Disputed',
      trigger:{ flags:['bishop'], notFaithProps:{ 'systems.papacy':true }, chance:0.16 }, weight:7, cooldown:10,
      text:'Three villages bring three different tallies of what they owe your {term:temple} in rent and offerings, and one shared belief that it has had enough.',
      options:[
        { label:'Collect the full amount.', desc:'The chest gains {money:10}. The villages will remember.',
          effects:{ gold:10, popularOpinion:-10, traitProgress:{id:'rent_shrewd'} } },
        { label:'Examine the collectors’ accounts.', desc:'Stewardship may find both missing money and fair grievances.', chance:'skill_ste',
          success:{ text:'False entries come to light. Your chest and the villages both get redress.',
            effects:{ gold:7, popularOpinion:5 } },
          failure:{ text:'The accounts defeat you in front of everyone.',
            effects:{ prestige:-3 } } },
        { label:'Forgive the disputed share.', desc:'Choose peace over doubtful income.',
          effects:{ piety:8, popularOpinion:8 } }
      ]},
    { id:'bishop_local_doubtful_relic', pack:'late_life', systems:['episcopal_sees'],
      title:'Bones Without a Name',
      trigger:{ flags:['bishop'], notFaithProps:{ 'systems.papacy':true }, chance:0.08 }, weight:4, once:true,
      text:'A shrine near your {term:temple} draws crowds to bones that no record names. Offerings grow while learned {term:clergy} exchange uneasy looks.',
      options:[
        { label:'Question the witnesses.', desc:'Learning may separate devotion from fraud.', chance:'skill_lea',
          success:{ text:'Patient inquiry finds old and credible testimony for the grave.',
            effects:{ piety:10, prestige:8 } },
          failure:{ text:'The stories tangle. You can prove neither holiness nor fraud.',
            effects:{ piety:2 } } },
        { label:'Bless the shrine.', desc:'The devotion may flourish. If the bones prove false, you will be shamed.', chance:0.65,
          success:{ text:'{Term:pilgrim.other} multiply, and the shrine becomes a well-loved devotion.',
            effects:{ gold:12, popularOpinion:6 } },
          failure:{ text:'The grave proves to be a robber’s. The mockery travels far.',
            effects:{ piety:-12, prestige:-10 } } },
        { label:'Close the shrine.', desc:'Caution guards the faithful and angers them.',
          effects:{ piety:4, popularOpinion:-5 } }
      ]},

    /* A lay player under a live papal sentence. The custom condition reads
       that sentence, and no choice here lifts it: absolution stays with the
       papacy rules. These sit in this first push call, which the string
       catalog reads. */
    { id:'excommunicate_market', pack:'medieval_life', systems:['papacy','excommunication'],
      title:'No One Will Sell',
      trigger:{ custom:'lay_player_excommunicated', minAge:16, notStationFlags:['isLanded'], chance:0.3 },
      weight:9, cooldown:8,
      text:'Word of your sentence has reached the market. A seller you have dealt with for years covers his goods when you stop, and others turn away rather than be seen speaking with you.',
      options:[
        { label:'Pay a go-between to buy for you. ({money:3})', require:{ goldMin:3 },
          desc:'The household is supplied, at a price.',
          effects:{ gold:-3 } },
        { label:'Stand your ground and bargain.', desc:'Diplomacy may find one seller willing to deal.', chance:'skill_dip',
          success:{ text:'One seller takes your coin, and others follow.',
            effects:{ prestige:3 } },
          failure:{ text:'A crowd gathers and jeers you out of the market.',
            effects:{ prestige:-5, popularOpinion:-3 } } },
        { label:'Stay away and go without.', desc:'You avoid the insult. Your table is thin.',
          effects:{ health:-1, piety:3 } }
      ]},
    { id:'excommunicate_servants', pack:'medieval_life', systems:['papacy','excommunication'],
      title:'Servants at the Door',
      trigger:{ custom:'lay_player_excommunicated', minAge:16, stationFlags:['isGentle'], chance:0.25 },
      weight:8, cooldown:12,
      text:'Some in your household will no longer eat near you or hurry to your call. They fear for their own souls while you remain cast out, and several ask to be let go.',
      options:[
        { label:'Pay them well to stay. ({money:12})', require:{ goldMin:12 },
          desc:'Your house stays full and in good order.',
          effects:{ gold:-12, prestige:3 } },
        { label:'Hold them to their service.', desc:'It costs no silver. People say you force others to share your sentence.',
          effects:{ popularOpinion:-6, piety:-5 } },
        { label:'Let them go.', desc:'You respect their fear and live with a thinner household.',
          effects:{ prestige:-6, piety:4 } }
      ]},
    { id:'excommunicate_night_visitor', pack:'medieval_life', systems:['papacy','excommunication'],
      title:'A Knock After Dark',
      trigger:{ custom:'lay_player_excommunicated', minAge:16, chance:0.2 },
      weight:7, cooldown:16,
      text:'One of the {term:clergy} comes to your door when no one is about. He thinks your sentence too harsh and offers to pray with you in private, though he risks censure if it is known.',
      options:[
        { label:'Accept his ministry in secret.', desc:'It is a comfort, unless someone sees him leave.', chance:0.65,
          success:{ text:'You pray together, and nobody learns of it.',
            effects:{ piety:8 } },
          failure:{ text:'He is seen at your door, and the talk harms you both.',
            effects:{ piety:-4, prestige:-6 } } },
        { label:'Ask him how a penitent should live.', desc:'His counsel is plain and costs you some pride.',
          effects:{ piety:4, prestige:-2 } },
        { label:'Send him away for his own sake.', desc:'He is spared the risk, and you are left without comfort.',
          effects:{ prestige:3, piety:-3 } }
      ]},
    { id:'excommunicate_rival', pack:'medieval_life', systems:['papacy','excommunication'],
      title:'A Rival Sees a Chance',
      trigger:{ custom:'lay_player_excommunicated', minAge:16, hasRole:'rival', chance:0.3 },
      weight:8, cooldown:12,
      text:'{rival} tells all who will listen that no honest person should deal with you, and that whoever stands beside you shares your guilt.',
      options:[
        { label:'Answer before witnesses.', desc:'Diplomacy may turn the talk against your accuser. The feud grows either way.', chance:'skill_dip',
          success:{ text:'Your answer lands, and {rival} is seen to be greedy for your ruin.',
            effects:{ prestige:8, rivalHeat:5 } },
          failure:{ text:'Few will even stay to hear you.',
            effects:{ prestige:-6, rivalHeat:5 } } },
        { label:'Win your neighbors with gifts. ({money:10})', require:{ goldMin:10 },
          desc:'People think twice before shunning a generous hand.',
          effects:{ gold:-10, popularOpinion:6 } },
        { label:'Bear it in silence.', desc:'The feud cools and your patience is noted, but the charge stands unanswered.',
          effects:{ prestige:-5, piety:4, rivalHeat:-5 } }
      ]},
    { id:'excommunicate_oaths', pack:'medieval_life', systems:['papacy','excommunication'],
      title:'What Is Your Oath Worth?',
      trigger:{ custom:'lay_player_excommunicated', minAge:16, stationFlags:['isLanded'], chance:0.3 },
      weight:9, cooldown:12,
      text:'Some who owe you service now ask whether an oath to an excommunicate still binds them. Those who wish you ill are glad to say that it does not.',
      options:[
        { label:'Bind them with gifts. ({money:25})', require:{ goldMin:25 },
          desc:'Silver answers the doubt for now.',
          effects:{ gold:-25, prestige:6 } },
        { label:'Summon them to renew their oaths.', desc:'Diplomacy may hold them. A refusal will be seen by all.', chance:'skill_dip',
          success:{ text:'They renew their oaths in your hall.',
            effects:{ prestige:8 } },
          failure:{ text:'Several stay away and send no excuse.',
            effects:{ prestige:-8, popularOpinion:-4 } } },
        { label:'Ask nothing of them until you are reconciled.', desc:'Tender consciences are eased. It looks like weakness.',
          effects:{ prestige:-8, piety:6, popularOpinion:3 } }
      ]},
    { id:'excommunicate_road_back', pack:'medieval_life', systems:['papacy','excommunication'],
      title:'The Road Back',
      trigger:{ custom:'lay_player_excommunicated', minAge:16, chance:0.3 },
      weight:9, cooldown:8,
      text:'One who knows the law of the {term:temple} explains what stands between you and absolution from the {term:faith_head}. Any wrong must be put right, you must be at peace, and you will be expected to bring an offering and a devout name. Then you must still ask for it.',
      options:[
        { label:'Do penance in the open.', desc:'Fasting before your neighbors builds devotion and costs you pride.',
          effects:{ piety:15, prestige:-8 } },
        { label:'Give alms to the poor. ({money:15})', require:{ goldMin:15 },
          desc:'Charity is remembered when you come to ask.',
          effects:{ gold:-15, piety:10, popularOpinion:4 } },
        { label:'Declare the sentence unjust.', desc:'Your defiance is admired, and takes you further from absolution.',
          effects:{ prestige:6, piety:-8 } }
      ]}
  );

  const medievalTwins = FBDATA.events.slice(firstBishopEvent).filter(function (ev) {
    return ev.pack === 'late_life';
  }).map(function (late) {
    const twin = JSON.parse(JSON.stringify(late));
    twin.id = late.id + '_medieval';
    twin.pack = 'medieval_life';
    return twin;
  });
  Array.prototype.push.apply(FBDATA.events, medievalTwins);

  /* Church councils and synods in late antiquity: calling one, attending one
     and living with its rulings. Only the events about Chalcedon are dated.
     Faith properties separate the rival Christian communions. */
  FBDATA.events.push(
    { id:'council_leave_requested', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'A Request to Meet',
      trigger:{ stationFlags:['rulesRealm'], religionGroups:['christian'],
        state:[{ reader:'recent_church_council', args:{}, not:true }], chance:0.1 }, weight:5, cooldown:12,
      text:'The {term:bishop.other} in your lands ask your leave to meet. They have quarrels over property and discipline to settle, and they would welcome help with the journey.',
      options:[
        { label:'Pay for their journeys. ({money:15})', require:{ goldMin:15 },
          desc:'The gathering is remembered as your gift.',
          effects:{ gold:-15, piety:8, popularOpinion:5 } },
        { label:'Give leave and nothing more.', desc:'They meet at their own cost.',
          effects:{ piety:3 } },
        { label:'Put them off.', desc:'No assembly forms without your say, and the faithful notice.',
          effects:{ prestige:3, piety:-6 } }
      ]},
    { id:'council_canons_presented', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'The Canons Come to Court',
      trigger:{ stationFlags:['rulesRealm'], religionGroups:['christian'],
        state:[{ reader:'recent_church_council', args:{ sameCommunion:true } }], chance:0.5 }, weight:8, cooldown:8,
      text:'The {term:bishop.other} who met under your protection send you their canons. Most concern the {term:clergy}, but some reach into the lives of lay people. They ask your officers to enforce them.',
      options:[
        { label:'Enforce every canon.', desc:'The {term:bishop.other} are satisfied. Many households resent the new rules.',
          effects:{ piety:10, popularOpinion:-6 } },
        { label:'Back only the rules for the {term:clergy}.', desc:'A measured answer that keeps your officers out of private houses.',
          effects:{ prestige:5, piety:2 } },
        { label:'Thank them and do nothing.', desc:'The canons stay on parchment.',
          effects:{ popularOpinion:3, piety:-6 } }
      ]},
    { id:'council_rival_hearing', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'A Hearing for the Other Altar',
      trigger:{ stationFlags:['rulesRealm'], religionGroups:['christian'],
        state:[{ reader:'recent_church_council', args:{ sameCommunion:false } }], chance:0.5 }, weight:8, cooldown:8,
      text:'You let {term:bishop.other} of another communion meet under your protection. Their congregations are grateful. Your own {term:clergy} ask why their rivals were given such a hearing.',
      options:[
        { label:'Defend it as good government.', desc:'The other congregations take heart. Your own side is not persuaded.',
          effects:{ popularOpinion:6, piety:-5 } },
        { label:'Make a gift to your own {term:temple}. ({money:20})', require:{ goldMin:20 },
          desc:'Silver soothes the complaint.',
          effects:{ gold:-20, piety:8 } },
        { label:'Promise there will not be another.', desc:'Your {term:clergy} are content, and the other congregations feel betrayed.',
          effects:{ piety:4, prestige:-3, popularOpinion:-6 } }
      ]},
    { id:'synod_summons_bishop', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'Called to the Synod',
      trigger:{ flags:['bishop'], religionGroups:['christian'], notFaithProps:{ 'systems.papacy':true }, chance:0.15 },
      weight:6, cooldown:8,
      text:'The senior see of your province calls its {term:bishop.other} to meet. The road is long, your work at home will wait, and those who stay away without good reason can expect a rebuke.',
      options:[
        { label:'Go in person. ({money:8})', require:{ goldMin:8 },
          desc:'Your voice is heard among your peers.',
          effects:{ gold:-8, prestige:7, piety:4 } },
        { label:'Send a trusted {term:cleric} with a letter.', desc:'A proper excuse, though few defer to an empty seat.',
          effects:{ piety:2, prestige:-2 } },
        { label:'Stay with your people.', desc:'Home is grateful. The synod is not.',
          effects:{ popularOpinion:5, prestige:-6 } }
      ]},
    { id:'synod_church_steward', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'A Steward for the Church Chest',
      trigger:{ flags:['bishop'], religionGroups:['christian'], notFaithProps:{ 'systems.papacy':true }, chance:0.1 },
      weight:5, once:true,
      text:'The synod has ruled that the property of each {term:temple} should be managed by a steward drawn from its own {term:clergy}, so that no bishop handles it alone.',
      options:[
        { label:'Choose the ablest candidate.', desc:'Stewardship may help you judge who can truly keep accounts.', chance:'skill_ste',
          success:{ text:'Your choice finds rents that had gone uncollected for years.',
            effects:{ gold:10, piety:4 } },
          failure:{ text:'Your choice muddles the accounts, and money goes missing.',
            effects:{ gold:-5, prestige:-3 } } },
        { label:'Appoint your own kinsman.', desc:'The chest stays in the family, and people say so.',
          effects:{ gold:5, piety:-5, popularOpinion:-5 } },
        { label:'Keep the books yourself.', desc:'You keep full control and openly slight the ruling.',
          effects:{ prestige:4, piety:-7 } }
      ]},
    { id:'synod_lodgers', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'The Synod Comes Near',
      trigger:{ notStationFlags:['rulesRealm'], notFlags:['bishop'], religionGroups:['christian'], chance:0.06 },
      weight:4, cooldown:20,
      text:'The {term:bishop.other} of the province are meeting nearby. Their clerks, servants and mules all need somewhere to sleep, and your door is on the road.',
      options:[
        { label:'Charge the travelers for lodging.', desc:'Good silver for a crowded week, though some call it greed.',
          effects:{ gold:6, piety:-3 } },
        { label:'Shelter a poor {term:cleric} freely. ({money:3})', require:{ goldMin:3 },
          desc:'Hospitality costs you food and wins good will.',
          effects:{ gold:-3, piety:8, popularOpinion:4 } },
        { label:'Join the crowd at the {term:temple}.', desc:'You hear what you can of the debates and lose nothing.',
          effects:{ piety:3 } }
      ]},
    { id:'synod_kin_marriage', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'A Canon on Marriage',
      trigger:{ notStationFlags:['rulesRealm'], notFlags:['bishop'], religionGroups:['christian'], chance:0.06 },
      weight:4, once:true,
      text:'New canons are read out in your {term:temple}. One forbids marriage between close kin, and a match your relatives have long been arranging now falls under it.',
      options:[
        { label:'Urge them to give it up.', desc:'The rule is kept, and your relatives are bitter.',
          effects:{ piety:6, popularOpinion:-3 } },
        { label:'Help them marry quietly.', desc:'Family comes before the canon.',
          effects:{ popularOpinion:4, piety:-8 } },
        { label:'Plead their case to the bishop.', desc:'Diplomacy may win them leave.', chance:'skill_dip',
          success:{ text:'The bishop judges the tie distant enough and lets the match go ahead.',
            effects:{ prestige:5, popularOpinion:3 } },
          failure:{ text:'The bishop refuses, and now the whole district knows of the match.',
            effects:{ prestige:-4 } } }
      ]},
    { id:'chalcedon_summons_451', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'The Emperor Calls a Council',
      trigger:{ yearMin:451, yearMax:451, seasons:[1], flags:['bishop'], religionGroups:['christian'],
        faithProps:{ clergyMarriage:false }, notFaithProps:{ 'head.officeId':'ravenna_homoian_bishop' }, chance:0.8 },
      weight:20, once:true,
      text:'Word arrives that the emperor Marcian has summoned {term:bishop.other} to a great council at Nicaea, to settle the quarrel over how Christ is both God and man.',
      options:[
        { label:'Set out for the council. ({money:15})', require:{ goldMin:15 },
          desc:'A costly journey that places you among the great of the church.',
          effects:{ gold:-15, prestige:12, piety:5 } },
        { label:'Send your view in writing.', desc:'Your learning may make the letter count.', chance:'skill_lea',
          success:{ text:'Your letter is copied and quoted by those who attend.',
            effects:{ prestige:8, piety:4 } },
          failure:{ text:'Your letter is lost among many others.',
            effects:{ prestige:-2 } } },
        { label:'Stay with your people.', desc:'Others may decide the question. Your flock still needs you.',
          effects:{ popularOpinion:5, prestige:-4 } }
      ]},
    { id:'chalcedon_definition_news', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'Word from Chalcedon',
      trigger:{ yearMin:452, yearMax:455, notStationFlags:['rulesRealm'], notFlags:['bishop'], religionGroups:['christian'],
        faithProps:{ clergyMarriage:false }, notFaithProps:{ 'head.officeId':'ravenna_homoian_bishop' }, chance:0.2 },
      weight:8, once:true,
      text:'The council at Chalcedon has declared that Christ is known in two natures. Many in Egypt and Palestine refuse the words, and now your neighbors are arguing over them too.',
      options:[
        { label:'Stand with your {term:clergy}.', desc:'A firm answer, whatever the neighbors say.',
          effects:{ piety:6, popularOpinion:-3 } },
        { label:'Follow the argument yourself.', desc:'Learning may help you make sense of it.', chance:'skill_lea',
          success:{ text:'You can explain the quarrel better than most, and people ask you to.',
            effects:{ prestige:6, piety:3 } },
          failure:{ text:'The words tangle you, and your doubts are noticed.',
            effects:{ piety:-4 } } },
        { label:'Keep the quarrel out of your house.', desc:'Peace at the table, and a little less zeal.',
          effects:{ popularOpinion:4, piety:-2 } }
      ]},
    { id:'synod_condemns_homoians', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'Condemned by Synod',
      trigger:{ notStationFlags:['rulesRealm'], notFlags:['bishop'],
        faithProps:{ 'head.officeId':'ravenna_homoian_bishop' }, chance:0.08 },
      weight:5, cooldown:20,
      text:'A synod of Nicene {term:bishop.other} has condemned what your {term:clergy} teach about the Son. Neighbors repeat the verdict where your family can hear it.',
      options:[
        { label:'Hold to your own {term:temple}.', desc:'Your devotion is plain, and so is the divide.',
          effects:{ piety:6, popularOpinion:-5 } },
        { label:'Answer them with scripture.', desc:'Learning may turn the mockery aside.', chance:'skill_lea',
          success:{ text:'Your answer is calm and sharp, and the taunting stops.',
            effects:{ prestige:6, piety:3 } },
          failure:{ text:'The argument turns ugly, and you get the worst of it.',
            effects:{ popularOpinion:-6 } } },
        { label:'Say nothing and keep the peace.', desc:'Silence protects your dealings and troubles your conscience.',
          effects:{ popularOpinion:3, piety:-5 } }
      ]},
    { id:'synod_upholds_chalcedon', pack:'late_life', systems:['church_councils','episcopal_sees'],
      title:'Chalcedon Upheld',
      trigger:{ yearMin:452, notStationFlags:['rulesRealm'], notFlags:['bishop'],
        faithProps:{ 'head.officeId':'alexandria_patriarch' }, chance:0.08 },
      weight:5, cooldown:20,
      text:'{Term:bishop.other} who accept Chalcedon have met and ordered its teaching upheld in the province. Your household sides with those who refuse it.',
      options:[
        { label:'Stay with the {term:clergy} who refuse.', desc:'You keep your conscience and lose some standing.',
          effects:{ piety:7, prestige:-4 } },
        { label:'Hide a hunted {term:cleric}. ({money:5})', require:{ goldMin:5 },
          desc:'Food, a bed and silence. Discovery would be costly to your name.', chance:0.7,
          success:{ text:'Your guest leaves safely, and those who share your faith remember it.',
            effects:{ gold:-5, piety:12 } },
          failure:{ text:'Your guest is found under your roof, and you are made an example.',
            effects:{ gold:-5, piety:4, prestige:-10 } } },
        { label:'Attend the approved {term:temple} when watched.', desc:'Caution spares your name at a cost to your conscience.',
          effects:{ prestige:3, piety:-7 } }
      ]}
  );

  /* After a ruler changes the official faith: the converting court, then the
     households and bishops under it. The condition reads the recorded
     conversion; faithFamily is the viewer's own faith. */
  FBDATA.events.push(
    { id:'conversion_court_follows', pack:'late_life', systems:['ruler_conversion'],
      title:'The Court Looks to You',
      trigger:{ stationFlags:['rulesRealm'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'player', shared:true } }], chance:0.4 },
      weight:8, cooldown:20,
      text:'Officers, guests and servants have watched you profess your new faith. Some are ready to follow. Others wait to learn what it will cost them if they do not.',
      options:[
        { label:'Reward those who follow. ({money:20})', require:{ goldMin:20 },
          desc:'Gifts bring in the willing and the unwilling alike.',
          effects:{ gold:-20, piety:8, prestige:4 } },
        { label:'Expect it of all who want your favor.', desc:'The hall conforms quickly, and the country talks of force.',
          effects:{ piety:6, prestige:3, popularOpinion:-8 } },
        { label:'Leave each to their own conscience.', desc:'People are relieved. The zealous call you lukewarm.',
          effects:{ popularOpinion:6, piety:-5 } }
      ]},
    { id:'conversion_court_old_leaders', pack:'late_life', systems:['ruler_conversion'],
      title:'Those You Left Behind',
      trigger:{ stationFlags:['rulesRealm'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'player', shared:true } }], chance:0.35 },
      weight:7, cooldown:20,
      text:'Those who led worship for you in your old faith still hold the gifts your house gave them. The {term:clergy} you now honor ask why they should keep any of it.',
      options:[
        { label:'Confirm what they hold.', desc:'Followers of the old faith stay quiet. Your new allies do not.',
          effects:{ popularOpinion:7, piety:-8 } },
        { label:'Take the gifts back.', desc:'Silver returns to your chest, and bitterness spreads.',
          effects:{ gold:15, piety:5, popularOpinion:-10 } },
        { label:'Offer them a settlement.', desc:'Diplomacy may part you without a feud.', chance:'skill_dip',
          success:{ text:'They accept a smaller portion and keep the peace.',
            effects:{ prestige:8, popularOpinion:3 } },
          failure:{ text:'They refuse the terms, and both sides think you weak.',
            effects:{ prestige:-6 } } }
      ]},
    { id:'conversion_court_new_clergy', pack:'late_life', systems:['ruler_conversion'],
      title:'The {Term:clergy} Come to Ask',
      trigger:{ stationFlags:['rulesRealm'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'player', shared:true } }], chance:0.35 },
      weight:7, cooldown:20,
      text:{ forms:{ select:'value', param:'faithFamily', cases:{
        christian:'The {term:clergy} of your new communion remind you that a ruler’s faith needs buildings, lamps and books. They have a list, and it is long.',
        muslim:'The {term:clergy} who now advise you say a ruler’s faith should be seen in places of prayer, in teachers and in alms. They ask you to provide them.',
        other:'Those who serve your new faith ask what you will give, now that it is the faith of your house.'
      }}},
      options:[
        { label:'Endow them well. ({money:30})', require:{ goldMin:30 },
          desc:'A great gift that no one can miss.',
          effects:{ gold:-30, piety:15, prestige:5 } },
        { label:'Pay for books and a teacher. ({money:10})', require:{ goldMin:10 },
          desc:'A modest start that adds to the learning of your court.',
          effects:{ gold:-10, piety:4, research:12 } },
        { label:'Tell them the treasury must wait.', desc:'Your people fear no new demands. The petitioners leave offended.',
          effects:{ popularOpinion:3, piety:-8 } }
      ]},
    { id:'conversion_court_holdout', pack:'late_life', systems:['ruler_conversion'],
      title:'One Who Will Not Follow',
      trigger:{ stationFlags:['rulesRealm'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'player', shared:true } }], chance:0.3 },
      weight:6, cooldown:20,
      text:'An old servant of your house will not change faith, and says so openly. They ask to keep both their post and their prayers.',
      options:[
        { label:'Keep them in your service.', desc:'Loyalty is honored, though the zealous take note.',
          effects:{ popularOpinion:5, piety:-6 } },
        { label:'Send them away with a gift. ({money:10})', require:{ goldMin:10 },
          desc:'Your hall is of one faith, and the parting is decent.',
          effects:{ gold:-10, piety:3, prestige:3 } },
        { label:'Argue them round.', desc:'Learning may win them where an order would not.', chance:'skill_lea',
          success:{ text:'After many long evenings, they join your worship of their own accord.',
            effects:{ piety:10, prestige:5 } },
          failure:{ text:'They will not be moved, and the quarrel is known to the whole hall.',
            effects:{ prestige:-5, popularOpinion:-3 } } }
      ]},
    { id:'conversion_household_asked', pack:'late_life', systems:['ruler_conversion'],
      title:'What Will Your House Do?',
      trigger:{ notFlags:['bishop'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'overlord', shared:false } }], chance:0.25 },
      weight:8, cooldown:20,
      text:{ forms:{ select:'value', param:'faithFamily', cases:{
        christian:'The ruler of these lands has taken up a faith your {term:clergy} do not accept. Neighbors ask whether your household will still be seen at your own {term:temple}.',
        muslim:'The ruler of these lands has taken up a faith that is not yours. Neighbors ask whether your household will go on keeping the prayers openly.',
        pagan:'The ruler of these lands has taken up a faith that has no place for your offerings. Neighbors ask whether your household will go on making them.',
        other:'The ruler of these lands has taken up a faith that is not yours. Neighbors ask what your household will do now.'
      }}},
      options:[
        { label:'Keep your faith openly.', desc:'Conscience comes first, though some doors may close.',
          effects:{ piety:8, prestige:-4 } },
        { label:'Join the ruler’s worship when watched.', desc:'Caution helps your name at a cost to your conscience.',
          effects:{ prestige:5, piety:-6 } },
        { label:'Urge the neighbors to let each house be.', desc:'Diplomacy may keep the peace.', chance:'skill_dip',
          success:{ text:'The neighbors agree to leave one another’s prayers alone.',
            effects:{ popularOpinion:8 } },
          failure:{ text:'You are marked as a troublemaker.',
            effects:{ prestige:-3, popularOpinion:-5 } } }
      ]},
    { id:'conversion_household_clergy_need', pack:'late_life', systems:['ruler_conversion'],
      title:'No Friend at Court',
      trigger:{ notFlags:['bishop'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'overlord', shared:false } }], chance:0.2 },
      weight:6, cooldown:20,
      text:'The {term:clergy} of your faith expect no favor from a ruler who holds another, and they fear for what they have. They ask households like yours for help.',
      options:[
        { label:'Give what you can. ({money:5})', require:{ goldMin:5 },
          desc:'Silver keeps a lamp lit and a roof sound.',
          effects:{ gold:-5, piety:10 } },
        { label:'Speak for them in public.', desc:'It costs no silver, but powerful people hear it.',
          effects:{ piety:5, popularOpinion:3, prestige:-5 } },
        { label:'Turn them away.', desc:'Your household stays out of it and feels the shame.',
          effects:{ piety:-6 } }
      ]},
    { id:'conversion_household_new_faces', pack:'late_life', systems:['ruler_conversion'],
      title:'New Faces at Prayer',
      trigger:{ notFlags:['bishop'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'overlord', shared:true } }], chance:0.25 },
      weight:7, cooldown:20,
      text:{ forms:{ select:'value', param:'faithFamily', cases:{
        christian:'The ruler of these lands now shares your confession. Your {term:temple} is suddenly full of people never seen there before, some devout and some hoping to be noticed.',
        other:'The ruler of these lands now shares your faith. Your gatherings are suddenly full of new faces, some devout and some hoping to be noticed.'
      }}},
      options:[
        { label:'Welcome them and show them the customs.', desc:'Kindness makes friends of strangers.',
          effects:{ popularOpinion:6, piety:3 } },
        { label:'Tell them favor is a poor reason to pray.', desc:'Honest words that few enjoy hearing.',
          effects:{ piety:8, popularOpinion:-5 } },
        { label:'Do business with the newcomers.', desc:'There is silver in new company, and talk about your motives.',
          effects:{ gold:6, piety:-5 } }
      ]},
    { id:'conversion_bishop_instruction', pack:'late_life', systems:['ruler_conversion'],
      title:'A Court to Be Taught',
      trigger:{ flags:['bishop'], religionGroups:['christian'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'overlord', shared:true } }], chance:0.4 },
      weight:8, cooldown:20,
      text:'The ruler of these lands has come into your communion, and many at court want to follow at once. Few of them know much about what they mean to profess.',
      options:[
        { label:'Receive them now and teach them later.', desc:'A splendid day for your see, with thin foundations.',
          effects:{ prestige:10, piety:-4 } },
        { label:'Have them learn first.', desc:'Learning may hold their patience.', chance:'skill_lea',
          success:{ text:'Your teaching holds them, and the newcomers understand what they profess.',
            effects:{ piety:12, prestige:4 } },
          failure:{ text:'The court tires of waiting and speaks of you as an obstacle.',
            effects:{ prestige:-6 } } },
        { label:'Send {term:cleric.other} to teach them. ({money:10})', require:{ goldMin:10 },
          desc:'Steady work that costs your chest more than your dignity.',
          effects:{ gold:-10, piety:8, popularOpinion:5 } }
      ]},
    { id:'conversion_bishop_out_of_favor', pack:'late_life', systems:['ruler_conversion'],
      title:'Outside the Ruler’s Faith',
      trigger:{ flags:['bishop'], religionGroups:['christian'],
        state:[{ reader:'recent_ruler_conversion', args:{ ruler:'overlord', shared:false } }], chance:0.4 },
      weight:8, cooldown:20,
      text:'The ruler of these lands has professed a faith outside your communion. Your people ask whether their {term:temple.other} are safe, and the court watches to see what you will say.',
      options:[
        { label:'Preach against the change.', desc:'Your flock takes heart. The court does not forget.',
          effects:{ piety:12, popularOpinion:4, prestige:-8 } },
        { label:'Seek a promise of safety.', desc:'Diplomacy may win assurance for your people.', chance:'skill_dip',
          success:{ text:'You are promised that your people may worship as before.',
            effects:{ popularOpinion:8, prestige:6 } },
          failure:{ text:'The court gives you fine words and nothing else.',
            effects:{ prestige:-5, piety:-2 } } },
        { label:'Praise the ruler’s other virtues.', desc:'A smooth speech that your own people find hard to forgive.',
          effects:{ prestige:5, piety:-6, popularOpinion:-5 } }
      ]}
  );

  /* Life at the head of a religious house, for any faith with a monastic
     path. The abbot flag marks the head, of either sex; a head raised to
     higher office has left the house behind. The community shares the
     player’s sex, so its members may be named with the monastic term. */
  FBDATA.events.push(
    { id:'abbey_rule_slack', pack:'medieval_life', systems:['abbeys'],
      title:'The Rule Grows Slack',
      trigger:{ flags:['abbot'], notFlags:['bishop','pope'],
        notFaithProps:{ 'religiousPaths.professions.monk':null }, chance:0.16 },
      weight:7, cooldown:10,
      text:'Some of your {term:monastic.other} sleep through the night prayers and keep food and comforts of their own, against the rule of the house. The stricter members are waiting to see what you do.',
      options:[
        { label:'Enforce the rule to the letter.', desc:'Order returns. The families of those you punish complain of you.',
          effects:{ piety:8, popularOpinion:-5 } },
        { label:'Correct them in private.', desc:'Diplomacy may mend things without a quarrel.', chance:'skill_dip',
          success:{ text:'They amend their ways, and the house speaks well of your patience.',
            effects:{ piety:5, prestige:6 } },
          failure:{ text:'They take your mildness for weakness, and word of it spreads.',
            effects:{ prestige:-6 } } },
        { label:'Look the other way.', desc:'Their kin stay friendly. The life of the house suffers.',
          effects:{ popularOpinion:4, piety:-8 } }
      ]},
    { id:'abbey_disputed_election', pack:'medieval_life', systems:['abbeys'],
      title:'Your Election Is Questioned',
      trigger:{ flags:['abbot'], notFlags:['bishop','pope'],
        notFaithProps:{ 'religiousPaths.professions.monk':null }, chance:0.12 },
      weight:6, once:true,
      text:'A party within the house says your election was hurried and that some who had a right to speak were not heard. They talk of carrying the complaint to the {term:bishop}.',
      options:[
        { label:'Answer them before the whole community.', desc:'Diplomacy may win over the doubters.', chance:'skill_dip',
          success:{ text:'The doubters hear you out and accept you.',
            effects:{ prestige:8, piety:3 } },
          failure:{ text:'The meeting ends in shouting, and your standing suffers.',
            effects:{ prestige:-8 } } },
        { label:'Win them with better food and new clothing. ({money:10})', require:{ goldMin:10 },
          desc:'The complaint fades, though some say you bought the house.',
          effects:{ gold:-10, prestige:4, piety:-5 } },
        { label:'Ask the {term:bishop} to judge.', desc:'A ruling settles it, and shows that you needed one.',
          effects:{ piety:5, prestige:-4 } }
      ]},
    { id:'abbey_hungry_winter', pack:'medieval_life', systems:['abbeys'],
      title:'A Lean Winter in the House',
      trigger:{ flags:['abbot'], notFlags:['bishop','pope'],
        notFaithProps:{ 'religiousPaths.professions.monk':null },
        seasonKinds:['winter','mild_winter','cool_season'], chance:0.15 },
      weight:7, cooldown:12,
      text:'The stores of your house will not last until the next harvest, and the poor still come to the gate expecting bread.',
      options:[
        { label:'Buy grain at a high price. ({money:20})', require:{ goldMin:20 },
          desc:'The house and the poor at the gate are both fed.',
          effects:{ gold:-20, popularOpinion:8, piety:5 } },
        { label:'Share what there is and go hungry.', desc:'The poor get their bread. Your own health pays for it.',
          effects:{ piety:10, popularOpinion:4, health:-1 } },
        { label:'Shut the gate until spring.', desc:'The community eats. The neighbors remember who went hungry.',
          effects:{ piety:-6, popularOpinion:-10 } }
      ]},
    { id:'abbey_patron_lodging', pack:'medieval_life', systems:['abbeys'],
      title:'The Patron’s Riders',
      trigger:{ flags:['abbot'], notFlags:['bishop','pope'],
        notFaithProps:{ 'religiousPaths.professions.monk':null }, chance:0.14 },
      weight:6, cooldown:12,
      text:'A family whose gifts support your house sends word that its riders, hounds and servants will lodge with you for a while, and expect to be fed as friends.',
      options:[
        { label:'Receive them handsomely. ({money:12})', require:{ goldMin:12 },
          desc:'The tie holds, and your house is seen in great company.',
          effects:{ gold:-12, prestige:8 } },
        { label:'Offer plain fare and a short stay.', desc:'Diplomacy may keep both the peace and the stores.', chance:'skill_dip',
          success:{ text:'They take your meaning with good grace and ride on early.',
            effects:{ piety:4, prestige:3 } },
          failure:{ text:'They leave insulted and say so at every table.',
            effects:{ prestige:-7 } } },
        { label:'Refuse them at the gate.', desc:'The quiet of the house is kept, and your name suffers among the great.',
          effects:{ piety:6, prestige:-8 } }
      ]},
    { id:'abbey_patron_kin', pack:'medieval_life', systems:['abbeys'],
      title:'A Place for the Patron’s Kin',
      trigger:{ flags:['abbot'], notFlags:['bishop','pope'],
        notFaithProps:{ 'religiousPaths.professions.monk':null }, chance:0.1 },
      weight:5, cooldown:20,
      text:'A patron of your house wants a troublesome relative received for life, willing or not, and offers a handsome gift with the request.',
      options:[
        { label:'Take both the relative and the gift.', desc:'Your purse gains {money:15}. An unwilling member troubles the house.',
          effects:{ gold:15, piety:-8 } },
        { label:'Accept only a willing heart.', desc:'Learning may show whether there is a true calling. The gift of {money:15} depends on it.', chance:'skill_lea',
          success:{ text:'After long talks the newcomer chooses the life freely, and the family is grateful.',
            effects:{ gold:15, piety:6 } },
          failure:{ text:'No calling shows itself. The family takes its relative and its gift elsewhere.',
            effects:{ prestige:-5 } } },
        { label:'Refuse the request.', desc:'The house stays as it is, and the patron is offended.',
          effects:{ piety:5, prestige:-5 } }
      ]},
    { id:'abbey_runaway', pack:'medieval_life', systems:['abbeys'],
      title:'Gone in the Night',
      trigger:{ flags:['abbot'], notFlags:['bishop','pope'],
        notFaithProps:{ 'religiousPaths.professions.monk':null }, chance:0.12 },
      weight:6, cooldown:12,
      text:'One of your {term:monastic.other} has left the house without leave and gone home to kin. Vows were made, and the others are talking.',
      options:[
        { label:'Send people to bring the runaway back. ({money:5})', require:{ goldMin:5 },
          desc:'The vow is upheld if the family gives way.', chance:0.6,
          success:{ text:'The runaway returns, though not gladly.',
            effects:{ gold:-5, prestige:5 } },
          failure:{ text:'The family bars the door, and your people come home alone.',
            effects:{ gold:-5, prestige:-5 } } },
        { label:'Offer a return to the lowest place.', desc:'Diplomacy may persuade where force would not.', chance:'skill_dip',
          success:{ text:'The runaway comes back and takes the lowest place without complaint.',
            effects:{ piety:10 } },
          failure:{ text:'No answer comes, and some say you were too soft.',
            effects:{ prestige:-3, piety:-2 } } },
        { label:'Let the matter rest.', desc:'The family is grateful. A broken vow goes unanswered.',
          effects:{ popularOpinion:4, piety:-8 } }
      ]}
  );
}());
