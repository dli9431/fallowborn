# Place names: Byzantium and the Balkans

Region file: `data/place_names_byzantium.js`, 38 of the 43 counties of Thrace, Greece, Anatolia, Cilicia, Cyprus and the Balkans. The five others are listed under "Counties skipped".

Every line reads: county id, group, name, source, confidence, note. The sources are Wikipedia articles that were opened and read for the name history, each of which cites its own primary sources. Wikipedia points to the evidence and is not the evidence, so a name its article gives with no date or citation is marked medium or low. "Game data" means the name already in `data/counties.js`, `data/county_names_476.js`, `data/settlement_heads_476.js`, `data/geographies.js` or the 476 region files, kept under rule 3 and not looked up again in Pleiades.

How the entries were chosen:

- The greek entry is the name the game gives the county today, in the spelling familiar in English (Constantinople, Adrianople, Thessalonica), as for Constantinople in the card. Where the 476 world uses a Latin spelling for a county whose main culture is Greek (Hadrianopolis, Iconium, Ephesus), that spelling moves to the latin entry and the greek entry takes the Greek form. The 476 names changed are listed below.
- The latin entry is the Roman name, given only where it differs from the greek one.
- The county's present name in another group's language goes to that group when it is a medieval form (Skopje, Plovdiv, Zadar). Where the present name is first recorded late or only after the Ottoman conquest (Silistra, Sofia, Pliska), an older recorded form is used.
- Names recorded only as the label of a language link, or from a source that was not opened, are left out.

## Entries

