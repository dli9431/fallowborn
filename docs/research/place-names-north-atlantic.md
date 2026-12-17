# Place names for Scotland, Ireland and the North Atlantic

The table is `data/place_names_north_atlantic.js`. It covers 38 counties: 29 with names, nine
Icelandic counties of which five have names. Nothing loads the file until the region files are
added to `index.html`. Format and rules: `docs/MODDING.md` (Place names by ruling culture).

Each line is: county id, group, name, source, confidence, note. A source was opened for each
line. Wikipedia pages are pointers to the sources they cite and are rated at most medium.
Pages used:

- Logainm, the Placenames Database of Ireland, https://www.logainm.ie (search pages and the
  Dublin page, opened for each Irish name below).
- Ptolemy, Geography II.1 (Ireland) and II.2 (Albion), Thayer's translation:
  https://penelope.uchicago.edu/Thayer/E/Gazetteer/Periods/Roman/_Texts/Ptolemy/2/1*.html and
  https://penelope.uchicago.edu/Thayer/E/Gazetteer/Periods/Roman/_Texts/Ptolemy/2/2*.html
- Ari Thorgilsson, Islendingabok, English translation on Wikisource:
  https://en.wikisource.org/wiki/%C3%8Dslendingab%C3%B3k
- The Book of the Settlement of Iceland (Ellwood), https://archive.org/stream/booksettlementi00ellwgoog/booksettlementi00ellwgoog_djvu.txt
- The Orkneyinga Saga (Anderson), https://www.gutenberg.org/cache/epub/57723/pg57723.txt
- Wikipedia articles, https://en.wikipedia.org/wiki/ followed by: Edinburgh, Glasgow, Dumbarton,
  Whithorn, Stirling, Aberdeen, Inverness, Elgin,_Moray, Dundee, Scone,_Scotland, Iona,
  Isle_of_Man, Isle_of_Lewis, Caithness, Orkney, Shetland, Faroe_Islands, Ulaid, Dublin,
  Wexford, Iverni, Caledonians, List_of_Old_Norse_exonyms.

Spelling is plain, with the ordinary letters of the language (Irish accents, Icelandic eth and
thorn letters) and none of the scholarly marks.

## Names

Scotland

- scone | latin | Venicones, main settlement Orrea | Ptolemy II.2 (Venicones, town Orrea) | medium | Both names are those the 476 start already used. The Orrea site is the start's identification.
- scone | gaelic | Sgàin | Wikipedia, Scone,_Scotland (Scottish Gaelic Sgàin) | medium | Traditional name in modern spelling.
- scone | english | Scone | Wikipedia, Scone,_Scotland | high | Today's county name.
- dundee | gaelic | Dùn Dè | Wikipedia, Dundee (infobox, etymology) | medium | Daig's fort.
- dundee | english | Dundee | Wikipedia, Dundee | high | Today's county name. It is also the opening name before 700, where no period name is known.
- aberdeen | latin | Taexali, main settlement Devana | Ptolemy II.2 (Taezali, town Devana) | medium | Start spelling Taexali kept; Thayer prints Taezali.
- aberdeen | gaelic | Obar Dheathain | Wikipedia, Aberdeen | high | Gaelic form given there.
- aberdeen | english | Aberdeen | Wikipedia, Aberdeen | high | Today's county name.
- elgin | latin | Vacomagi, main settlement Tuesis | Ptolemy II.2 (Vacomagi, Tuesis) | medium | A people and a town, as Asturia and Lucus Asturum are in the Iberian table. The county was Elgin in the 476 start.
- elgin | gaelic | Eilginn | Wikipedia, Elgin,_Moray (citing the Gaelic Place-Names of Scotland database) | high |
- elgin | english | Elgin | Wikipedia, Elgin,_Moray (charter of David I, 1151) | high |
- inverness | latin | Decantae | Ptolemy II.2 (Decantae) | medium | Peoples name only. The main settlement keeps the start's own name.
- inverness | gaelic | Inbhir Nis | Wikipedia, Inverness | high | Mouth of the Ness.
- inverness | english | Inverness | Wikipedia, Inverness | high |
- edinburgh | brythonic | Din Eidyn | Wikipedia, Edinburgh (Eidyn and Din Eidyn, citing Gelling and Driscoll) | medium | The stronghold of the Gododdin on the Castle Rock.
- edinburgh | gaelic | Dùn Èideann | Wikipedia, Edinburgh | high | Brittonic din became dun.
- edinburgh | english | Edinburgh | Wikipedia, Edinburgh | high | Today's county name.
- stirling | brythonic | Iudeu | Wikipedia, Stirling (urbs Iudeu of the Historia Brittonum, urbs Giudi of Bede) | low | The 476 start already used Iudeu for Stirling. See the doubtful identifications.
- stirling | gaelic | Sruighlea | Wikipedia, Stirling | high |
- stirling | english | Stirling | Wikipedia, Stirling | high | Early forms Strivelin and Stirveling.
- glasgow | brythonic | Glasgu | Wikipedia, Glasgow (Brittonic origin, first recorded as Glasgu in 1116) | medium | The community of Saint Kentigern, about 540.
- glasgow | gaelic | Glaschu | Wikipedia, Glasgow | high |
- glasgow | english | Glasgow | Wikipedia, Glasgow | high |
- dumbarton | brythonic | Alt Clut | Wikipedia, Dumbarton (Alo Cluathe in the Annals of Ulster, 658) | high | Clyde Rock.
- dumbarton | gaelic | Dùn Breatainn | Wikipedia, Dumbarton (Dùn Breatann, Dùn Breatainn, fort of the Britons) | medium |
- dumbarton | english | Dumbarton | Wikipedia, Dumbarton | high |
- whithorn | latin | Novantae, main settlement Lucopibia | Ptolemy II.2 (Novantae, Locopibia) | medium | Start spelling Lucopibia kept; Thayer prints Locopibia. Candida Casa (Bede) was not added because it would replace the Ptolemaic name with no dated switch.
- whithorn | english | Whithorn | Wikipedia, Whithorn (Hwiterne in the Anglo-Saxon Chronicle) | high |

