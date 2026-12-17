# Place names by ruling culture: Italy and the islands

The 40 counties of `data/place_names_italy.js`: Piedmont, Liguria, Lombardy, the Veneto, Emilia, Tuscany, Umbria, the Marches, Latium, Campania, Apulia, Calabria, Sicily, Sardinia and Corsica. Each line is county id, group, name, source, confidence and a note. Confidence is high where a source lists the name, medium where the name is a later or classical spelling of a recorded one, and low where the source is a single reference work that was not itself checked against a medieval text.

## Sources opened

- S1: List of Latin place names in Italy, https://en.wikipedia.org/wiki/List_of_Latin_place_names_in_Italy (a pointer: Latin form and current Italian name for most of the counties).
- S2: J. G. Th. Graesse, Orbis Latinus, Dresden 1860, full text at https://archive.org/stream/bub_gb_H7dpyuHxgwYC/bub_gb_H7dpyuHxgwYC_djvu.txt. The lines quoted below are the ones found in its A to V entries (Latin headword, modern name in German).
- S3: List of German exonyms, https://en.wikipedia.org/wiki/List_of_German_exonyms (Italy section).
- S4: Verona, https://en.wikipedia.org/wiki/Verona (German names Bern, Welsch-Bern and Dietrichsbern under Holy Roman rule).
- S5: Wiktionary Ancient Greek entries https://en.wiktionary.org/wiki/Βρεντέσιον (cites Strabo 6.3.6), https://en.wiktionary.org/wiki/Ῥήγιον, https://en.wiktionary.org/wiki/Συράκουσαι, https://en.wiktionary.org/wiki/Πάνορμος, https://en.wiktionary.org/wiki/Τάρας and https://en.wiktionary.org/wiki/Μεσσήνη (sense Messina).
- S6: Arabic exonyms, https://en.wikipedia.org/wiki/Arabic_exonyms, with https://en.wikipedia.org/wiki/Palermo and https://en.wikipedia.org/wiki/Emirate_of_Sicily (Balarm under Arab rule, 831 on).
- S7: Pavia, https://en.wikipedia.org/wiki/Pavia ("It began to be called Papia ... only since Lombard times"; Lombard capital 572 to 774); Viterbo, https://en.wikipedia.org/wiki/Viterbo (Viterbium, first reported in the 8th century); Altinum, https://en.wikipedia.org/wiki/Altinum (destroyed 452, bishop and people moved to Torcello and the Rivo Alto islands, abandoned by the 10th century); Aleria, https://en.wikipedia.org/wiki/Aleria; Ajaccio, https://en.wikipedia.org/wiki/Ajaccio and https://it.wikipedia.org/wiki/Ajaccio; Cosenza, https://en.wikipedia.org/wiki/Cosenza; Corsica and Sardinia, https://en.wikipedia.org/wiki/Corsica_and_Sardinia.
- G: the names the game already uses: PROVINCE_NAMES in `data/geographies.js`, `data/county_names_476.js` and the 476 sites in `data/bookmark_476_italy.js`.

A medieval Arabic or Greek text was not available to open for the Arabic and Greek entries, so those names rest on the references above and are marked accordingly.

## Entries

### Piedmont, Liguria and Lombardy

- torino, latin, Augusta Taurinorum, S1 S2 G, high. Taurasia is also listed; the game's form is kept.
- torino, italian, Torino, S1, high.
- aosta, latin, Augusta Praetoria, S1 S2 G, high.
- aosta, italian, Aosta, S1, high.
- genoa, latin, Genua, S1 S2 G, high.
- genoa, italian, Genova, S1, high.
- milano, latin, Mediolanum, S1 S2 G, high.
- milano, german, Mailand, S2 S3, medium. Modern spelling; a Middle High German form was not checked.
- milano, italian, Milano, S1, high.
- pavia, latin, Ticinum then Papia, S1 S2 S7 G, high for both names, approximate date. The game's Ticinum ends in 600 (PROVINCE_NAMES). S7 puts Papia in Lombard times (after 568) without a year, so `until:600` is an approximation.
- pavia, italian, Pavia, S1 S7, high.
- brescia, latin, Brixia, S1 S2 G, high.
- brescia, italian, Brescia, S1, high.

### The Veneto, Trentino and Friuli

