# Place names: Scandinavia, Finland and the Baltic

The table is `data/place_names_baltic.js`. It covers 32 of the 33 assigned counties. Each line is
county id, group, name, source, confidence and a note. Pages marked "opened" were read for this
record. Wikipedia pages are pointers to the sources they cite, so a name that rests on one page
alone is marked medium or low.

## Method

- Rule: a living Scandinavian, Finnish, Estonian or Latvian name goes unchanged to the group whose
  language it comes from. Those lines use the name the game already shows for the county
  (`data/counties.js`) and add no new historical claim, so they are high confidence.
- The `norse` group starts in 750. Before that year a Norse county keeps the name its world gives
  it, because no Scandinavian name from before 750 was found in an opened source. The `baltic` and
  `finnic` groups have no start year, so Baltic and Finnic counties open every start with the
  entry listed below, even though some of those names, such as Riga, are younger than the earliest
  starts.
- No `openBefore` is set. No county has an early name of its own that an opened source records.
- Latin has no entries. The game uses no Ptolemy or Jordanes name for these counties.

## Norway

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| agder | norse | Agder | game name | high | Region, so the main settlement is left alone |
| stavanger | norse | Stavanger | game name | high | |
| bergen | norse | Bergen | game name | high | |
| oslo | norse | Oslo | game name | high | |
| tonsberg | norse | Tønsberg | game name | high | |
| trondheim | norse | Trondheim until 996, then Nidaros until about 1500, then Trondheim | https://en.wikipedia.org/wiki/Trondheim (opened) | medium | The town was founded in 997 as Kaupangen and soon called Nidaros; the page says the name was shortened to Þróndheimr in the late Middle Ages, with no year. 1500 is approximate. The 1241 start already names the main settlement Nidaros |
| halogaland | norse | Hålogaland | game name | high | Region, so the main settlement is left alone |

## Sweden

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| uppsala | norse | Uppsala | game name | high | |
| birka | norse | Birka | game name | high | |
| skara | norse | Skara | game name | high | |
| vaxjo | norse | Växjö | game name | high | |
| kalmar | norse | Kalmar | game name | high | |
| visby | norse | Visby | game name | high | |
| norrland | norse | Norrland | game name | high | Its main culture is Sami in some starts; no Sami name for the region was found, so Sami rule keeps the world's name |

## Denmark

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| arhus | norse | Århus | game name | high | |
| viborg | norse | Viborg | game name | high | |
| hedeby | norse | Hedeby | game name; https://en.wikipedia.org/wiki/Hedeby (opened) | high | The page gives Heiðabýr as the Old Norse form and Haithabu as modern German scholarship, so German has no entry |
| ribe | norse | Ribe | game name | high | |
| roskilde | norse | Roskilde | game name | high | |
| lund | norse | Lund | game name | high | |

## Prussia and Lithuania

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| sambia | german | Samland | https://en.wikipedia.org/wiki/Sambia_Peninsula (opened) | medium | The page says Germanic languages call the peninsula Samland and Polish and Latin call it Sambia. The medieval spelling was not checked, so Samland is the familiar form |
| natangia | german | Natangen | https://de.wikipedia.org/wiki/Natangen (opened) | medium | The page cites Teutonic Order forms: Notangia 1231, Natania 1249, Natangen 1263, Notungia or Natangia 1284 |
| samogitia | baltic | Žemaitija | https://en.wikipedia.org/wiki/Samogitia (opened) | medium | The Lithuanian name; the page gives no date for it |
| samogitia | german | Sameiten | https://en.wikipedia.org/wiki/Samogitia (opened) | medium | The page gives Middle High German Sameiten or Samaythen |
| vilnius | baltic | Vilnius | game name | high | |
| vilnius | slavic | Wilno | https://en.wikipedia.org/wiki/Vilnius (opened) | medium | The page dates the Latin Vilna to Gediminas' letter of 1323 and quotes "Datum Wilno" in a letter of 1325; Wilno is still the Polish name |

## Livonia and Estonia

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| riga | baltic | Riga | https://en.wikipedia.org/wiki/Riga (opened) | high | The page says Riga was founded in 1201 and gives Riga as the German, Latin and Russian form too, so those groups have no separate entry |
| jersika | baltic | Jersika | game name | high | |
| tallinn | finnic | Tallinn | https://en.wikipedia.org/wiki/Tallinn (opened) | medium | Estonian Tallinn is probably from Taani-linna, Danish castle, so it is younger than the Danish conquest of 1219 |
| tallinn | norse | Lyndanisse until 1219, then Reval | https://en.wikipedia.org/wiki/Tallinn (opened) | low | The page gives Danish Lyndanisse (Lindanisa in Henry of Livonia) used by Scandinavians up to the 13th century, and Reval in Scandinavian and German languages soon after 1219 |
| tallinn | german | Reval | https://en.wikipedia.org/wiki/Tallinn (opened) | medium | Latin Revalia; used from the 13th century until the 20th |
| tallinn | slavic | Kolyvan | https://en.wikipedia.org/wiki/Tallinn (opened); https://en.wikipedia.org/wiki/Kolyvan (opened) | medium | East Slavic chronicles; a web search found a chronicle entry for 1223 that was not opened in its original |
| tartu | finnic | Tartu | https://en.wikipedia.org/wiki/Tartu (opened) | high | Estonian Tarbatu is the earliest recorded form and Tartu derives from it |
| tartu | german | Dorpat | https://en.wikipedia.org/wiki/Tartu (opened) | high | German, Swedish and Polish name from the 13th century |
| tartu | slavic | Yuryev | https://en.wikipedia.org/wiki/Tartu (opened) | medium | Yaroslav the Wise built a fort about 1030 and named it Yuryev. Some scholars question whether the Rus chronicles' Yuryev was Tartu |

