# Place names by ruling culture: Egypt, Syria, Iraq and Arabia

The table is data/place_names_near_east.js. It names 41 counties for each group that ruled, settled or wrote about them. Nothing loads it until the place-name tables join the game's script order; the format is in docs/MODDING.md (Place names by ruling culture).

Each line gives the county id, the group, the name, the source page that was opened, the confidence and a short note. Encyclopedia pages are pointers to the primary sources they quote (Ptolemy, Pliny, Strabo, Ammianus, al-Hamdani, the Quran); a name that rests on the page alone is marked medium or low. Arabic names are plain spellings of the medieval forms without marks. Abbreviations: W = https://en.wikipedia.org/wiki/ plus the page name; LW = https://la.wikipedia.org/wiki/ plus the page name.

How the table opens a world: a county opens with the name of its main culture's group. Where that group has no entry, openBefore names the entry used before a year. In Arabia that entry is the arabic one, because the Arabic names are attested before 632 or plainly older (stated per county below). Arabia's early main cultures are dated cultures, so those counties use the year 650; the name is the same whether or not the dated culture is known when the world is prepared.

## Egypt and the oases

- alexandria, latin, Alexandria, W/Alexandria, high, Alexandrea ad Aegyptum in Latin; the familiar name.
- alexandria, greek, Alexandria, W/Alexandria, high, Founded 331 BC.
- alexandria, coptic, Rakoti, W/Alexandria, medium, Bohairic Coptic name of the old settlement Rhakotis.
- alexandria, arabic, al-Iskandariya, W/Alexandria, high, Arabic form after the conquest of 641.
- rosetta, greek, Bolbitine, W/Rashid,_Egypt, high, The ancient town on the site.
- rosetta, arabic, Rashid, W/Rashid,_Egypt, medium, Founded about the 9th century; an Umayyad stronghold stood in 749. openBefore 800 uses Bolbitine.
- fustat, greek, Babylon, W/Fustat, medium, The Roman fortress of Babylon beside which Fustat was founded in 641. openBefore 641 uses it.
- fustat, arabic, Fustat, W/Fustat, high, Founded 641; until 968, then al-Qahira.
- fustat, arabic, al-Qahira, W/Cairo, medium, Cairo was founded in 969 and replaced Fustat as the centre; it is not a rename of one place, so the county takes the new capital's name. Its head is Fustat: the main settlement of every start's layout is the Fustat site, and Cairo is a separate settlement of the county, so the main settlement keeps the name Fustat under al-Qahira.
- fayyum, greek, Arsinoe, W/Faiyum, high, Renamed by Ptolemy II; Crocodilopolis before.
- fayyum, coptic, Phiom, W/Faiyum, medium, Coptic Phiom or Peiom, from the Lake.
- fayyum, arabic, Fayyum, W/Faiyum, high, From the Coptic; the familiar name.
- asyut, latin, Lycopolis, W/Asyut, medium, The Latin form is the Greek one; the page infers it.
- asyut, greek, Lycopolis, W/Asyut, high, Wolf city.
- asyut, coptic, Siout, W/Asyut, medium, Coptic siowt, written in plain letters.
- asyut, arabic, Asyut, W/Asyut, high, Ibn Khordadbeh writes Syout; al-Yaqubi and Yaqut write Asyut.
- luxor, latin, Thebae, W/Luxor, high, Adapted from the Greek. The main settlement keeps Diospolis Magna from the 476 table.
- luxor, greek, Thebai, W/Luxor, high, Thebai Hekatompyloi; head Diospolis Magna kept from the 476 table (the page names Diospolis without Magna).
- luxor, coptic, Pape, W/Luxor, medium, Sahidic Pape from Demotic Ipt.
- luxor, arabic, al-Uqsur, W/Luxor, high, The palaces; the source of Luxor.
- aswan, latin, Syene, W/Aswan, high, Greek and Latin writers from Herodotus to Pliny.
- aswan, greek, Syene, W/Aswan, high, Same.
- aswan, coptic, Souan, W/Aswan, medium, A Coptic bishopric from about AD 330.
- aswan, arabic, Aswan, W/Aswan, high, The familiar name.
- siwa_oasis, latin, Ammonium, W/Siwa_Oasis, medium, Classical writers.
- siwa_oasis, greek, Ammon, W/Siwa_Oasis, low, Kept from the 476 table; the page names the god Zeus Ammon and the oracle, not a Greek place name.
- siwa_oasis, arabic, Siwa, W/Siwa_Oasis, medium, The Berber and Arabic name; the geographers also wrote Santariyya. Siwa is a Berber-speaking county, so the arabic group (which lists berber) names it from 632; openBefore 632 uses Ammon.

