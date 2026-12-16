/* =========================================================================
   Fallowborn — CULTURES & RELIGIONS (moddable)
   Each culture: male/female name lists + a dynasty-name pattern.
   dyn patterns: 'of_place' -> "of <Province>", 'patronym' -> "<Father>sson/datter",
   'mac' -> "mac <Name>", 'ibn' -> "Banu <Name>", 'ov' -> "<Name>ovich",
   'ap'  -> "ap <Name>", 'plain' -> family name from list below.
   appearance: the portrait face profile, inherited through parent cultures:
     tone (skin pigment, 0 fair to 4 dark), fair and red (chance of fair and
     of red hair, 0 to 1), optional hair { style, sex, above } (that sex wears
     the style when its identity's hair byte exceeds above) and tends (head
     wear kinds the culture's wardrobe rules may pick, data/wardrobes.js).
     A culture with no profile anywhere in its lineage borrows the era's
     default culture.
   appearanceEras: era id -> partial appearance profile for period grooming.
   nameEras: era id -> male, female and optional family name pools.
   nameFaiths: faith id -> male, female and optional family name pools that
     people of that faith (or of a faith descending from it) draw before the
     era's and the culture's own pools, inherited through parent cultures.
   systems: optional systems (data/systems.js) the culture switches on or off,
     as { enable:[ids], disable:[ids] } or { id:true/false }, inherited through
     parent cultures. It answers after the era, government and faith and before
     the bookmark. FBDATA.systemFollows says whose culture a system reads.
   Religion properties.attire is the matching faith profile: tonsure (male
   monastics are tonsured), pendant ('cross', else a stone), clergyPendant
   (clergy wear the neck chain), covers { m, f } (headwear the faith expects
   of adults), garments { from:to } (garment substitutions), beard { min,
   cuts } (adult male beard floor and allowed cuts) and tends.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

/* Cultural affinity is authored alongside culture definitions so mods can add
   new traditions without teaching engine or UI code about their ids. */
FBDATA.cultureTraditions = {
  west_european:{ name:'Western & Northern Europe', icon:'🏰', order:1 },
  celtic:{ name:'Celtic Traditions', icon:'☘', order:2 },
  romance:{ name:'Romance & Iberian', icon:'🏛', order:3 },
  byzantine_caucasian:{ name:'Byzantine & Caucasian', icon:'☦', order:4 },
  slavic_baltic:{ name:'Slavic & Baltic', icon:'🌲', order:5 },
  uralic:{ name:'Uralic & Sámi', icon:'🦌', order:6 },
  steppe:{ name:'Steppe & Nomad', icon:'🐎', order:7 },
  middle_eastern:{ name:'Middle Eastern & North African', icon:'🕌', order:8 },
  african:{ name:'African Traditions', icon:'☀️', order:9 },
  other:{ name:'Other Cultures', icon:'🌍', order:10 }
};

