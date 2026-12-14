# 1241 steppe families: Batu and Koten

The Batu and Koten starts of the 1241 bookmark declare their best known family in
`startScenarios.family` (data/starts_1241.js), in the shared historical family format
described in docs/designs/characters.md and docs/MODDING.md. This note records what each
declaration rests on, which values are estimates and which game choices were made. It
follows the commonly given genealogies; disputed points are noted rather than resolved.

## Batu: the Chinggisid tree

Declared: Genghis Khan (died 1227) and his chief wife Borte (died about 1230), their four
sons Jochi (died 1227), Chagatai, Ogodei and Tolui (died 1232), Ogodei's wife Toregene and
Tolui's widow Sorghaghtani; Jochi's sons Orda, Batu, Shiban and Berke and Batu's son
Sartaq; Chagatai's sons Mutukan (killed at Bamiyan, 1221), Baidar and Yesu Mongke, and
Mutukan's son Qara Hulegu; Ogodei's sons Guyuk, Kochu (died 1236), Koden and Qadan, and
Kochu's son Shiremun; Tolui's sons Mongke, Kublai, Hulegu and Ariq Boke. 26 members, 6 of
them dead.

Sources for the commonly given lines: the Secret History of the Mongols, Rashid al-Din's
Jami al-tawarikh (branches of the sons of Genghis Khan) and Juvayni, as summarised in
standard reference works (Allsen, Mongol Imperialism; Jackson, The Mongols and the West;
the Encyclopaedia Iranica and Britannica entries on each khan).

Linked people. Batu, Shiban, Baidar and Qadan are the opening actors of the western
command (data/bookmark_1241_operations.js). Their family members name those actors, so
the brother and cousins in the tree are the same characters who lead the columns. Their
working birth years (Baidar 1200, Qadan 1206, Shiban 1208) stay as the command research
set them, since an actor and its relative must agree. Subutai is not a Chinggisid and is
not in the tree. The command's off-map superior "Ogodei" is a named external authority,
not a character; the format cannot bind a family member to it, so Ogodei the uncle is a
separate family record. They name the same man.

House founder. Jochi founds Batu's house (the Jochid line, later the Golden Horde). Genghis
Khan founded the wider Chinggisid clan; the tree draws him and every branch above and
beside Batu, because the family tree starts two generations above the founder.

Estimates. Exact birth years of the Mongol princes are seldom recorded. Commonly given
years are used for Genghis Khan (1162), Borte (1161), Jochi (1182), Chagatai (1183),
Ogodei (1186), Tolui (1191), Sorghaghtani (1190), Guyuk (1206), Mongke (1209), Berke
(1209), Kublai (1215), Hulegu (1217) and Ariq Boke (1219). These are game estimates with no
recorded year: Toregene 1185, Orda 1204, Sartaq 1230, Mutukan 1200, Qara Hulegu 1219, Yesu
Mongke 1215, Kochu 1208, Koden 1210, Shiremun 1225. The loader requires a parent to be at
least twelve years older than a child and a child to be born by the year after the
father's death; every estimate satisfies both.

Uncertain kin. Jochi's paternity was questioned in his lifetime; the tree follows the
recognized line through Genghis Khan. Jochi had many more sons (Tangqut, Toqa-Temur and
others) and Batu more sons (Toqoqan, and possibly Ulaqchi, whom some accounts make
Sartaq's son); they are left out to keep the tree to the persons who matter in 1241. The
mothers of Batu, his brothers and his sons are uncertain and left absent. Batu's wives,
Boraqchin among them, are not declared: their births are unknown and a declared wife
would join the household Batu leads in the field.

Homes in 1241. The 1241 map ends in Transoxiana, so relatives in Mongolia, the Ili valley
or northern China (Ogodei and Toregene at Karakorum, Chagatai's ulus, Sorghaghtani and her
sons, Koden in the Tangut lands) live at Chach, the easternmost settled county, as a
coarse stand-in for the Mongol east. Guyuk and Mongke had been recalled from the western
campaign and were returning east; they also live at Chach. Orda led the northern force
with Baidar and lives at Krakow without commanding a column (the column stays Baidar's).
Berke and Batu's son Sartaq live at Atil on the lower Volga, the Jochid camp country.
Sartaq is an unmarried son and so belongs to Batu's household under the ordinary household
rules, while keeping his home at Atil. Ogodei's death in December 1241 and Chagatai's in
1242 are not scripted; ordinary mortality applies.

## Koten

Koten (Kotyan), khan of the Cumans, is sparsely attested. The Rus chronicles (Hypatian and
Laurentian) call Mstislav Mstislavich of Galicia his son-in-law at the Kalka campaign of
1223. The daughter's name is not recorded; she is a generated member, and her death year
is unknown, so she is declared dead without a year. Mstislav died in 1228. Their daughter
Anna married Danylo Romanovich (commonly dated 1218 or 1219), so she is Koten's
granddaughter. Birth years are estimates: the daughter 1193, Mstislav 1176, Anna 1206 and
Danylo 1201 (commonly given). Koten's own working birth year (1180) is the opening actor's.

Danylo is declared as Anna's living husband. He is not restored as a ruler: the 1241 world
keeps its generated Volhynian local court (docs/research/1241-bookmark.md). He and Anna
live at Lutsk in Volhynia because the map has no Halych or Kholm county; in spring 1241
Danylo was abroad in Hungary and Mazovia. A living spouse keeps Anna out of Koten's
household, as she would otherwise count as an unmarried descendant.

Left out: Koten's father, wives and sons, whose names are not securely attested.
Elizabeth the Cuman, wife of Stephen V, is often called Koten's daughter, but she is
commonly dated after 1241 and some historians make her a granddaughter or the daughter of
another chieftain; she is not declared.