## Syria and the Levant

- damascus, latin, Damascus, W/Damascus, high, The familiar name.
- damascus, greek, Damaskos, W/Damascus, high, Greek form.
- damascus, syriac, Darmsuq, W/Damascus, high, Syriac spelling.
- damascus, arabic, Dimashq, W/Damascus, high, Arabic.
- homs, latin, Emesa, W/Homs, medium, The 476 table's name; the page gives Emesus as the Latin form.
- homs, greek, Emesa, W/Homs, medium, Emesa, Emesos or Hemesa in Greek; Khemps in medieval Greek.
- homs, arabic, Hims, W/Homs, high, Shortened from Emesa by the Arabs.
- aleppo, latin, Beroea, W/Aleppo, high, Kept from the 476 table.
- aleppo, greek, Beroia, W/Aleppo, high, Seleucid name after the Macedonian Veria.
- aleppo, arabic, Halab, W/Aleppo, high, Continues the ancient Halab.
- hama, latin, Epiphania, W/Hama, medium, Latin form used in church records.
- hama, greek, Epiphaneia, W/Hama, high, Seleucid name after Antiochus IV Epiphanes.
- hama, syriac, Hamat, W/Hama, medium, Syriac ܚܡܬ, fortress.
- hama, arabic, Hama, W/Hama, high, The name after the conquest of 638 or 639.
- manbij, latin, Hierapolis, W/Manbij, medium, The Greek name used in Latin.
- manbij, greek, Hierapolis, W/Manbij, high, Hierapolis, the Holy City, tied to the cult of Atargatis.
- manbij, syriac, Mabbog, W/Manbij, medium, Pliny records Mabog for the Syriac name.
- manbij, arabic, Manbij, W/Manbij, high, Arabic.
- antioch, latin, Antiochia, W/Antioch, high, Antiochia ad Orontem under Rome.
- antioch, greek, Antiocheia, W/Antioch, high, Founded by Seleucus I about 300 BC.
- antioch, arabic, Antakiya, W/Antioch, high, After the conquest of 637.
- antioch, gallo_romance, Antioch, W/Principality_of_Antioch, medium, The Norman form of the principality's name is Princeté de Antioch. openBefore 637 uses the greek entry.
- jerusalem, latin, Hierosolyma, LW/Hierosolyma, high, Classical Latin (Cicero, Tacitus, Pliny); Ierusalem is the Vulgate form and Aelia Capitolina the name from 130, before every start.
- jerusalem, greek, Hierosolyma, W/Jerusalem, high, Used by Matthew and Mark.
- jerusalem, arabic, Bayt al-Maqdis, W/Jerusalem, high, Early Muslim name; Iliya and al-Quds are the other Arabic forms. openBefore 637 uses the latin entry.
- jerusalem, gallo_romance, Jerusalem, W/Jerusalem, medium, The familiar name, kept for the Frankish states; no separate Old French spelling was found.
- acre, latin, Ptolemais, W/Acre,_Israel, high, Colonia Ptolemais; the 476 table's name.
- acre, greek, Ptolemais, W/Acre,_Israel, high, Renamed by Ptolemy II.
- acre, arabic, Akka, W/Acre,_Israel, high, Revived after the Muslim conquest.
- acre, gallo_romance, Acre, W/Acre,_Israel, medium, The r came in under the Crusader kingdom. The main settlement is Saint-Jean-d’Acre, the French name of the Hospitaller seat.
- amman, latin, Philadelphia, W/Amman, high, Named by Ptolemy II.
- amman, greek, Philadelphia, W/Amman, high, Same.
- amman, arabic, Amman, W/Amman, high, Restored by the Rashidun.
- palmyra_district, latin, Palmyra, W/Palmyra, high, Pliny the Elder, first century.
- palmyra_district, greek, Palmyra, W/Palmyra, high, Same.
- palmyra_district, syriac, Tadmor, W/Palmyra, low, Tadmor or Tadmar in Palmyrene Aramaic; the game's 800 row names it so for a Syriac county.
- palmyra_district, arabic, Tadmur, W/Palmyra, medium, Arabic form.