FBDATA.cultures = {
  /* Shared regional identity for the dated Khwarazm districts. Inherited
     Persian naming and portrait rules are presentation proxies, not a claim
     that Chorasmian was Persian or that conquest replaced local residents. */
  chorasmian:{ name:'Chorasmian', parent:'persian', dyn:'of_place' },
/* Period identities inherit the prototype's affinity and doctrine rules.
   Grooming is a visual tendency, not an assertion about ancestry. */
vandal:{ name:'Vandal', parent:'gothic',
  appearance:{ tone:.6, fair:.42, red:.07 },
  appearanceEras:{ late_antique:{ hair:{ style:'longLoose', sex:'m', above:120 } } },
  nameEras:{ late_antique:{
    male:['Gaiseric','Huneric','Gunthamund','Thrasamund','Gunderic','Gibamund','Hilderic','Gelimer','Guntarith','Gento'],
    female:['Gudeliva','Hilda','Eudocia','Amalafrida','Damira','Hildigund'] } } },
burgundian:{ name:'Burgundian', parent:'gothic',
  appearance:{ tone:.6, fair:.42, red:.07 },
  appearanceEras:{ late_antique:{ hair:{ style:'longLoose', sex:'m', above:120 } } },
  nameEras:{ late_antique:{
    male:['Gundobad','Godegisel','Chilperic','Gundahar','Gundioc','Sigismund','Godomar','Gislahar','Gundomar'],
    female:['Clotild','Sedeleuba','Caretene','Guntheuca','Suavegotha','Ostrogotho'] } } },
suevic:{ name:'Suevic', parent:'gothic',
  appearance:{ tone:.6, fair:.42, red:.07 },
  appearanceEras:{ late_antique:{ hair:{ style:'longLoose', sex:'m', above:120 } } },
  nameEras:{ late_antique:{
    male:['Hermeric','Rechila','Rechiar','Maldras','Framta','Frumar','Remismund','Miro','Theodemir','Eboric','Audeca','Malaric'],
    /* Female personal names are poorly attested; shared Germanic forms are
       deliberately a pool, not fictional historical officeholders. */
    female:['Giso','Hilda','Ragnahild','Sunigilda','Hildigund','Clotild'] } } },
moorish:{ name:'Moorish', parent:'berber',
  appearance:{ tone:2.2, fair:.02, red:.02 },
  appearanceEras:{ late_antique:{ hair:{ style:'crop', sex:'m', above:120 } } },
  nameEras:{ late_antique:{
    male:['Masties','Masuna','Mastigas','Iaudas','Cutzinas','Antalas','Guenfan','Massonas','Ortaias'],
    /* Latin-speaking African communities also supplied personal names. */
    female:['Monnica','Nonnica','Salsa','Crispina','Perpetua','Felicitas','Maxima','Victoria'] } } },
rugian:{ name:'Rugian', parent:'gothic',
  nameEras:{ late_antique:{ male:['Feletheus','Flaccitheus','Ferderuchus','Fredericus'], female:['Giso'] } } },
roman: { name:'Roman', tradition:'romance', dyn:'of_place',
  appearance:{ tone:2, fair:.03, red:.02 },
  appearanceEras:{ late_antique:{ hair:{ style:'crop', sex:'m', above:-1 } } },
  nameEras:{ late_antique:{
    male:['Marcellus','Flavius','Paulus','Severus','Valerius','Felix','Victor','Avitus','Sidonius','Symmachus','Cassianus','Asterius','Faustus','Maximus','Vincentius','Prosper','Laurentius','Rufinus','Priscus','Olybrius','Decius','Caecina','Basilius','Venantius','Opilio','Paulinus','Boethius','Ennodius'],
    female:['Marcia','Flavia','Aurelia','Paula','Valeria','Galla','Placidia','Licinia','Eudoxia','Rusticiana','Proba','Melania','Demetrias','Fabiola','Eustochium','Marcella','Pelagia','Severa','Victoria','Principia'] } },
  male:['Marcellus','Flavius','Lucius','Julius','Aurelius','Paulus','Severus','Valerius','Felix','Victor'],
  female:['Marcia','Flavia','Julia','Aurelia','Paula','Severa','Valeria','Felicia','Victoria','Galla'] },
gothic: { name:'Gothic', tradition:'west_european', dyn:'of_place',
  appearance:{ tone:.6, fair:.42, red:.07 },
  appearanceEras:{ late_antique:{ hair:{ style:'longLoose', sex:'m', above:120 } } },
  nameEras:{ late_antique:{
    male:['Theoderic','Valamir','Thiudimir','Vidimer','Euric','Alaric','Thorismund','Fravitta','Gainas','Gesa','Sigeric','Gesalec','Theodahad'],
    female:['Amalasuntha','Erelieva','Amalafrida','Thiudigotho','Ostrogotho','Ragnahild','Matasuntha','Giso','Sunigilda','Gudeliva'] } },
  male:['Theoderic','Odoacer','Vidimer','Valamir','Thiudimir','Euric','Alaric','Gundobad'],
  female:['Amalasuntha','Erelieva','Galla','Amalafrida','Theodora','Thiudigotho'] },
frankish: { name:'Frankish', tradition:'west_european', dyn:'of_place',
  appearance:{ tone:.6, fair:.42, red:.07 },
  appearanceEras:{ late_antique:{ hair:{ style:'longLoose', sex:'m', above:120 } } },
  nameEras:{ late_antique:{
    male:['Childeric','Clovis','Chlodio','Merovech','Ragnachar','Chararic','Chlodomer','Childebert','Chlothar','Theuderic','Sigibert','Rignomer','Richar','Sunno','Marcomer'],
    female:['Basina','Clotild','Albofled','Lanthechild','Aregund','Ingund','Audofled','Radegund','Ultrogotha','Guntheuca','Chlodosind'] } },
  male:['Charles','Louis','Lothair','Odo','Robert','Hugh','Baldwin','Fulk','Geoffrey','Arnulf','Bernard','Pepin','Gerard','Raoul','Carloman','Drogo','Wido','Adalard','Berengar','Childebrand','Einhard','Gozlin','Heribert','Ingelram','Milo','Nibelung','Otger','Raino','Theuderic','Warin','Adalhard','Angilbert','Boso','Ebles','Gauzlin','Giselbert','Hilduin','Hucbert','Lambert','Leuthard','Matfrid','Nithard','Odalric','Ratbod','Reginhard','Richar','Sigebert','Wala','Wibert','Wulfad'],
  female:['Adelaide','Ermentrude','Judith','Gisela','Bertha','Rothild','Emma','Adela','Hildegard','Richilde','Alpaid','Ansgarde','Aelis','Engelberga','Ermengarde','Fastrada','Gersvinda','Guntrude','Imma','Irmentrude','Madalgarde','Oda','Odila','Rotrude','Waldrada','Adalind','Aregund','Audovera','Basina','Beretrude','Burgundofara','Clothild','Deuteria','Engeltrude','Fara','Genovefa','Ghentrude','Gundlind','Himiltrude','Ingeltrude','Landrada','Marcovefa','Nanthild','Plectrude','Radegund','Rigunth','Rosamund','Teutberga','Ultrogothe','Wisigarde'] },
german: { name:'German', tradition:'west_european', dyn:'of_place',
  appearance:{ tone:.5, fair:.55, red:.07 },
  male:['Otto','Heinrich','Konrad','Ludwig','Arnulf','Karlmann','Dietrich','Gebhard','Welf','Eberhard','Rudolf','Hermann','Berthold','Burchard','Egino','Ekbert','Ernst','Friedrich','Gero','Gunther','Liudolf','Liutpold','Megingoz','Poppo','Reginar','Siegfried','Thankmar','Udo','Walther','Zwentibold','Adalbert','Arnold','Bernhard','Bruno','Dedo','Dietmar','Ekkehard','Giselher','Hartwig','Kuno','Lothar','Meginhard','Norbert','Odalrich','Ratold','Salomo','Saxo','Thietmar','Werner','Wichmann'],
  female:['Hedwig','Oda','Mathilde','Gerberga','Liutgard','Uta','Hadwig','Kunigunde','Ida','Gisela','Adelheid','Bertha','Bilitrude','Ermengarde','Frederuna','Gertrude','Hathui','Hildegard','Irmgard','Mechthild','Reginlind','Richgard','Swanhild','Wiburg','Willibirg','Adalgund','Albrun','Bilihild','Brunhild','Engelgard','Friderun','Gerhild','Hadeburg','Hathumoda','Helmburg','Hiltrud','Imma','Irmentrud','Judith','Lioba','Liutburg','Osterlind','Saxburg','Sigelind','Tecka','Theophanu','Walburg','Wiltrud','Windilmoda','Wulfhild'] },
norman: { name:'Norman', tradition:'west_european', dyn:'of_place',
  appearance:{ tone:.55, fair:.45, red:.08 },
  male:['William','Robert','Richard','Roger','Hugh','Ralph','Gilbert','Geoffrey','Odo','Baldwin','Rainulf','Drogo','Tancred','Serlo','Humphrey','Walter','Gerard','Arnulf','Fulbert','Herluin','Ivo','Nigel','Osbern','Reynold','Turstin','Waleran','Warin','Ansgot','Fulk','Grimbald','Mainard','Turold'],
  female:['Matilda','Emma','Adeliza','Gunnor','Hawise','Judith','Cecilia','Constance','Mabel','Muriel','Agnes','Alice','Avelina','Beatrice','Bertha','Emmeline','Ermengarde','Eremburga','Godehild','Heloise','Hildeburg','Isabel','Lescelina','Lucia','Margaret','Mathildis','Papia','Sibyl','Theodora','Adelina','Amicia','Gundred'] },
ashkenazi: { name:'Ashkenazi', tradition:'west_european', dyn:'of_place',
  appearance:{ tone:1, fair:.18, red:.08 },
  male:['Gershom','Judah','Eliezer','Jacob','Solomon','Isaac','Moses','Abraham','Meir','Samuel','Joseph','Simhah','Kalonymos','Meshullam','Nathan','Ephraim','Baruch','Aaron','David','Benjamin','Mordecai','Menahem','Asher','Reuben','Eleazar','Samson','Amram','Azriel','Tobiah','Shemariah','Simeon','Levi'],
  female:['Sarah','Leah','Rebecca','Rachel','Miriam','Hannah','Deborah','Judith','Esther','Yocheved','Zipporah','Hadassah','Abigail','Bilhah','Dinah','Elisheva','Naomi','Tamar','Tirzah','Yael','Keziah','Serah','Shiphrah','Pua','Beruriah','Bona','Bella','Dolce','Freude','Jutta','Guta'] },
english: { name:'Anglo-Saxon', tradition:'west_european', dyn:'of_place',
  appearance:{ tone:.5, fair:.48, red:.1 },
  male:['Alfred','Edward','Aethelred','Aethelstan','Edmund','Eadric','Wulfric','Osric','Godwin','Leofric','Ceolwulf','Beorhtric','Aelfhelm','Aelfric','Aelfwine','Aethelbald','Aethelwulf','Beornwulf','Byrhtnoth','Ceolmund','Cuthred','Eadgar','Ealdred','Ecgbert','Leofsige','Offa','Oswulf','Sigewulf','Wiglaf','Wulfstan','Aethelwine','Aldhelm','Beorna','Brihthelm','Cenhelm','Ceolred','Coenred','Cynewulf','Dunstan','Eadwald','Ealhmund','Eanwulf','Ecgfrith','Herewulf','Leofwine','Osberht','Osmund','Peada','Sigeberht','Wigmund'],
  female:['Aethelflaed','Eadgifu','Wulfthryth','Aelfgifu','Edith','Osburh','Cyneburg','Leofgifu','Mildrith','Godgifu','Aebbe','Aelfflaed','Aelfthryth','Aethelgifu','Aethelhild','Beorhtgifu','Cynethryth','Eadburh','Ealhswith','Eanflaed','Frithugyth','Osyth','Seaxburh','Waerburh','Wulfwyn','Aethelburh','Aethelthryth','Aldgyth','Botild','Breguswith','Cneburg','Cuthburh','Cynewise','Eadflaed','Ealdgyth','Ealhflaed','Eanswith','Eormenhild','Frideswide','Hereswith','Hilda','Hildelith','Merewenna','Milburg','Ricula','Saethryth','Tetta','Tydgyth','Wihtburh','Wynflaed'] },
norse: { name:'Norse', tradition:'west_european', dyn:'patronym',
  appearance:{ tone:.3, fair:.68, red:.18, hair:{ style:'longLoose', sex:'m', above:120 }, tends:['furHat'] },
  male:['Ragnar','Bjorn','Ivar','Halfdan','Sigurd','Harald','Erik','Olaf','Gunnar','Leif','Sven','Knut','Ulf','Orm','Aki','Birger','Einar','Gorm','Grim','Hakon','Helgi','Ingvar','Kettil','Rorik','Sigtrygg','Snorri','Styrbjorn','Torgil','Tryggvi','Yngvar','Asbjorn','Bard','Egil','Eystein','Frodi','Geirr','Gisli','Grettir','Guthorm','Hasteinn','Heming','Ingjald','Naddod','Ottar','Ragnvald','Sigmund','Starkad','Thorfinn','Thorkell','Vagn'],
  female:['Astrid','Gunnhild','Freydis','Thora','Sigrid','Ingrid','Helga','Ragnhild','Aslaug','Thyra','Alfhild','Asa','Aud','Bergljot','Borghild','Estrid','Gudrid','Gyda','Hallgerd','Ingibjorg','Jorunn','Liv','Sigrun','Solveig','Svanhild','Tove','Arnfrid','Asny','Bera','Bodil','Disa','Eirny','Fastvi','Gudny','Gunnvor','Hallbera','Herdis','Hildr','Hrefna','Ingveldur','Kara','Katla','Oddny','Sigvor','Steinunn','Thorbjorg','Thordis','Thurid','Unn','Vigdis'] },
gaelic: { name:'Gaelic', tradition:'celtic', dyn:'mac',
  appearance:{ tone:.4, fair:.4, red:.34 },
  male:['Aed','Niall','Domnall','Cormac','Brian','Murchad','Flann','Cellach','Diarmait','Fergus','Cinaed','Conall','Ailill','Amalgaid','Cathal','Cerball','Colman','Conchobar','Congal','Donnchad','Eochaid','Faelan','Fiachna','Indrechtach','Loegaire','Lorcan','Maelruain','Muiredach','Ruarc','Tigernach','Aengus','Artri','Blathmac','Bresal','Cairpre','Cennfaelad','Colcu','Crimthann','Cumascach','Dubthach','Echtigern','Fergal','Finnian','Guaire','Maelduin','Muirchertach','Ronan','Sechnasach','Suibne','Tuathal'],
  female:['Gormlaith','Derbail','Mor','Eithne','Orlaith','Sadb','Bebinn','Lasairfhiona','Aoife','Uallach','Ailbe','Barrdub','Cacht','Ciarnait','Delbchaem','Emer','Fedelm','Liadan','Medb','Muirgel','Nessa','Ragnailt','Taileflaith','Tuathla','Una','Aignech','Aife','Bec','Blaith','Cairenn','Caillech','Caindelban','Coblaith','Creide','Derbforgaill','Dubchoblaig','Dunlaith','Eachtach','Echrad','Finnabair','Gelgeis','Gobnat','Ite','Mongfind','Mugain','Ornat','Sarnait','Sindech','Tailtiu','Uasal'] },
brezhon: { name:'Brythonic', tradition:'celtic', dyn:'ap',
  appearance:{ tone:.5, fair:.42, red:.2 },
  male:['Alan','Erispoe','Salomon','Judicael','Gurvand','Rhodri','Anarawd','Cadell','Hywel','Idwal','Morgan','Owain','Beli','Cadfan','Cadwallon','Conan','Cynan','Dyfnwal','Einion','Elisedd','Gradlon','Gruffydd','Hoel','Merfyn','Nominoe','Pascweten','Rhun','Tudwal','Alun','Arawn','Bleddyn','Brochfael','Cadfarch','Caradog','Ceredig','Cyngen','Dumnarth','Elffin','Gwgon','Gwrgi','Idnerth','Jestyn','Judhel','Maelgwn','Meilyr','Morcant','Rhiwallon','Tewdwr','Urbien','Yspeil'],
  female:['Prostlon','Aourken','Argantlowen','Nest','Angharad','Gwenllian','Rhiannon','Efa','Morvoren','Tangwystl','Alis','Branwen','Ceridwen','Creirwy','Elen','Essylt','Gwladys','Heledd','Luned','Melangell','Modron','Olwen','Sanant','Tegau','Alar','Argante','Banon','Ceindrech','Dwynwen','Eurgain','Ffluir','Goleuddydd','Gwenan','Gwenfrewi','Gwenfyl','Gwerful','Haf','Lleucu','Llonwen','Medefyl','Meleri','Morwenna','Non','Nwyvre','Rhain','Rhiain','Tydi','Wenn'] },
iberian: { name:'Iberian', tradition:'romance', dyn:'of_place',
  appearance:{ tone:1.3, fair:.08, red:.02 },
  male:['Alfonso','Ordono','Garcia','Ramiro','Fruela','Sancho','Nuno','Gonzalo','Fernando','Bermudo','Inigo','Fortun','Arias','Aurelio','Aznar','Diego','Favila','Galindo','Gutierre','Hermenegildo','Lope','Mauregato','Munio','Nepociano','Pelayo','Rodrigo','Silo','Vela','Witiza','Abellar','Ansur','Aureolus','Castellano','Cixila','Flain','Gudesteo','Iban','Jimeno','Lupus','Mendo','Monnio','Nunnio','Osorio','Pedro','Sebastian','Sisnando','Suero','Teodosio','Vigila','Ximeno'],
  female:['Urraca','Jimena','Elvira','Munia','Sancha','Teresa','Leodegundia','Aldonza','Toda','Oneca','Adosinda','Ausenda','Berenguela','Cristina','Eilo','Esclaramunda','Ermesinda','Goto','Gontrodo','Ilduara','Mayor','Nuna','Paterna','Velasquita','Alba','Andregoto','Argilo','Aurita','Belasquita','Bertruda','Elisenda','Enderquina','Estefania','Galana','Gracia','Guiomar','Ildonza','Justa','Leocadia','Lupa','Melisenda','Munina','Orbita','Quixilo','Riquilda','Sendina','Ximena','Zaida'] },
basque: { name:'Basque', tradition:'romance', dyn:'of_place',
  appearance:{ tone:1.2, fair:.1, red:.05 },
  male:['Eneko','Gartzia','Santxo','Ximeno','Antso','Fortun','Aznar','Lope','Galindo','Belasko','Semen','Munio','Oier','Andoni','Gorka','Mikel','Unai','Iker','Aitor','Jon','Koldo','Julen','Markel','Benat','Gaizka','Imanol','Asier','Endika','Kepa','Enaut','Joseba','Peru','Patxi','Gotzon','Urko','Bitor','Danel','Egoitz','Ekaitz','Haritz','Ibai','Iban','Inaki','Jagoba','Josu','Mattin','Oihan','Paul','Txomin','Zigor'],
  female:['Toda','Oneca','Urraca','Munia','Jimena','Auria','Sancha','Velasquita','Andregoto','Leodegundia','Teresa','Estefania','Amaya','Arantza','Begona','Edurne','Garbine','Itziar','Jaione','Leire','Miren','Nekane','Nerea','Oihana','Sorne','Uxue','Zurine','Agurtzane','Ainhoa','Alazne','Eneritz','Goiuri','Haizea','Igone','Irati','Izaro','Lorea','Maialen','Maite','Nahia','Saioa','Sarai','Ziortza','Elaia','Enara','Gaxuxa','Lur','Nagore','Olaia','Paule'] },
occitan: { name:'Occitan', tradition:'romance', dyn:'of_place',
  appearance:{ tone:1.1, fair:.12, red:.06 },
  male:['Guilhem','Raimon','Pons','Bernat','Bertran','Peire','Arnaut','Folquet','Gaucelm','Aimeric','Ademar','Azemar','Bermon','Dalfin','Ebles','Eble','Ermengau','Gaston','Gausbert','Gausfred','Giraud','Guiraut','Jaufre','Jordan','Miron','Odon','Rostanh','Rudel','Sicard','Trencavel','Uc'],
  female:['Ermengarda','Almodis','Garsenda','Adalaiz','Beatriz','Ermessenda','Faidida','Guillelma','Azalaïs','Barrala','Bertranda','Brianda','Cecilia','Clarmonda','Dolça','Ermengart','Esclarmonda','Etiennette','Garsendis','Geralda','Guisla','India','Mabilia','Margarida','Petronilla','Philippa','Raimonda','Rixenda','Sancie','Tibors','Vierna','Azalais'] },
andalusi: { name:'Andalusi', tradition:'middle_eastern', dyn:'ibn',
  appearance:{ tone:1.9, fair:.04, red:.02 },
  male:['Abd al-Rahman','Muhammad','Umar','Yusuf','Hisham','Sulayman','Tariq','Musa','Ziyad','Hakam','Mundhir','Abdallah','Abbas','Abd al-Malik','Abd al-Wahid','Amrus','Habib','Hayyan','Idris','Isa','Ishaq','Khalaf','Lubb','Maslama','Mufarrij','Qasim','Said','Ubayd','Walid','Zayyan','Abd al-Aziz','Abd al-Samad','Aslam','Ayyub','Badr','Bashir','Fath','Ghalib','Hamdan','Hashim','Hudhayl','Khayr','Mikhlaf','Mutarrif','Saif','Shabib','Shuayb','Talut','Uthman','Zubayr'],
  female:['Fatima','Aisha','Zaynab','Maryam','Lubna','Wallada','Halawa','Muzna','Rumaykiyya','Sara','Amal','Buthayna','Fahda','Hafsa','Hamida','Itimad','Jamila','Khadra','Mahbuba','Nafisa','Nazhun','Qamar','Rayhana','Tarub','Umayma','Huma','Abda','Alifa','Arwa','Aziza','Bahja','Bushra','Durr','Ghazala','Habiba','Izza','Jawhara','Khulud','Maisuna','Marjana','Nazha','Nudhar','Rabia','Salama','Sayyida','Shahida','Subh','Tahira','Warda','Zuhra'] },
italian: { name:'Italian', tradition:'romance', dyn:'of_place',
  appearance:{ tone:1.2, fair:.1, red:.02 },
  male:['Guido','Lamberto','Berengario','Adalberto','Anscario','Bonifacio','Landolfo','Pandolfo','Marino','Docibile','Pietro','Giovanni','Adelferi','Ago','Alberico','Anastasio','Atenolfo','Azzo','Corrado','Gaidoaldo','Grimoaldo','Guaimar','Leone','Liutprando','Mauro','Orso','Radelchis','Suppo','Teobaldo','Walfredo','Adalardo','Aimone','Alahis','Albuino','Aripert','Astolfo','Atto','Bonizo','Cuniberto','Desiderio','Faroardo','Gisulf','Guinicardo','Hildeprand','Ilderico','Lupicino','Maginario','Rachis','Rotari','Zotto'],
  female:['Ageltrude','Bertila','Gisla','Rotruda','Ermengarda','Willa','Marozia','Teodora','Itta','Adelasia','Alberada','Amalasunta','Ansa','Aurona','Berta','Desiderata','Ermelinda','Gaitelgrima','Gemma','Griselda','Liutperga','Marcia','Radelgarda','Sichelgaita','Theodelinda','Adalgunda','Adalperga','Alderuda','Alveria','Ancilla','Ansflida','Ansperga','Appa','Cunegonda','Dauferada','Fara','Geltruda','Gundeperga','Guntelda','Hermelinda','Ingunda','Liuba','Matelda','Ota','Rania','Rodelinda','Romilda','Sicheltruda','Wigelinda','Wipperga'] },
lombard: { name:'Lombard', tradition:'romance', dyn:'of_place',
  appearance:{ tone:1.1, fair:.12, red:.05 },
  male:['Arechis','Adelchis','Atenulf','Landulf','Pandulf','Guaimar','Gisulf','Siconulf','Radelchis','Sicard','Grimoald','Romuald','Alfanus','Aio','Audelais','Daufer','Erchempert','Guy','Lando','Manso','Poto','Radoald','Roffrit','Sergius','Sico','Tasselgard','Truppoald','Waifer','Zotto','Aldoin','Alferius','Atenolf'],
  female:['Sichelgaita','Gaitelgrima','Adeltrude','Adelperga','Ageltrude','Aloara','Gemma','Theodelinda','Radelgarda','Bertila','Ermengarda','Gisla','Liutperga','Rodelinda','Sicheltruda','Adalgunda','Alderuda','Altruda','Ansa','Aurona','Dauferada','Ermelinda','Gundeperga','Guntelda','Liuba','Romilda','Willa','Winiperga','Waldrada','Agneltruda','Maria','Teodora'] },
greek: { name:'Greek', tradition:'byzantine_caucasian', dyn:'plain',
  appearance:{ tone:1.3, fair:.07, red:.02 },
  appearanceEras:{ late_antique:{ hair:{ style:'crop', sex:'m', above:-1 } } },
  nameEras:{ late_antique:{
    male:['Zenon','Anastasios','Basiliskos','Markos','Leontios','Illos','Longinos','Prokopios','Sergios','Petros','Ioannes','Theodoros','Arkadios','Theodosios','Marinos','Eusebios'],
    female:['Ariadne','Verina','Aelia','Eudokia','Eudoxia','Pulcheria','Theodora','Antonina','Sophia','Euphemia','Anastasia','Maria','Pelagia','Domnina','Makrina','Helena'],
    family:['Flavius','Aurelius','Valerius','Claudius','Aelius','Julius'] } },
  family:['Phokas','Doukas','Skleros','Argyros','Maleinos','Kourkouas','Melissenos','Lekapenos','Botaneiates','Dalassenos','Diogenes','Komnenos','Maniakes','Tzimiskes'],
  male:['Basileios','Leon','Konstantinos','Michael','Nikephoros','Ioannes','Theophilos','Romanos','Alexios','Andronikos','Christophoros','Petros','Anastasios','Bardas','Damianos','Demetrios','Eustathios','Georgios','Gregorios','Ignatios','Lazaros','Marianos','Methodios','Nikolaos','Prokopios','Sergios','Stefanos','Symeon','Theodoros','Zenon','Artabasdos','Bardanes','Eudokimos','Himerios','Isaac','Katakalon','Krinites','Ktenas','Leontios','Marinos','Mousikos','Niketas','Ooryphas','Orestes','Photeinos','Priskos','Sisinios','Staurakios','Theoktistos','Theophylaktos'],
  female:['Theodora','Zoe','Eudokia','Anna','Irene','Maria','Helena','Theophano','Pulcheria','Sophia','Agatha','Anastasia','Anthousa','Basilike','Euphemia','Euphrasia','Gregoria','Kale','Kassia','Martina','Paraskeve','Pelagia','Prokopia','Thekla','Thomais','Aikaterine','Anastaso','Antonina','Athanasia','Christina','Domnina','Elisavet','Epiphania','Eudoxia','Eugenia','Eupraxia','Georgia','Hilaria','Ioanna','Iouliane','Kallisto','Makrina','Myrto','Nikarete','Photeine','Platonis','Styliane','Theodote','Theoktiste','Xene'] },
slavic: { name:'Slavic', tradition:'slavic_baltic', dyn:'ov',
  appearance:{ tone:.7, fair:.46, red:.05, tends:['furHat'] },
  male:['Vladimir','Sviatoslav','Boris','Mstislav','Rastislav','Bozidar','Milos','Dragan','Casimir','Mieszko','Vlastimir','Presian','Boleslav','Borivoj','Branimir','Budimir','Dobromir','Dragomir','Gorazd','Jaroslav','Mojmir','Mutimir','Pribina','Radoslav','Ratibor','Svatopluk','Trpimir','Vsevolod','Yaropolk','Zdeslav','Belimir','Bretislav','Budivoj','Chedomir','Chotimir','Dobroslav','Gostimir','Gradimir','Kocel','Krasimir','Kresimir','Lutomer','Miroslav','Muncimir','Pribislav','Radomir','Strojimir','Vladislav','Voin','Zvonimir'],
  female:['Olga','Ludmila','Dobrava','Milica','Zvonimira','Rada','Vesna','Mira','Slava','Bozena','Bogna','Dabrowka','Dragomira','Gorislava','Jarmila','Lada','Liubava','Malusha','Miloslava','Neda','Predslava','Rogneda','Sbislava','Stanislava','Sviatoslava','Zlata','Beloslava','Bogdana','Borislava','Bratislava','Dobronega','Dobroslava','Drahomira','Gostimira','Gradislava','Krasava','Ludomira','Miroslava','Mladena','Nadezda','Pribislava','Radmila','Sobeslava','Svatava','Tomislava','Venceslava','Vladislava','Voislava','Zdislava','Zivka'] },
rus: { name:'Rus', tradition:'slavic_baltic', dyn:'ov',
  appearance:{ tone:.65, fair:.5, red:.06 },
  male:['Vladimir','Sviatoslav','Yaroslav','Iziaslav','Vsevolod','Mstislav','Rostislav','Yaropolk','Oleg','Igor','Rurik','Askold','Dir','Boris','Gleb','Davyd','Roman','Viacheslav','Volodar','Rogvolod','Sviatopolk','Sudislav','Vseslav','Bryachislav','Gorislav','Dobrynia','Mal','Ratibor','Rognvald','Sveneld','Tur','Volodymyr'],
  female:['Olga','Anna','Anastasia','Maria','Irina','Predslava','Rogneda','Malusha','Dobronega','Eupraxia','Eudokia','Agafia','Agatha','Gytha','Ingigerd','Ksenia','Liubava','Miloslava','Sbyslava','Sviatoslava','Vseslava','Vysheslava','Yanka','Zvenislava','Dobroslava','Gorislava','Mstislava','Peredslava','Rostislava','Sofia','Vera','Yaroslava'] },
magyar: { name:'Magyar', tradition:'steppe', dyn:'of_place',
  appearance:{ tone:.8, fair:.32, red:.05 },
  male:['Arpad','Almos','Zoltan','Taksony','Geza','Bulcsu','Lehel','Tas','Huba','Kond','Bela','Bogat','Elod','Gyula','Horka','Jutas','Kende','Ketel','Lel','Ond','Ors','Szabolcs','Teto','Ugyek','Vajk','Velek','Zombor','Zuard','Abod','Agmund','Akos','Apor','Bedecs','Beke','Botond','Csak','Fajsz','Kallo','Kaplon','Karachon','Kusid','Levente','Lorand','Osbu','Som','Szalard','Teveli','Vatha','Yelku','Zerind'],
  female:['Emese','Reka','Sarolt','Karold','Iren','Zsofia','Piroska','Gyongyver','Csilla','Boglarka','Arany','Eniko','Erzsi','Hajnal','Ildiko','Ilka','Katalin','Margit','Orsika','Sarika','Tunde','Virag','Zsoka','Zsuzsa','Aniko','Berta','Brigitta','Cecilia','Dorottya','Edit','Etelka','Franciska','Gabriella','Gyongyi','Hanga','Ilona','Jolanka','Julianna','Kincso','Lujza','Malvin','Orsolya','Rozalia','Sari','Szilvia','Teodora','Valeria','Zita'] },
turkic: { name:'Turkic', tradition:'steppe', dyn:'of_place',
  appearance:{ tone:1.5, fair:.05, red:.02 },
  /* Steppe names for every faith without its own list. Jewish Turks draw
     the Khazar court's Hebrew names from nameFaiths. */
  male:['Bulan','Sharukan','Konchak','Boniak','Tugorkan','Baghatur','Kayghalagh','Tarkhan','Chichak','Almish','Alp','Arslan','Barsbek','Bek','Bektur','Bumin','Busir','Ilteber','Irkin','Istemi','Kabak','Kul','Kutlug','Ozmis','Kotian','Tegin','Tung','Yabghu','Yilig','Ziebel','Ayaz','Barak','Bayan','Bekar','Bilig','Bogyu','Bugra','Chagri','Chorpan','Elci','Inal','Kapagan','Kilic','Kursat','Saru','Savac','Shad','Suluk','Toghril','Yagmur'],
  female:['Chichek','Terken','Parsbit','Atil','Aykiz','Kutlu','Khatun','Bihar','Altunay','Aysulu','Arzun','Begum','Biksu','Chaghri','Boke','Eren','Gulnar','Konca','Selcan','Sultana','Umay','Yula','Altun','Ayse','Bilge','Burcu','Dilber','Ece','Gonca','Gulbahar','Guldeste','Ilknur','Kervan','Mihri','Nazli','Peri','Seher','Yildiz','Aycicek','Aylin','Elbike','Gunduz','Tolunbike','Kumush','Ozbike','Ilbike'],
  nameFaiths:{ jewish:{
    male:['Obadiah','Aaron','Joseph','Menashe','Sabriel','Hezekiah','Benjamin','Isaac','David','Menahem','Bulan','Kabar'],
    female:['Serakh','Sara','Tamar','Esther','Rachel','Devorah','Hadassah','Miriam','Yehudit','Parsbit'] } } },
khazar: { name:'Khazar', tradition:'steppe', dyn:'of_place',
  appearance:{ tone:1.3, fair:.08, red:.03 },
  /* Steppe names for Tengri and other Khazars; the Jewish court and
     Christian converts draw their own names from nameFaiths. */
  male:['Bulan','Kayghalagh','Almish','Bumin','Irkin','Istemi','Kabak','Ozmis','Tegin','Bilig','Baghatur','Barsbek','Busir','Ibuzir','Tarkhan','Ilteber','Bihar','Chorpan','Kundajik','Bugra','Inal','Saru','Shad','Kursat','Kabar','Alp','Arslan','Bek','Kutlug','Tudun','Yabghu','Yilig'],
  female:['Terken','Chichek','Parsbit','Atil','Aykiz','Kutlu','Altunay','Aysulu','Kumush','Boke','Ozbike','Tolunbike','Ilbike','Aycicek','Biksu','Gunduz','Bihar','Khatun','Altun','Umay','Yula','Arzun','Bilge','Elbike','Gulnar','Konca','Selcan','Sultana','Yildiz','Ayça','Ece','Peri'],
  nameFaiths:{
    jewish:{
      male:['Sabriel','Obadiah','Hezekiah','Menashe','Benjamin','Aaron','Joseph','Hanukkah','Isaac','Zebulun','Pesakh','Yitzhak','Nisi','Menahem','David','Bulan'],
      female:['Serakh','Sarah','Tamar','Esther','Rachel','Miriam','Deborah','Judith','Hadassah','Rebecca','Leah','Hannah','Zipporah','Parsbit'] },
    christian:{
      male:['Romanos','Georgios','Konstantinos','Ioannes','Theodoros','Michael','Nikolaos'],
      female:['Theodora','Irene','Maria','Anna','Eudokia','Sophia'] } } },
arabic: { name:'Arab', tradition:'middle_eastern', dyn:'ibn',
  appearance:{ tone:2.2, fair:.02, red:.02 },
  male:['Ahmad','Muhammad','Ali','Hasan','Husayn','Jafar','Harun','Ibrahim','Ismail','Khalid','Tahir','Yahya','Zayd','Marwan','Abdallah','Abu Bakr','al-Fadl','al-Mansur','Dawud','Hamza','Idris','Isa','Khuzayma','Mamun','Nasr','Qasim','Rashid','Salih','Ubaydallah','Walid','Abd al-Aziz','Abu Jafar','al-Amin','al-Hadi','al-Mahdi','al-Mutawakkil','Amr','Asad','Bishr','Hatim','Imran','Khaldun','Mujahid','Musab','Numan','Qutayba','Shabib','Sinan','Uthman','Yazid'],
  female:['Khadija','Fatima','Zubayda','Aisha','Zaynab','Ruqayya','Umm Kulthum','Safiyya','Hind','Layla','Amira','Asma','Buran','Farida','Hafsa','Halima','Jamila','Juwayriyya','Mariya','Maymuna','Nafisa','Ramlah','Salma','Sawda','Shaghab','Umm Salama','Ala','Arib','Atika','Badia','Banan','Baraka','Fakira','Ghada','Ghazal','Hababa','Hakima','Hawra','Inan','Jawza','Kaltham','Najma','Rayta','Ruhayma','Sabiha','Sukayna','Thuraiya','Widad','Zamrud','Zulaikha'] },
syriac: { name:'Syriac', tradition:'middle_eastern', dyn:'of_place',
  appearance:{ tone:1.8, fair:.03, red:.02 },
  nameEras:{ late_antique:{
    male:['Ephrem','Narsai','Barsauma','Babai','Jacob','Isaac','Yohannan','Simeon','Moses','Abraham'],
    female:['Mariam','Martha','Sarah','Rebecca','Hannah','Theodora','Shamiram','Tamar'] } },
  male:['Ephrem','Narsai','Isho','Barsauma','Babai','Hnanisho','Timothy','Thomas','George','Gabriel','Abraham','Isaac','Jacob','Joseph','Michael','Sergius','Theodore','Daniel','David','Elijah','Emmanuel','John','Lazarus','Moses','Paul','Peter','Sabrisho','Shlemun','Yahballaha','Yohannan','Zakha','Zakkai'],
  female:['Mariam','Shirin','Martha','Sarah','Rebecca','Rachel','Hannah','Elizabeth','Helena','Theodora','Sophia','Susanna','Anastasia','Anna','Barbara','Christina','Deborah','Dinah','Euphemia','Hadassah','Irene','Judith','Leah','Magdalena','Marina','Salome','Shamiram','Tamar','Thekla','Yaqut','Zaynab','Zipporah'] },
berber: { name:'Berber', tradition:'middle_eastern', dyn:'ibn',
  appearance:{ tone:2.3, fair:.02, red:.02 },
  male:['Idris','Yahya','Ziri','Buluggin','Tariq','Kusayla','Aksil','Yusuf','Abd al-Wahhab','Aflah','Midrar','Ilyasa','Abd al-Rahman','Abdallah','Badis','Dawud','Hammad','Ibrahim','Isa','Juba','Masuna','Maysara','Muhammad','Musa','Salih','Suleiman','Tarif','Uqba','Walid','Yunus','Aghiles','Akenzir','Amastan','Amayas','Ayyur','Baddi','Bakir','Gaya','Iken','Ilmas','Lamaz','Masgaba','Massinissa','Mazigh','Narvas','Seksak','Tasga','Wattas','Yattuft','Yidir'],
  female:['Kahina','Tin Hinan','Fatima','Zaynab','Kenza','Tafsut','Damya','Chemci','Lalla','Tiziri','Aicha','Aldja','Amina','Fadhma','Illi','Sekkura','Tamaya','Tanit','Tassadit','Thilleli','Tuda','Zora','Alba','Dassin','Dihya','Fella','Ghita','Ghenima','Hennu','Kelthoum','Massina','Mimouna','Sasru','Siman','Tadla','Taghramt','Tajdit','Takama','Talwit','Tamaghra','Tamentit','Tanghit','Tihahya','Tinirim','Titrit','Yemma'] },
persian: { name:'Persian', tradition:'middle_eastern', dyn:'plain',
  appearance:{ tone:2, fair:.03, red:.02 },
  nameEras:{ late_antique:{
    family:['Sasan','Mihran','Karen','Suren','Spandiyad','Waraz'],
    male:['Ardashir','Shapur','Hormizd','Narseh','Bahram','Yazdegerd','Peroz','Balash','Kavad','Khosrow','Mihr','Sukhra'],
    female:['Denag','Adur-Anahid','Shapurdukht','Anahid','Mihrdukht','Banu'] } },
  family:['Samani','Buyid','Ziyarid','Firuzan','Bavandi','Kareni','Farighunid','Ilyasid','Justanid','Mamunid','Qarinvand','Sajid'],
  male:['Ismail','Nasr','Mardavij','Rustam','Bahram','Khusrau','Shirzad','Farrukh','Kaveh','Dara','Hormizd','Piruz','Anushirvan','Ardeshir','Babak','Baraz','Esfandiar','Farhad','Fariburz','Fereydun','Goshtasp','Jamshid','Manuchihr','Nuh','Qarin','Qubad','Shahriyar','Tahmuras','Wahsudan','Yaqub','Adhar','Arshak','Azad','Behzad','Bozorgmehr','Burzin','Darab','Hushang','Kiyumarth','Makan','Mardanshah','Mihr','Narseh','Parviz','Saman','Siyavash','Sukhra','Vardanes','Vistahm','Zarir'],
  female:['Shirin','Golnar','Roxana','Parisa','Banu','Azarmidokht','Purandokht','Gordiya','Mahin','Soraya','Anahita','Arus','Dilbar','Farah','Homa','Katayun','Khorshid','Laleh','Nahid','Nasrin','Roshanak','Sudaba','Turan','Yasaman','Zarin','Azadeh','Behafarid','Boran','Darya','Farima','Farkhunda','Gordafarid','Gulnaz','Homay','Iran','Jahan','Khumar','Mahnaz','Mihrduxt','Mina','Mozhgan','Nazanin','Negar','Nilufar','Parizad','Sepideh','Shahdokht','Shahla','Simin','Zari'] },
armenian: { name:'Armenian', tradition:'byzantine_caucasian', dyn:'plain',
  appearance:{ tone:1.4, fair:.05, red:.02 },
  family:['Bagratuni','Artsruni','Mamikonian','Siwni','Rshtuni','Amatuni','Gnuni','Kamsarakan'],
  male:['Ashot','Smbat','Gagik','Abas','Mushegh','Vahan','Vardan','Grigor','Sahak','Levon','Adom','Arshavir','Artavazd','Atom','Bagarat','Davit','Derenik','Gurgen','Hmayeak','Koryun','Mashtots','Nerses','Shapuh','Tiran','Trdat','Vache','Vasak','Zarmayr','Arakel','Arsen','Artashes','Babgen','Gegham','Gor','Hampartsum','Hovnan','Isaac','Khoren','Khosrov','Mihran','Mkhitar','Nahabed','Nshan','Pap','Sargis','Senekerim','Tigran','Vahram','Yeghishe','Zakaria'],
  female:['Katranide','Hripsime','Shushan','Anush','Mariam','Seda','Nane','Astghik','Gayane','Zaruhi','Anahit','Araxi','Armenuhi','Azniv','Gohar','Heghine','Kohar','Lusine','Nazeli','Parandzem','Sanduxt','Sirun','Sose','Takush','Vartiter','Zabel','Arpine','Ashkhen','Aspram','Azatui','Chinar','Diruhi','Hasmik','Katarine','Khosroviduxt','Maral','Meline','Nvard','Satine','Shake','Siran','Siranush','Sona','Taguhi','Tsiran','Tsolak','Varduhi','Vartanush','Zarmanduxt','Zepyur'] },
georgian: { name:'Georgian', tradition:'byzantine_caucasian', dyn:'plain',
  appearance:{ tone:1.35, fair:.06, red:.02 },
  family:['Bagrationi','Guaramid','Chosroid','Nersianid','Anchabadze'],
  male:['Adarnase','Bagrat','David','Guaram','Vakhtang','Giorgi','Levan','Sumbat','Kvirike','Demetre','Ashot','Archil','Bidzina','Dachi','Grigol','Guram','Gurgen','Ioane','Juansher','Khosro','Mirian','Nerse','Pharasman','Rev','Shalva','Svimon','Valeri','Varsken','Aternerseh','Bakur','Bardzim','Constantine','Goderdzi','Javakh','Kakhay','Leon','Liparit','Luarsab','Mamia','Mihirdat','Otia','Parsman','Pharnavaz','Rodi','Stepanoz','Teimuraz','Theodosius','Varaz-Bakur','Viroy','Zviad'],
  female:['Tamar','Nino','Ketevan','Rusudan','Mariam','Nana','Tinatin','Khvaramze','Dinara','Guranduxt','Darejan','Elene','Lali','Mzekhatun','Nestan','Rodam','Sagdukht','Shorena','Thea','Tuta','Vardo','Ana','Borena','Burduxan','Comita','Dedimedi','Duda','Elisabed','Gulshar','Gvantsa','Javakha','Kata','Kore','Kosana','Mzevinar','Natali','Nazi','Nini','Qeqe','Ratna','Sakdari','Samkhar','Thekla','Xatia','Zosime','Zurana'] },
baltic: { name:'Baltic', tradition:'slavic_baltic', dyn:'of_place',
  appearance:{ tone:.65, fair:.5, red:.06, tends:['furHat'] },
  male:['Mindaugas','Treniota','Daumantas','Butigeidis','Vykintas','Zhivinbud','Kestas','Ruklys','Lengvenis','Tautvilas','Budrys','Daugirutis','Erdvilas','Gediminas','Kernius','Kukovaitis','Montvilas','Pukuveras','Rimantas','Skalmantas','Surminas','Traidenis','Vaibutas','Vismantas','Zvelgaitis','Algirdas','Aukstas','Bute','Daugirdas','Dausprungas','Gedvilas','Gilginas','Girdenis','Glintas','Jaunutis','Jogaila','Karijotas','Ligeikis','Mantautas','Margiris','Narimantas','Nedas','Patrimantas','Rudaminas','Skirgaila','Steksys','Survila','Vaisvilkas','Veliuona','Vytautas'],
  female:['Birute','Morta','Aldona','Gaudimante','Ramune','Egle','Ruta','Laima','Austeja','Milda','Aiste','Audrone','Danute','Dovile','Gabija','Giedre','Gintare','Jurate','Marija','Neringa','Saule','Ugne','Vaiva','Zivile','Aldute','Ase','Audra','Ausra','Dalia','Danguole','Deivile','Dzilda','Gema','Ginte','Jogile','Liene','Lina','Migle','Raimonda','Raminta','Ringaile','Rugile','Siga','Smilte','Vaiga','Vaida','Vilija','Zymante'] },
finnic: { name:'Finnic', tradition:'uralic', dyn:'of_place',
  appearance:{ tone:.45, fair:.6, red:.08 },
  male:['Kauko','Väinö','Ahti','Ilmari','Lemminkäinen','Untamo','Kullervo','Tapio','Antero','Heikki','Henrik','Ihalempi','Ihanti','Ikäheimo','Kaukamieli','Kauppi','Kokko','Lempi','Mielitty','Mielivalta','Mielus','Nousia','Päivä','Soini','Toivo','Tuure','Ukko','Viljami','Voitto','Yrjänä','Auvo','Keimo'],
  female:['Aino','Kyllikki','Mielikki','Tellervo','Annikki','Kerttu','Helmi','Ilta','Kaarina','Lempi','Louhi','Marjatta','Mielitty','Päivi','Rauni','Sanelma','Sinikka','Suoma','Tuulikki','Tyyni','Vellamo','Vieno','Aamu','Kaisa','Katri','Loviisa','Maire','Meri','Pilvi','Sirkka','Säde','Tuuli'] },
sami: { name:'Sámi', tradition:'uralic', dyn:'of_place',
  appearance:{ tone:.55, fair:.45, red:.08 },
  male:['Ánde','Biera','Máhtte','Niillas','Iŋggá','Jovnna','Aslak','Áilu','Biret','Deatnu','Gaup','Giera','Ivvár','Juhán','Lemet','Mihkkal','Oula','Piera','Rávdná','Sámmol','Sire','Vulle','Ánte','Čuovgga','Dierpmis','Juuso','Máret','Nils','Ovllá','Pieraš','Sáivu','Vuolab'],
  female:['Elle','Máret','Biret','Inga','Rávdná','Ánne','Elle-Risten','Gáren','Gunvor','Iŋgá','Kirste','Lemet','Liisá','Máhtte','Marjá','Risten','Sárá','Sire','Sunna','Áile','Ánne-Máret','Bávlos','Čáhces','Elle-Máret','Guri','Kátjá','Máddji','Nasti','Risten-Anna','Sáve','Ulla','Vuokko'] },
coptic: { name:'Coptic', tradition:'african', dyn:'of_place',
  appearance:{ tone:2.4, fair:.02, red:.02 },
  male:['Shenoute','Beshoy','Mina','Kyrillos','Athanasius','Benjamin','Markos','Michael','Gabriel','Abraham','Isaac','Jacob','Joseph','Moses','Samuel','Theodore','Theophilus','Anba','Apollo','Basil','Chael','Dioscorus','Epiphanius','George','John','Macarius','Matthew','Mercurius','Pachomius','Paul','Peter','Simeon'],
  female:['Damiana','Mariam','Sarah','Rebecca','Rachel','Hannah','Theodora','Sophia','Helena','Anna','Anastasia','Barbara','Catherine','Christina','Deborah','Elizabeth','Euphemia','Irene','Joanna','Judith','Leah','Magdalena','Marina','Martha','Mary','Pelagia','Salome','Susanna','Tamar','Thekla','Verena','Zipporah'] },
nubian: { name:'Nubian', tradition:'african', dyn:'of_place',
  appearance:{ tone:3.7, fair:.01, red:.02 },
  male:['Zacharias','Georgios','Kyriakos','Merkurios','Solomon','Basil','Rafael','Stephanos','Ioannes','Abraam','Chael','David','Elias','Ezekiel','Giyorgis','Ioustinos','Kaleb','Kosmas','Makarios','Markos','Menas','Mouses','Petros','Qalidurut','Simeon','Theophilos','Tokil','Aaron','Abratoye','Armenna','Doud','Epimachos','Iesou','Israel','Kollouthos','Masal','Mashshouda','Moukatra','Newaya','Onnoshkouda','Ordu','Ouasta','Ouesen','Paulos','Tamal','Tanta','Togoti','Ura','Yasan','Yosh'],
  female:['Martha','Maria','Theodora','Anna','Elisabet','Sara','Rebekka','Damiana','Eirene','Sophia','Anastasia','Eudokia','Helena','Joanna','Kandake','Mariakouda','Ngonnena','Pelagia','Ponngila','Susanna','Tapara','Thekla','Titta','Toungesi','Abrotona','Adaueta','Atirkouda','Dapausa','Dousa','Eiopa','Iesousigne','Kapia','Kojoka','Mikaela','Ngaddakouda','Ngollena','Pachnita','Sakina','Sauoka','Serena','Sia','Sitte','Souaein','Takomphit','Tasine','Tekram','Thatil','Tsia'] },
abyssinian: { name:'Abyssinian', tradition:'african', dyn:'of_place',
  appearance:{ tone:3.7, fair:.01, red:.02 },
  male:['Zacharias','Georgios','Kyriakos','Merkurios','Solomon','Basil','Rafael','Stephanos','Ioannes','Abraam','Chael','David','Elias','Ezekiel','Giyorgis','Ioustinos','Kaleb','Kosmas','Makarios','Markos','Menas','Mouses','Petros','Qalidurut','Simeon','Theophilos','Tokil','Aaron','Abratoye','Armenna','Doud','Epimachos','Iesou','Israel','Kollouthos','Masal','Mashshouda','Moukatra','Newaya','Onnoshkouda','Ordu','Ouasta','Ouesen','Paulos','Tamal','Tanta','Togoti','Ura','Yasan','Yosh'],
  female:['Martha','Maria','Theodora','Anna','Elisabet','Sara','Rebekka','Damiana','Eirene','Sophia','Anastasia','Eudokia','Helena','Joanna','Kandake','Mariakouda','Ngonnena','Pelagia','Ponngila','Susanna','Tapara','Thekla','Titta','Toungesi','Abrotona','Adaueta','Atirkouda','Dapausa','Dousa','Eiopa','Iesousigne','Kapia','Kojoka','Mikaela','Ngaddakouda','Ngollena','Pachnita','Sakina','Sauoka','Serena','Sia','Sitte','Souaein','Takomphit','Tasine','Tekram','Thatil','Tsia'] }
};

