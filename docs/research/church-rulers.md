# Church rulers in 1096, 1204 and 1241: sources and editorial decisions

This note records the choices behind `data/bookmark_church_rulers.js`. The file adds
bishops, archbishops and one abbess who governed land of their own. Fresh campaigns
use revision `church_rulers_v1` of each date. A saved campaign keeps the revision it
began with.

## What each ruler has

- One county, held as a vassal of the emperor or king.
- The office itself. The land follows the office, not a family.
- A chapter, which must agree to the next holder. The next holder comes from the
  office's own candidates.
- Recognition by the lay superior at the start.
- A lay protector: whoever holds the named neighboring county when the campaign opens.

During a vacancy the land still pays its dues and sends its men.

## Who is on the map

| Date | Ruler | County | Superior | In office |
| --- | --- | --- | --- | --- |
| 1096 | Otbert, bishop of Liège | `liege` | Emperor | 1091 to 1119 |
| 1096 | Conrad of Swabia, bishop of Utrecht | `utrecht` | Emperor | 1076 to 1099 |
| 1096 | Rupert, bishop of Bamberg | `bamberg` | Emperor | 1075 to 1102 |
| 1096 | Liemar, archbishop of Bremen | `bremen` | Emperor | 1072 to 1101 |
| 1204 | John I, archbishop of Trier | `trier` | King of the Romans | 1189 to 1212 |
| 1204 | Hugh of Pierrepont, bishop of Liège | `liege` | King of the Romans | 1200 to 1229 |
| 1204 | Dirk van Are, bishop of Utrecht | `utrecht` | King of the Romans | 1197/98 to 1212 |
| 1204 | Heinrich, bishop of Würzburg | `wurzburg` | King of the Romans | 1202 to 1207 |
| 1204 | Eberhard II of Regensberg, archbishop of Salzburg | `salzburg` | King of the Romans | 1200 to 1246 |
| 1204 | Philip of Poitou, bishop of Durham | `durham` | King of England | 1197 to 1208 |
| 1241 | Konrad of Hochstaden, archbishop of Cologne | `cologne` | Emperor | 1238 to 1261 |
| 1241 | Siegfried III of Eppstein, archbishop of Mainz | `mainz` | Emperor | 1230 to 1249 |
| 1241 | Dietrich II of Wied, archbishop of Trier | `trier` | Emperor | 1212 to 1242 |
| 1241 | Robert of Thourotte, bishop of Liège | `liege` | Emperor | 1240 to 1246 |
| 1241 | Otto III of Holland, bishop of Utrecht | `utrecht` | Emperor | 1233 to 1249 |
| 1241 | Hermann I of Lobdeburg, bishop of Würzburg | `wurzburg` | Emperor | 1225 to 1254 |
| 1241 | Eberhard II of Regensberg, archbishop of Salzburg | `salzburg` | Emperor | 1200 to 1246 |
| 1241 | Judenta of Hagenbuch, abbess of the Fraumünster | `zurich` | Emperor | 1229 to 1254 |

## Sources

Biographical dictionaries and reference entries consulted:

- [Deutsche Biographie, Eberhard II of Salzburg](https://www.deutsche-biographie.de/sfz12248.html),
  with Hans Martin Schaller's entry in *Neue Deutsche Biographie* 4 (1959).
- [Deutsche Biographie, Siegfried III of Mainz](https://www.deutsche-biographie.de/sfz22656.html),
  with the *Neue Deutsche Biographie* entry. Its family notes also give Dietrich II of
  Trier's death in 1242.
- [Deutsche Biographie, Hermann I of Würzburg](https://www.deutsche-biographie.de/sfz70123.html).
  The *Allgemeine Deutsche Biographie* entry calls him the founder of the bishops'
  territorial rule.
- [Historisches Lexikon der Schweiz, Judenta of Hagenbuch](https://hls-dhs-dss.ch/articles/012664),
  read through search extracts. She is first named in 1229, was counted as a princess
  of the Empire in 1234 and had her right to mint coins confirmed in 1241.
- [Catholic-Hierarchy, Heinrich of Würzburg](https://www.catholic-hierarchy.org/bishop/bkatzb.html).
- [Nicholas Farnham](https://en.wikipedia.org/wiki/Nicholas_Farnham) and
  [People of Medieval Scotland, Nicholas Farnham](https://poms.ac.uk/record/person/396)
  for Durham in 1241.
- [Adolf of Altena](https://en.wikipedia.org/wiki/Adolf_of_Altena) and
  [Britannica, Philip, king of Germany](https://www.britannica.com/biography/Philip-king-of-Germany)
  for Cologne in 1204.

The terms of the bishops of Liège and Utrecht come from general reference lists.

These works are cited by the entries above or by general reference articles on the
same people. They were not consulted directly: Severin Corsten on John I in *Neue
Deutsche Biographie* 10 (1974); Alfred Wendehorst, *Das Bistum Würzburg* 1 (Germania
Sacra, 1962); M. G. Snape on Philip of Poitou in the *Oxford Dictionary of National
Biography*; and Diana Greenway, *Fasti Ecclesiae Anglicanae 1066-1300* 2.

## Who is left out

- **Cologne, Mainz, Trier and Würzburg in 1096.** Their counties carry the Rhineland
  household stories and the routes of the expeditions. Mainz keeps its lay custodian
  beside Archbishop Ruthard's see.
- **Durham and Salzburg in 1096.** Durham had no bishop, and Salzburg was contested.
- **Cologne in 1204.** Archbishop Adolf still stood with Otto when the campaign opens.
  He went over to Philip in November 1204.
- **Mainz in 1204.** Two men claimed the see.
- **Durham in 1241.** Nicholas Farnham was elected on 2 January and consecrated only
  in May or June.
- **Magdeburg on every date.** On this map the county is the Saxon duke's capital.
- **Zürich in 1096 and 1204.** No abbess could be named with confidence.
- **Quedlinburg and Gandersheim.** No county on this map stands for either.

## Approximations

- One county stands for each lordship. Real church lands were scattered and often
  wider.
- Birth years are estimates, except that Eberhard II and Siegfried III follow the
  approximate years in their entries.
- The protector is a map relationship. It does not claim that the neighboring lord was
  the church's documented advocate. Salzburg opens under whoever holds Klagenfurt in 1204
  and Munich in 1241, when the one-county Duchy of Carinthia has no men to spare beyond
  its own garrison.
- In 1204 the map draws one Empire under Philip, although Otto still had followers.
- Konrad of Cologne and Siegfried of Mainz turned against Frederick II. They still open
  as his recognized vassals, because they held their lands from the Empire.
- Archbishops carry the short title Bishop.
- No deed, speech or private motive is invented for any of these people.

## Playing a church ruler

Three starts let the player hold one of these offices (`data/starts_church_rulers.js`):

| Start | Date | Office | Ruler |
| --- | --- | --- | --- |
| `innocent_1204` | 1204 | Pope, at Rome | Innocent III, pope 1198 to 1216 |
| `konrad_cologne_1241` | 1241 | Archbishop of Köln | Konrad of Hochstaden, archbishop 1238 to 1261 |
| `judenta_zurich_1241` | 1241 | Abbess of the Fraumünster, Zürich | Judenta of Hagenbuch, abbess about 1229 to 1254 |

The office is not inherited. When the ruler dies, or resigns a local office, the
player goes on as one of the ruler's brothers, sisters, nephews or nieces. The office
goes to its own successor: the cardinals elect a pope, and the chapter or the nuns
fill the see or the abbey. A relative in church service who lives at the see or abbey
can be chosen, but is never certain to be. The lands of the office stay with it. The
family keeps its own money, two plots of land and the rank of gentry.

The opening texts state only what the sources below support:

- Innocent III was elected in 1198, and the crusaders took Constantinople in April
  1204. Rome's noble families were often at odds with him and with each other.
  Sources: Ferdinand Gregorovius, *History of the City of Rome in the Middle Ages*,
  volume 5; John C. Moore, *Pope Innocent III (1160/61-1216): To Root Up and to Plant*
  (Brill, 2003).
- Konrad of Hochstaden became archbishop in 1238. He sided with the pope against
  Frederick II, and the city of Köln went over to the emperor in 1240. Sources: Hermann
  Cardauns in the *Allgemeine Deutsche Biographie* (1882), and the *Neue Deutsche
  Biographie* entry at [Deutsche Biographie](https://www.deutsche-biographie.de/sfz70409.html),
  which draws on the work of Manfred Groten.
- Judenta of Hagenbuch is first named as abbess in 1229, was counted as a princess of
  the Empire in 1234 and died in 1254. Her family belonged to the Thurgau nobility.
  Source: Andrea Weibel in the *Historisches Lexikon der Schweiz* (article 012664),
  based on *Helvetia Sacra* III/1.

Approximations in these starts:

- The relatives are not named and are not historical people. Their number, ages,
  marriages and children are game choices. Innocent III's brother and Konrad's nephew
  Dietrich were real people, but nothing they did is played out.
- Innocent III's family name is given as Conti, after the counts of Segni.
- The family's rank, money and land are a rough measure of a noble family that lived
  near the office, not recorded holdings.
- A pope cannot resign in the game. The archbishop and the abbess can.