## Upper Mesopotamia

- mosul, latin, Adiabene, none, low, The region's name, kept from the 476 table (the town did not exist before 637). The main settlement keeps its own name.
- mosul, persian, Budh-Ardashir, W/Mosul, medium, Sasanian centre at Old Mosul, about 30 km to the north.
- mosul, arabic, al-Mawsil, W/Mosul, high, The junction city, from the conquest of 637 or 641.
- amida, latin, Amida, W/Diyarbak%C4%B1r, high, Under Rome from 66 BC.
- amida, greek, Amida, W/Diyarbak%C4%B1r, high, Same.
- amida, syriac, Amid, W/Diyarbak%C4%B1r, medium, Syriac Amid.
- amida, arabic, Amid, W/Diyarbak%C4%B1r, high, The name before and after Diyar Bakr, the territory name.
- amida, armenian, Tigranakert, W/Diyarbak%C4%B1r, low, The Armenian name for the city, from the nearby ancient capital Tigranocerta.
- edessa, latin, Edessa, W/Edessa, high, Seleucus I, about 303 BC.
- edessa, greek, Edessa, W/Edessa, high, Same.
- edessa, syriac, Urhay, W/Edessa, high, Classical Syriac.
- edessa, arabic, ar-Ruha, W/Edessa, high, Arabic.
- edessa, armenian, Urha, W/Edessa, high, Armenian Urha.
- edessa, gallo_romance, Rohais, W/Edessa, medium, The Latinized form for the crusader county.
- harran, latin, Carrhae, W/Harran, high, Roman era.
- harran, greek, Karrhai, W/Harran, high, Hellenistic Greek.
- harran, arabic, Harran, W/Harran, high, Arabic.
- raqqa, latin, Callinicum, W/Raqqa, high, Named for Seleucus II.
- raqqa, greek, Kallinikos, W/Raqqa, high, Same; Leontopolis of 466 did not last.
- raqqa, arabic, Raqqa, W/Raqqa, high, After the conquest of 639 or 640; al-Rafiqa was the Abbasid garrison city of 770.

## Lower Mesopotamia

- baghdad, latin, Ctesiphon, W/Ctesiphon, high, The 476 table's name.
- baghdad, greek, Ktesiphon, W/Ctesiphon, high, Greek form.
- baghdad, syriac, Qtespon, W/Ctesiphon, medium, Classical Syriac Qtespon.
- baghdad, persian, Tisfun, W/Ctesiphon, medium, New Persian; Middle Persian Tesifon.
- baghdad, arabic, al-Madain, W/Ctesiphon, medium, The Cities. Until 761, then Baghdad (founded 762, W/Baghdad).
- samarra, latin, Charcha, none, low, Kept from the 476 table; its source was not opened again. The page on Samarra gives Sumere, a fort recorded by Ammianus for 363, as a Latin name.
- samarra, greek, Souma, W/Samarra, medium, Ptolemy V.19.
- samarra, arabic, Samarra, W/Samarra, high, Founded 836. openBefore 836 uses Charcha.
- kufa, syriac, Hirta, W/Al-Hira, medium, Syriac Hirta; the 476 table's name. The main settlement Aqola is the 476 table's name and the non-Arab name of Kufa (W/Kufa).
- kufa, arabic, al-Hira, W/Al-Hira, high, Lakhmid capital; until 637, then Kufa (founded 637 or 638, W/Kufa).
- basra, latin, Charax, W/Charax_Spasinu, medium, Charax Spasinu, kept from the 476 table.
- basra, greek, Charax Spasinou, W/Charax_Spasinu, medium, Greek form of the name.
- basra, persian, Vahishtabad Ardashir, W/Basra, low, The Sasanian military settlement on whose site the Arabs camped.
- basra, arabic, Basra, W/Basra, high, Founded 636.
- wasit, latin, Kashkar, none, low, Kept from the 476 table; its source was not opened again.
- wasit, arabic, Kaskar, W/Kaskar, low, The page lists a Battle of Kaskar between the Rashidun and the Sasanians; until 701, then Wasit.
- wasit, arabic, Wasit, W/Wasit,_Iraq, high, Founded about 702 by al-Hajjaj, who died there in 714.

