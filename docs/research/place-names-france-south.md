# Place names by ruling culture: Southern France and Burgundy

Table: `data/place_names_france_south.js` (30 counties). Format: `docs/MODDING.md`, Place names by ruling culture.

Each line is: county id, group, name, source, confidence (high, medium, low) and a short note. Every Pleiades page below was opened as its JSON record and the names and dates read from it. Entries marked al-Idrisi quote the sentence of the Arabic text on Arabic Wikisource that was opened: [Fifth climate, part 1](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الأول) (Gascony and Poitou) and [part 2](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الثاني) (Narbonensis, the Rhone and Burgundy). Names in the gallo_romance group are today's French names from `data/counties.js`, given unchanged; French and Occitan share the one group, as the brief asks.

Before 750 no gallo_romance or iberian_romance group is in use, so the counties whose main culture is Frankish or Basque in the 711 start have `openBefore` set to the Latin entry. Counties that are Gallo-Roman or Hispano-Roman there (Bordeaux to Le Puy, Narbonne, Beziers, Carcassonne) reach the Latin entry through their culture.

## Names

### Aquitaine, Poitou, Toulouse
- bordeaux, latin, Burdigala, [Pleiades 138248](https://pleiades.stoa.org/places/138248), high, 30 BC to AD 640; capital of Aquitania II.
- bordeaux, arabic, Burdhal, [al-Idrisi, part 1](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الأول), medium, "ومن برذال إلى البحر اثنا عشر ميلا", with Blaye (Iblafiya) as its neighbour on the Gironde; [Aramco World](https://archive.aramcoworld.com/issue/199302/the.arabs.in.occitania.htm) gives the Arab name of Bordeaux as al-Burdil without a primary source.
- bordeaux, gallo_romance, Bordeaux, `data/counties.js`, high, today's name.
- agen, latin, Aginnum, [Pleiades 138169](https://pleiades.stoa.org/places/138169), high, capital of the Nitiobriges.
- agen, arabic, Ajin, [al-Idrisi, part 2](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الثاني), medium, "ومدينة آجن مدينة صغيرة ... وهي من إقليم قاورش"; identified with Agen from the sound and the district of Cahors.
- agen, gallo_romance, Agen.
- perigueux, latin, Vesunna, [Pleiades 138650](https://pleiades.stoa.org/places/138650), high, oppidum of the Petrucorii.
- perigueux, gallo_romance, Périgueux.
- poitiers, latin, Pictavi, [Pleiades 138422](https://pleiades.stoa.org/places/138422), high, Pleiades lists both Limonum and Pictavi as names of the city, 330 BC to AD 640. The game's name is kept, and its main settlement shares it.
- poitiers, gallo_romance, Poitiers.
- angouleme, latin, Iculisma, [Pleiades 138392](https://pleiades.stoa.org/places/138392), high.
- angouleme, arabic, Anqalazma, [al-Idrisi, part 1](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الأول), medium, "ومدينة أنقلازمة مدينة كبيرة عامرة ذات سور حصين"; the form is the Latin Engolisma.
- angouleme, gallo_romance, Angoulême.
- limoges, latin, Augustoritum, [Pleiades 138203](https://pleiades.stoa.org/places/138203), high.
- limoges, gallo_romance, Limoges.
- toulouse, latin, Tolosa, [Pleiades 246694](https://pleiades.stoa.org/places/246694), high.
- toulouse, arabic, Tulusha, [al-Idrisi, part 2](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الثاني), high, "ومن طلوشة إلى مدينة أربونة الساحلية سبعون ميلا".
- toulouse, gallo_romance, Toulouse.
- albi, latin, Albiga, [Pleiades 246155](https://pleiades.stoa.org/places/246155), high.
- albi, gallo_romance, Albi.
- cahors, latin, Divona, [Pleiades 138329](https://pleiades.stoa.org/places/138329), high, also Civitas Cadurcorum.
- cahors, arabic, Qawursh, [al-Idrisi, part 2](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الثاني), medium, "وقاورش مدينة من قواعد بلاد الروم".
- cahors, gallo_romance, Cahors.
- rodez, latin, Segodunum, [Pleiades 138579](https://pleiades.stoa.org/places/138579), high.
- rodez, gallo_romance, Rodez.

### Auvergne and Gascony
- clermont, latin, Arverni with the main settlement Augustonemetum, [Pleiades 138202](https://pleiades.stoa.org/places/138202), high. Pleiades names the town Augustonemetum, Civitas Arvernorum and Augusta Arvernorum. The county keeps the people's name the game already used (rule 4) and its main settlement takes the town's name.
- clermont, arabic, Iklirmunt, [al-Idrisi, part 2](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الثاني), high, "ومن بوي إلى إكلرمنت ستون ميلا وإكلرمنت مدينة جليلة".
- clermont, gallo_romance, Clermont.
- le_puy, latin, Anicium, [Pleiades 167646](https://pleiades.stoa.org/places/167646), high. The game already used it in 476 (`data/county_names_476.js`).
- le_puy, arabic, Buy, [al-Idrisi, part 2](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الثاني), medium, "ومن بوي إلى إكلرمنت ستون ميلا", Le Puy being the Puy of the sources.
- le_puy, gallo_romance, Le Puy.
- bayonne, latin, Lapurdum, [Pleiades 246461](https://pleiades.stoa.org/places/246461), high.
- bayonne, arabic, Bayuna, [al-Idrisi, part 1](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الأول), medium, "وبيونة على آخر طرف هذا الخليج" (the gulf of Gascony).
- bayonne, gallo_romance, Bayonne.
- auch, latin, Augusta Auscorum, game's name kept; [Pleiades 246379](https://pleiades.stoa.org/places/246379) lists Elimberrum, Climberrum and "Elimberrum Ausciorum Augusta" for the town, medium. The older name Elimberrum is not used, because the game's form is Ptolemy's Augusta and is not shown wrong.
- auch, gallo_romance, Auch.

### Septimania
- narbonne, latin, Narbo, [Pleiades 246347](https://pleiades.stoa.org/places/246347), high; Pleiades gives Col. Narbo Martius, and the game's short form is kept.
- narbonne, arabic, Arbuna, [Yaqut, Mujam al-buldan](https://arabiclexicon.hawramani.com/%d8%a3%d9%8e%d8%b1%d9%92%d8%a8%d9%8f%d9%88%d9%86%d9%8e%d8%a9%d9%8f/?book=53) ("بلد في طرف الثغر من أرض الأندلس، وهي الآن بيد الإفرنج") and al-Idrisi, part 2, high. Narbonne was Umayyad from 719 to 759.
- narbonne, gallo_romance, Narbonne.
- beziers, latin, Baeterrae, [Pleiades 148056](https://pleiades.stoa.org/places/148056), high.
- beziers, gallo_romance, Béziers.
- carcassonne, latin, Carcaso, [Pleiades 246294](https://pleiades.stoa.org/places/246294), high.
- carcassonne, arabic, Qarqashuna, al-Idrisi, parts 1 and 2, high, "ومن طلوشة أيضا إلى قرقشونة مع الجبل الحاجز المسمى جبل البرتات ستون ميلا".
- carcassonne, gallo_romance, Carcassonne.

### Burgundy and the Rhone
- dijon, latin, Divio, game's name kept; [Pleiades 177489](https://pleiades.stoa.org/places/177489) lists Castrum Divionense and Dibio, 30 BC to AD 640, medium. Divio is the Latin form of the early medieval sources and is not shown wrong.
- dijon, arabic, Dijun, [al-Idrisi, part 2](https://ar.wikisource.org/wiki/نزهة_المشتاق_في_اختراق_الآفاق/الإقليم_الخامس/الجزء_الثاني), medium, "ومن مشكون إلى مدينة دجون ستون ميلا".
- dijon, gallo_romance, Dijon.
- besancon, latin, Vesontio, [Pleiades 177657](https://pleiades.stoa.org/places/177657), high.
- besancon, arabic, Bazanshun, al-Idrisi, part 2, medium, "ومن بزنشون إلى مدينة لنكة المتقدم ذكرها من برغونية الإفرنجيين ستون ميلا" (Langres).
- besancon, gallo_romance, Besançon.
- auxerre, latin, Autessiodurum, [Pleiades 138206](https://pleiades.stoa.org/places/138206), high.
- auxerre, gallo_romance, Auxerre.
- lyon, latin, Lugdunum, [Pleiades 167717](https://pleiades.stoa.org/places/167717), high.
- lyon, gallo_romance, Lyon.
- macon, latin, Matisco, [Pleiades 177577](https://pleiades.stoa.org/places/177577), high.
- macon, arabic, Mashkun, al-Idrisi, part 2, medium, "ومدينة مشكون رحبة الفناء"; the next entry places Dijun sixty miles from it.
- macon, gallo_romance, Mâcon.
- vienne, latin, Vienna, [Pleiades 167719](https://pleiades.stoa.org/places/167719), high.
- vienne, arabic, Biyana, al-Idrisi, part 2, medium, "من مدينة بوي ... إلى مدينة بيانة التي على نهر رودنو ثمانون ميلا".
- vienne, gallo_romance, Vienne.

### Provence
- arles, latin, Arelate, [Pleiades 148217](https://pleiades.stoa.org/places/148217), high.
- arles, arabic, Arlish, al-Idrisi, part 2, medium, "ومنها إلى أرلش على البحر عند موقع نهر رودنو يوم".
- arles, gallo_romance, Arles.
- marseille, latin, Massilia, [Pleiades 148127](https://pleiades.stoa.org/places/148127), high.
- marseille, gallo_romance, Marseille.
- avignon, latin, Avennio, [Pleiades 148004](https://pleiades.stoa.org/places/148004), high.
- avignon, arabic, Afinyun, al-Idrisi, part 2, medium, listed with Narbonne, Montpellier, Valence, Vienne and Lyon: "وفيه من البلاد أربونة ومنت بشلير وسنجيلي وبزارش وأفينون وبلنسية وبيانة وليون".
- avignon, gallo_romance, Avignon.
- nice, latin, Cemenelum, [Pleiades 157834](https://pleiades.stoa.org/places/157834), medium. Cemenelum is Cimiez, the Roman capital of the Alpes Maritimae; the Greek and Roman port below it was [Nicaea (Pleiades 157894)](https://pleiades.stoa.org/places/157894). The game's name is kept.
- nice, gallo_romance, Nice.

### Savoy
- geneva, latin, Genava, [Pleiades 177528](https://pleiades.stoa.org/places/177528), high; the Historisches Lexikon der Schweiz ([Genf, Gemeinde](https://hls-dhs-dss.ch/de/articles/002903/)) also gives Genava from the end of the 4th century.
- geneva, arabic, Janbara, al-Idrisi, part 2, medium, "ومدينة جنبرة مدينة عامرة الديار ... متحصنة على ضفة نهر رودنو"; the Rhone town identified with Geneva from the river and the form Genevra.
- geneva, german, Genf, [Historisches Lexikon der Schweiz](https://hls-dhs-dss.ch/de/articles/002903/) lists Genf as the German name, medium. It gives no date for the German name, and the Swiss German forms Gämf and Gänf point to an old native word, so the entry is kept; the earliest written use was not found.
- geneva, gallo_romance, Genève.
- chambery, latin, Lemincum, [Pleiades 167806](https://pleiades.stoa.org/places/167806), medium. Lemincum is Lémenc, now part of Chambéry.
- chambery, gallo_romance, Chambéry.
- grenoble, latin, Gratianopolis, [Pleiades 167734](https://pleiades.stoa.org/places/167734), high. Gratianopolis is the name from AD 300 to 640; Cularo came before it.
- grenoble, gallo_romance, Grenoble.

## Counties skipped

None. All thirty counties have an entry.

## Groups with nothing found

- greek: no Greek-speaking ruler held these counties in any start. Massalia and Nikaia were Greek foundations, but their rulers' names are not needed.
- italian: Nizza is the Italian name of Nice, but no medieval source for it was found. The brief's Italian entry for Nice is therefore left out.
- iberian_romance: no recorded Basque or Navarrese name for Bayonne or Auch was found. In 711 they are Basque and open with their Latin names.
- arabic: none found for Périgueux, Poitiers, Limoges, Albi, Rodez, Auch, Beziers, Auxerre, Lyon, Marseille, Nice, Chambéry or Grenoble. See the doubtful identifications.
- german: only Geneva. No medieval German form was checked for Besançon, Lyon, Vienne, Arles, Chambéry or Grenoble.
- Gothic and Burgundian rulers have no group and keep the name that is there.

## 476 names changed

The Latin entries keep every 476 county name and settlement name, except:
- clermont: the main settlement Arverni becomes Augustonemetum. The county remains Arverni.

Other starts that open differently:
- le_puy opens as Anicium instead of Vellavian uplands in 451, 493, 568 and 634, as in 476.
- In 711 every county here opens with its Latin name where it showed today's French name, because the Frankish and Basque counties take the `openBefore` entry and the Gallo-Roman and Hispano-Roman ones take the Latin one. Clermont's main settlement opens as Augustonemetum.
- 800, 867, 1066, 1096, 1204 and 1241 are unchanged, as the gallo_romance entries equal the names the worlds already give.

## Doubtful identifications

- al-Idrisi's Limujish (ليموجش) is described as the capital of Anjou, which does not fit Limoges, so it is not used.
- Bitarsh (بيتارش) is a land next to Burgundy and Berry, perhaps Poitou, and is not a city. Not used for Poitiers.
- Bazarsh (بزارش) is the right distance and direction from Toulouse for Beziers but is not certain, so it is not used.
- Auch is spelled both Ush and Ash in al-Idrisi, and the identification rests on distances. Not used.
- al-Idrisi's Lyon is spelled ليون, the same as Leon in Spain, which already has Liyun in `data/place_names.js`; not used, to avoid two counties with one name in the group.
- Janbara for Geneva, Ajin for Agen and Burdhal for Bordeaux are identified from distances, rivers and sound. They are marked medium.
- Cemenelum and Lemincum name the Roman centre next to the city that grew later (Cimiez, Lémenc). The game already used them.

## Search for files that quote a changed name

No file under tests/e2e/ expects a changed name. The county names this table changes are the 711 start and Le Puy in 451, 493, 568 and 634, and the main settlement of Clermont in 451 to 634. A search of every file under tests/e2e/ for each old name found them only in two kinds of file that define their own data: the frozen copies under `fixtures/bookmark-composition/native-before-shared/` and exported world fixtures (`fixtures/authoring/dune-contracts.json`, `fixtures/authoring/harbor-contracts.json`, `fixtures/bookmarks/court-proof.json`, `fixtures/bookmarks/settlement-proof.json`), whose counties are their own rows. No spec reads a 711 name for these counties or Vellavian uplands or an Arverni settlement.

## Files that quote a changed name

None.