- verona, latin, Verona, S4 G, high. Colonia Verona Augusta on an inscription of 245.
- verona, german, Welsch-Bern, S3 S4, medium. The archaic German name from the Dietrich of Bern legend; Welsch (Romance-speaking) tells it from Bern in Switzerland.
- verona, italian, Verona, G, high.
- trento, latin, Tridentum, S1 S2 G, high.
- trento, german, Trient, S2 S3, medium. Modern spelling.
- trento, italian, Trento, S1, high.
- padova, latin, Patavium, S1 S2 G, high.
- padova, italian, Padova, S1, high.
- venezia, latin, Altinum, S7 G, medium. The game's 476 name for the county; Altinum was destroyed in 452 and emptied over the following centuries, so only the early starts take it.
- venezia, german, Venedig, S2 S3, medium. Modern spelling.
- venezia, italian, Venezia, G, high.
- aquileia, latin, Aquileia, S2 G, high. Graesse prints Aquileja.
- aquileia, italian, Aquileia, G, high.
- friuli, latin, Forum Iulii, S1 S2 G, high. S2 gives Forum Julii as Cividale in Friaul and Forum Julium as Friaul.
- friuli, german, Friaul, S2, medium. Nineteenth-century spelling of the region name; a medieval German form was not found.
- friuli, italian, Friuli, G, high.

### Emilia, Romagna and Tuscany

- parma, latin, Parma, S1 S2 G, high.
- parma, italian, Parma, S1, high.
- modena, latin, Mutina, S1 S2 G, high.
- modena, italian, Modena, S1, high.
- bologna, latin, Bononia, S1 G, high.
- bologna, italian, Bologna, S1, high.
- ravenna, latin, Ravenna, S1 G, high.
- ravenna, italian, Ravenna, S1, high.
- firenze, latin, Florentia, S1 S2 G, high.
- firenze, german, Florenz, S2 S3, medium. Modern spelling.
- firenze, italian, Firenze, S1, high.
- pisa, latin, Pisae, S1 S2 G, high.
- pisa, italian, Pisa, S1, high.
- siena, latin, Saena Iulia, S1 G, medium. S1 lists Saena and S2 has a Sena Julia entry; the game's Saena Iulia is kept.
- siena, italian, Siena, S1, high.
- lucca, latin, Luca, S1 S2 G, high.
- lucca, italian, Lucca, S1, high.

### Umbria, the Marches and Latium

- spoleto, latin, Spoletium, S1 G, high. S2 prints Spoletum.
- spoleto, italian, Spoleto, S1, high.
- perugia, latin, Perusia, S1 S2 G, high.
- perugia, italian, Perugia, S1, high.
- ancona, latin, Ancona, S2 G, high.
- ancona, italian, Ancona, S2, high.
- roma, latin, Roma, S1 G, high.
- roma, german, Rom, S3, medium.
- roma, italian, Roma, S1, high.
- viterbo, latin, Volsinii, G, low. The game's 476 name for the county. S2 lists Vulsinii as Bolsena and Viterbium as Viterbo, so the identification with Viterbo is doubtful.
- viterbo, italian, Viterbo, S7, high. The medieval Latin Viterbium is first reported in the 8th century.

### Campania, Apulia and Calabria

- benevento, latin, Beneventum, S1 S2 G, high.
- benevento, italian, Benevento, S1, high.
- capua, latin, Capua, S1 S2 G, high.
- capua, italian, Capua, S1, high.
- salerno, latin, Salernum, S2 G, high.
- salerno, italian, Salerno, S2, high.
- bari, latin, Barium, S1 S2 G, high.
- bari, italian, Bari, S1, high.
- taranto, latin, Tarentum, S1 G, high.
- taranto, greek, Taras, S5, medium. The Spartan colony's Greek name; the Byzantine form was not found.
- taranto, arabic, Tarant, S6, low. Listed by the Arabic exonyms page without an attestation.
- taranto, italian, Taranto, S1, high.
- foggia, latin, Arpi with its main settlement Luceria, G, low. The 476 world names the county for Arpi and its main settlement for Luceria; S2 has Luceria as Lucera. Arpi was not checked in a source.
- foggia, italian, Foggia, G, high.
- brindisi, latin, Brundisium, S1 S2 G, high. S2 prints Brundusium.
- brindisi, greek, Brentesion, S5, high. Strabo 6.3.6.
- brindisi, italian, Brindisi, S1, high.
- reggio, latin, Rhegium, S1 S2 G, high.
- reggio, greek, Rhegion, S5, high.
- reggio, italian, Reggio, G, high.
- cosenza, latin, Consentia, S2 G, high.
- cosenza, greek, Kosentia, S7, low. The Wikipedia article gives the Greek spelling Κωσεντία.
- cosenza, italian, Cosenza, S2, high.