## Arabia

For each county the arabic entry is also the openBefore entry before 650 unless noted.

- mecca, greek, Macoraba, W/Mecca, low, Ptolemy; the identification with Mecca is doubted.
- mecca, arabic, Makka, W/Mecca, medium, In the Quran (48:24); Bakkah and Umm al-Qura are other Quranic names. Plainly older than 632.
- medina, arabic, Yathrib, W/Medina, high, Pre-Islamic, in a Nabonidus inscription of the 6th century BC; until 627, then Medina (Taybah and Madinat an-Nabi are later forms).
- yamama, arabic, Yamama, W/Al-Yamama, high, Pre-Islamic; Hajar was the main town, so the main settlement takes Hajar as its head name.
- qatif, arabic, Qatif, W/Qatif, medium, Pre-Islamic oasis; al-Khatt is the older name, in poetry before Islam.
- sanaa, arabic, Sanaa, W/Sanaa, high, In Sabaean inscriptions, mostly from the 3rd century.
- aden, greek, Eudaemon, W/Aden, medium, Arabia Eudaemon, the first century BC.
- aden, arabic, Aden, W/Aden, medium, Named in Ezekiel; plainly older than 632.
- shibam, arabic, Shibam, W/Shibam, medium, Said to be the capital of Hadramawt from about 300; the 476 table's county name Hadramawt is a region.
- zeila, greek, Avalites, W/Zeila, medium, Periplus and Ptolemy; the identification is disputed. openBefore 650 uses it, because Zayla is not attested earlier.
- zeila, arabic, Zeila, W/Zeila, high, Zayla in Arabic.
- muscat, greek, Cryptus Portus, W/Muscat,_Oman, low, Ptolemy; scholars disagree whether it is Muscat. The main settlement is Cryptus, as in the 476 table. openBefore 650 uses it.
- muscat, arabic, Masqat, W/Muscat,_Oman, medium, The Arabic name; its first record was not found.
- nizwa, arabic, Nizwa, W/Nizwa, medium, Oman's capital in the 6th and 7th centuries.
- sohar, arabic, Sohar, W/Sohar, medium, Suhar; the page gives Mazun as its historical name. The 10th century geographers Ibn Hawqal and al-Maqdisi praise it.
- najran_oasis, arabic, Najran, W/Najran, high, Local Sabaic inscriptions and Strabo (Negranes) record it.
- tayma_oasis, arabic, Tayma, W/Tayma, high, Taymanitic tmʾ of the Iron Age; Tema in Hebrew and Assyrian.

## Counties skipped

None. All 41 counties have an entry.

## Groups with nothing found

- turkic: no name from the Seljuk or Artuqid period was sourced (Kara Amid for Amida has no date, Urfa for Edessa came through Arabic).
- nubian: Dib for Aswan is a modern Nubian name with no dated medieval use.
- ethiopic: no Aksumite name for Najran, Sanaa or Aden was found.
- armenian: only Edessa and Amida; Antioch and Mosul have Armenian titles with no stated period.
- persian: nothing for Kufa (Middle Persian Hert), Samarra, Wasit or Najran.
- syriac: nothing for Homs, Aleppo, Antioch, Jerusalem, Acre, Amman, Harran, Raqqa, Basra, Wasit, Mosul or Muscat (Mosul has only the label Mawsil, Muscat only the region Beth Mazunaye).
- coptic: nothing for Rosetta, Fustat or Siwa.
- gallo_romance: nothing for Homs (la Chamelle), Hama, Aleppo or Amman.

A county whose main culture has no name in its group keeps the name it has, or opens with its openBefore entry.

## 476 names changed

Counties the 476 table names that this table renames for the main culture shown, where that culture is the county's main culture in 476:

- hama: Epiphaneia becomes Hamat (syriac).
- manbij: Hierapolis becomes Mabbog (syriac).
- antioch: Antioch (the base row) becomes Antiocheia (greek).
- jerusalem: Jerusalem becomes Hierosolyma (greek).
- amida: Amida becomes Amid (syriac).
- edessa: Edessa becomes Urhay (syriac).
- damascus: Damascus becomes Darmsuq (syriac).
- baghdad: Ctesiphon becomes Qtespon (syriac).
- shibam: Hadramawt becomes Shibam (arabic, through openBefore).
- nizwa: Omana becomes Nizwa (arabic, through openBefore). The main settlement stays Izki.
- muscat: Mazun becomes Cryptus Portus (greek, through openBefore).
- mecca: Macoraba becomes Makka (arabic, through openBefore); the main settlement stays Makka.
- luxor: Thebae becomes Pape where the main culture is coptic; the main settlement Diospolis Magna becomes Pape.

The 476 head of yamama (Gawwan), qatif (Khatt) and nizwa (Izki) is not changed: those counties have no head flag. Unchanged: Bolbitine, Emesa, Beroea, Ptolemais, Philadelphia, Adiabene, Carrhae, Callinicum, Charcha, Hirta (head Aqola), Charax, Kashkar, Ammon, Avalites, Yamama, Qatif, Sanaa, Sohar.

## Doubtful identifications

- Rashid (rosetta): founded about the 9th century, so the 800 start names it a little early.
- samarra: founded in 836, so the 800 start shows Samarra before the city; Charcha is not verified.
- al-Qahira (fustat): the county takes the name of the capital that replaced Fustat in 969; Fustat itself burned in 1168.
- Pape (luxor): the Coptic name of the temple quarter, used for the county.
- Macoraba (mecca) and Cryptus Portus (muscat): Ptolemy's places, whose identification with Mecca and Muscat is disputed.
- Omana: Pliny's place may be Sohar; it was dropped for Nizwa.
- Kashkar, Kaskar (wasit) and Charcha (samarra): the 476 spelling is kept, and the Arabic Kaskar rests on the name of one battle.
- Budh-Ardashir (mosul): the Sasanian district of Old Mosul, not the Tigris town.
- Tigranakert (amida): the Armenian name is the city's, but Tigranakert was also a nearby ancient capital.
- Tadmor (palmyra_district): the Syriac form is taken from the Aramaic name.
- Vahishtabad Ardashir (basra): a Persian settlement on the site, not a county name in a source.
- Antioch, Jerusalem and Acre (gallo_romance): the familiar English forms stand for the crusader states' French names.

Files that quote a changed name:
tests/e2e/fixtures/bookmark-1204-inherited.js  Cairo and Fustat
tests/e2e/fixtures/authoring/world-451-corrections-c.json  Alexandria, Antioch, Arsinoe, Babylon of Egypt, Edessa, Jerusalem
tests/e2e/fixtures/authoring/bookmark-451-d-eastern-frontiers.json  Ctesiphon
tests/e2e/fixtures/authoring/dune-contracts.json  Acre, Aleppo, Alexandria, Amida, Amman, Antioch, Aswan, Asyut, Baghdad, Basra, Damascus, Edessa, Fayyum, Fustat, Hama, Harran, Homs, Jerusalem, Kufa, Luxor, Manbij, Mecca, Medina, Mosul, Muscat, Raqqa, Rosetta, Samarra, Wasit, Zeila
tests/e2e/fixtures/authoring/harbor-contracts.json  the same county names as dune-contracts.json
tests/e2e/fixtures/bookmarks/court-proof.json  the same county names as dune-contracts.json
tests/e2e/fixtures/bookmarks/proof-mod.json  the same county names as dune-contracts.json
tests/e2e/fixtures/bookmarks/settlement-proof.json  the same county names as dune-contracts.json
tests/e2e/specs/711-bookmark.spec.js  Al-Mada
tests/e2e/specs/493-world-completion.spec.js  Babylon of Egypt, Ctesiphon
tests/e2e/specs/634-ctesiphon-household.spec.js  Ctesiphon
tests/e2e/specs/opening-goals.spec.js  Ctesiphon
tests/e2e/specs/634-frontier-household.spec.js  Damascus
tests/e2e/specs/634-ruler-agendas.spec.js  Damascus
tests/e2e/specs/settlement-real-data.spec.js  Edessa
tests/e2e/specs/holywar-adapter.spec.js  Jerusalem
tests/e2e/specs/islamic-traditions.spec.js  Kufa
tests/e2e/specs/settlement-start.spec.js  Medina
tests/e2e/specs/800-bookmark.spec.js  Raqqa
tests/e2e/specs/800-court-starts.spec.js  Raqqa