constantinople | latin | Constantinopolis | https://en.wikipedia.org/wiki/Names_of_Istanbul | high | Official name through the Byzantine period.
constantinople | greek | Constantinople | https://en.wikipedia.org/wiki/Names_of_Istanbul | high | The familiar English name; Konstantinoupolis, first attested under Theodosius II.
constantinople | arabic | Qustantiniyya | https://en.wikipedia.org/wiki/Names_of_Istanbul | high | al-Qustantiniyya, the name across the Islamic world.
constantinople | armenian | Polis | https://en.wikipedia.org/wiki/Names_of_Istanbul | medium | Armenian form of the Greek "the City"; Bolis in Western Armenian.
constantinople | slavic | Tsarigrad | https://en.wikipedia.org/wiki/Names_of_Istanbul | medium | Tsarigrad or Tsargrad, "city of the emperor", the Slavic form; no date given.
constantinople | norse | Miklagard | https://en.wikipedia.org/wiki/Names_of_Istanbul | high | Mikligardr in the sagas, used by the Varangians.
constantinople | turkic | Kostantiniyye | https://en.wikipedia.org/wiki/Names_of_Istanbul | medium | Ottoman name after 1453; Istanbul is attested from the 10th century in Arabic and Armenian sources and is not used.
adrianople | latin | Hadrianopolis | https://en.wikipedia.org/wiki/Edirne | high | Game data (476); founded by Hadrian.
adrianople | greek | Adrianople | game data (counties.js); https://en.wikipedia.org/wiki/Edirne | high | The Greek Adrianoupolis in English form.
adrianople | slavic | Odrin | https://en.wikipedia.org/wiki/Edirne | low | The Bulgarian name; the article gives no date or source, so its medieval use is not shown.
adrianople | turkic | Edrine | https://en.wikipedia.org/wiki/Edirne | low | Ottoman form derived from the Greek name; Edirne is the 1928 spelling and is not used.
thessaloniki | greek | Thessalonica | game data (counties.js); https://en.wikipedia.org/wiki/Thessaloniki | high | Greek Thessaloniki; Thessalonica is the form the game has used for every start.
thessaloniki | slavic | Solun | https://en.wikipedia.org/wiki/Thessaloniki | high | Old Church Slavonic Solunu, from Greek Saloniki.
thessaloniki | arabic | Salunik | https://en.wikipedia.org/wiki/Thessaloniki | high | Recorded by al-Idrisi in the 12th century.
serres | latin | Serrhae | game data (476); https://en.wikipedia.org/wiki/Serres | medium | The article gives the Latin plural as Serrae and the Greek as Serrai; Serrhae is kept from the 476 world.
serres | greek | Serres | game data (counties.js); https://en.wikipedia.org/wiki/Serres | high | Greek Serrai, in the form the game uses.
serres | turkic | Siroz | https://en.wikipedia.org/wiki/Serres | medium | Ottoman Turkish form, cited to the Encyclopaedia of Islam.
larissa | greek | Larissa | game data (counties.js); https://en.wikipedia.org/wiki/Larissa | high | Same in Greek and Latin.
larissa | turkic | Yenisehir | https://en.wikipedia.org/wiki/Larissa | medium | Yenisehir-i Fenari, Ottoman; the article gives no date.
sparta | latin | Lacedaemonia | https://en.wikipedia.org/wiki/Sparta | medium | Orosius calls it Lacedaemonia civitas in the 5th century; a region name used for the city.
sparta | greek | Sparta | game data (counties.js); https://en.wikipedia.org/wiki/Sparta | high | Lakedaimon is the name of the state.
ioannina | latin | Epirus, main settlement Dodona | game data (county_names_476.js, settlement_heads_476.js) | medium | The Roman region and its oracle town, as in 476.
dyrrachion | latin | Dyrrachium | https://en.wikipedia.org/wiki/Dyrrachium | high | Sole Roman name after 229 BC.
dyrrachion | greek | Dyrrachion | game data (counties.js); https://en.wikipedia.org/wiki/Dyrrachium | high | Greek Dyrrhachion.
dyrrachion | italian | Durazzo | https://en.wikipedia.org/wiki/Dyrrachium | medium | Derived from Dyrrachium; the article gives no date.
dyrrachion | slavic | Drac | https://en.wikipedia.org/wiki/Dyrrachium | low | South Slavic Drac with a caron; the article gives no date.
candia | greek | Gortyna, then Chandax from 826 | https://en.wikipedia.org/wiki/Heraklion | high | Gortyna was the capital before the Arab conquest; the Emirate chose its castle in 824 and fortified it from 825, and Greeks rendered its name Chandax.
candia | arabic | Rabd al-Khandaq | https://en.wikipedia.org/wiki/Heraklion | high | "Castle of the moat", named by the Andalusi exiles of 824.
candia | italian | Candia | game data (counties.js); https://en.wikipedia.org/wiki/Heraklion | high | Venetian form of Chandax after 1204.
nicosia | greek | Leucosia | https://en.wikipedia.org/wiki/Nicosia | medium | Byzantine Greek form; earlier Ledra and Leuteon are not dated closely enough to use. Replaces the 451 to 634 name Tamassos, a different town.
nicosia | armenian | Nikosia | https://en.wikipedia.org/wiki/Nicosia | medium | Local Armenian rendering.
nicosia | arabic | Nikusiya | https://en.wikipedia.org/wiki/Nicosia | medium | Cypriot Arabic rendering.
nicaea | greek | Nicaea | game data (counties.js); https://en.wikipedia.org/wiki/%C4%B0znik | high | Greek Nikaia.
nicaea | arabic | Niqiyya | https://en.wikipedia.org/wiki/%C4%B0znik | medium | Arabic sources write it Nikiye; spelled here in the plain form of the Arabic.
nicaea | turkic | Iznik | https://en.wikipedia.org/wiki/%C4%B0znik | medium | From Greek eis Nikaian; Ibn Battuta writes Yiznik about 1331.
dorylaion | latin | Dorylaeum | game data (476) | medium | Roman name.
dorylaion | greek | Dorylaion | game data (counties.js) | medium | Greek form the game uses.
dorylaion | turkic | Sultanonu | https://en.wikipedia.org/wiki/Eski%C5%9Fehir | medium | Seljuk-era name; Eskisehir is documented only from the late 15th century.
ancyra | greek | Ancyra | game data (counties.js); https://en.wikipedia.org/wiki/Ankara | high | Greek Ankyra.
ancyra | arabic | Qalat as-Salasil | https://en.wikipedia.org/wiki/Ankara | medium | "Fortress of the chains", the name Arabic sources gave it when the Arabs took it in 654.
ancyra | turkic | Enguru | https://en.wikipedia.org/wiki/Ankara | low | Ottoman Turkish Enguru; Ankara is the 1923 official name and is not used.
amorion | latin | Amorium | game data (476); https://en.wikipedia.org/wiki/Amorium | medium | Latin form.
amorion | greek | Amorion | game data (counties.js); https://en.wikipedia.org/wiki/Amorium | high | Greek Amorion.
amorion | arabic | Ammuriya | https://en.wikipedia.org/wiki/Amorium | high | Arabic Ammuriya in the Arabic sources, cited to the Encyclopaedia of Islam.
smyrna | greek | Smyrna | game data (counties.js); https://en.wikipedia.org/wiki/%C4%B0zmir | high | Greek and Roman name.
smyrna | turkic | Izmir | https://en.wikipedia.org/wiki/%C4%B0zmir | low | The article says Izmir derives from the Western forms and marks that claim as unsourced; its medieval use is plausible but not shown.
ephesos | latin | Ephesus | game data (476) | medium | Latin form.
ephesos | greek | Ephesos | game data (counties.js) | high | Greek form.
ephesos | turkic | Ayasuluk | https://en.wikipedia.org/wiki/Sel%C3%A7uk | medium | From Greek Hagios Theologos; the article gives no date for its first use by the Turks.
attaleia | latin | Attalea | game data (476); https://en.wikipedia.org/wiki/Antalya | medium | The article writes the Latin as Attalia; the 476 spelling is kept.
attaleia | greek | Attaleia | game data (counties.js); https://en.wikipedia.org/wiki/Antalya | high | Founded by Attalos II.
attaleia | turkic | Antalya | https://en.wikipedia.org/wiki/Antalya | medium | Greek name evolved through Turkish Adalia to Antalya; no dates given.
ikonion | latin | Iconium | game data (476); https://en.wikipedia.org/wiki/Konya | high | Latin form.
ikonion | greek | Ikonion | game data (counties.js); https://en.wikipedia.org/wiki/Konya | high | Greek Ikonion.
ikonion | turkic | Konya | https://en.wikipedia.org/wiki/Konya | medium | The article says the city was called Iconium into Seljuk times and does not date Konya.
caesarea | greek | Caesarea | game data (counties.js); https://en.wikipedia.org/wiki/Kayseri | high | Greek Kaisareia; earlier Mazaka.
caesarea | arabic | Qaysariyya | https://en.wikipedia.org/wiki/Kayseri | medium | Arabic form taken from the Latin.
caesarea | turkic | Kayseri | https://en.wikipedia.org/wiki/Kayseri | medium | Turkish adaptation of the Arabic; no date given.
sebasteia | latin | Sebastea | game data (476); https://en.wikipedia.org/wiki/Sivas | high | Latinised Greek.
sebasteia | greek | Sebasteia | game data (counties.js); https://en.wikipedia.org/wiki/Sivas | high | Koine Greek.
sebasteia | armenian | Sebastia | https://en.wikipedia.org/wiki/Sivas | high | Armenian form, in use today.
sebasteia | turkic | Sivas | https://en.wikipedia.org/wiki/Sivas | medium | Turkish form of Sebasteia; no date given.
trebizond | latin | Trapezus | game data (476); https://en.wikipedia.org/wiki/Trabzon | high | Latinised Trapezous.
trebizond | greek | Trebizond | game data (counties.js); https://en.wikipedia.org/wiki/Trabzon | medium | The familiar English name goes to greek, as for Constantinople; the plain Greek form is Trapezous.
trebizond | armenian | Trapizon | https://en.wikipedia.org/wiki/Trabzon | medium | Armenian form.
trebizond | georgian | Trapizoni | https://en.wikipedia.org/wiki/Trabzon | medium | Georgian form; Georgia held the city after 1204.
trebizond | turkic | Trabzon | https://en.wikipedia.org/wiki/Trabzon | medium | Turkish form of Trapezous, not a modern renaming.
tarsos | greek | Tarsos | game data (counties.js); https://en.wikipedia.org/wiki/Tarsus,_Mersin | high | Greek Tarsos.
tarsos | arabic | Tarsus | https://en.wikipedia.org/wiki/Tarsus,_Mersin | high | Arabic Tarsus.
tarsos | armenian | Tarson | https://en.wikipedia.org/wiki/Tarsus,_Mersin | high | Eastern Armenian Tarson (Darson in Western Armenian).
adana | greek | Adana | game data (counties.js); https://en.wikipedia.org/wiki/Adana | high | Greek Adana.
adana | armenian | Atana | https://en.wikipedia.org/wiki/Adana | high | Armenian form given in the article.
pliska | latin | Abritus | game data (476) | low | Abritus lies near Razgrad, not at Pliska; the 476 world uses it for the county.
pliska | greek | Pliskova | https://en.wikipedia.org/wiki/Pliska | medium | Medieval Greek form for the capture in Basil II's campaigns, cited to the Oxford Dictionary of Byzantium.
pliska | slavic | Pliska | game data (counties.js); https://en.wikipedia.org/wiki/Pliska | medium | Old Bulgarian Pliskov is the medieval spelling; Pliska is kept as the familiar name.
silistra | latin | Durostorum | game data (476); https://en.wikipedia.org/wiki/Silistra | high | Roman fort and town.
silistra | greek | Dorostolon, then Dristra from 1000 | https://en.wikipedia.org/wiki/Silistra | medium | Dorostolon is read from the titles of the battle articles; the article gives Dristra as the Byzantine name from 1001.
silistra | slavic | Drastar | https://en.wikipedia.org/wiki/Silistra | medium | Medieval Bulgarian; the article says the town was called Drastar after 1186 and does not document Silistra before the Ottoman period.
silistra | turkic | Silistre | https://en.wikipedia.org/wiki/Silistra | low | Ottoman form; the article cites a record of 1570.
vidin | latin | (none) | game data (476); https://en.wikipedia.org/wiki/Vidin | high | The Roman fort was Bononia, but Bologna holds that name in the latin group and no other Latin form was found, so the entry is left out. The 476 world's own dated name still shows Bononia.
vidin | greek | Vidyne | https://en.wikipedia.org/wiki/Vidin | high | Anna Komnene's form in the Alexiad.
vidin | slavic | Vidin | game data (counties.js); https://en.wikipedia.org/wiki/Vidin | medium | From Slavic Badin or Bdin; the article gives no date.
vidin | hungarian | Bodony | https://en.wikipedia.org/wiki/Vidin | high | The name during the Hungarian occupation of 1365 to 1369.
serdica | latin | Serdica | game data (476); https://en.wikipedia.org/wiki/Sofia | high | Latin and Thracian name.
serdica | slavic | Sredets, then Sofia from 1358 | https://en.wikipedia.org/wiki/Sofia | medium | Sredets from 809 (Khan Krum); Sofia first appears in a Ragusan document of about 1359, so 1358 is approximate.
philippopolis | greek | Philippopolis | game data (counties.js); https://en.wikipedia.org/wiki/Plovdiv | high | Named after Philip; the Latin form is the same.
philippopolis | slavic | Plovdiv | https://en.wikipedia.org/wiki/Plovdiv | high | Slavic forms from the 9th century, from Pulpudeva.
philippopolis | turkic | Filibe | https://en.wikipedia.org/wiki/Plovdiv | high | Ottoman, from Philip; a document of 1448 uses it.
skopje | latin | Scupi | game data (476); https://en.wikipedia.org/wiki/Skopje | high | Ptolemy, about 150.
skopje | slavic | Skopje | game data (counties.js); https://en.wikipedia.org/wiki/Skopje | high | The medieval name.
skopje | turkic | Uskub | https://en.wikipedia.org/wiki/Skopje | high | Ottoman Usküb.
ohrid | latin | Lychnidus | game data (476); https://en.wikipedia.org/wiki/Ohrid | high | Latin form.
ohrid | greek | Lychnidos, then Achrida from 878 | https://en.wikipedia.org/wiki/Ohrid | medium | Byzantine writers use Achrida or Achris; the year is approximate, taken from the first record of the Slavic name in 879.
ohrid | slavic | Ohrid | game data (counties.js); https://en.wikipedia.org/wiki/Ohrid | high | First appears in 879.
ras | latin | Dardania, main settlement Arsa | game data (county_names_476.js, settlement_heads_476.js) | medium | The Roman province, as in 476.
ras | slavic | Raška | game data (counties.js) | medium | The Catepanate of Ras (971 to 976) and the later principalities use the name; opened for the titles only.
kotor | latin | Acruvium | game data (476); https://en.wikipedia.org/wiki/Kotor | high | Roman name, first mentioned in 168 BC.
kotor | greek | Dekatera | https://en.wikipedia.org/wiki/Kotor | medium | The Byzantine name of the early Middle Ages.
kotor | italian | Cattaro | https://en.wikipedia.org/wiki/Kotor | medium | Used in Latin-script sources of the 14th century and under Venice.
kotor | slavic | Kotor | game data (counties.js); https://en.wikipedia.org/wiki/Kotor | high | Serbian sources of the 14th century.
bosna | latin | Hedum, main settlement Aquae Sulphurae | game data (county_names_476.js, settlement_heads_476.js) | low | Roman identification kept from 476; not looked up again.
bosna | greek | Bosona | https://en.wikipedia.org/wiki/Bosnia_and_Herzegovina | high | De Administrando Imperio, 948 to 952.
bosna | slavic | Bosna | game data (counties.js); https://en.wikipedia.org/wiki/Bosnia_and_Herzegovina | high | From the river Bosna.
knin | latin | Burnum | game data (476); https://en.wikipedia.org/wiki/Knin | low | Burnum is a Roman town 18 km away near Kistanje, not Knin; the article gives Tinum as the Latin name of the see. Burnum is kept as the 476 stand-in.
knin | italian | Tenin | https://en.wikipedia.org/wiki/Knin | medium | Medieval Italian name.
knin | hungarian | Tinin | https://en.wikipedia.org/wiki/Knin | medium | Medieval Hungarian name.
knin | slavic | Knin | game data (counties.js); https://en.wikipedia.org/wiki/Knin | high | First named in De Administrando Imperio.
split | latin | Salona, then Spalatum from 649 | https://en.wikipedia.org/wiki/Split,_Croatia | medium | Salona is the 476 name; the article gives Spalatum as the Latin name of the town at the palace. 649 is the closing year the 476 world gives its names and is approximate.
split | greek | Aspalathos | https://en.wikipedia.org/wiki/Split,_Croatia | high | Greek Aspalathos.
split | italian | Spalato | https://en.wikipedia.org/wiki/Split,_Croatia | high | Venetian and Italian name.
split | slavic | Split | game data (counties.js); https://en.wikipedia.org/wiki/Split,_Croatia | medium | From Spaleto, recorded from the 10th century, through Splet and Spljet.
zadar | latin | Iader | game data (476); https://en.wikipedia.org/wiki/Zadar | high | Roman name.
zadar | greek | Diadora | https://en.wikipedia.org/wiki/Zadar | medium | The form in De Administrando Imperio, a probable misreading of di Iadora.
zadar | arabic | Jadara | https://en.wikipedia.org/wiki/Zadar | high | al-Idrisi, 12th century.
zadar | gallo_romance | Jadres | https://en.wikipedia.org/wiki/Zadar | high | Old French in Villehardouin, 1202.
zadar | italian | Zara | https://en.wikipedia.org/wiki/Zadar | low | Venetian and Italian; the article dates it to the 15th century with a citation-needed tag, but Dalmatian speech had Zadra earlier.
zadar | hungarian | Zára | https://en.wikipedia.org/wiki/Zadar | medium | Hungarian form; the article gives no date.
zadar | slavic | Zadar | game data (counties.js); https://en.wikipedia.org/wiki/Zadar | high | Recorded as Zader in the 12th century.
zagreb | latin | Andautonia | game data (476); https://en.wikipedia.org/wiki/Zagreb | low | Andautonia is the Roman town at Scitarjevo, not a name for Zagreb itself; kept as the 476 stand-in.
zagreb | slavic | Zagreb | game data (counties.js); https://en.wikipedia.org/wiki/Zagreb | medium | The diocese of Zagreb is recorded in 1134 and the see was founded in 1094; no earlier Slavic name is known.
sisak | latin | Siscia | game data (476); https://en.wikipedia.org/wiki/Sisak | high | Roman name.
sisak | greek | Siskia | https://en.wikipedia.org/wiki/Sisak | medium | Greek writers.
sisak | hungarian | Sziszek | https://en.wikipedia.org/wiki/Sisak | low | The article gives no date.
sisak | slavic | Sisak | game data (counties.js); https://en.wikipedia.org/wiki/Sisak | medium | The article gives no early Croatian form.