/* Doctrine catalogs are presentation and mechanics data together. The engine
   reads each option's value through its path, so mods can add choices without
   adding a matching UI branch. Reform costs are deliberately paid in the
   identity's social currency: piety for faith, prestige for culture. */
FBDATA.doctrineCatalogs = {
  faith:{
    observance:{ name:'Religious observance', path:'doctrines.observance', order:6,
      defaultValue:0, options:{
        private:{ name:'Private devotion', desc:'No additional seasonal piety.', value:0, cost:{ piety:150 } },
        communal:{ name:'Communal worship', desc:'+2 piety each season.', value:2, cost:{ piety:250 } }
      } },
    charity:{ name:'Religious charity', path:'doctrines.charity', order:7,
      defaultValue:0, options:{
        personal:{ name:'Personal alms', desc:'No automatic seasonal alms.', value:0, cost:{ piety:150 } },
        organized:{ name:'Organized alms', desc:'Spend 1 gold per season for +1 Popular support; skipped if unaffordable.', value:1, cost:{ piety:250 } }
      } },
    marriage_form:{ name:'Marriage form', path:'marriage.spouseLimit', order:1,
      options:{
        monogamy:{ name:'Monogamy', desc:'One spouse for men and women.',
          value:{ m:1, f:1 }, cost:{ piety:150 } },
        dual_polygyny:{ name:'Dual polygyny',
          desc:'Men may have up to two wives; women one husband.',
          value:{ m:2, f:1 }, cost:{ piety:175 } },
        polygyny:{ name:'Polygyny', desc:'Men may have up to four wives; women one husband.',
          value:{ m:4, f:1 }, cost:{ piety:225 } },
        limited_polygyny:{ name:'Limited polygyny',
          desc:'Men may have up to three wives; women one husband.',
          value:{ m:3, f:1 }, cost:{ piety:200 } },
        plural:{ name:'Plural marriage', desc:'Men and women may each have up to three spouses.',
          value:{ m:3, f:3 }, cost:{ piety:300 } }
      } },
    marriage_faith:{ name:'Marriage with other faiths',
      path:'marriage.acceptedRelations', order:2,
      options:{
        exact:{ name:'Exact faith only', desc:'Marriage is limited to the same faith.',
          value:['same'], cost:{ piety:125 } },
        communion:{ name:'Within the communion',
          desc:'Marriage is accepted with the same faith and in-fold branches.',
          value:['same','in_fold'], cost:{ piety:150 } },
        broad:{ name:'Across related branches',
          desc:'Marriage is accepted with same, in-fold, and schismatic branches.',
          value:['same','in_fold','schismatic'], cost:{ piety:225 } },
        universal:{ name:'Universal marriage',
          desc:'Faith does not bar marriage on religious grounds.',
          value:['same','in_fold','schismatic','foreign','hostile'],
          cost:{ piety:350 } }
      } },
    divorce:{ name:'Divorce', path:'marriage.divorce', order:3,
      options:{
        annulment:{ name:'Annulment by petition',
          desc:'A costly petition may dissolve the union after a year.',
          value:{ kind:'annulment', direct:false, gold:15, piety:20,
            failurePiety:25, cooldownDays:360 }, cost:{ piety:150 } },
        talaq:{ name:'Direct repudiation',
          desc:'The union may be ended directly by returning the dowry.',
          value:{ kind:'talaq', direct:true, gold:'dowry', piety:0,
            prestige:0, cooldownDays:0 }, cost:{ piety:200 } },
        get:{ name:'Mutual writ of divorce',
          desc:'The union may be ended by a formal writ and returned dowry.',
          value:{ kind:'get', direct:true, gold:'dowry', piety:0,
            prestige:0, cooldownDays:0 }, cost:{ piety:200 } },
        sunder:{ name:'Sunder the union',
          desc:'The union may be ended directly at a small prestige cost.',
          value:{ kind:'sunder', direct:true, gold:0, piety:0,
            prestige:5, cooldownDays:0 }, cost:{ piety:225 } },
        sacred_sunder:{ name:'Sunder by sacred law',
          desc:'The union may be ended at piety and prestige cost after a year.',
          value:{ kind:'sunder', direct:true, gold:0, piety:15,
            prestige:5, cooldownDays:360 }, cost:{ piety:250 } }
      } },
    close_kin:{ name:'Close-kin marriage', path:'marriage.kinship.siblingRite',
      order:4, options:{
        forbidden:{ name:'Forbidden',
          desc:'Sibling unions remain illicit and socially dangerous.',
          value:null, cost:{ piety:100 } },
        sanctioned:{ name:'Religiously sanctioned',
          desc:'A shared faith may recognize sibling unions without scandal.',
          value:'sanctioned', cost:{ piety:400 } },
        xwedodah:{ name:'Xwedodah',
          desc:'Close-kin union is honored as a sacred dynastic rite.',
          value:'xwedodah', cost:{ piety:450 } }
      } },
    clergy_marriage:{ name:'Clergy marriage', path:'clergyMarriage', order:5,
      options:{
        celibate:{ name:'Forbidden', desc:'Clergy and monastics may not marry.',
          value:false, cost:{ piety:150 } },
        permitted:{ name:'Permitted', desc:'Clergy and monastics may marry.',
          value:true, cost:{ piety:175 } }
      } }
  },
  culture:{
    marriage_lineage:{ name:'Marriage lineage', path:'doctrines.matrilinealMarriage', order:9,
      defaultValue:false, options:{
        paternal:{ name:'Paternal only', desc:'New marriages give children their father’s house.', value:false, cost:{ prestige:175 } },
        maternal:{ name:'Maternal permitted', desc:'Partners who both permit maternal marriage may agree that children join their mother’s house.', value:true, cost:{ prestige:300 } }
      } },
    craftsmanship:{ name:'Craft mentorship', path:'doctrines.craftsmanship', order:7,
      defaultValue:0, options:{
        customary:{ name:'Customary instruction', desc:'Ordinary household wages.', value:0, cost:{ prestige:150 } },
        mentorship:{ name:'Shared craft knowledge', desc:'+10% wages for adult household workers of this culture. Excludes enterprise income.', value:0.1, cost:{ prestige:300 } }
      } },
    mutual_care:{ name:'Mutual care', path:'doctrines.mutualCare', order:8,
      defaultValue:0, options:{
        family:{ name:'Family care', desc:'Ordinary household medical protection.', value:0, cost:{ prestige:150 } },
        communal:{ name:'Communal nursing', desc:'An adult follower at home reduces annual household death risk by 0.1 percentage points. Does not stack.', value:0.001, cost:{ prestige:300 } }
      } },
    regional_tradition:{ name:'Regional tradition', path:'tradition', order:1,
      shownAboveDoctrine:true,
      optionsFrom:'cultureTraditions', cost:{ prestige:300 } },
    dynasty_style:{ name:'Dynasty naming', path:'dyn', order:2,
      shownAboveDoctrine:true,
      options:{
        of_place:{ name:'Toponymic', desc:'Houses are named for a place.',
          value:'of_place', cost:{ prestige:100 } },
        patronym:{ name:'Norse patronymic', desc:'Names use -sson and -datter.',
          value:'patronym', cost:{ prestige:125 } },
        mac:{ name:'Clan prefix', desc:'Houses use the mac clan prefix.',
          value:'mac', cost:{ prestige:125 } },
        ibn:{ name:'Lineage prefix', desc:'Houses use Banu and Ibn forms.',
          value:'ibn', cost:{ prestige:125 } },
        ov:{ name:'Patronymic suffix', desc:'Houses use the -ovich suffix.',
          value:'ov', cost:{ prestige:125 } },
        ap:{ name:'Patronymic prefix', desc:'Houses use the ap prefix.',
          value:'ap', cost:{ prestige:125 } },
        plain:{ name:'Family surname', desc:'Houses use inherited family surnames.',
          value:'plain', cost:{ prestige:100 } }
      } },
    raiding:{ name:'Raiding tradition', path:'doctrines.raiding', order:3,
      options:{
        forbidden:{ name:'No raiding tradition',
          desc:'Rulers cannot organize ordinary cultural raids.',
          value:false, cost:{ prestige:175 } },
        practiced:{ name:'Raiding practiced',
          desc:'Allows raids. For new branches, the host scales with adoption in your recruiting lands.',
          value:true, cost:{ prestige:300 } }
      } },
    seafaring:{ name:'Seafaring tradition', path:'doctrines.seafaring', order:4,
      options:{
        local:{ name:'Local seafaring',
          desc:'Raiders use ordinary coastal and overland reach.',
          value:false, cost:{ prestige:175 } },
        oceanic:{ name:'Long-range seafaring',
          desc:'Long-range coastal raids without Longships. A new branch needs followers at the departure point.',
          value:true, cost:{ prestige:350 } }
      } },
    military:{ name:'Military tradition', path:'doctrines.military', order:5,
      options:{
        levy:{ name:'General levy', desc:'No culture-specific professional unit.',
          value:'levy', cost:{ prestige:150 } },
        horsearcher:{ name:'Horse archers', desc:'Allows horse-archer companies. For new branches, strength scales with adoption in recruiting lands; hiring costs gold.',
          value:'horsearcher', cost:{ prestige:350 } },
        huscarl:{ name:'Huscarls', desc:'Allows huscarl companies. For new branches, strength scales with adoption in recruiting lands; hiring costs gold.',
          value:'huscarl', cost:{ prestige:350 } },
        camel:{ name:'Camel riders', desc:'Allows camel-rider companies. For new branches, strength scales with adoption in recruiting lands; hiring costs gold.',
          value:'camel', cost:{ prestige:350 } },
        cataphract:{ name:'Cataphracts', desc:'Allows cataphracts with Cataphract Barding. For new branches, strength scales with local adoption; hiring costs gold.',
          value:'cataphract', cost:{ prestige:400 } }
      } },
    learning:{ name:'Learning tradition', path:'doctrines.learning', order:6,
      optionsFrom:'techTraditions', cost:{ prestige:300 } }
  }
};