## Finland and Karelia

| County | Group | Name | Source | Confidence | Note |
|---|---|---|---|---|---|
| turku | finnic | Turku | https://en.wikipedia.org/wiki/Turku (opened) | high | Turku had become the town's name by the Middle Ages |
| turku | norse | Åbo | https://en.wikipedia.org/wiki/Turku (opened) | high | The Swedish name; the Latin Aboa is first recorded in the papal bull of 23 January 1229 |
| hame | finnic | Häme | https://en.wikipedia.org/wiki/Tavastia (opened) | high | |
| hame | norse | Tavastland | https://en.wikipedia.org/wiki/Tavastia (opened) | medium | The Swedish name |
| savo | finnic | Savo | https://en.wikipedia.org/wiki/Savonia_(historical_province) (opened) | high | |
| savo | norse | Savolax | https://en.wikipedia.org/wiki/Savonia_(historical_province) (opened) | medium | The Swedish name; Savo was part of Sweden from the late 13th century |
| kexholm | finnic | Käkisalmi | https://en.wikipedia.org/wiki/Priozersk (opened) | medium | The Karelian and Finnish name "in the Middle Ages"; the 1241 start already calls its main settlement Käkisalmi |
| kexholm | norse | Kexholm | https://en.wikipedia.org/wiki/Priozersk (opened) | medium | The Swedish name; a web search dates the first Swedish record of the fortress to 1294 or 1295 |
| kexholm | slavic | Korela | https://en.wikipedia.org/wiki/Priozersk (opened) | high | First recorded in a Novgorod chronicle of 1143 |

## Counties skipped

- torne_district: the world names it "Northern Gulf river communities". No medieval name of the
  Torne valley was found in an opened source, and the town of Tornio is far later, so the county
  keeps the world's name.

## Groups with nothing found

- Natangia and Sambia have no `baltic` entry. The Prussian language left no records of its own,
  and the names in the sources are Latin and Order forms. Their early starts keep the world's
  descriptions.
- Jersika has no `german` or `slavic` entry. Wikipedia lists German Gerzika and Latin Gercike
  from Henry of Livonia, and Russian chronicles call the region Lotygola, but the forms were not
  checked in the chronicle texts.
- Norrland and Torne district have no Sami (`finnic`) entry.
- No Norse county has an entry before 750 and none has a Latin entry.
- Oslo, Bergen, Birka, Hedeby and Lund were founded or grew after the earliest starts. In those
  starts the Norse group is not yet in use, so the world's name stays.

## 476 names changed

None. `data/county_names_476.js` and `data/settlement_heads_476.js` hold no name for these counties.

## Names that will change in some start

County names that change in the starts whose main culture is Baltic or Finnic, because those
groups are in use from the first year:

- samogitia: Lower Nemunas (451, 476, 568) and Samogitia (1096, 1241) become Žemaitija
- vilnius: Neris district becomes Vilnius
- riga: Lower Daugava becomes Riga
- jersika: Middle Daugava becomes Jersika
- tallinn: Northern Estonian coast becomes Tallinn
- tartu: Emajogi communities becomes Tartu
- turku: Southwestern Finnish coast becomes Turku
- hame: Inland Finnish lakes becomes Häme
- savo: Eastern Finnish lakes becomes Savo
- kexholm: Western Ladoga shore (451, 476) and Kexholm (1096, 1241) become Käkisalmi
- trondheim: Trondheim becomes Nidaros in the starts from 1066

Norse counties in starts before 750 keep their names. The Norse entries in later starts equal the
names those starts already show, apart from Trondheim.

## Doubtful identifications

- Rafala, the Old Norse name in Njal's saga, may be the county of Revala rather than the town,
  so it is not used.
- The Estonian name Lindanise was not found in an opened source and is not used.
- The end year of Nidaros as the town's usual name is approximate.

## Files that quote a changed name

No file under tests/e2e/ expects one of these names from the running game. The authoring fixtures
`tests/e2e/fixtures/authoring/dune-contracts.json` and `harbor-contracts.json` define their own
geographies, and the frozen copies under `tests/e2e/fixtures/bookmark-composition/` are source
snapshots, so neither is a name expectation.
