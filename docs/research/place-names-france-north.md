# Place names of Northern France, Brittany and Lotharingia

Names by ruling culture for the 42 counties in `data/place_names_france_north.js`: Normandy and the
Loire, Champagne, Picardy and Artois, Flanders, Brittany, Lotharingia, Alsace, the Rhine and the Low
Countries. The format and rules are in `docs/MODDING.md` (Place names by ruling culture).

Each line below is: county id, group, name, source, confidence, note. The pages were opened
while writing this record. English Wikipedia pages are pointers to the place's own history; where a
page does not show a name, the note says so and the name is kept from the 476 world.
Confidence is high when an opened page shows the name, medium when the name is a standard form
the page does not show, and low when the identification is doubtful.

## How the groups are used here

- `latin` keeps the names the 476 world already uses, county and main settlement, unchanged
  (`data/county_names_476.js`, `data/settlement_heads_476.js`, the 476 region file). The
  gallo-Roman counties of 451 to 634 reach it through `roman`. A name is changed only where a
  source shows it wrong; none was changed, but one is doubtful (see Doubtful identifications).
- `gallo_romance` holds the French names, which are the names `data/counties.js` already shows for
  these counties. A county keeps its present name under the group whose language it comes from.
- `german` holds the German and Dutch names of the Rhine, Meuse and Scheldt, with both forms where
  both existed (Brügge and Bruges, Lüttich and Liège).
- `brythonic` holds the Breton names of the five Breton counties.
- `english` holds Ghent only, whose present name is the English form.
- Every county except the Breton ones has `openBefore` 750 with its Latin entry, because Frankish
  rulers use the Latin names until the `gallo_romance` group starts in 750 (the 711 start).
  The Breton counties carry `openBefore` 500 with the same Latin entry. It does nothing while
  the `brythonic` group has no `from` year (see Follow-ups).

