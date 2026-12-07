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
      ]}
  );

  const medievalTwins = FBDATA.events.slice(firstBishopEvent).map(function (late) {
    const twin = JSON.parse(JSON.stringify(late));
    twin.id = late.id + '_medieval';
    twin.pack = 'medieval_life';
    return twin;
  });
  Array.prototype.push.apply(FBDATA.events, medievalTwins);
}());