/* Baseline cultural doctrine belongs in data rather than culture-id branches
   in the engine. Missing entries use the conservative default. */
FBDATA.cultureDoctrineDefaults = {
  default:{ raiding:false, seafaring:false, military:'levy', matrilinealMarriage:false },
  frankish:{ learning:'latin', craftsmanship:0.1 }, german:{ learning:'latin' },
  norman:{ learning:'latin' }, ashkenazi:{ learning:'latin' },
  english:{ learning:'latin', military:'huscarl' },
  norse:{ learning:'nordic', raiding:true, seafaring:true, military:'huscarl' },
  gaelic:{ learning:'latin', raiding:true, mutualCare:0.001 },
  brezhon:{ learning:'latin', raiding:true },
  iberian:{ learning:'latin' }, basque:{ learning:'latin' },
  occitan:{ learning:'latin' }, andalusi:{ learning:'islamic', raiding:true },
  italian:{ learning:'latin', craftsmanship:0.1 }, lombard:{ learning:'latin' },
  greek:{ learning:'byzantine', military:'cataphract' },
  slavic:{ learning:'slavic' }, rus:{ learning:'slavic' },
  magyar:{ learning:'steppe', raiding:true, military:'horsearcher' },
  turkic:{ learning:'steppe', raiding:true, military:'horsearcher' },
  khazar:{ learning:'steppe', raiding:true, military:'horsearcher' },
  arabic:{ learning:'islamic', raiding:true, military:'camel' },
  syriac:{ learning:'byzantine' },
  berber:{ learning:'islamic', raiding:true, military:'camel' },
  persian:{ learning:'persianate' },
  armenian:{ learning:'caucasian', military:'cataphract' },
  georgian:{ learning:'caucasian' }, baltic:{ learning:'baltic_finnic', raiding:true },
  finnic:{ learning:'baltic_finnic' }, sami:{ learning:'baltic_finnic' },
  coptic:{ learning:'northeast_african' }, nubian:{ learning:'northeast_african', matrilinealMarriage:true },
  abyssinian:{ learning:'northeast_african' }
};

