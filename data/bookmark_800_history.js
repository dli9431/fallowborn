FB.bookmarkSources.stage({"source":"data/bookmark_800_history.js","bookmarks":["800"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* Conditional opportunities use the existing campaign factory. No calendar
   entry grants land, kills a ruler or changes an unrelated campaign's law. */
window.FBDATA = window.FBDATA || {};
FBDATA.storyCampaigns800 = {
  barcelona_800:{ id:'barcelona_800', type:'campaign',
    name:'The Barcelona Frontier',
    desc:'The Frankish court, with Louis of Aquitaine leading in the field, wants Barcelona from the Emirate of Córdoba to guard the Spanish frontier.',
    firstYear:801, lastYear:804, durationDays:1080,
    actor:{ realmId:'carolingian_800' },
    target:{ provinceId:'barcelona', ownerIds:['cordoba'] },
    conditions:[{ kind:'owner', provinceId:'aachen', realmId:'carolingian_800' },
      { kind:'owner', provinceId:'bordeaux', realmId:'carolingian_800' }],
    news:{
      started:{ key:'news.800.barcelona_started', text:'⚔ The Aquitanian court opens a campaign for Barcelona.' },
      won:{ key:'news.800.barcelona_won', text:'🏰 The Aquitanian campaign secures Barcelona.' },
      failed:{ key:'news.800.barcelona_failed', text:'🏳 Barcelona remains beyond the Aquitanian campaign’s reach.' },
      diverted:{ key:'news.800.barcelona_diverted', text:'📜 Changed frontier control closes the Barcelona opportunity.' },
      interrupted:{ key:'news.800.barcelona_interrupted', text:'📜 A change of court interrupts the Barcelona campaign.' }
    } },
  danish_friesland_800:{ id:'danish_friesland_800', type:'campaign',
    name:'The Danish Coast Campaign',
    desc:'The Danish court wants Groningen from the Frankish court to gain a foothold on the rich Frisian coast.',
    firstYear:810, lastYear:813, durationDays:720,
    actor:{ realmId:'denmark' },
    target:{ provinceId:'groningen', ownerIds:['carolingian_800'] },
    conditions:[{ kind:'owner', provinceId:'roskilde', realmId:'denmark' },
      { kind:'owner', provinceId:'aachen', realmId:'carolingian_800' }],
    news:{
      started:{ key:'news.800.danish_started', text:'⚔ The Danish court challenges the Carolingian coast.' },
      won:{ key:'news.800.danish_won', text:'🏰 The Danish coastal campaign secures Groningen.' },
      failed:{ key:'news.800.danish_failed', text:'🏳 The Danish coastal campaign ends without securing Groningen.' },
      diverted:{ key:'news.800.danish_diverted', text:'📜 Changed coastal control closes the Danish opportunity.' },
      interrupted:{ key:'news.800.danish_interrupted', text:'📜 A change of Danish court interrupts its coastal campaign.' }
    } },
  abbasid_anatolia_800:{ id:'abbasid_anatolia_800', type:'campaign',
    name:'The Anatolian Frontier Campaign',
    desc:'The Abbasid court wants Ikonion from Byzantium to push its frontier deeper into Anatolia.',
    firstYear:806, lastYear:809, durationDays:1080,
    actor:{ realmId:'abbasid' },
    target:{ provinceId:'ikonion', ownerIds:['byzantium'] },
    conditions:[{ kind:'owner', provinceId:'baghdad', realmId:'abbasid' },
      { kind:'owner', provinceId:'constantinople', realmId:'byzantium' }],
    news:{
      started:{ key:'news.800.anatolia_started', text:'⚔ The Abbasid court opens an Anatolian frontier campaign.' },
      won:{ key:'news.800.anatolia_won', text:'🏰 The Abbasid campaign secures Iconium.' },
      failed:{ key:'news.800.anatolia_failed', text:'🏳 The Anatolian frontier campaign ends without securing Iconium.' },
      diverted:{ key:'news.800.anatolia_diverted', text:'📜 Changed imperial control closes the Anatolian opportunity.' },
      interrupted:{ key:'news.800.anatolia_interrupted', text:'📜 A change of caliphal court interrupts the Anatolian campaign.' }
    } },
  italian_lagoon_800:{ id:'italian_lagoon_800', type:'campaign',
    name:'The Adriatic Rivalry',
    desc:'The Frankish court wants Malamocco, the seat of Venice, from Byzantium to command the Adriatic coast of Italy.',
    firstYear:810, lastYear:812, durationDays:720,
    actor:{ realmId:'carolingian_800' },
    target:{ provinceId:'venezia', ownerIds:['byzantium'] },
    conditions:[{ kind:'owner', provinceId:'pavia', realmId:'carolingian_800' },
      { kind:'owner', provinceId:'aachen', realmId:'carolingian_800' },
      { kind:'owner', provinceId:'constantinople', realmId:'byzantium' }],
    news:{
      started:{ key:'news.800.lagoon_started', text:'⚔ The Italian court challenges Venice in the Adriatic rivalry.' },
      won:{ key:'news.800.lagoon_won', text:'🏰 The Italian campaign secures Venice.' },
      failed:{ key:'news.800.lagoon_failed', text:'🏳 The Italian lagoon campaign ends without securing Venice.' },
      diverted:{ key:'news.800.lagoon_diverted', text:'📜 Changed Adriatic control closes the Italian opportunity.' },
      interrupted:{ key:'news.800.lagoon_interrupted', text:'📜 A change of Italian court interrupts the lagoon campaign.' }
    } }
};
Object.assign(FBDATA.storyCampaigns, FBDATA.storyCampaigns800);

/* Only relatives already born at the opening are seeded. Later births and
   deaths belong to the dynasty simulation, never a historical calendar. */
var courts800 = {
  carolingian_800:{ dynasty:'Carolingian', founderId:'charles_martel', rulerFatherId:'pepin_short', rulerMotherId:'bertrada', spouseId:null, members:[
    { id:'charles_martel', name:'Charles Martel', sex:'m', born:688, culture:'frankish', religion:'catholic', alive:false, died:741 },
    { id:'rotrude_treves', name:'Rotrude of Trier', sex:'f', born:690, culture:'frankish', religion:'catholic', alive:false, died:724 },
    { id:'carloman_elder', name:'Carloman', sex:'m', born:715, culture:'frankish', religion:'catholic', fatherId:'charles_martel', motherId:'rotrude_treves', alive:false, died:754 },
    { id:'pepin_short', name:'Pepin the Short', sex:'m', born:714, culture:'frankish', religion:'catholic', fatherId:'charles_martel', motherId:'rotrude_treves', alive:false, died:768 },
    { id:'bertrada', name:'Bertrada of Laon', sex:'f', born:720, culture:'frankish', religion:'catholic', alive:false, died:783 },
    { id:'carloman_i', name:'Carloman I', sex:'m', born:751, culture:'frankish', religion:'catholic', fatherId:'pepin_short', motherId:'bertrada', alive:false, died:771 },
    { id:'gisela_sister', name:'Gisela', sex:'f', born:757, culture:'frankish', religion:'catholic', fatherId:'pepin_short', motherId:'bertrada', spouseId:null, homeProvinceId:'paris' },
    { id:'hildegard', name:'Hildegard of the Vinzgau', sex:'f', born:758, culture:'frankish', religion:'catholic', alive:false, died:783 },
    { id:'fastrada', name:'Fastrada', sex:'f', born:765, culture:'frankish', religion:'catholic', alive:false, died:794 },
    { id:'charles', name:'Charles', sex:'m', born:772, culture:'frankish',
      religion:'catholic', fatherId:'ruler', motherId:'hildegard', spouseId:null },
    { id:'rotrude', name:'Rotrude', sex:'f', born:775, culture:'frankish',
      religion:'catholic', fatherId:'ruler', motherId:'hildegard', spouseId:null, homeProvinceId:'aachen' },
    { id:'bertha', name:'Bertha', sex:'f', born:779, culture:'frankish',
      religion:'catholic', fatherId:'ruler', motherId:'hildegard', spouseId:null, homeProvinceId:'aachen' },
    { id:'gisela', name:'Gisela', sex:'f', born:781, culture:'frankish',
      religion:'catholic', fatherId:'ruler', motherId:'hildegard', spouseId:null, homeProvinceId:'aachen' },
    { id:'theodrada', name:'Theodrada', sex:'f', born:784, culture:'frankish',
      religion:'catholic', fatherId:'ruler', motherId:'fastrada', spouseId:null, homeProvinceId:'aachen' },
    { id:'hiltrud', name:'Hiltrud', sex:'f', born:787, culture:'frankish',
      religion:'catholic', fatherId:'ruler', motherId:'fastrada', spouseId:null, homeProvinceId:'aachen' },
    { id:'ruothild', name:'Ruothild', sex:'f', born:784, culture:'frankish',
      religion:'catholic', fatherId:'ruler', spouseId:null, homeProvinceId:'aachen' }
  ] },
  aquitaine:{ dynasty:'Carolingian', founderId:'charles_martel', rulerFatherId:'charlemagne', rulerMotherId:'hildegard', spouseId:'ermengarde', members:[
    { id:'charles_martel', link:{ realmId:'carolingian_800', memberId:'charles_martel' } },
    { id:'charlemagne', link:{ realmId:'carolingian_800', memberId:'ruler' } },
    { id:'hildegard', link:{ realmId:'carolingian_800', memberId:'hildegard' } },
    { id:'charles', link:{ realmId:'carolingian_800', memberId:'charles' } },
    { id:'pippin_italy', link:{ realmId:'italy', memberId:'ruler' } },
    { id:'ermengarde', name:'Ermengarde of Hesbaye', sex:'f', born:778, culture:'frankish', religion:'catholic', spouseId:'ruler', homeProvinceId:'bordeaux' },
    { id:'lothair', name:'Lothair', sex:'m', born:795, culture:'frankish', religion:'catholic', fatherId:'ruler', motherId:'ermengarde', homeProvinceId:'bordeaux' },
    { id:'pippin', name:'Pippin', sex:'m', born:797, culture:'frankish', religion:'catholic', fatherId:'ruler', motherId:'ermengarde', homeProvinceId:'bordeaux' }
  ] },
  italy:{ dynasty:'Carolingian', founderId:'charles_martel', rulerFatherId:'charlemagne', rulerMotherId:'hildegard', members:[
    { id:'charles_martel', link:{ realmId:'carolingian_800', memberId:'charles_martel' } },
    { id:'charlemagne', link:{ realmId:'carolingian_800', memberId:'ruler' } },
    { id:'hildegard', link:{ realmId:'carolingian_800', memberId:'hildegard' } },
    { id:'bernard', name:'Bernard', sex:'m', born:797, culture:'frankish', religion:'catholic', fatherId:'ruler', homeProvinceId:'pavia' }
  ] },
  abbasid:{ dynasty:'Abbasid', founderId:'abbas', rulerFatherId:'mahdi', rulerMotherId:'khayzuran', spouseId:'zubaidah', members:[
    { id:'abbas', name:'al-Abbas ibn Abd al-Muttalib', sex:'m', born:566, culture:'arabic', religion:'sunni', alive:false, died:653 },
    { id:'abdallah', name:'Abdallah ibn Abbas', sex:'m', born:619, culture:'arabic', religion:'sunni', fatherId:'abbas', alive:false, died:687 },
    { id:'ali_abdallah', name:'Ali ibn Abdallah', sex:'m', born:661, culture:'arabic', religion:'sunni', fatherId:'abdallah', alive:false, died:736 },
    { id:'muhammad_ali', name:'Muhammad ibn Ali', sex:'m', born:675, culture:'arabic', religion:'sunni', fatherId:'ali_abdallah', alive:false, died:743 },
    { id:'saffah', name:'al-Saffah', sex:'m', born:721, culture:'arabic', religion:'sunni', fatherId:'muhammad_ali', alive:false, died:754 },
    { id:'mansur', name:'al-Mansur', sex:'m', born:714, culture:'arabic', religion:'sunni', fatherId:'muhammad_ali', alive:false, died:775 },
    { id:'jafar_mansur', name:'Ja’far ibn al-Mansur', sex:'m', born:742, culture:'arabic', religion:'sunni', fatherId:'mansur', alive:false, died:767 },
    { id:'mahdi', name:'al-Mahdi', sex:'m', born:744, culture:'arabic', religion:'sunni', fatherId:'mansur', alive:false, died:785 },
    { id:'khayzuran', name:'al-Khayzuran', sex:'f', born:744, culture:'arabic', religion:'sunni', alive:false, died:789 },
    { id:'hadi', name:'al-Hadi', sex:'m', born:762, culture:'arabic', religion:'sunni', fatherId:'mahdi', motherId:'khayzuran', alive:false, died:786 },
    { id:'jafar_hadi', name:'Ja’far ibn al-Hadi', sex:'m', born:783, culture:'arabic', religion:'sunni', fatherId:'hadi', homeProvinceId:'baghdad' },
    { id:'ulayyah', name:'Ulayyah', sex:'f', born:777, culture:'arabic', religion:'sunni', fatherId:'mahdi', spouseId:null, homeProvinceId:'baghdad' },
    { id:'ibrahim_mahdi', name:'Ibrahim ibn al-Mahdi', sex:'m', born:779, culture:'arabic', religion:'sunni', fatherId:'mahdi', homeProvinceId:'baghdad' },
    { id:'zubaidah', name:'Zubaidah', sex:'f', born:765, culture:'arabic', religion:'sunni', fatherId:'jafar_mansur', spouseId:'ruler' },
    { id:'marajil', name:'Marajil', sex:'f', born:768, culture:'persian', religion:'sunni', alive:false, died:786 },
    { id:'maridah', name:'Maridah', sex:'f', born:776, culture:'arabic', religion:'sunni', spouseId:null, homeProvinceId:'baghdad' },
    { id:'mamun', name:'al-Ma’mun', sex:'m', born:786, culture:'arabic', religion:'sunni', fatherId:'ruler', motherId:'marajil', homeProvinceId:'baghdad' },
    { id:'amin', name:'al-Amin', sex:'m', born:787, culture:'arabic', religion:'sunni', fatherId:'ruler', motherId:'zubaidah', homeProvinceId:'baghdad' },
    { id:'qasim', name:'al-Qasim', sex:'m', born:789, culture:'arabic', religion:'sunni', fatherId:'ruler', homeProvinceId:'baghdad' },
    { id:'mutasim', name:'al-Mu’tasim', sex:'m', born:796, culture:'arabic', religion:'sunni', fatherId:'ruler', motherId:'maridah', homeProvinceId:'baghdad' }
  ] },
  byzantium:{ dynasty:'Isaurian', spouseId:null, members:[
    { id:'leo_iii', name:'Leo III', sex:'m', born:685, culture:'greek', religion:'orthodox', alive:false, died:741 },
    { id:'constantine_v', name:'Constantine V', sex:'m', born:718, culture:'greek', religion:'orthodox', fatherId:'leo_iii', alive:false, died:775 },
    { id:'tzitzak', name:'Tzitzak', sex:'f', born:730, culture:'khazar', religion:'orthodox', alive:false, died:750 },
    { id:'leo_iv', name:'Leo IV', sex:'m', born:750, culture:'greek', religion:'orthodox', fatherId:'constantine_v', motherId:'tzitzak', alive:false, died:780 },
    { id:'nikephoros', name:'Nikephoros', sex:'m', born:756, culture:'greek', religion:'orthodox', fatherId:'constantine_v', spouseId:null, homeProvinceId:'athens' },
    { id:'constantine_vi', name:'Constantine VI', sex:'m', born:771, culture:'greek', religion:'orthodox', fatherId:'leo_iv', motherId:'ruler', alive:false, died:797 },
    { id:'maria_amnia', name:'Maria of Amnia', sex:'f', born:770, culture:'greek', religion:'orthodox', spouseId:null, homeProvinceId:'nicaea' },
    { id:'euphrosyne', name:'Euphrosyne', sex:'f', born:790, culture:'greek', religion:'orthodox', fatherId:'constantine_vi', motherId:'maria_amnia', spouseId:null, homeProvinceId:'nicaea' },
    { id:'irene_daughter', name:'Irene', sex:'f', born:792, culture:'greek', religion:'orthodox', fatherId:'constantine_vi', motherId:'maria_amnia', spouseId:null, homeProvinceId:'nicaea' }
  ] }
};
FBDATA.bookmarks['800'].realms.forEach(function (realm) {
  if (courts800[realm.id]) realm.royalCourt = courts800[realm.id];
});
/* Region selectors belong to the bookmark, independently of story mechanics. */
FBDATA.bookmarkCandidates['800'].storyRegions = {
  west:{ duchies:['ile','normandy','anjou','blois','champagne','vermandois','flanders','aquitaine','poitou','toulouse','auvergne','gascogne','narbonne'] },
  east:{ duchies:['bavaria','carantania','ostmark','saxony','thuringia','franconia','swabia','rhineland'] },
  aquitaine:{ duchies:['aquitaine','poitou','toulouse','auvergne','gascogne','narbonne'] },
  bavaria:{ duchies:['bavaria','carantania','ostmark'] }
};
FBDATA.storySettlements800 = {
  divisio_800:{ id:'divisio_800', type:'succession_partition', name:'806 inheritance settlement',
    desc:'Charlemagne can name his eldest living son as heir and promise Louis and Pippin independent rule in Aquitaine and Italy after his death. He needs two living sons and no ongoing war.',
    firstYear:806, lastYear:813, chance:0.65, truceDays:0,
    actor:{ realmId:'carolingian_800', capital:'aachen', castField:'charlemagne' },
    branchRealmIds:['italy','aquitaine'],
    cast:{ charlemagne:{ kind:'realm_ruler', realmId:'carolingian_800' },
      louis:{ kind:'realm_ruler', realmId:'aquitaine' }, pippin:{ kind:'realm_ruler', realmId:'italy' },
      harun:{ kind:'realm_ruler', realmId:'abbasid' } },
    shares:[{ realmId:'aquitaine', castField:'louis' },{ realmId:'italy', castField:'pippin' }],
    news:{ agreed:{ key:'news.800.divisio', text:'📜 The Carolingian court settles its inheritance shares. Regional crowns remain subordinate until the present ruler’s succession.' },
      executed:{ key:'news.800.partition_accession', text:'📜 The surviving regional shares of the Carolingian inheritance become independent after succession.' } } },
  ordinatio_800:{ id:'ordinatio_800', type:'designated_succession', requires:['divisio_800'], name:'817 imperial arrangement',
    desc:'Once Louis succeeds Charlemagne, he can name his eldest son as heir and give younger sons Aquitaine and Bavaria to govern under him. He needs two living sons and no ongoing war.',
    firstYear:817, lastYear:823, chance:0.65, truceDays:0,
    actor:{ realmId:'carolingian_800', capital:'aachen', character:{ kind:'story', storyId:'divisio_800', field:'cast.louis' } },
    regions:[{ id:'aquitaine', selector:{ kind:'region', regionId:'aquitaine' },
      grant:{ id:'carolingian_aquitaine_800', capital:'bordeaux', titleId:'aquitaine', rank:3, titleKind:'kingdom' } },
      { id:'bavaria', selector:{ kind:'region', regionId:'bavaria' },
        grant:{ id:'carolingian_bavaria_800', capital:'regensburg', titleId:'east_francia', rank:3, titleKind:'kingdom' } }],
    news:{ agreed:{ key:'news.800.ordinatio', text:'📜 The Carolingian court designates a senior successor and grants regional government to younger sons. The imperial realm remains united.' } } },
  gifts_800:{ id:'gifts_800', type:'diplomatic_exchange', requires:['ordinatio_800','divisio_800'], name:'Frankish-Abbasid gifts',
    desc:'Charlemagne and Harun al-Rashid can exchange embassies and gifts and seal a peace. Both courts must be at peace and hold their capitals, and each pays for its own gifts.',
    firstYear:801, lastYear:809, chance:0.65, truceDays:720, actorGift:15, sourceGift:25, opinion:0,
    actor:{ realmId:'carolingian_800', capital:'aachen', character:{ kind:'story', storyId:'divisio_800', field:'cast.charlemagne' } },
    source:{ realmId:'abbasid', capital:'baghdad', character:{ kind:'story', storyId:'divisio_800', field:'cast.harun' } },
    news:{ agreed:{ key:'news.800.gifts', text:'🎁 The Frankish and Abbasid courts exchange funded gifts and agree to a limited peace.' } } },
  recognition_800:{ id:'recognition_800', type:'recognition', requires:['gifts_800','divisio_800'], name:'Eastern imperial recognition',
    desc:'Charlemagne wants Constantinople to recognize him as emperor, and offers peace and the return of Malamocco and Split if he holds them. Both courts must be at peace.',
    firstYear:812, lastYear:814, chance:0.65, truceDays:720, authoritySource:'imperial_commission', requireImperial:true,
    actor:{ realmId:'carolingian_800', capital:'aachen', character:{ kind:'story', storyId:'divisio_800', field:'cast.charlemagne' } },
    source:{ realmId:'byzantium', capital:'constantinople' }, region:{ kind:'provinces', provinceIds:['venezia','split'] },
    news:{ agreed:{ key:'news.800.recognition', text:'📜 The eastern court recognizes the western imperial title in an Adriatic peace agreement.' } } },
  verdun_800:{ id:'verdun_800', type:'treaty_settlement', requires:['recognition_800','ordinatio_800'], name:'843 partition negotiations',
    desc:'Louis’s heir and the brothers given Aquitaine and Bavaria can split the realm into western, middle and eastern shares. This ends wars among the three, but a war with anyone else blocks it.',
    firstYear:843, lastYear:846, chance:0.65, truceDays:720,
    actor:{ realmId:'carolingian_800', capital:'aachen' }, planRef:{ kind:'story', storyId:'ordinatio_800', field:'plan' },
    regions:[{ id:'west', selector:{ kind:'region', regionId:'west' }, titleId:'west_francia' },
      { id:'east', selector:{ kind:'region', regionId:'east' }, titleId:'east_francia' }],
    pressure:{ threshold:4, chance:0.35 },
    news:{ agreed:{ key:'news.800.verdun', text:'📜 The surviving Carolingian brothers agree to a western, middle and eastern division. Their existing subjects retain their local government.' },
      pressure:{ key:'news.800.sibling_pressure', text:'⚔ A regional Carolingian court contests the senior ruler’s authority. Ordinary armies and peace decide the dispute.' } } }
};
/* An exact typed split on the detached save copy, never new-game init. */
FBDATA.storyRecordMigrations = [{ sourceId:'carolingian_settlements_800',
  opportunityFields:['divisio','ordinatio','gifts','recognition','verdun'],
  targets:[{ id:'divisio_800', recordField:'opportunities.divisio', fields:{ cast:'cast' } },
    { id:'ordinatio_800', recordField:'opportunities.ordinatio', fields:{} },
    { id:'gifts_800', recordField:'opportunities.gifts', fields:{} },
    { id:'recognition_800', recordField:'opportunities.recognition', fields:{} },
    { id:'verdun_800', recordField:'opportunities.verdun', fields:{ pressure:'pressure' } }] }];
});