## Neustria, the Loire and Normandy

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| `paris` | latin | Parisii | [Paris](https://en.wikipedia.org/wiki/Paris) | high | Named from the Parisii; the page also gives Lutetia Parisiorum, which the 476 world did not use |
| `paris` | gallo_romance | Paris | [Paris](https://en.wikipedia.org/wiki/Paris) | high | Attested as Paris in 1265 |
| `chartres` | latin | Carnutes | [Chartres](https://en.wikipedia.org/wiki/Chartres) | high | Civitas Carnutum; Autricum was the town's earlier Gallo-Roman name |
| `chartres` | gallo_romance | Chartres | [Chartres](https://en.wikipedia.org/wiki/Chartres) | high | Present French name |
| `sens` | latin | Senones | [Sens](https://en.wikipedia.org/wiki/Sens,_Yonne) | high | Ammianus calls the town Senones; Agedincum is Caesar's name |
| `sens` | gallo_romance | Sens | [Sens](https://en.wikipedia.org/wiki/Sens,_Yonne) | high | Present French name |
| `orleans` | latin | Aurelianum | [Orléans](https://en.wikipedia.org/wiki/Orl%C3%A9ans) | high | Civitas Aurelianorum from the late 3rd century |
| `orleans` | gallo_romance | Orléans | [Orléans](https://en.wikipedia.org/wiki/Orl%C3%A9ans) | high | Present French name |
| `rouen` | latin | Rotomagus | [Rouen](https://en.wikipedia.org/wiki/Rouen) | high | The Roman name |
| `rouen` | gallo_romance | Rouen | [Rouen](https://en.wikipedia.org/wiki/Rouen) | high | Present French name; Normans reach it through this group |
| `caen` | latin | Viducasses, main settlement Aregenua | [Caen](https://en.wikipedia.org/wiki/Caen) | medium | Kept from the 476 world; the page names no Roman town and says Caen has medieval forms Cadon (1021/1025) and Kadum (Anglo-Saxon Chronicle, 1070) |
| `caen` | gallo_romance | Caen | [Caen](https://en.wikipedia.org/wiki/Caen) | high | Present name, first recorded in the 11th century |
| `evreux` | latin | Mediolanum Aulercorum | [Évreux](https://en.wikipedia.org/wiki/%C3%89vreux) | high | Attested in the 4th century |
| `evreux` | gallo_romance | Évreux | [Évreux](https://en.wikipedia.org/wiki/%C3%89vreux) | high | From the Eburovices |
| `bayeux` | latin | Augustodurum | [Bayeux](https://en.wikipedia.org/wiki/Bayeux) | high | The page also gives Bajocasses for the late empire |
| `bayeux` | gallo_romance | Bayeux | [Bayeux](https://en.wikipedia.org/wiki/Bayeux) | high | Present French name |
| `angers` | latin | Andecavi | [Angers](https://en.wikipedia.org/wiki/Angers) | high | Civitas Andecavorum from about 400; Juliomagus is the earlier town name |
| `angers` | gallo_romance | Angers | [Angers](https://en.wikipedia.org/wiki/Angers) | high | Angieus 1127, Angeus 1205, Angers later |
| `tours` | latin | Turones | [Tours](https://en.wikipedia.org/wiki/Tours) | high | Civitas Turonum from the 4th century; Caesarodunum is the older town name |
| `tours` | gallo_romance | Tours | [Tours](https://en.wikipedia.org/wiki/Tours) | high | Present French name |
| `le_mans` | latin | Cenomani | [Le Mans](https://en.wikipedia.org/wiki/Le_Mans) | high | Civitas Cenomanorum |
| `le_mans` | gallo_romance | Le Mans | [Le Mans](https://en.wikipedia.org/wiki/Le_Mans) | high | From Cenomanus through Celmins |
| `blois` | latin | Blesum, main settlement Blesae | [Blois](https://en.wikipedia.org/wiki/Blois) | medium | Blesum castrum is attested in the 9th century; Blesae is the 476 world's main settlement and is not shown on the page |
| `blois` | gallo_romance | Blois | [Blois](https://en.wikipedia.org/wiki/Blois) | high | Present French name |
| `bourges` | latin | Bituriges | [Bourges](https://en.wikipedia.org/wiki/Bourges) | high | The tribe; Avaricum is the older town name |
| `bourges` | gallo_romance | Bourges | [Bourges](https://en.wikipedia.org/wiki/Bourges) | high | Present French name |

## Champagne, Picardy and Artois

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| `reims` | latin | Durocortorum | [Reims](https://en.wikipedia.org/wiki/Reims) | high | The first Latin name |
| `reims` | gallo_romance | Reims | [Reims](https://en.wikipedia.org/wiki/Reims) | high | From the tribe's accusative Remos |
| `troyes` | latin | Tricasses | [Troyes](https://en.wikipedia.org/wiki/Troyes) | high | Tricassium or Tricassae in the late empire |
| `troyes` | gallo_romance | Troyes | [Troyes](https://en.wikipedia.org/wiki/Troyes) | high | Present French name |
| `chalons` | latin | Durocatalaunum | [Châlons-en-Champagne](https://en.wikipedia.org/wiki/Ch%C3%A2lons-en-Champagne) | medium | The page gives Catalaunum; Durocatalaunum is the 476 world's longer form |
| `chalons` | gallo_romance | Châlons | [Châlons-en-Champagne](https://en.wikipedia.org/wiki/Ch%C3%A2lons-en-Champagne) | high | Châlons-sur-Marne until 1995; the official double names are modern, so only the base name is used |
| `amiens` | latin | Ambiani | [Amiens](https://en.wikipedia.org/wiki/Amiens) | high | The Romans named the town Ambianum; Samarobriva is older |
| `amiens` | gallo_romance | Amiens | [Amiens](https://en.wikipedia.org/wiki/Amiens) | high | Present French name |
| `st_quentin` | latin | Augusta Viromanduorum | [Saint-Quentin](https://en.wikipedia.org/wiki/Saint-Quentin,_Aisne) | high | Named for Augustus |
| `st_quentin` | gallo_romance | Saint-Quentin | [Saint-Quentin](https://en.wikipedia.org/wiki/Saint-Quentin,_Aisne) | high | Named for Saint Quentin; the capital of Vermandois from the 9th century |
| `laon` | latin | Augusta Suessionum | [Laon](https://en.wikipedia.org/wiki/Laon) | medium | Kept from the 476 world. The page gives Alaudanum and Lugdunum Clavatum for Laon; Augusta Suessionum is generally identified with Soissons, see Doubtful identifications |
| `laon` | gallo_romance | Laon | [Laon](https://en.wikipedia.org/wiki/Laon) | high | Present French name |

## Flanders and the Channel coast

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| `bruges` | latin | Menapii, main settlement Portus Epatiaci | [Bruges](https://en.wikipedia.org/wiki/Bruges) | low | Kept from the 476 world; the page names neither. The earliest record of Bruges is Brugis in the Breviarium de thesauro Sancti Bavaris, so a Roman name for the town itself is not known |
| `bruges` | gallo_romance | Bruges | [Bruges](https://en.wikipedia.org/wiki/Bruges) | high | Bruges (1080 to 1085) is attested; this is also the present county name |
| `bruges` | german | Brugge | [Bruges](https://en.wikipedia.org/wiki/Bruges) | medium | Brugge is attested in 1116; the Dutch form goes to the `german` group, which holds the Low Countries |
| `ghent` | latin | Tornacum | [Tournai](https://en.wikipedia.org/wiki/Tournai) | low | Kept from the 476 world, but Tornacum is Tournai. Ghent's own Latin names are Ganda and Gandavum, see below |
| `ghent` | german | Gent | [Ghent](https://en.wikipedia.org/wiki/Ghent) | high | The Dutch name; the older Ganda is Celtic for a confluence |
| `ghent` | english | Ghent | [Ghent](https://en.wiktionary.org/wiki/Ghent) | medium | The present county name is English, from Middle Dutch Ghent. Wiktionary also lists an Old English Gænt, which is not used |
| `boulogne` | latin | Gesoriacum | [Boulogne-sur-Mer](https://en.wikipedia.org/wiki/Boulogne-sur-Mer) | high | Renamed Bononia between the sack of Gesoriacum and 310, so the 476 world's older name is kept |
| `boulogne` | gallo_romance | Boulogne | [Boulogne-sur-Mer](https://en.wikipedia.org/wiki/Boulogne-sur-Mer) | high | From Bononia; the sur-Mer is an addition to tell it from Boulogne-Billancourt |
| `arras` | latin | Atrebates | [Arras](https://en.wikipedia.org/wiki/Arras) | high | The page also gives Nemetacum |
| `arras` | gallo_romance | Arras | [Arras](https://en.wikipedia.org/wiki/Arras) | high | First mentioned in the 12th century; the Dutch Atrecht is left out |

## Brittany

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| `rennes` | latin | Condate | [Rennes](https://en.wikipedia.org/wiki/Rennes) | high | The Gallic village named Condate |
| `rennes` | gallo_romance | Rennes | [Rennes](https://en.wikipedia.org/wiki/Rennes) | high | Present French name |
| `rennes` | brythonic | Roazhon | [Lexilogos](https://www.lexilogos.com/breton_onomastique.htm) | medium | The Breton name; Lexilogos lists it for the territory Bro Roazhon, the page also shows it as Rennes' Breton name |
| `nantes` | latin | Condevincum | [Nantes](https://en.wikipedia.org/wiki/Nantes) | high | The most common Latin form; Portus Namnetum came at the end of the Roman period |
| `nantes` | gallo_romance | Nantes | [Nantes](https://en.wikipedia.org/wiki/Nantes) | high | After the 6th century |
| `nantes` | brythonic | Naoned | [Nantes](https://en.wikipedia.org/wiki/Nantes) | medium | The Breton name; Gallo is Naunnt |
| `vannes` | latin | Darioritum | [Vannes](https://en.wikipedia.org/wiki/Vannes) | high | The Roman town of the Veneti |
| `vannes` | gallo_romance | Vannes | [Vannes](https://en.wikipedia.org/wiki/Vannes) | high | From the Veneti |
| `vannes` | brythonic | Gwened | [Vannes](https://en.wikipedia.org/wiki/Vannes) | high | The Breton name, also from the Veneti |
| `quimper` | latin | Osismii, main settlement Aquilonia | [Quimper](https://en.wikipedia.org/wiki/Quimper) | medium | The page gives Aquilonia and Corisopitum; Osismii is the tribe, kept from the 476 world |
| `quimper` | gallo_romance | Quimper | [Quimper](https://en.wikipedia.org/wiki/Quimper) | high | The French spelling of the Breton name |
| `quimper` | brythonic | Kemper | [Quimper](https://en.wikipedia.org/wiki/Quimper) | high | Breton kemper, a confluence, cognate with Welsh cymer |
| `st_brieuc` | latin | Coriosolites, main settlement Reginca | [Saint-Brieuc](https://en.wikipedia.org/wiki/Saint-Brieuc) | low | Kept from the 476 world; the page names neither |
| `st_brieuc` | gallo_romance | Saint-Brieuc | [Saint-Brieuc](https://en.wikipedia.org/wiki/Saint-Brieuc) | high | Named for the Welsh monk Brioc |
| `st_brieuc` | brythonic | Sant-Brieg | [Saint-Brieuc](https://en.wikipedia.org/wiki/Saint-Brieuc) | medium | The Breton name; Gallo is Saint-Berieu |

## Lotharingia, Alsace and the Rhine

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| `metz` | latin | Divodurum | [Metz](https://en.wikipedia.org/wiki/Metz) | high | Divodurum Mediomatricorum; Mettis from the 5th century |
| `metz` | gallo_romance | Metz | [Metz](https://en.wikipedia.org/wiki/Metz) | high | From Mettis |
| `verdun` | latin | Virodunum | [Verdun](https://en.wikipedia.org/wiki/Verdun) | medium | The page spells it Verodunum; the 476 world's Virodunum is the other common spelling |
| `verdun` | gallo_romance | Verdun | [Verdun](https://en.wikipedia.org/wiki/Verdun) | high | Present French name |
| `nancy` | latin | Leuci, main settlement Tullum | [Nancy](https://en.wikipedia.org/wiki/Nancy,_France) | medium | Kept from the 476 world: the county is the territory of the Leuci and Tullum is Toul, since Nancy was built about 1050 |
| `nancy` | gallo_romance | Nancy | [Nancy](https://en.wikipedia.org/wiki/Nancy,_France) | high | First attested as Nanciaco; the German Nanzig is left out |
| `strasbourg` | latin | Argentoratum | [Strasbourg](https://en.wikipedia.org/wiki/Strasbourg) | high | The Latinised Gaulish name |
| `strasbourg` | german | Straßburg | [Strasbourg](https://en.wikipedia.org/wiki/Strasbourg) | high | Gregory of Tours records quam nunc Strateburgum vocant about 590; the Germanic name means the town at the roads |
| `basel` | latin | Basilia | [Basel](https://en.wikipedia.org/wiki/Basel) | high | First recorded in 237 or 238 |
| `basel` | german | Basel | [Basel](https://en.wikipedia.org/wiki/Basel) | high | The present name |
| `aachen` | latin | Aquae Granni | [Aachen](https://en.wikipedia.org/wiki/Aachen) | high | The waters of Grannus |
| `aachen` | german | Aachen | [Aachen](https://en.wikipedia.org/wiki/Aachen) | high | From Old High German ahha, water |
| `trier` | latin | Augusta Treverorum | [Trier](https://en.wikipedia.org/wiki/Trier) | high | Founded about 16 BC |
| `trier` | german | Trier | [Trier](https://en.wikipedia.org/wiki/Trier) | high | From the Latin locative in Treveris |
| `luxembourg` | latin | Andethanna | [Luxembourg City](https://en.wikipedia.org/wiki/Luxembourg_City) | low | Kept from the 476 world; the page does not name it and the Roman station is not the later castle |
| `luxembourg` | german | Luxemburg | [Luxembourg City](https://en.wikipedia.org/wiki/Luxembourg_City) | high | Present county name. The castle Lucilinburhuc (963) was its first form; no ageing is set because the date of the change is not shown |
| `liege` | latin | Tungri, main settlement Atuatuca | [Liège](https://en.wikipedia.org/wiki/Li%C3%A8ge) | medium | Kept from the 476 world; the page gives Vicus Leudicus (558), Leodicum and Leodium instead |
| `liege` | gallo_romance | Liège | [Liège](https://en.wikipedia.org/wiki/Li%C3%A8ge) | high | The present name, with the grave accent since 1946 |
| `liege` | german | Lüttich | [Liège](https://en.wikipedia.org/wiki/Li%C3%A8ge) | medium | The German name; Middle Dutch ludic and ludeke are the earlier forms |
| `cologne` | latin | Colonia Agrippina | [Cologne](https://en.wikipedia.org/wiki/Cologne) | high | Colonia Claudia Ara Agrippinensium, with Agrippina kept only in Latin |
| `cologne` | german | Köln | [Cologne](https://en.wikipedia.org/wiki/Cologne) | high | From Colonia; Cologne is the French form used in English |

## The Low Countries and Frisia

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| `utrecht` | latin | Traiectum | [Utrecht](https://en.wikipedia.org/wiki/Utrecht) | high | The Roman fortress name |
| `utrecht` | german | Utrecht | [Utrecht](https://en.wikipedia.org/wiki/Utrecht) | high | Traiectum became Trecht, with the Old Dutch uut added; Latinised as Ultra Traiectum in the 11th century |
| `amsterdam` | latin | Flevum | [Amsterdam](https://en.wikipedia.org/wiki/Amsterdam) | low | Kept from the 476 world as the lake's name; Amsterdam is not recorded before 1275 |
| `amsterdam` | german | Amsterdam | [Amsterdam](https://en.wikipedia.org/wiki/Amsterdam) | high | Amestelledamme (1275), Aemsterdam (1327). No ageing is set: the place did not exist before the first form |
| `groningen` | latin | Frisii, main settlement Ezinge | [Groningen](https://en.wikipedia.org/wiki/Groningen_(city)) | low | Kept from the 476 world; Ezinge is an excavated settlement, not a recorded ancient name |
| `groningen` | german | Groningen | [Groningen](https://en.wikipedia.org/wiki/Groningen_(city)) | high | Groningi and Groninga in the 11th century, the oldest record is of 1040 |
| `bremen` | latin | Angrivarii, main settlement Fabiranum | [Bremen](https://en.wikipedia.org/wiki/Bremen) | low | Kept from the 476 world, where Fabiranum is Ptolemy's debated place; the page does not name it |
| `bremen` | german | Bremen | [Bremen](https://en.wikipedia.org/wiki/Bremen) | high | The present name; the page gives Breem as the Low German form, which is not used |

## Counties skipped

None. All 42 counties have an entry.

## Groups with nothing found

- `norse`: no Old Norse name for Rouen, Bayeux, Caen or any other county was found in the opened
  pages, so Normandy has none. The Icelandic Buslaraborg for Basel (12th century) is on the Basel
  page, but no Norse culture rules Basel, so it was left out.
- `gallo_romance` for Aachen, Trier, Strasbourg, Basel, Luxembourg, Cologne, Ghent, Utrecht,
  Amsterdam, Groningen and Bremen: French names exist for some (Aix-la-Chapelle, Trèves, Bâle,
  Cologne, Gand), but they were used by French writers about German- or Dutch-speaking places that
  were not held by French-speaking rulers. A Frankish county there keeps its present name
  instead of taking a French one, so Aachen stays Aachen in 800.
- `german` for the French-speaking west (Paris to Bourges, Champagne, Picardy, Artois, Brittany,
  Metz, Verdun and Nancy): German forms exist for some but were not looked up in a source that
  shows them as a spoken name of those places.
- `english` for every county but Ghent: no English medieval name was found other than Trèves,
  Basle and similar later forms, which the opened pages describe as traditional rather than
  recorded.
- `brythonic` for counties outside Brittany: none.

## 476 names changed

None of the Latin names changed. The five Breton counties would open the 476 start with their
Breton name instead of the 476 world's Latin one, because the 476 start gives them the
`brezhon` culture and the `brythonic` group has no start year:

| County | 476 name now | Opens as |
|---|---|---|
| `rennes` | Condate | Roazhon |
| `nantes` | Condevincum | Naoned |
| `vannes` | Darioritum | Gwened |
| `quimper` | Osismii, main settlement Aquilonia | Kemper |
| `st_brieuc` | Coriosolites, main settlement Reginca | Sant-Brieg |

The same happens in 451 and 493. Brittany was settled from Britain from about the 460s and the
Breton names are medieval. See Follow-ups.

## Doubtful identifications

- `ghent`: the 476 world names the county Tornacum, which is Tournai, about 50 km away. It was
  kept under rule 3 because the county has no recorded Roman town of its own. The Latin names of
  Ghent itself are Ganda and Gandavum (Wiktionary, Ghent).
- `laon`: Augusta Suessionum is generally identified with Soissons. The opened Laon page gives Alaudanum
  and Lugdunum Clavatum. It was kept from the 476 world.
- `bruges`, `luxembourg`, `amsterdam`, `groningen`, `bremen`, `st_brieuc`: the Latin county or
  main settlement name is kept from the 476 world and no opened page confirms it.
- `nancy`: Tullum is Toul. Nancy itself dates from about 1050, so before then the county's
  French name is shown for a town that did not exist.
- `verdun`: Virodunum against the Verodunum of the page.

## Follow-ups

- The five Breton counties would use Roman names in the earliest starts if `placeNameGroups.brythonic`
  in `data/place_names.js` had `from:500`. Their `openBefore` entry for 500 is already in this
  file and has no effect until then. This is a one-line change to a file this record does not
  write.

## Files that quote a changed name

No spec asserts a county name from these 42 counties that the table changes. Titles and prose that
name Metz, Le Mans, Aachen or Paris are authored text. The one file below carries a copy of the
476 world's names for a mod bookmark; it changes only if that bookmark takes the table.

tests/e2e/fixtures/bookmarks/proof-mod.json: Lower Orna, Middle Liger, Menapian coast, Tornacum area, Condate, Condevincum, Darioritum, Western Armorica, Northern Armorican coast, Mosella uplands, Treveran uplands, Middle Mosa