/* Settlement name parts per culture — combined pre+suf deterministically by
   FB.settlementsOf (no RNG draw, so saves stay stable). A culture without its
   own set uses its nearest ancestor's. A set's optional 'eras' gives other
   parts to the dates that start in that era, for a culture whose place names
   changed (medieval French 'frankish' against its late antique Germanic
   form). 'default' covers the rest with plain descriptions that suit any
   region, so it must not imitate one language's place names. Every culture
   settled in a bundled date needs a set of its own or an ancestor's, and a
   late antique one must not inherit a later people's
   (tests/e2e/specs/settlement-name-sets.spec.js). */
FBDATA.settlementNames = {
  default:  { pre:['Upper ','Lower ','Old ','New ','North ','South ','East ','West ','Long ','Broad ','High ','Far ','Near ','Great ','Little ','White '], suf:['Ford','Spring','Meadow','Landing','Pasture','Crossing','Well','Ridge','Bend','Field','Orchard','Hollow','Stone','Bank','Grove','Hearth'] },
  /* Late antique sets. The Latin ones join a Roman family name to an estate
     ending (Corneliana, Aureliacum) or a Celtic element (Iuliobriga); they are
     plausible forms, not attested places. The Germanic, Slavic and Horn of
     Africa ones join ordinary elements from the oldest recorded or
     reconstructed forms of a related language, and are equally illustrative. */
  roman:    { pre:['Aureli','Corneli','Valeri','Iuli','Flavi','Claudi','Octavi','Antoni','Pomponi','Semproni','Servili','Caecili','Aemili','Fabi','Licini','Marci','Calpurni','Domiti','Cassi','Iuni','Luci','Publili','Quincti','Sergi','Terenti','Tulli','Vibi','Petroni','Papiri','Ovidi','Manli','Livi','Hostili','Gelli','Fulvi','Decimi','Curti','Cluenti','Calvisi','Avidi','Anici','Albini','Acili','Vetti'], suf:['anum','ana','anis','anae'] },
  gallo_roman: { pre:['Novi','Iuli','Claudi','Aureli','Flori','Corneli','Victori','Pauli','Luci','Albini','Cassi','Domiti','Gemini','Antoni','Magni','Sabini','Marci','Carisi','Silvi','Ruffi','Latini','Priscini','Severi','Campani'], suf:['acum','omagus','oialum','odurum','obriga','oritum','odunum'] },
  hispano_roman: { pre:['Iuli','Flavi','Aureli','Corneli','Valeri','Semproni','Caesari','Claudi','Octavi','Pompei','Lucreti','Fabi','Licini','Marci','Postumi','Servili','Quinti','Terenti','Aemili','Cecili','Baebi','Sertori','Antoni','Publici'], suf:['ana','obriga','anum','anis','anae'] },
  gothic:   { pre:['Theuda','Amala','Gunthi','Wulfi','Airmana','Frithu','Hildi','Balthi','Sigi','Guda','Waldi','Harja','Marha','Athala','Thiudi','Raihta'], suf:['haims','burgs','thaurp','weihs','gards','staths','marka','akrs'] },
  saxon_476: { pre:['Alda','Niu','Sten','Widu','Heri','Thiad','Liud','Folk','Angri','Osna','Hasu','Swarta','Wulf','Ebur','Harth','Linda'], suf:['hem','thorp','wik','burg','stedi','feld','lo','beki','furd','mari','husun','run'] },
  frisian_476: { pre:['Alda','Nia','Dokka','Liuda','Hol','Aster','Wester','Hunse','Franne','Wera','Midde','Suther','Uter','Folk','Egga','Hariga'], suf:['werth','wirum','hem','wald','warth','gast','terp','burch','mari','ga'] },
  alamannic: { pre:['Sigi','Heri','Ebur','Wolf','Gundi','Adal','Alt','Stein','Buoch','Hasal','Linta','Rota','Muni','Tuto','Wizi','Rihho'], suf:['heim','aha','bah','feld','statt','burg','lar','brunno','wang','hofun','husun','berg'] },
  vistula_476: { pre:['Bela','Dobra','Suha','Stara','Nova','Velka','Mala','Kamena','Olsha','Breza','Duba','Lipa'], suf:['reka','gora','lonka','bor','brod','pole','struga','luka','polana','voda','dolina','breg'] },
  dnieper_476: { pre:['Bela','Dobra','Suha','Stara','Nova','Velika','Mala','Kamena','Sosna','Bereza','Vilha','Cherna'], suf:['reka','gora','luka','bor','brod','pole','yar','balka','polyana','voda','dolina','bereg'] },
  horn_coastal_476: { pre:['Bur ','El ','Dur ','Ras ','War ','Gar ','God ','Las '], suf:['Ad','Madow','Dher','Weyn','Yar','Guban','Biyo','Dhanan','Gel','Ges'] },
  oghuric_476: { pre:['Kara','Ak','Sary','Kok','Kum','Boz','Uzun','Altyn','Bel','Tuz','Ulu','Kyzyl'], suf:['su','tau','kol','bulak','tepe','yurt','ordu','say'] },
  central_steppe_476: { pre:['Kara','Ak','Sary','Kok','Kum','Boz','Uzun','Altyn','Tas','Tuz','Ulu','Jety'], suf:['su','tau','kol','bulak','tobe','yurt','ordu','say'] },
  indus_476: { pre:['Deva','Naga','Brahma','Sindhu','Vira','Dharma','Rudra','Surya','Mitra','Nanda','Hamsa','Padma','Jaya','Loha','Simha','Gandha'], suf:['pura','grama','nagara','kota','sthala','vana','tirtha','palli'] },
  sahelian_476: { pre:['Dama','Sira','Tama','Kala','Nio','Sama','Fara','Bana','Wara','Dia','Gana','Kara','Soro','Mara','Dala','Kumbi'], suf:['dugu','koro','ba','bugu','kunda','ni','so','la'] },
  abyssinian: { pre:['Addi ','May ','Enda ','Amba ','Debre ','Beta '], suf:['Qirqos','Samuel','Tsion','Haro','Seglamen','Qeyih','Berhan','Dima','Hawzen','Tekle','Abuna'] },
  frankish: { pre:['Mont','Beau','Char','Fontaine','Clair','Vaux','Roche','Bel','Sauv','Ville','Auber','Cour','Neuf','Long','Champ','Fres'], suf:['court','mont','ville','bourg','neuf','ay','oy','illac','son','ruel','liers','mer','gny','lay'],
    eras:{ late_antique:{ pre:['Childe','Theude','Chlodo','Mero','Grimo','Bert','Hari','Walho','Sali','Alt','Stein','Hasel','Broka','Linde','Rado','Wado'], suf:['heim','lar','sala','bach','burg','hova','lo','thorp','feld','berg','mala','wilre'] } } },
  german:   { pre:['Alten','Rothen','Grun','Stein','Wald','Eber','Neu','Hoch','Kirch','Berg','Schwarz','Linden'], suf:['heim','dorf','burg','bach','feld','hausen','stadt','berg','bruck','hafen','ingen','wald'] },
  norman:   { pre:['Mont','Beau','Font','Clair','Val','Saint','Roche','Belle','Longue','Neuf','Grand','Bois'], suf:['ville','bourg','court','mesnil','mont','tot','bec','fleur','mare','hou','vast','ry'] },
  english:  { pre:['Ash','Stan','Wul','Har','Ox','Berk','El','Grim','Hean','Pad','Read','Wok'], suf:['ton','ham','ford','wick','bury','leigh','field','stead','minster','combe','worth','cester'] },
  norse:    { pre:['Hauk','Bjorn','Eyr','Sol','Ulf','Hval','Sig','Grim','Thor','Kald','Sand','Vad'], suf:['vik','stad','nes','by','fjord','heim','sey','holt','voll','dal','skog','strand'] },
  gaelic:   { pre:['Bally','Dun','Kil','Ros','Ard','Lis','Inis','Ach','Clon','Carrick','Glen','Magh'], suf:['more','glen','dara','kenny','carrig','shane','beg','dearg','ree','nal','ty','van'],
    eras:{ late_antique:{ pre:['Dun ','Rath ','Ard ','Druim ','Mag ','Cluain ','Inis ','Loch ','Ros ','Ail ','Ath ','Les '], suf:['Mor','Bec','Derg','Finn','Dub','Cruachan','Muicce','Con','Eo','Daro','Laigen','Echach'] } } },
  brezhon:  { pre:['Plou','Lan','Ker','Tre','Gwen','Pen','Roz','Loc','Bre','Mol','Penn','Ti'], suf:['gastel','meur','avel','dour','hir','goat','mab','nec','vihan','bras','guen','rys'],
    eras:{ late_antique:{ pre:['Cair ','Din ','Lann ','Penn ','Treb ','Aber ','Ros ','Rit ','Nant ','Mais ','Bre ','Lis '], suf:['Maur','Bihan','Guinn','Dubr','Coit','Hir','Cerdic','Main','Deru','Cadoc','Elin','Hen'] } } },
  iberian:  { pre:['Villa','Monte','Castro','Fuen','Sala','Torre','Vega','Val','Rio','Puente','Casa','Aldea'], suf:['nueva','mayor','frida','tes','manca','molinos','verde','real','vieja','clara','secas','luenga'] },
  basque:   { pre:['Etxa','Ur','Gorri','Mendi','Iri','Otsa','Zubi','Aitz','Larra','Bide','Eliz','Itsas'], suf:['barri','guren','eta','ondo','mendi','alde','bide','arte','aga','gorri','buru','pe'] },
  occitan:  { pre:['Mont','Castèl','Vila','Clar','Bèl','Val','Puèg','Sant','Ròc','Font','Aiga','Prat'], suf:['ac','an','enc','òlas','ièra','at','ona','et','òu','ier','argues','ans'] },
  andalusi: { pre:['Alcal','Medin','Benal','Alqas','Zahar','Almun','Qalat','Bir','Dar','Hisn'], suf:['ara','ejo','uz','ia','ena','ar','ola','aira','ute','hen'] },
  italian:  { pre:['Monte','Castel','Rocca','Borgo','Pieve','Torre','San','Casal','Villa','Ponte','Colle','Val'], suf:['bello','franco','vecchio','alto','fiore','sole','nuovo','grande','santo','longo','bosco','freddo'] },
  lombard:  { pre:['Monte','Castel','Rocca','Borgo','Pieve','Torre','San','Casal','Villa','Ponte','Colle','Val'], suf:['bello','franco','vecchio','alto','fiore','sole','nuovo','grande','santo','longo','bosco','freddo'] },
  greek:    { pre:['Neo','Palaio','Mono','Kalli','Petro','Stavro','Ano','Kato','Megalo','Xero'], suf:['polis','chora','kastro','vouni','pigi','limani','kambi','milo','pyrgo','spili'] },
  slavic:   { pre:['Novo','Staro','Bel','Cherni','Vysh','Dobro','Kamen','Zele','Bor','Svet','Mal','Veli'], suf:['grad','ovo','itsa','pole','gora','slav','nica','sk','vtsi','brod','dol','lice'] },
  rus:      { pre:['Novo','Staro','Belo','Cherno','Vysh','Dobro','Kamen','Zhele','Bor','Sviato','Malo','Veliko'], suf:['gorod','ovo','ichi','polye','gora','slavl','itsa','sk','vichi','brod','dol','ino'] },
  magyar:   { pre:['Nagy','Kis','Feher','Uj','Sar','Ko','Also','Felso','Szent','Piros','Hosszu','O'], suf:['falu','var','halom','hely','kert','fok','lak','domb','mezo','ret','csarda','hida'] },
  turkic:   { pre:['Kara','Ak','Sary','Tas','Kum','Bel','Boz','Kizil','Yeni','Eski','Ulu','Orta'], suf:['kent','bulak','tau','su','ordu','koy','tepe','kol','bazar','hisar','eli','oba'] },
  khazar:   { pre:['Kara','Ak','Sary','Tas','Atil','Bel','Boz','Kizil','Sarkel','Sam','Ulu','Orta'], suf:['kent','bulak','tau','su','ordu','koy','tepe','kol','bazar','hisar','el','oba'] },
  arabic:   { pre:['Qaryat ','Dayr ','Tell ','Ras ','Ain ','Bab ','Qalat ','Bir ','Dar ','Khan '], suf:['al-Nur','Hamra','Salam','Zaytun','Fajr','Karim','al-Bahr','Saffra','Ward','Saghir'] },
  syriac:   { pre:['Beth ','Dayr ','Tell ','Ain ','Qaryat ','Kafr ','Bar ','Mar ','Rish ','Tur '], suf:['Nahrin','Mardin','Shlama','Nisibin','Qardu','Abgar','Suryaya','Gawra','Zabda','Harran'] },
  berber:   { pre:['Tin','Agh','Taz','Sij','Ait ','Tam','Igh','Taf','Awr','Tisl'], suf:['mal','mat','ghir','ilma','oura','anet','nout','eft','walt','zit'] },
  persian:  { pre:['Now','Shahr','Deh','Gol','Mehr','Firuz','Ab','Qasr','Rostam','Gur'], suf:['abad','estan','rud','kuh','sar','gan','qand','var','maz','posht'] },
  armenian: { pre:['Arta','Vagharsh','Ashti','Noro','Garni','Oshak','Ara','Sis','Vana','Kars'], suf:['shat','apat','avan','aberd','adzor','akan','ert','kert','sar','van'] },
  georgian: { pre:['Akhal','Didi','Zeda','Vard','Bolni','Kvem','Sach','Ambrol','Tsager','On'], suf:['tsikhe','ubani','eti','isi','vari','naki','khevi','gora','didi','zkaro'] },
  baltic:   { pre:['Auk','Vil','Kern','Med','Siau','Pal','Nau','Sen','Roki','Skuod'], suf:['ava','uva','galis','onys','ute','ininkai','pole','rags','ninkai','laukis'] },
  finnic:   { pre:['Uusi','Vanha','Suur','Pieni','Kivi','Järvi','Koski','Metsä','Lahti','Saari'], suf:['la','lä','niemi','järvi','koski','mäki','joki','ranta','salo','vaara'] },
  sami:     { pre:['Áv','Báh','Čear','Guov','Joh','Leav','Luos','Máze','Ráis','Suol'], suf:['ži','čielgi','jávri','johka','oaivi','várri','vuotna','njárga','gáisá','vaggi'] },
  coptic:   { pre:['Dayr ','Kom ','Tell ','Minya ','Beni ','Ain ','Qasr ','Shubra ','Wadi ','Kafr '], suf:['Mina','Shenoute','Mariam','Pakhom','Makarios','Girgis','Bishoy','Damiana','Markos','Theodoros'] },
  nubian:   { pre:['Fara','Dong','Soba','Napa','Kerm','Atba','Mer','Abu','Wadi','Kass'], suf:['ola','ata','osha','ara','uba','eya','uri','gash','dab','rat'] }
};

