# Place names for Germany and Central Europe

Names by ruling culture for 50 counties, in `data/place_names_central_europe.js`. The file is a table
only: nothing loads it until the place-name files are added to `index.html`.

Each line is: county id, group, name, source, confidence, note.

Confidence: high means the name is today's county name (kept for the group whose language it comes
from) or a name the opened source states; medium means the source states the name but gives no date
for its use, or the name is kept from the game's 476 data and was not looked up again; low means the
identification of the place is debated.

How the table is used: a county opens a world with the name of its main culture's group, in the year
of that world. `openBefore` (year 750, entry `latin`) makes the early starts open with the Latin name
where the main culture has no group yet. A county whose main culture has a group but no entry keeps the
name its world gives it.

Sources opened for this record, quoted by short label:

- W: English Wikipedia article of the place, `https://en.wikipedia.org/wiki/` plus the title given.
  Wikipedia is a pointer: the notes say which primary source or attestation the article reports.
- Livius: https://www.livius.org/place/sirmium-sremska-mitrovica
- Game 476: `data/county_names_476.js`, `data/settlement_heads_476.js` and `PROVINCE_NAMES` in
  `data/geographies.js`, whose headers cite Pleiades (https://pleiades.stoa.org). Pleiades could not be
  opened for this record (the site answered with a proof-of-work page), so those names are kept as the
  game has them and are not marked high unless an opened article also states them.

## Franconia, the Rhine and Swabia

wurzburg | latin | Moenus (head Uburzis) | W Würzburg (https://en.wikipedia.org/wiki/W%C3%BCrzburg): Uburzis is listed in the Ravenna Cosmography; Moenus is the river Main from Game 476 | medium | The identification of Uburzis with Würzburg is traditional
wurzburg | german | Würzburg | https://en.wikipedia.org/wiki/W%C3%BCrzburg: Virteburch in a charter of 704 | high | Today's name
nurnberg | latin | Raetovarii | Game 476 (people of the county) | medium | No town recorded; the settlement keeps its own name
nurnberg | german | Nürnberg | https://en.wikipedia.org/wiki/Nuremberg: first mentioned 1050 | high | Today's name
bamberg | latin | Armalausi | Game 476 (people) | medium | No town recorded
bamberg | german | Bamberg | https://en.wikipedia.org/wiki/Bamberg: castle Babenberch, first mentioned 902 | high | Today's name
frankfurt | latin | Bucinobantes (head Nida) | https://en.wikipedia.org/wiki/Frankfurt: Roman Nida, civitas capital in Heddernheim | high | The people is from Game 476
frankfurt | german | Frankfurt | https://en.wikipedia.org/wiki/Frankfurt: Franconofurd 794 | high | Today's name
mainz | latin | Mogontiacum | https://en.wikipedia.org/wiki/Mainz: Roman stronghold of Drusus | high | Also used by the 451 world
mainz | german | Mainz | https://en.wikipedia.org/wiki/Mainz | high | Today's name
worms | latin | Borbetomagus | https://en.wikipedia.org/wiki/Worms,_Germany: Celtic Borbetomagus, Augusta Vangionum did not take hold | high | Also used by the 451 world
worms | german | Worms | https://en.wikipedia.org/wiki/Worms,_Germany | high | Today's name
koblenz | latin | Confluentes | https://en.wikipedia.org/wiki/Koblenz: Castellum apud Confluentes | high | Also used by the 451 world
koblenz | german | Koblenz | https://en.wikipedia.org/wiki/Koblenz | high | Today's name
augsburg | latin | Augusta Vindelicum | https://en.wikipedia.org/wiki/Augsburg: Augusta Vindelicorum, founded 15 BC | high | The game's spelling is kept
augsburg | german | Augsburg | https://en.wikipedia.org/wiki/Augsburg | high | Today's name
ulm | latin | Piniana (head Guntia) | Game 476 | low | Piniana and Guntia (Günzburg) are placed near Ulm by the game; both are debated
ulm | german | Ulm | https://en.wikipedia.org/wiki/Ulm: Hulma, 854 | high | Today's name
konstanz | latin | Constantia | Game 476 | medium | Roman name of the late fort
konstanz | german | Konstanz | county table | high | Today's name
zurich | latin | Turicum | Game 476 | medium | Roman name
zurich | german | Zürich | county table | high | Today's name
freiburg | latin | Brisigavi (head Tarodunum) | Game 476 | low | People of the Breisgau; Tarodunum is Ptolemy's, placed at Zarten
freiburg | german | Freiburg | county table | high | Today's name

## Bavaria and the Danube

munich | latin | Isara (head Bratananium) | Game 476 | low | Isara is the river Isar; Bratananium is placed at Gauting
munich | german | München | county table | high | Today's name
regensburg | latin | Castra Regina | https://en.wikipedia.org/wiki/Regensburg: fort built in 179 for Legio III Italica | high | New: the 476 world had no county name for it
regensburg | german | Regensburg | county table | high | Today's name
passau | latin | Batavis | https://en.wikipedia.org/wiki/Passau: Roman Batavis, with a second late Roman fort Boiotro | medium | The article gives no date for the name; new, the 476 world had no county name for it
passau | german | Passau | county table | high | Today's name
salzburg | latin | Iuvavum | Game 476 (`PROVINCE_NAMES`) | medium | Roman name
salzburg | german | Salzburg | county table | high | Today's name
wien | latin | Vindobona | Game 476 (`PROVINCE_NAMES`) | medium | Roman name
wien | german | Wien | county table | high | Today's name
linz | latin | Lentia | Game 476 (`PROVINCE_NAMES`) | medium | Roman name
linz | german | Linz | county table | high | Today's name
klagenfurt | latin | Virunum | Game 476 (`PROVINCE_NAMES`) | medium | Roman capital of Noricum, on the Zollfeld
klagenfurt | german | Klagenfurt | https://en.wikipedia.org/wiki/Klagenfurt: in foro Chlagenvurth, late 12th century | high | Today's name
graz | latin | Flavia Solva | Game 476 (`PROVINCE_NAMES`) | medium | Roman town south of Graz
graz | slavic | Gradec | https://en.wikipedia.org/wiki/Graz: the name comes from Slavic gradec, a small castle, and the city is first named in 1128 | medium | The Slovene form is the living Slavic form; the article gives no early Slavic spelling
graz | german | Graz | https://en.wikipedia.org/wiki/Graz | high | Today's name

## Saxony and Thuringia

hamburg | latin | Saxones (head Treva) | Game 476 | low | Treva is Ptolemy's; the identification is debated
hamburg | german | Hamburg | county table | high | Today's name
hannover | latin | Cherusci (head Tulifurdum) | Game 476 | low | Ptolemy's places beyond the Rhine are debated
hannover | german | Hannover | county table | high | Today's name
braunschweig | latin | Dulgubnii (head Tulisurgium) | Game 476 | low | Same
braunschweig | german | Braunschweig | county table | high | Today's name
magdeburg | latin | Albis (head Mesuium) | Game 476 | low | Albis is the river Elbe; Mesuium is Ptolemy's
magdeburg | german | Magdeburg | county table | high | Today's name
erfurt | latin | Thuringi (head Bicurgium) | Game 476 | low | Bicurgium is Ptolemy's
erfurt | german | Erfurt | county table | high | Today's name
leipzig | latin | Salas (head Aregelia) | Game 476 | low | Salas is the river Saale
leipzig | german | Leipzig | county table | high | Today's name
meissen | latin | Sudeta (head Lupfurdum) | Game 476 | low | Sudeta is Ptolemy's mountain range
meissen | german | Meißen | county table | high | Today's name

## Moravia, Slovakia and Bohemia

veligrad | latin | Marus (head Felicia) | Game 476 | low | Marus is the river March
veligrad | slavic | Veligrad | county table | high | Today's name
olomouc | latin | Quadi (head Eburum) | Game 476 | low | Eburum is Ptolemy's; the identification with Olomouc is traditional
olomouc | slavic | Olomouc | county table | high | Today's name; first mentioned 1017 (https://en.wikipedia.org/wiki/Olomouc)
olomouc | german | Olmütz | https://en.wikipedia.org/wiki/Olomouc | medium | The article gives the German name but no early German form
brno | latin | Eburodunum | Game 476 | low | Ptolemy's Eburodunum is placed at Brno by tradition
brno | slavic | Brno | county table | high | Today's name; first mentioned 1091 (https://en.wikipedia.org/wiki/Brno)
brno | german | Brünn | https://en.wikipedia.org/wiki/Brno | medium | The article gives the German name but no early German form
nitra | latin | Granua | Game 476 | medium | The river Hron; no Latin town is recorded. The main settlement keeps its name Nitrava, a Slavic form first recorded in the 9th century, so no Latin head is given
nitra | slavic | Nitra | https://en.wikipedia.org/wiki/Nitra: Nitraua in the Conversio Bagoariorum et Carantanorum, 9th century | high | Today's name
nitra | german | Neutra | https://en.wikipedia.org/wiki/Nitra | medium | Given without a date
nitra | hungarian | Nyitra | https://en.wikipedia.org/wiki/Nitra | medium | Given without a date
bratislava | latin | Gerulata | Game 476 | medium | The Roman fort at Rusovce
bratislava | slavic | Bratislava | county table | high | Today's name, official only since 1919 (https://en.wikipedia.org/wiki/Bratislava); kept by rule, no earlier Slavic form is recorded
bratislava | german | Pressburg | https://en.wikipedia.org/wiki/Bratislava: Brezalauspurc 907, Braslavespurch and Preslavasburc, Pressburg from the German form | medium | Dated forms exist but the article does not fix where one name replaced another
bratislava | hungarian | Pozsony | https://en.wikipedia.org/wiki/Bratislava: first mentioned in the charter of Pannonhalma, 1002 | high | The article reports the date from Hungarian sources
praha | latin | Boihaemum (head Casurgis) | Game 476 | low | Casurgis is Ptolemy's
praha | slavic | Praha | county table | high | Today's name
praha | german | Prag | https://en.wikipedia.org/wiki/Prague | medium | Only the language link gives the name
plzen | latin | Marcomanni (head Marobudum) | Game 476 | low | Marobudum is Ptolemy's, its position is debated
plzen | slavic | Plzeň | county table | high | Today's name; the castle is first mentioned in 976 (https://en.wikipedia.org/wiki/Plze%C5%88)
plzen | german | Pilsen | https://en.wikipedia.org/wiki/Plze%C5%88 | medium | The article gives the German form, with no date
budejovice | latin | Campi (head Meliodunum) | Game 476 | low | Meliodunum is Ptolemy's
budejovice | slavic | České Budějovice | https://en.wikipedia.org/wiki/%C4%8Cesk%C3%A9_Bud%C4%9Bjovice: first named in 1251, a village | medium | Today's name; the town was founded in 1265, so early starts have no town here
budejovice | german | Budweis | https://en.wikipedia.org/wiki/%C4%8Cesk%C3%A9_Bud%C4%9Bjovice: Budwoyz in 1265, then Budweis | high | A German name from the founding

## Poland and Pomerania

poznan | latin | Lugii | Game 476 | medium | People; the settlement keeps its name
poznan | slavic | Poznań | county table | high | Today's name; bishop of Poznań recorded in 970 by Thietmar (https://en.wikipedia.org/wiki/Pozna%C5%84)
poznan | german | Posen | https://en.wikipedia.org/wiki/Pozna%C5%84 | medium | The article gives the German name, with no early form
gniezno | latin | Helvecones (head Setidava) | Game 476 | low | Setidava is Ptolemy's
gniezno | slavic | Gniezno | county table | high | Today's name
gniezno | german | Gnesen | https://en.wikipedia.org/wiki/Gniezno | medium | The article says the name was imposed again in 1793, so the medieval German use rests on the language link only
plock | latin | Vistula (head Ascaucalis) | Game 476 | low | Ascaucalis is Ptolemy's
plock | slavic | Płock | county table | high | Today's name
krakow | latin | Carrodunum | Game 476 | low | Ptolemy's Carrodunum is placed at Kraków by tradition
krakow | slavic | Kraków | county table | high | Today's name; recorded in 965 (https://en.wikipedia.org/wiki/Krak%C3%B3w)
krakow | german | Krakau | https://en.wikipedia.org/wiki/Krak%C3%B3w | medium | The article gives the German form
wroclaw | latin | Silingae (head Budorigum) | Game 476 | low | Budorigum is Ptolemy's
wroclaw | slavic | Wrocław | county table | high | Today's name; Thietmar writes Wrotizla about 1000 (https://en.wikipedia.org/wiki/Wroc%C5%82aw)
wroclaw | german | Breslau | https://en.wikipedia.org/wiki/Wroc%C5%82aw: German forms in the council records of 1242 | high | German town law
gdansk | latin | Vidivarii (head Gothiscandza) | Game 476 | low | Gothiscandza is from Jordanes, a legendary landing place
gdansk | slavic | Gdańsk | https://en.wikipedia.org/wiki/Gda%C5%84sk: Gyddanyzc in the life of Adalbert, 997; Gdańsk in 1236 | high | Today's name
gdansk | german | Danzig | https://en.wikipedia.org/wiki/Gda%C5%84sk: Danceke 1228, Danzc 1263, Danczk 1311; the Teutonic Order made the German name the usual one by the 1320s | high | German form attested from 1228
szczecin | latin | Viadua (head Viritium) | Game 476 | low | Viadua is the Oder; Viritium is Ptolemy's
szczecin | slavic | Szczecin | county table | high | Today's name; Stetin appears in a document of 1112 to 1118 (https://en.wikipedia.org/wiki/Szczecin)
szczecin | german | Stettin | https://en.wikipedia.org/wiki/Szczecin: Stettin first documented in 1253 | high | The first German-language record the article gives

## The Baltic coast

mecklenburg | latin | Varini (head Laciburgium) | Game 476 | low | Laciburgium is Ptolemy's
mecklenburg | german | Mecklenburg | https://en.wikipedia.org/wiki/Mecklenburg: from the castle Mikilenburg, Old Saxon for big castle | high | Today's name
lubeck | latin | Reudigni (head Marionis) | Game 476 | low | Marionis is Ptolemy's
lubeck | slavic | Liubice | https://en.wikipedia.org/wiki/L%C3%BCbeck: Slavic settlement Liubice before 819, recorded under that name in 1072 | high | Today's county name
lubeck | german | Lübeck | https://en.wikipedia.org/wiki/L%C3%BCbeck: new town founded in 1143 | high | The article gives no year for the first use of the name

## Pannonia, the Sava and Transylvania

szekesfehervar | latin | Valeria (head Gorsium) | Game 476 | medium | Gorsium is listed by the article as the Roman settlement of the town's district (https://en.wikipedia.org/wiki/Sz%C3%A9kesfeh%C3%A9rv%C3%A1r)
szekesfehervar | hungarian | Székesfehérvár | https://en.wikipedia.org/wiki/Sz%C3%A9kesfeh%C3%A9rv%C3%A1r: founded 972, Alba Civitas in 1009 | high | Today's name
moson | latin | Ad Flexum | https://en.wikipedia.org/wiki/Mosonmagyar%C3%B3v%C3%A1r: Roman camp Ad Flexum | high | Also the 476 settlement
moson | hungarian | Moson | https://en.wikipedia.org/wiki/Mosonmagyar%C3%B3v%C3%A1r: Mussun in 1137 | high | Today's county name
sirmium | latin | Sirmium | https://en.wikipedia.org/wiki/Sirmium | high | Roman name
sirmium | greek | Sirmion | https://www.livius.org/place/sirmium-sremska-mitrovica: a military district called Sirmion in the tenth-century Byzantine Empire | medium | Plain spelling of the Greek form
osijek | latin | Mursa | https://en.wikipedia.org/wiki/Osijek: Roman colony from 133 | high | Also the county's table name
osijek | slavic | Osijek | https://en.wikipedia.org/wiki/Osijek: first mentioned in 1196 | medium | Today's name of the place; the article does not give the early spelling
osijek | hungarian | Eszék | https://en.wikipedia.org/wiki/Osijek | medium | Given without a date or source
gyula | latin | Apulum | https://en.wikipedia.org/wiki/Alba_Iulia: from Dacian Apoulon, in Ptolemy | high | Roman name
gyula | slavic | Belgrad | https://en.wikipedia.org/wiki/Alba_Iulia: Slavic Balgrad of the 9th to 11th centuries, Latin Belegrada in 1153 | medium | The plain spelling stands for the Slavic white castle; it may repeat the name of another Balkan county in a later region file
gyula | hungarian | Gyulafehérvár | https://en.wikipedia.org/wiki/Alba_Iulia: a translation of the earlier Slavic name | high | Today's county name
cluj | latin | Napoca | https://en.wikipedia.org/wiki/Cluj-Napoca: Roman Napoca | high | Roman name
cluj | hungarian | Kolozsvár | https://en.wikipedia.org/wiki/Cluj-Napoca: Kulusuar in 1246 | high | Hungarian name
cluj | german | Klausenburg | https://en.wikipedia.org/wiki/Cluj-Napoca: Clusenburg in 1348, Clausenburg from 1408 | high | Saxon name

## Counties skipped

None. Every one of the 50 counties has an entry.

## Groups with nothing found

- arabic: Ibrahim ibn Yaqub wrote about Prague, Kraków and Mecklenburg in the 10th century. His forms were not looked up in an opened text, so no entry was made.
- gallo_romance: the Rhineland counties whose main culture is Frankish (800 and 867) have no entry and keep the name their world gives them. No Romance name distinct from the German or Latin one was found.
- italian, iberian_romance: nothing recorded for these counties.
- slavic: no recorded early Slavic form was found for Wien, Salzburg, Linz, Klagenfurt (Celovec is first recorded in 1615 and may translate the German name), Székesfehérvár, Moson, Sirmium, Cluj and Mecklenburg (Veligrad is reported by Wikipedia without a source).
- german: no medieval German name was confirmed for Płock (Schröttersburg is a 1941 renaming), Székesfehérvár (Stuhlweißenburg), Moson (Wieselburg), Osijek (Esseg), Gyula (Weissenburg from 1576, Karlsburg from 1715) or Veligrad.
- hungarian: not given for Polish and Czech counties, which Hungarians did not hold. Sirmium has no Hungarian entry: Szávaszentdemeter was found without an early date and Szerém was not opened.
- No same-language name replacement with a year that an opened source fixes was found, so no entry uses `until` and `becomes`.

## English names

munich (Munich) and praha (Prague) have an english entry: the English names the game's 867 and later layouts give their main settlements. They are the established English forms of the same places, so the table knows them as forms and renames those main settlements to München and Praha. No start has an English main culture in these counties, so no county opens with them.

## The 476 names changed

None of the Latin names replaces a name the 476 world already gives its county. Regensburg and Passau, which that world names by their present German names, open 476 as Castra Regina and Batavis. Mainz, Worms and Koblenz keep Mogontiacum, Borbetomagus and Confluentes as in the 451 world. The Nitra settlement keeps Nitrava, and Nürnberg, Bamberg and Poznań keep their excavated-site settlement names, because the table gives them no Latin head.

## Doubtful identifications

- Ptolemy's places beyond the Rhine and Danube (Tulifurdum, Tulisurgium, Mesuium, Bicurgium, Aregelia, Lupfurdum, Felicia, Eburum, Eburodunum, Casurgis, Marobudum, Meliodunum, Setidava, Ascaucalis, Carrodunum, Budorigum, Viritium, Laciburgium, Marionis, Treva) are placed by the game at the modern towns. All are debated and are kept from the 476 world.
- Piniana and Guntia for Ulm, Isara and Bratananium for Munich and Tarodunum for Freiburg are placed near, not at, the town.
- A people or river as a county name (Moenus, Raetovarii, Armalausi, Cherusci, Granua, Lugii and others) is the 476 world's choice.
- Belgrad for Gyula may repeat the name of another county in a later region file; the spec only checks names inside this region and the Iberian table.
- České Budějovice as a Slavic name is today's county name; the town itself dates from 1265.

## Files that quote a changed name

Authored data fixtures that copy 800-world rows; they list the old name of a county whose main culture is Slavic there. Neither is a displayed-name expectation, so the integration owner can check whether they need the change.

tests/e2e/fixtures/authoring/dune-contracts.json (Mursa, Gyulafehérvár)
tests/e2e/fixtures/authoring/harbor-contracts.json (Mursa, Gyulafehérvár)