## Counties skipped

athens: the greek name Athens is already the game's name, and no name in another group was found in the pages opened. The medieval Setines forms are mentioned without a language or a date.
thebes: no medieval name was found; the page gives only the Ottoman Istefe of 1458, after the period.
korinth: the page opened was a disambiguation page and gave no names.
sinope: the pages opened give Greek and Latin names and only the current Turkish Sinop, so no group could be added.
sardis: no source was opened; nothing is recorded here beyond the greek name the game already has.

## Groups with nothing found

latin for vidin: Bononia is held by Bologna in the same group (data/place_names_italy.js), and a distinguishing Latin form was not found.
hungarian: no recorded name for Constantinople, Thessalonica or the Greek and Anatolian counties. Hungarian entries exist only for Vidin, Knin, Zadar and Sisak.
persian, syriac and coptic: none of these counties has a name from them in the pages opened.
armenian: Cilicia, Sebasteia, Trebizond, Constantinople and Nicosia only; the Armenian names for Caesarea and Ancyra were not found.
arabic: Qustantiniyya, Salunik, Niqiyya, Ammuriya, Qaysariyya, Tarsus, Nikusiya, Jadara and Rabd al-Khandaq only. The Arabic names of Ikonion (Quniya), Sebasteia (Siwas), Sinope and Antalya appear only as language-link labels or in sources not opened, so they were left out.