FBDATA.faithDefaults = {
  religion:'catholic', titleGroup:'christian', legacyGroups:['christian','muslim','pagan','jewish'],
  legalTradition:'latin', claimRecovery:'claim',
  offices:{ papal_election:'catholic', caliphal_claim:'sunni' },
  musicFallback:'christian',
  marriageByGroup:{ muslim:'talaq', pagan:'sunder', jewish:'get' }
};

FBDATA.religions = {
  christian: { availability:{}, name:'Christianity', assignable:false, icon:'✝',
    properties:{
      legalTradition:'latin', holyWarTradition:'crusade',
      music:{ lineage:['christian'], fallback:'christian' },
      intro:{ female:true },
      conversionCategory:{ name:'Christian Traditions', icon:'✝', order:1 },
      doctrines:{ observance:2 },
      marriage:{
        spouseLimit:{ m:1, f:1 },
        divorce:{ kind:'annulment', direct:false, gold:15, piety:20,
          failurePiety:25, cooldownDays:360 },
        acceptedRelations:['same','in_fold'],
        kinship:{ siblingRite:null }
      },
      words:{ deity:'God', cleric:'priest', temple:'church', landed:'Lord',
        partnership:'Commenda partnership' },
      roles:{ monasticM:'Monk', monasticF:'Nun', priestM:'Priest', priestF:'Priest',
        abbotM:'Abbot', abbotF:'Abbess' },
      clergyMarriage:false,
      attire:{ tonsure:true, pendant:'cross', clergyPendant:true }
    } },
  berber_traditional: { availability:{}, name:'Amazigh traditional belief', group:'pagan',
    relationToParent:'in_fold', icon:'☀',
    /* Neutral simulation rules, not a shared regional priesthood or law.
       Local specialist admission and household discipline remain unassigned. */
    properties:{ legalTradition:'customary', head:null, holyWarTradition:null,
      raidingTradition:false, clergyMarriage:true, religiousPaths:null,
      marriage:{ spouseLimit:{m:1,f:1},
        divorce:{kind:'sunder',direct:true,gold:0,piety:0,prestige:5,cooldownDays:0},
        acceptedRelations:['same','in_fold'],kinship:{siblingRite:null} },
      words:{deity:'the sacred powers',cleric:'Ritual keeper',temple:'shrine',
        landed:'Ruler',partnership:'Trade partnership'},
      roles:{monasticM:'Devotee',monasticF:'Devotee',
        priestM:'Ritual keeper',priestF:'Ritual keeper'} } },
  germanic_pagan: { availability:{}, name:'Germanic traditional belief', group:'pagan', relationToParent:'in_fold', icon:'☀',
    /* Household defaults are simulation choices, not a common regional law
       or qualification for an office. Local specialist rules remain undeclared. */
    properties:{ head:null, legalTradition:'customary', holyWarTradition:null,
      raidingTradition:false, clergyMarriage:true, religiousPaths:null,
      marriage:{ spouseLimit:{ m:1, f:1 } },
      words:{ deity:'the sacred powers', cleric:'ritual participant',
        temple:'ritual place', landed:'Lord', partnership:'Trade partnership' },
      roles:{ monasticM:'Religious student', monasticF:'Religious student',
        priestM:'Ritual participant', priestF:'Ritual participant' } } },
  /* Early profiles retain their local office adapters and explicit legacy
     household defaults without inheriting medieval crusade vocabulary. */
  nicene: { availability:{}, name:'Nicene Christianity', group:'christian', relationToParent:'in_fold', icon:'✝',
    properties:{ holyWarTradition:null, clergyMarriage:false,
      head:{ system:'episcopal_sees', officeId:'rome_bishop', title:'Bishop of Rome', holderKind:'character', holderSex:'m', holderRole:'priest', minAge:18, succession:'appointment' }, religiousPaths:{ lay:'late_antique_lay',
      professions:{ monk:'late_antique_monastic', priest:'late_antique_clerical' } } } },
  homoian: { availability:{}, name:'Homoian Christianity', group:'christian', relationToParent:'schismatic', icon:'☧',
    properties:{ holyWarTradition:null, clergyMarriage:false,
      head:{ system:'episcopal_sees', officeId:'ravenna_homoian_bishop', title:'Homoian Bishop', holderKind:'character', holderSex:'m', holderRole:'priest', minAge:18, succession:'appointment' }, religiousPaths:{ lay:'late_antique_lay',
      professions:{ monk:'late_antique_monastic', priest:'late_antique_clerical' } } } },
  chalcedonian: { availability:{}, name:'Chalcedonian Christianity', group:'christian', relationToParent:'in_fold', icon:'☦',
    properties:{ holyWarTradition:null, clergyMarriage:false,
      head:{ system:'episcopal_sees', officeId:'constantinople_patriarch', title:'Patriarch of Constantinople', holderKind:'character', holderSex:'m', holderRole:'priest', minAge:18, succession:'appointment' }, religiousPaths:{ lay:'late_antique_lay',
      professions:{ monk:'late_antique_monastic', priest:'late_antique_clerical' } } } },
  miaphysite: { availability:{}, name:'Miaphysite Christianity', group:'christian', relationToParent:'schismatic', icon:'☧',
    properties:{ holyWarTradition:null, clergyMarriage:false,
      head:{ system:'episcopal_sees', officeId:'alexandria_patriarch', title:'Patriarch of Alexandria', holderKind:'character', holderSex:'m', holderRole:'priest', minAge:18, succession:'appointment' }, religiousPaths:{ lay:'late_antique_lay',
      professions:{ monk:'late_antique_monastic', priest:'late_antique_clerical' } } } },
  catholic: { availability:{}, name:'Latin Christianity', group:'christian',
    relationToParent:'schismatic', icon:'✝',
    properties:{
      systems:{ papacy:true, excommunication:true },
      religiousPaths:{
        lay:'catholic_lay',
        professions:{ monk:'catholic_monastic', priest:'catholic_clerical' }
      },
      roles:{ bishop:'Bishop', cardinal:'Cardinal' },
      head:{
        officeId:'catholic', realm:'papacy', title:'Pope', holderSex:'m',
        holderKind:'realm', succession:'papal_election',
        absolution:{ gold:'religiousHeadAbsolutionGold', piety:'religiousHeadAbsolutionPiety',
          opinion:'religiousHeadAbsolutionOpinion' },
        recovery:'grant_seat', seat:'roma', restoredRank:3,
        sameFaithWar:'sacrilege',
        greatHolyWar:{
          name:'Crusade',
          minDate:{ year:1095, season:3, day:1 },
          firstTarget:'syria', firstByYear:1100,
          yearlyChance:0.25, crisisChance:0.75,
          crisisKingdoms:['armenia','anatolia'],
          crisisGroup:'muslim', crisisShare:0.25,
          sacredTargets:[
            { kingdom:'syria', counties:['jerusalem'] }
          ]
        }
      }
    } },
  orthodox: { availability:{}, name:'Greek Christianity', group:'christian',
    relationToParent:'schismatic', icon:'☦' },
  eastern: { availability:{}, name:'Eastern Christianity', group:'christian',
    relationToParent:'schismatic', icon:'☧' },
  east_syriac: { availability:{}, name:'East Syriac Christianity', group:'christian',
    relationToParent:'schismatic', icon:'✝',
    properties:{ head:null, legalTradition:'sasanian_custom_476', clergyMarriage:true,
      holyWarTradition:null,
      religiousPaths:{ lay:'late_antique_lay',
        professions:{ monk:'late_antique_monastic', priest:'late_antique_clerical' } } } },
  mesopotamian_traditional: { name:'Harranian local worship', group:'pagan',
    availability:{yearMin:476,yearMax:493,bookmarkIds:['476','493']},
    relationToParent:'in_fold', icon:'☾',
    /* Carrhae's lunar worship is locally evidenced. These operational
       household defaults do not reconstruct its unverified priestly law. */
    properties:{ head:null, legalTradition:'customary', holyWarTradition:null,
      raidingTradition:false, clergyMarriage:true, religiousPaths:null,
      /* Carrhae sits in the Syriac and Arabic world, so its courts take the
         nearer Muslim collection rather than the pagan ancestry's. */
      music:{ lineage:['muslim'], fallback:'muslim' },
      marriage:{ spouseLimit:{m:1,f:1}, kinship:{siblingRite:null},
        acceptedRelations:['same','in_fold'],
        divorce:{kind:'sunder',direct:true,gold:0,piety:0,prestige:5,cooldownDays:0} },
      words:{ deity:'the moon deity', cleric:'ritual keeper', temple:'shrine', landed:'Lord',
        partnership:'Trade partnership' },
      roles:{monasticM:'Devotee',monasticF:'Devotee',priestM:'Ritual keeper',priestF:'Ritual keeper'} } },
  muslim: { name:'Islam', assignable:false, icon:'☪', availability:{yearMin:622},
    properties:{
      legalTradition:'muslim', tournamentTradition:'furusiyya', holyWarTradition:'jihad',
      feastDescription:'Meat, sherbet, and politics.',
      music:{ lineage:['muslim'], fallback:'muslim' },
      intro:{ path:'intro_muslim' },
      conversionCategory:{ name:'Islamic Traditions', icon:'☪', order:2 },
      doctrines:{ charity:1 },
      abstentions:['alcohol','gambling','pork'],
      marriage:{
        spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0,
          prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'],
        kinship:{ siblingRite:null }
      },
      words:{ deity:'Allah', cleric:'imam', temple:'mosque', landed:'Emir',
        partnership:'Qirad partnership' },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{
        lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' }
      },
      clergyMarriage:true,
      attire:{ covers:{ m:'turban', f:'veil' }, garments:{ tunic:'robe' },
        beard:{ min:.45, cuts:['full','square','spade','forked'] } }
    } },
  sunni: { name:'Islam (Sunni)', group:'muslim', availability:{yearMin:622},
    relationToParent:'schismatic', icon:'☪',
    properties:{
      head:{
        officeId:'sunni', realm:'abbasid', title:'Caliph', holderSex:'m', recovery:'claim',
        holderKind:'realm', succession:'caliphal_claim',
        claim:{ prestige:'religiousHeadClaimPrestige', piety:'religiousHeadClaimPiety',
          minRealm:'religiousHeadClaimMinRealm', warPrestige:'religiousHeadClaimWarPrestige' },
        claimCounties:[['baghdad'],['mecca','medina']], sameFaithWar:'ordinary',
        greatHolyWar:{
          name:'Jihad',
          minDate:{ year:1105, season:0, day:1 },
          yearlyChance:0.35, lossGuaranteeYears:10,
          sacredTargets:[
            { kingdom:'syria', counties:['jerusalem'] },
            { kingdom:'iraq', counties:['baghdad'] },
            { kingdom:'arabia', counties:['mecca','medina'] }
          ]
        }
      }
    } },
  ashari: { name:'Ash’ari School', adjective:'Ash’ari', group:'sunni', availability:{yearMin:900},
    relationToParent:'in_fold', icon:'☪' },
  maturidi: { name:'Maturidi School', adjective:'Maturidi', group:'sunni', availability:{yearMin:900},
    relationToParent:'in_fold', icon:'☪' },
  shia: { name:'Islam (Shia)', group:'muslim', availability:{yearMin:622},
    relationToParent:'schismatic', icon:'☪' },
  /* Bounded identities, not legal schools or universal imam recognition.
     Household prices, sex restrictions and path thresholds are explicit
     compatibility choices; dated jurisprudence remains a separate review.
     No new profile inherits a central holy-war call or an Abbasid office. */
  ibadi: { name:'Islam (Ibadi)', group:'muslim',
    availability:{yearMin:800, bookmarkIds:['800','867'], consumers:['ruler','character','institution']},
    relationToParent:'schismatic', icon:'☪',
    properties:{
      legalTradition:'muslim', holyWarTradition:null, head:null,
      doctrines:{ charity:1 }, clergyMarriage:true,
      marriage:{ spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0, prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'], kinship:{ siblingRite:null } },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{ lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' } }
    } },
  zaydi: { name:'Islam (Zaydi)', group:'shia',
    availability:{yearMin:867, bookmarkIds:['867','1066','1204'], consumers:['ruler','character','institution']},
    relationToParent:'schismatic', icon:'☪',
    properties:{
      legalTradition:'muslim', holyWarTradition:null, head:null,
      doctrines:{ charity:1 }, clergyMarriage:true,
      marriage:{ spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0, prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'], kinship:{ siblingRite:null } },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{ lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' } }
    } },
  imami_pre_occultation: { name:'Imami following (before occultation)', group:'shia',
    availability:{yearMin:800, yearMax:873, bookmarkIds:['800','867'], consumers:['character','institution']},
    relationToParent:'schismatic', icon:'☪',
    properties:{
      legalTradition:'muslim', holyWarTradition:null, head:null,
      doctrines:{ charity:1 }, clergyMarriage:true,
      marriage:{ spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0, prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'], kinship:{ siblingRite:null } },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{ lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' } }
    } },
  imami_twelver: { name:'Islam (Imami Twelver)', group:'imami_pre_occultation',
    availability:{yearMin:1066, bookmarkIds:['1066'], consumers:['character','institution']},
    relationToParent:'in_fold', icon:'☪',
    properties:{
      legalTradition:'muslim', holyWarTradition:null, head:null,
      doctrines:{ charity:1 }, clergyMarriage:true,
      marriage:{ spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0, prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'], kinship:{ siblingRite:null } },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{ lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' } }
    } },
  ismaili_fatimid: { name:'Islam (Fatimid Isma’ili)', group:'shia',
    availability:{yearMin:1066, yearMax:1094, bookmarkIds:['1066'], consumers:['ruler','character','institution']},
    relationToParent:'schismatic', icon:'☪',
    properties:{
      legalTradition:'muslim', holyWarTradition:null, head:null,
      doctrines:{ charity:1 }, clergyMarriage:true,
      marriage:{ spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0, prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'], kinship:{ siblingRite:null } },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{ lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' } }
    } },
  ismaili_nizari_1204: { name:'Islam (Nizari Isma’ili)', group:'ismaili_fatimid',
    availability:{yearMin:1204, bookmarkIds:['1204'], consumers:['character','institution']},
    relationToParent:'schismatic', icon:'☪',
    properties:{
      legalTradition:'muslim', holyWarTradition:null, head:null,
      doctrines:{ charity:1 }, clergyMarriage:true,
      marriage:{ spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0, prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'], kinship:{ siblingRite:null } },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{ lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' } }
    } },
  ismaili_tayyibi_1204: { name:'Islam (Tayyibi Isma’ili)', group:'ismaili_fatimid',
    availability:{yearMin:1204, bookmarkIds:['1204'], consumers:['character','institution']},
    relationToParent:'schismatic', icon:'☪',
    properties:{
      legalTradition:'muslim', holyWarTradition:null, head:null,
      doctrines:{ charity:1 }, clergyMarriage:true,
      marriage:{ spouseLimit:{ m:4, f:1 },
        divorce:{ kind:'talaq', direct:true, gold:'dowry', piety:0, prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'], kinship:{ siblingRite:null } },
      roles:{ monasticM:'Scholar', monasticF:'Scholar', priestM:'Imam', priestF:'Imam',
        qadi:'Qadi', grandQadi:'Grand Qadi' },
      religiousPaths:{ lay:'muslim_lay',
        professions:{ monk:'muslim_scholar', priest:'muslim_mosque' } }
    } },
  pagan: { availability:{}, name:'Paganism', assignable:false, icon:'☀',
    properties:{
      legalTradition:'customary', holyWarTradition:'sacred',
      music:{ lineage:['pagan'], fallback:'pagan' }, intro:{ path:'intro_other' },
      conversionCategory:{ name:'Pagan Traditions', icon:'☀', order:3 },
      marriage:{
        spouseLimit:{ m:3, f:1 },
        divorce:{ kind:'sunder', direct:true, gold:0, piety:0,
          prestige:5, cooldownDays:0 },
        acceptedRelations:['same','in_fold'],
        kinship:{ siblingRite:null }
      },
      words:{ deity:'the gods', cleric:'godi', temple:'shrine', landed:'Chief',
        partnership:'Commenda partnership' },
      roles:{ monasticM:'Monk', monasticF:'Nun', priestM:'Godi', priestF:'Godi' },
      clergyMarriage:false
    } },
  norse_pagan: { availability:{}, name:'Norse Paganism', group:'pagan',
    relationToParent:'schismatic', icon:'ᚠ' },
  slavic_pagan: { availability:{}, name:'Slavic Paganism', group:'pagan',
    relationToParent:'schismatic', icon:'☀' },
  baltic_pagan: { availability:{}, name:'Baltic Paganism', group:'pagan',
    relationToParent:'schismatic', icon:'☽' },
  tengri: { availability:{}, name:'Tengrism', group:'pagan',
    relationToParent:'schismatic', icon:'🌌' },
  zoroastrian: { availability:{}, name:'Zoroastrianism', adjective:'Zoroastrian',
    collective:'Zoroastrians', icon:'🔥',
    properties:{
      legalTradition:'latin', music:{ lineage:['zoroastrian'], fallback:'muslim' },
      intro:{ path:'intro_other' },
      conversionCategory:{ name:'Zoroastrianism', icon:'🔥', order:4 },
      marriage:{
        spouseLimit:{ m:1, f:1 },
        divorce:{ kind:'sunder', direct:true, gold:0, piety:15,
          prestige:5, cooldownDays:360 },
        acceptedRelations:['same','in_fold'],
        kinship:{ siblingRite:'xwedodah' }
      },
      words:{ deity:'Ahura Mazda', cleric:'mobed', temple:'fire temple',
        landed:'Lord', partnership:'Trade partnership' },
      roles:{ monasticM:'Herbad', monasticF:'Herbad', priestM:'Mobed',
        priestF:'Mobed' },
      clergyMarriage:true
    } },
  zoroastrian_sasanian_476: {
    name:'Sasanian Zoroastrian tradition', adjective:'Zoroastrian', collective:'Zoroastrians',
    parent:'zoroastrian', relationToParent:'in_fold', icon:'🔥',
    availability:{yearMin:476,yearMax:493,bookmarkIds:['476','493'],consumers:['ruler','character','institution','start']},
    /* A fresh court context, not a replacement for every Iranian household.
       Inherited marriage prices/capacity are retained simulation settings.
       Learning and fire custody do not confer ordained office or abbacy. */
    properties:{head:null,legalTradition:'sasanian_custom_476',holyWarTradition:null,
      raidingTradition:false,clergyMarriage:true,religiousPaths:null,
      marriage:{kinship:{siblingRite:'xwedodah'}},
      roles:{monasticM:'Learner',monasticF:'Learner',priestM:'Fire custodian',priestF:'Fire custodian',
        teacher:'Herbed',fireCustodian:'Fire custodian'} }
  },
  jain: { availability:{ yearMin:1204, bookmarkIds:['1204'], consumers:['institution'] },
    name:'Jain tradition', adjective:'Jain', collective:'Jains', icon:'◇',
    properties:{ legalTradition:'customary', head:null, holyWarTradition:null,
      music:{ lineage:['muslim'], fallback:'muslim' } } },
  jewish: { availability:{}, name:'Judaism', icon:'✡',
    properties:{
      legalTradition:'latin', music:{ lineage:['jewish'], fallback:'muslim' },
      intro:{ path:'intro_other' },
      conversionCategory:{ name:'Jewish Traditions', icon:'✡', order:5 },
      marriage:{
        spouseLimit:{ m:1, f:1 },
        divorce:{ kind:'get', direct:true, gold:'dowry', piety:0,
          prestige:0, cooldownDays:0 },
        acceptedRelations:['same','in_fold'],
        kinship:{ siblingRite:null }
      },
      words:{ deity:'the Lord', cleric:'rabbi', temple:'synagogue', landed:'Elder',
        partnership:'Trade partnership' },
      roles:{ monasticM:'Monk', monasticF:'Nun', priestM:'Rabbi', priestF:'Rabbi' },
      clergyMarriage:false,
      attire:{ tends:['cap'] }
    } },
  /* Institution profiles do not reclassify legacy Jewish households. */
  rabbanite: { name:'Rabbinic Judaism', parent:'jewish', icon:'✡',
    relationToParent:'in_fold',
    availability:{ yearMin:476, bookmarkIds:['476','493','711','800','867','1066','1204'],
      consumers:['institution'] },
    properties:{
      head:null, holyWarTradition:null, legalTradition:'customary',
      clergyMarriage:true,
      marriage:{ divorce:{ enabled:false } },
      roles:{ monasticM:'Student', monasticF:'Student',
        priestM:'Community Representative', priestF:'Community Representative',
        teacher:'Teacher', rabbi:'Rabbi', judge:'Communal Judge' },
      religiousPaths:{ lay:'rabbanite_lay', professions:{} }
    } },
  karaite: { name:'Karaite Judaism', parent:'jewish', icon:'✡',
    relationToParent:'in_fold',
    availability:{ yearMin:1066, bookmarkIds:['1066','1204'],
      consumers:['community','character','institution'] },
    properties:{
      head:null, holyWarTradition:null, legalTradition:'customary',
      clergyMarriage:true,
      marriage:{ divorce:{ enabled:false } },
      words:{ cleric:'teacher' },
      roles:{ monasticM:'Student', monasticF:'Student',
        priestM:'Community Representative', priestF:'Community Representative',
        teacher:'Teacher' },
      religiousPaths:{ lay:'karaite_lay', professions:{} }
    } },
  samaritan: { name:'Samaritan tradition', icon:'📜',
    availability:{ yearMin:476, bookmarkIds:['476','493','711','800','1204'],
      consumers:['community','character','institution'] },
    properties:{
      head:null, holyWarTradition:null, legalTradition:'customary',
      music:{ lineage:['jewish'], fallback:'muslim' },
      intro:{ path:'intro_other' },
      conversionCategory:{ name:'Samaritan Tradition', icon:'📜', order:6 },
      /* Capacity is a balancing limit; dissolution awaits local review. */
      marriage:{
        spouseLimit:{ m:1, f:1 },
        divorce:{ kind:'sunder', enabled:false, direct:true, gold:0, piety:0,
          prestige:0, cooldownDays:0 },
        acceptedRelations:['same'], kinship:{ siblingRite:null }
      },
      words:{ deity:'the Lord', cleric:'representative', temple:'synagogue',
        landed:'Elder', partnership:'Trade partnership' },
      roles:{ monasticM:'Student', monasticF:'Student',
        priestM:'Community Representative', priestF:'Community Representative',
        teacher:'Teacher', samaritan_priest:'Priest' },
      clergyMarriage:true,
      religiousPaths:{ lay:'samaritan_lay', professions:{} }
    } }
};

/* Fallback identities are declarations, never name-pattern inference. */
FBDATA.authoringDefaults = {
  learning:'latin',
  intrigueLaw:{ default:'latin', cultures:{ greek:'byzantine' }, realms:{ byzantium:'byzantine', byzantium_1066:'byzantine', byzantium_711:'byzantine' } }
};
