# Place names: North Africa, the Sahara, Nubia and Ethiopia

Record for `data/place_names_africa.js` (29 assigned counties: 24 named, 5 skipped). Each line is
county id, group, name, source, confidence and a short note. Confidence: high (a source states the
name for the place), medium (a source states the name; place, date or language is inferred), low
(kept from the game's existing 476 names; the name was not found again). Sources are pages that were
opened while writing this record. Wikipedia is a pointer, so a line that rests on it alone is at most
medium.

Sources:
- P: Pleiades, `https://pleiades.stoa.org/places/<id>` (names, periods and locations).
- W: English Wikipedia articles named in the line (`https://en.wikipedia.org/wiki/<Title>`).

Arabic entries use the plain medieval form. Where today's county name is already the usual spelling
of the Arabic name (Tunis, Kairouan, Fes, Tlemcen, Tahert, Oran, Salé, Barqa, Aghmat, Sijilmasa,
Awjila) the Arabic entry keeps it, as rule 1 asks. Counties whose main culture has no names (the
Mauri kingdoms in the early starts, and Berber rulers before the Arabic group begins in 632) open
with the Latin entry through `openBefore` with year 700.

## Names

tunis, latin, Carthage, P 314921 (Carthago, Latin, archaic to late antique), high. The 476 name, kept.
tunis, arabic, Tunis, W Tunis (Arab commune and mosque founded 698; Tynes and Thuni earlier), medium. Same spelling as today's county.
kairouan, latin, Byzacena (main settlement Sufetula), P 991345 (Byzacena, late Roman province) and P 324816 (Sufetula, 30 BC to AD 640), high. The 476 names, kept. Sufetula is Sbeitla, a different place, as in the 476 layout.
kairouan, arabic, Kairouan, W Kairouan (founded about 670 by Uqba ibn Nafi, on the site of Byzantine Kamounia), medium. Every start with Berber rulers is later than 670, so no older name is needed.
tripoli, latin, Oea, P 344456 (Oea, archaic to late antique), high. The 476 name, kept.
tripoli, arabic, Tarabulus al-Gharb, W Tripoli,_Libya (Arabic name of the city, Muslim conquest 642 to 643), medium. The fuller form tells it apart from Tripoli in Lebanon.
sirte, latin, Macomades, P 363959 (Euphranta/Macomades at Sirte, Marsa Zaafran, 30 BC to AD 640), high. The 476 name, kept.
sirte, arabic, Surt, W Sirte (medieval Surt, Ibn Hawqal 947 and al-Bakri in the 11th century), medium. The medieval town lay about 55 km east of the present one.
barqa, latin, Berenice, P 373757 (Berenice, Cyrenaica, modern Benghazi, founded in the 3rd century BC), high. The 476 name, kept. The county seed lies at Benghazi. The 476 settlement name Barke is not touched.
barqa, arabic, Barqa, W Benghazi (Barqa is not given as a city name there; the region name is used), medium. Same spelling as today's county. The Arabic name of the town of Berenice, Barnik, is not used because the county covers the region.
fes, latin, Volubilis, P 275740 (Volubilis, Hellenistic to late antique), high. The 476 name, kept.
fes, arabic, Walili until 788, then Fes, W Fez,_Morocco (Walili is the Arabic form of Volubilis; Idris I founded Madinat Fas in 789), medium. Walili is the form in that article; the earlier 800 record used the spelling Walila.
tangier, latin, Tingis, P 275736 (Tingi, 330 BC to AD 640) and W Tangier (Latin Tingis), high. The 476 name, kept.
tangier, arabic, Tanja, W Tangier (Arabic Tanja), medium. No date for the first use is given there.
aghmat, latin, Atlas (main settlement Aghmat), none opened, low. Both names are the game's existing 476 ones. Pleiades has no place record for the Atlas range, so the name is kept without a source.
aghmat, arabic, Aghmat, W Aghmat (Arabic form, mosque credited to Musa ibn Nusayr, Idrisid and Zenata rule, Almoravids 1058), medium. No founding year is known.
sale, latin, Sala, P 275696 (Sala, Latin, Hellenistic to late antique, at Chellah in Rabat), high. The 476 name, kept.
sale, arabic, Salé, W Salé (Arabic Sala; the town of Salé was founded about the 11th century by families from al-Andalus), medium. Same spelling as today's county.
sijilmasa, latin, Ger, none opened, low. The 476 county name, kept. The 476 main settlement name Sijilmasa is replaced with Ger because Sijilmasa was founded in 757.
sijilmasa, arabic, Tafilalt until 756, then Sijilmasa, W Sijilmasa (founded 757 by Sufri Kharijites; Midrarid dynasty) and W Tafilalt (the Berber name of the oasis region), medium. The article gives no date for the name Tafilalt, so the older name is the region's.
draa_oases, latin, Daras (main settlement Foum Larjam), W Draa_River (Ptolemy's Dara), low. The 476 names, kept. Ptolemy's form is Dara there; the 476 spelling Daras is kept.
draa_oases, arabic, Wadi Dara, W Draa_River (Arabic wadi Dar'a; older sources Darha or Dara), medium.
tlemcen, latin, Pomaria, P 285501 (Pomaria, modern Tlemcen), high. The 476 name, kept.
tlemcen, arabic, Tlemcen, W Tlemcen (Tilimsan; Agadir from about 790 and Tagrart from 1081 were its two towns), medium. Same spelling as today's county. The article credits the Zayyanids with the merged name; the older forms Agadir and Tagrart are not modelled.
tahert, latin, Bavares (main settlement Columnata), P 285419 (Bavares, a people of Mauretania) and P 285430 (Columnata, Sidi Hosni, Roman and late antique), high. The 476 names, kept.
tahert, arabic, Tingartia until 760, then Tahert, W Tahert (Roman station and fort Tingartia; the Rustamid capital founded 761 or about 778 by Abd al-Rahman ibn Rustam), medium. The sources differ on the founding year; no start falls between 761 and 778. Tingartia is the Roman name used for what stood there before; no Arabic name of the site before the Rustamids was found.
algiers, latin, Icosium, P 295276 (Icosium, Latin, Hellenistic to late antique), high. The 476 name, kept.
algiers, arabic, Icosium until 971, then Jazair Bani Mazghanna, W Algiers (Buluggin ibn Ziri founded the city in 972 on the ruins of Icosium; al-Idrisi used the long form), medium. The older name is the Roman one, as no Arabic name before 972 was found.
constantine, latin, Constantina, P 305064 (Cirta/Constantina; Constantina late antique) and W Constantine,_Algeria (rebuilt and renamed in 313), high. The 476 name Cirta is replaced because the city was renamed 163 years before 476.
constantine, arabic, Qusantina, W Constantine,_Algeria (Qusantina, medieval), medium.
oran, latin, Portus Magnus, P 285503 (Portus Magnus, Latin, modern Bettioua), medium. The 476 name, kept. Pleiades places Portus Magnus at Bettioua, about 35 km east of Oran, so the identification with the county's own settlement is doubtful.
oran, arabic, Oran, W Oran (Wahran, founded 902 or 903), medium. Same spelling as today's county. The starts of 711, 800 and 867 predate the foundation and no older name was found, so they show Oran.
garama, latin, Garama, P 354115 (Garama Metropolis, Hellenistic to late antique), medium.
garama, arabic, Jarma, W Garama (Germa or Jarma, Arabic Jarma, conquest about 669 disputed), medium.
ghadames_oasis, latin, Cidamus, P 344341 (Cidamus, allied to Rome in 19 BC), high. The 476 name, kept.
ghadames_oasis, arabic, Ghadamis, W Ghadames (Arabic Ghadamis; Arab rule from the late 7th century; al-Gharnati in the 12th century), medium.
awjila_oasis, latin, Augila, P 373742 (Augila, 550 BC to AD 640), high. The 476 name, kept.
awjila_oasis, arabic, Awjila, W Awjila (al-Bakri in the 11th century), medium. Same spelling as today's county.
dongola, greek, Makouria, W Makuria (Greek Makouria, Arabic al-Muqurra), medium. The 476 county name, kept. Only a Greek ruler would see it.
dongola, nubian, Makouria until 700, then Tungul (main settlement Tungul), W Old_Dongola (Old Nubian Tungul) and W Makuria (early Old Nubian Touggoul), medium. The article gives no date for the first use of Tungul; Old Nubian texts begin in the 8th century, so the early starts keep the Greek region name.
soba, latin, Alodia (main settlement Alwa), W Soba_(city) (capital of Alodia or Alwa from the 6th century), medium. The 476 names, kept.
axum, ethiopic, Axum, W Axum (Ge'ez Aksum, also spelled Aksum), medium. Today's county name, kept under rule 1.
lalibela, latin, Agau (main settlement Beta Samati), none opened, low. The 476 names, kept without a source.
qasr_ibrim, latin, Primis, P 795845 (Premis, Qasr Ibrim) and W Qasr_Ibrim (Latin Primis, Greek Primis), high.
qasr_ibrim, nubian, Primis until 700, then Silmi, W Qasr_Ibrim (Old Nubian Silmi; Coptic Prim; Arabic Qasr Ibrim), medium. The article gives no date for Silmi; Old Nubian texts begin in the 8th century, so the early starts keep the Greek and Latin name.

## Counties skipped

jenne_district: no group covers the Sahelian peoples (cultures sahelian_476, soninke_1066, middle_niger_867, middle_niger_1066). Not guessed.
gao_district: same. Arabic writers used Kawkaw for Gao, but an Arabic entry would only open when Arabic or Berber rulers hold the county, which no start has.
chad_lakeshore: same.
kumbi_district: same. Arabic writers called the realm Ghana.
timbuktu_district: same. The later Arabic name Tinbuktu is not used for the same reason.

What a Sahelian group would need: one group listing sahelian_476, with its dated children reaching it through their parents (soninke_1066 and the middle_niger cultures). Names in the group's own languages (Soninke for Kumbi and Wagadu, Songhai for Gao, Kanuri for the Lake Chad shore, Songhai or Tuareg for the Niger bend) for each county, with a source for each. No such name was found and opened for this record.

## Groups with nothing found

- greek: Cyrenaica has a Greek main culture in the early starts, but the Greek name of its city, Berenike, is a respelling of the Latin Berenice, so the Latin entry opens it. Dongola has the Greek name Makouria only.
- coptic: Barqa has a Coptic main culture in 711. No Coptic name was found.
- ethiopic: Lalibela. Roha and Adefa are given as earlier names, but sources disagree on whether they are one place and on the date of the renaming after King Lalibela (reign about 1181 to 1221). No earlier Ge'ez name was found, so the early starts open with the Latin entry and later starts keep the name their world gives.
- nubian: Soba has no Old Nubian name in the sources opened.
- arabic: Soba (Suba is unconfirmed; Alwa is the kingdom's name), Lalibela, Axum, Dongola and Qasr Ibrim have no Arabic entry.
- italian and iberian_romance: Spanish, Portuguese and Italian names of Tangier, Oran, Algiers and Tripoli belong to later centuries than every start.

## 476 names changed

- constantine: county and main settlement Cirta become Constantina.
- sijilmasa: main settlement Sijilmasa becomes Ger.
- axum: Aksum (the 476 world's row name) becomes Axum.
- lalibela, dongola, soba, draa_oases, aghmat, sirte, barqa, tahert, fes, algiers, tunis, kairouan, tripoli, tangier, sale, garama, ghadames_oasis, awjila_oasis, qasr_ibrim, oran, tlemcen: the 476 name is unchanged.

Other starts change, for example: Barce district (451, 493, 568, 634) becomes Berenice; Septem district (568, 634) becomes Tingis; Numidia and the Aures (451 to 634) becomes Constantina; Sala district and the Tafilalt oases open with the Latin names; the 711 districts (Central Maghreb uplands, Western Maghreb coast) become Tingartia and Oran; Dongola becomes Tungul from 711; Qasr Ibrim becomes Silmi from 711; Algiers is Icosium until 971 and Jazair Bani Mazghanna afterwards; Sirte becomes Surt; Tripoli becomes Tarabulus al-Gharb; Constantine becomes Qusantina; Ghadames becomes Ghadamis; the Draa oases become Wadi Dara. The complete list for each start comes from the running game in a later task.

## Doubtful identifications

- oran: Portus Magnus (see above).
- aghmat, sijilmasa, lalibela: the 476 names Atlas, Ger and Agau were not found again.
- draa_oases: Daras against Ptolemy's Dara.
- tahert: the Roman station Tingartia is placed at or near the Rustamid site, not exactly.
- sirte: the medieval town lay east of the present Sirte.
- garama: Pleiades has the title Garama Metropolis.
- tlemcen: Agadir and Tagrart before the merged Tilimsan are not modelled.

## Files that quote a changed name

Frozen copies of the world sources under `tests/e2e/fixtures/bookmark-composition/native-before-shared/` are not listed; they hold the data, not an expectation.

tests/e2e/fixtures/authoring/dune-contracts.json (Constantine, Tripoli, Algiers, Sirte, Dongola, Sale, Axum, Oran, Walila)
tests/e2e/fixtures/authoring/harbor-contracts.json (Constantine, Tripoli, Algiers, Sirte, Dongola, Sale, Axum, Oran, Walila)
tests/e2e/fixtures/bookmarks/court-proof.json (Constantine, Tripoli, Algiers, Sirte, Dongola, Walila)
tests/e2e/fixtures/bookmarks/settlement-proof.json (Constantine, Tripoli, Algiers, Sirte, Dongola, Walila)
tests/e2e/fixtures/bookmarks/proof-mod.json (Numidia and the Aures, Tripolitanian coast, Volubilis, Tripoli, Dongola, Sale)
tests/e2e/fixtures/867-inhabited-terrain.json (Ibrim)
tests/e2e/specs/800-bookmark.spec.js (Walila)
tests/e2e/specs/711-bookmark.spec.js (Volubilis)
tests/e2e/specs/geography-base.spec.js (Volubilis)
tests/e2e/specs/476-wider-completion.spec.js (Tripoli)
tests/e2e/specs/493-world-completion.spec.js (Southern highland communities)
tests/e2e/specs/african-traditions.spec.js (Garama)
tests/e2e/specs/taxes-south.spec.js (Aksum)
tests/e2e/specs/north-atlantic-867.spec.js (Ibrim)
tests/e2e/specs/historical-families-634.spec.js (Constantine)
tests/e2e/specs/historical-families-800.spec.js (Constantine)
tests/e2e/specs/historical-families-1204.spec.js (Constantine)