## The 476 names changed

These are names the starts show today that the table replaces, with the start where each appears. All follow from the greek, slavic and italian groups being named by the county's main culture.

451, 476, 493, 568, 634 (greek main culture): Hadrianopolis becomes Adrianople; Serrhae becomes Serres; Dyrrachium becomes Dyrrachion; Dorylaeum becomes Dorylaion; Amorium becomes Amorion; Ephesus becomes Ephesos; Attalea becomes Attaleia; Iconium becomes Ikonion; Sebastea becomes Sebasteia; Trapezus becomes Trebizond; Tarsus becomes Tarsos; Tamassos becomes Leucosia; Lychnidus becomes Lychnidos; Epirus interior becomes Epirus with the main settlement Dodona (before 879, every start).
493, 568, 634: Upper Ibar district becomes Dardania with the main settlement Arsa. Bosna valley communities (451 to 634) becomes Hedum with the main settlement Aquae Sulphurae.
711: Pliska district becomes Pliska; Sava settlements becomes Zagreb; Rascia becomes Raška; Ioannina becomes Epirus with the main settlement Dodona; Tarsos becomes Tarson and Adana becomes Atana (armenian main culture); Zadar becomes Iader and Split becomes Spalatum (roman main culture).
800: Ohrid becomes Lychnidos; Ioannina becomes Epirus; Tarsos becomes Tarsus (arabic main culture); Kotor becomes Cattaro, Split becomes Spalato and Zadar becomes Zara (italian main culture).
867 onward: Candia becomes Chandax (greek main culture); Ioannina stays Epirus until 879.
1096, 1241: Silistra becomes Drastar; Philippopolis becomes Plovdiv; Serdica becomes Sredets; Nicosia becomes Leucosia; Candia becomes Chandax; Sebasteia becomes Sebastia in 1096 (armenian main culture); Tarsos becomes Tarson and Adana becomes Atana in 1241.

## Doubtful identifications

Pliska and Abritus, Knin and Burnum, and Zagreb and Andautonia are 476 stand-ins for a nearby Roman site; they are kept and marked low. Bosna and Hedum is carried over from 476 without a new look-up. Ioannina has no greek entry, because the town is first recorded in 879 and a Greek name for the Roman region was not found; the county opens with Epirus before that year and keeps its present name after. Ras has no greek entry for the same reason and opens as Dardania before 700.

Files that quote a changed name:
None. No file under tests/e2e/specs or tests/e2e/support expects any of the names above. The fixtures under tests/e2e/fixtures that contain them (the frozen bookmark copies in bookmark-composition/native-before-shared, tests/e2e/fixtures/authoring/world-451-corrections-c.json, tests/e2e/fixtures/bookmarks/proof-mod.json and the court, settlement, dune and harbor fixtures) hold the names as world data, not as expected values.