### Sicily

- palermo, latin, Panormus, S1 S2 G, high.
- palermo, greek, Panormos, S5, high.
- palermo, arabic, Balarm, S6, medium. Named so under Arab rule on two pages; the medieval authors were not opened.
- palermo, italian, Palermo, S1, high.
- messina, latin, Messana, S2 G, high.
- messina, greek, Messene, S5, medium. The Greek name of the Sicilian city.
- messina, arabic, Masina, S6, low. The page also gives Musaynah; the plain spelling Masina is used.
- messina, italian, Messina, S2, high.
- siracusa, latin, Syracusae, S1 G, high.
- siracusa, greek, Syrakousai, S5, high.
- siracusa, arabic, Saraqusa, S6, low. Saraqusah on the Arabic exonyms page, in plain spelling.
- siracusa, italian, Siracusa, S1, high.

### Sardinia and Corsica

- cagliari, latin, Carales, S2 G, high. S2 gives Carales and Caralis.
- cagliari, italian, Cagliari, S2, high.
- sassari, latin, Turris Libisonis, S2 G, medium. S2 lists it as Sassari; the Roman colony is Porto Torres, so the county takes the Roman town of its region.
- sassari, italian, Sassari, S2, high.
- ajaccio, latin, Corsica with its main settlement Aleria, S2 S7 G, medium. The county is the island. Aleria was the island's main city and declined after the fire of 410 and the Vandal sack of 465.
- ajaccio, italian, Ajaccio, S7, high. The Italian article gives Ajaccio or Aiaccio.

## Opening names (openBefore)

Every county except venezia, viterbo and foggia opens before 750 with its latin entry. The Lombard and Italian cultures of the 711 start have no group until 750, so without it that world would keep the modern names. In 634 and earlier the counties are roman and already use the latin group. Venezia, viterbo and foggia have no openBefore: their latin names (Altinum, Volsinii, Arpi) belong to places that had lost their importance by 711, so that world keeps Venezia, Viterbo and Foggia.

## Counties skipped

None. All 40 have an entry. Corsica and Sardinia, Sicily and the Italian mainland all have at least a latin and an italian name.

## Groups with nothing found

- greek: none found for bari, benevento, capua, salerno, ravenna, roma (Byzantine Greek forms such as Rhome were not checked), cagliari, sassari or ajaccio; those counties keep the name their world gives them under Greek rule.
- arabic: no medieval name found for bari (the emirate of Bari, 847 to 871), reggio, cosenza, cagliari or the mainland; Arabic Bari is the same word as Italian Bari, so it is not a separate entry. The Arabic names for Rome, Venice, Pisa and Florence on the Arabic exonyms page were left out because no ruler or settlement of those peoples held the places.
- german: Aosta, Torino, Genova, Pavia, Padova, Bologna and the rest have no German form that was checked; Brescia (Welsch-Brixen) is archaic and was left out. Aglei for Aquileia could not be found in a source.
- gallo_romance and norse: no recorded Norman, Frankish or Norse name found for any of these counties.
- Sardinian and Corsican names (Casteddu, Aiacciu) have no group.

## English names

roma (Rome), venezia (Venice), milano (Milan) and firenze (Florence) have an english entry: the English names the game's 867 and later layouts give their main settlements. They are the established English forms of the same places, so the table knows them as forms and renames those main settlements to the county culture's name (Roma, Venezia, Milano, Firenze). No start has an English main culture in these counties, so no county opens with them.

## 476 names changed

None. Every latin name is the one the 476 world already uses.

## Doubtful identifications

- venezia: Altinum stands for the whole lagoon county in the early starts only.
- viterbo: Volsinii is the Etruscan city; the medieval town began as Viterbium.
- foggia: Arpi and Luceria are two neighbouring ancient towns, not Foggia.
- sassari: Turris Libisonis is Porto Torres.
- ajaccio: the county covers all of Corsica; Aleria is its main settlement in the early starts.
- siena: Saena Iulia is the game's form.
- pavia: the year 600 for Ticinum becoming Papia is approximate.
- cosenza greek Kosentia, taranto, messina and siracusa Arabic: single-reference names, low confidence.

Files that quote a changed name:
tests/e2e/specs/settlement-map.spec.js Rome and Venice (the head of roma and venezia in the later starts becomes Roma and Venezia)
tests/e2e/specs/476-map-and-hierarchy.spec.js Siracusa (the county name in the start it activates, when its culture is greek or arabic)