The Isles

- iona | latin | Hii | Wikipedia, Iona (Hii in Bede, Ioua in Adomnan) | high | The start's own main settlement name.
- iona | gaelic | Í Cholaim Chille | Wikipedia, Iona (Í Cholaim Chille in the Annals of Ulster) | medium | Columba's Iona.
- iona | english | Iona | Wikipedia, Iona (English from about 1274) | high |
- man | latin | Manavia | Wikipedia, Isle_of_Man (Insula Manavia, Pliny's Monapia) | medium | The 476 start's own county name.
- man | gaelic | Mannin | Wikipedia, Isle_of_Man (Manx Mannin) | medium | Manx form.
- man | english | Man | Wikipedia, Isle_of_Man | high | Today's county name.
- lewis | latin | Dumna | Ptolemy II.2 (Dumna island) | low | The 476 start's own name. Ptolemy's island is not securely Lewis.
- lewis | norse | Ljóðhús | Wikipedia, Isle_of_Lewis and List_of_Old_Norse_exonyms (citing Mac an Tailleir, 2003) | medium |
- lewis | gaelic | Leòdhas | Wikipedia, Isle_of_Lewis | high |
- lewis | english | Lewis | Wikipedia, Isle_of_Lewis | high |

Ireland

- ulaid | gaelic | Ulaid | Wikipedia, Ulaid (Old Irish Ulaid) | high | Today's county name; the start's name is unchanged.
- ulaid | english | Ulster | Wikipedia, Ulaid (English Ulster from Ulaid, citing Bardon) | medium | English rulers called the lordship Ulster.
- tir_eoghain | gaelic | Tír Eoghain | https://www.logainm.ie/en/100030 | high | Today's county name.
- tir_eoghain | english | Tyrone | https://www.logainm.ie/en/100030 | high |
- tara | gaelic | Teamhair | https://www.logainm.ie/en/1968 | high |
- tara | english | Tara | https://www.logainm.ie/en/1968 | high |
- dublin | norse | Dyflin | Wikipedia, Dublin (Old Norse Dyflin, from about 841) | medium |
- dublin | gaelic | Baile Átha Cliath | https://www.logainm.ie/en/1375542 | high | Duibhlinn and Áth Cliath are the older Irish forms (Wikipedia, Dublin); the standard form is used, as with the other counties.
- dublin | english | Dublin | https://www.logainm.ie/en/1375542 | high |
- kilkenny | gaelic | Cill Chainnigh | https://www.logainm.ie/en/1399926 | high |
- kilkenny | english | Kilkenny | https://www.logainm.ie/en/1399926 | high |
- wexford | gaelic | Loch Garman | https://www.logainm.ie/en/52128 | high | Garman's lake.
- wexford | english | Wexford | https://www.logainm.ie/en/52128 | high |
- galway | gaelic | Gaillimh | https://www.logainm.ie/en/1384607 | high |
- galway | english | Galway | https://www.logainm.ie/en/1384607 | high |
- tuam | gaelic | Tuaim | https://www.logainm.ie/en/1411620 | high |
- tuam | english | Tuam | https://www.logainm.ie/en/1411620 | high |
- roscommon | gaelic | Ros Comáin | https://www.logainm.ie/en/44339 | high |
- roscommon | english | Roscommon | https://www.logainm.ie/en/44339 | high |
- cashel | gaelic | Caiseal | https://www.logainm.ie/en/1416782 | high |
- cashel | english | Cashel | https://www.logainm.ie/en/1416782 | high |
- cork | gaelic | Corcaigh | https://www.logainm.ie/en/1385574 | high |
- cork | english | Cork | https://www.logainm.ie/en/1385574 | high |
- limerick | norse | Hlymrekr | Wikipedia, List_of_Old_Norse_exonyms and Limerick (recorded in Viking sources) | medium | No dated source was cited there.
- limerick | gaelic | Luimneach | https://www.logainm.ie/en/1167042 | high |
- limerick | english | Limerick | https://www.logainm.ie/en/1167042 | high |

The northern isles and the Faroes

- caithness | norse | Katanes | Wikipedia, Caithness (headland of the Catt people, citing Scottish Natural Heritage) | high | Norse rule from the 9th and 10th centuries.
- caithness | gaelic | Gallaibh | Wikipedia, Caithness (among the strangers) | medium | No date given for the coinage.
- caithness | english | Caithness | Wikipedia, Caithness | high | The 867 start's main culture is a Northern British one with no recorded name of its own, so that start keeps Caithness.
- orkney | norse | Orkneyjar | Wikipedia, Orkney; List_of_Old_Norse_exonyms | high | Seal islands. The Orkneyinga Saga introduction, in English, calls the Mainland Hrossey.
- orkney | gaelic | Arcaibh | Wikipedia, Orkney | medium |
- orkney | english | Orkney | Wikipedia, Orkney | high |
- shetland | norse | Hjaltland | Wikipedia, Shetland; List_of_Old_Norse_exonyms | high |
- shetland | english | Shetland | Wikipedia, Shetland (Hetland about 1190, later Zetland) | high | Today's county name.
- faroes | norse | Færeyjar | Wikipedia, Faroe_Islands (first recorded in Færeyinga saga); the Orkneyinga Saga introduction (Fær-eyiar, sheep islands) | high |
- faroes | english | Faroes | Wikipedia, Faroe_Islands | high | Today's county name.

Iceland

- iceland_southwest | norse | Reykjavík | Islendingabok chapter 1 (Ingolfr lived in Reykjavik) | medium | A settlement name for the whole district.
- iceland_west | norse | Breiðafjörður | Islendingabok chapter 2 (Breidafjordr) | high |
- iceland_northwest | norse | Vestfirðir | Ellwood, the Quarter of the Western Firths | medium | The Icelandic name of the Western Firths; the page opened gave only the English.
- iceland_north | norse | Eyjafjörður | Islendingabok chapter 2 (Eyjafjordr) | high |
- iceland_east | norse | Austfirðir | Islendingabok chapter 3 (Austfirdir) | high |

## Counties skipped

- iceland_south: no recorded name for the southern coast as one district was found.
- iceland_west_highlands, iceland_central_highlands, iceland_southeast_highlands: no start gives them a people and nothing records a medieval name for them.

## Groups with nothing found

- Iceland and the Faroes: no group before the Norse. Irish monks (Dicuil, Islendingabok) left no place name.
- Latin: no Roman-era name for the Irish counties was added. Ptolemy's Eblana, Iverni and others would show only under a Roman main culture, which Ireland never has. The two the 476 start used for Dublin and Cork, Eblani and Iverni, still stand in the start's own tables. The Iverni (Ptolemy, in the Wikipedia article on them) is not in Thayer's translation.
- Latin for Dundee, Glasgow, Stirling and Iona beyond Hii: Ptolemy's Tamia and Coria are not securely these places.
- Brythonic and Pictish names for the Pictish counties: none recorded. Their early starts open with the Ptolemaic name, or with the familiar one for Dundee.
- Norse for Wexford (Veisafjord) and Man: only a weak source was found.
- Gaelic for Whithorn and Shetland: no medieval form seen.
- Welsh Manaw for Man: not used, because the Ptolemaic name keeps the 476 start's name.

## The 476 names changed

A start opens a county with the name of its main culture. The Brythonic and Pictish cultures of Britain and the Gaelic one of Ireland now have names, so these change in the 476 start (county, then main settlement where it changes). Main cultures were read from the start files.

- Ireland, county and main settlement take the Irish form: dublin Eblani and Eblana to Baile Átha Cliath; cork Iverni to Corcaigh; galway Auteini to Gaillimh; wexford Laigin and Manapia to Loch Garman; kilkenny Osraige and Dunum to Cill Chainnigh; tuam Connachta and Regia to Tuaim; roscommon Cruachain to Ros Comáin; limerick Luimnech and Macolicum to Luimneach; cashel Caisel to Caiseal; tara Temair to Teamhair.
- tir_eoghain Ailech to Tír Eoghain; the main settlement Clochar stays.
- edinburgh to Din Eidyn; stirling to Iudeu; glasgow Glasgow and Coria to Glasgu; dumbarton to Alt Clut.
- elgin Elgin to Vacomagi, main settlement Tuesis stays; whithorn Whithorn to Novantae, main settlement Lucopibia stays.
- dundee main settlement Tameia to Dundee; the county name stays Dundee.
- Unchanged: scone, aberdeen, inverness, lewis, man, iona, ulaid.

## Doubtful identifications

- Stirling as the urbs Iudeu or Giudi is favoured by most scholars but uncertain (Wikipedia, Stirling).
- Dumna as Lewis, and Tuesis, Devana, Orrea and Lucopibia at the sites the start gives them, follow the start's choices, not a settled identification.
- Reykjavík names the whole southwestern district, which Islendingabok does not do.

## Opening year of the early entry

openBefore uses 700. The early starts, 451 to 634, have Brythonic or Pictish main cultures there; 711 and later have Gaelic, English or Norse ones.

## Files that quote a changed name

tests/e2e/specs/settlement-name-sets.spec.js Temair
