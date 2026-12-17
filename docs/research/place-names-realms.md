# Realm names

Realms of the 451, 493, 568, 634, 711, 800, 1096, 1204 and 1241 starts that were authored with an English
description of a place ("Armorican Communities", "Lower Don Households", "Arabian Interior") take the name of
the people or region they stand for. `data/realm_names_starts.js` applies them; the spec
`tests/e2e/specs/place-names-realms.spec.js` keeps the description words out of every start. The 476, 867 and
1066 starts needed no change beyond what `data/county_names_476.js` already did. Ids, capitals, owners and sites
do not change. Retained revisions keep their old names.

## How a name was chosen

1. The 451 ids come from the 476 world, so each takes the name `data/county_names_476.js` gives the same realm
   in 476 (its sources are Pleiades and Jordanes, recorded there). The 493 and later realms of the same people
   take the same name.
2. A realm that is one county takes that capital county’s name in that start where it is a proper name
   (`docs/research/place-names-starts.md`, "Changes by start").
3. Otherwise the realm takes the name of its people or region. No name was invented. Where the form is a common
   ethnonym and no page was opened, the note says so.
4. A realm holding one of the description words but being an ordinary title or the name a people is known by
   keeps it: Duchy of Lower Lorraine, Duchy of Upper Lorraine, Lower Lotharingian ducal holdings, Eastern Roman Court, Eastern Roman Empire, Western Roman Court, Western Karakhanid Realm, Western Karakhanid court, Western Karakhanids, Northern Britons, Western Britons, Upper Alamanni, Upper Rhine Alamanni, Western Mongol command.

Pages opened for this record: `data/county_names_476.js` and `docs/research/place-names-starts.md` in this
repository, and the Wikipedia pages cited below (pointers, not proof). Nothing else was opened.

## Renamed realms by start

### 451 (109 realms)

| Realm id | Was | Now |
|---|---|---|
| `abazgia_476` | Abazgian Communities | Abazgia |
| `armorica_476` | Armorican Communities | Armoricans |
| `atlas_476` | High Atlas Communities | Atlas |
| `awjila_oasis_local_476` | Awjila oasis | Augila |
| `baltic_coast_476` | Western Baltic Coastal Communities | Varini |
| `basques_476` | Basque Communities | Vascones |
| `bohemian_476` | Bohemian Basin Communities | Boihaemum |
| `bouregreg_476` | Bou Regreg Communities | Sala |
| `british_interior_476` | Interior British Communities | Midland Britons |
| `bukhara_court_476` | Bukhara oasis Court | Bukhara |
| `cantabri_476` | Cantabrian Communities | Cantabri |
| `caucasus_passes_476` | Northern Caucasian Communities | Alans |
| `chach_court_476` | Chach oasis Court | Chach |
| `chad_lakeshore_local_476` | Lake Chad communities | Agisymba |
| `cork_local_476` | Southern Irish coast Communities | Iverni |
| `danes_476` | Danish Communities | Danes |
| `dee_476` | Dee Communities | Taexali |
| `draa_oases_local_476` | Draa oases | Daras |
| `dublin_local_476` | Lower Liffey Communities | Eblani |
| `dumnonia_476` | Dumnonian Communities | Dumnonia |
| `eastern_arabia_476` | Eastern Arabian Communities | Qatif |
| `eastern_settlers_476` | Eastern Anglian Communities | East Angles |
| `frisian_coast_476` | Frisian Coastal Communities | Frisians |
| `galway_local_476` | Western Irish coast Communities | Auteini |
| `gao_district_local_476` | Niger bend communities | Kawkaw |
| `geats_476` | Geatish Communities | Geats |
| `gepids_476` | Pannonian Communities | Gepids |
| `ghadames_oasis_local_476` | Ghadames oasis | Cidamus |
| `ghor_476` | Central Highland Communities | Parautoi |
| `gomal_valley_local_476` | Gomal valley | Gomati |
| `gotland_476` | Gotland Communities | Vagoth |
| `gulf_aden_476` | Gulf of Aden Communities | Avalites |
| `halogaland_476` | Northern Coastal Households | Adogit |
| `hame_communities_476` | Inland Finnish lakes | Finni |
| `hebrides_476` | Hebridean Communities | Ebudes |
| `horn_highlands_476` | Southern Highland Communities | Agau |
| `ilmen_476` | Ilmen and Volkhov Communities | Ilmen |
| `jenne_district_local_476` | Middle Niger settlements | Nigritae |
| `jersika_communities_476` | Middle Daugava Communities | Turuntus |
| `kabul_476` | Kabul Valley Court | Kabul |
| `kentish_settlers_476` | Kentish Settler Communities | Kentish Jutes |
| `kexholm_communities_476` | Western Ladoga shore | Careotae |
| `kilkenny_local_476` | Nore valley Communities | Osraige |
| `limerick_local_476` | Shannon estuary Communities | Luimnech |
| `lower_dnieper_476` | Lower Dnieper Communities | Axiaces |
| `lower_don_476` | Lower Don Communities | Tanais |
| `lower_indus_476` | Lower Indus Court | Sindhu |
| `lower_syr_darya_local_476` | Lower Syr Darya communities | Iaxartes |
| `lower_volga_476` | Lower Volga Communities | Onoguri |
| `main_476` | Main Valley Communities | Bucinobantes |
| `makran_476` | Makran Communities | Makran |
| `man_476` | Manx Communities | Manavia |
| `middle_danube_476` | Northern Danubian Communities | Danubian Suebi |
| `middle_dnieper_476` | Middle Dnieper Communities | Antes |
| `middle_nile_476` | Middle Nile Court | Makouria |
| `middle_rhine_476` | Middle Rhine Communities | Mogontiacum |
| `middle_vistula_476` | Middle Vistula Settlements | Vistula |
| `middle_volga_476` | Middle Volga Settlements | Rha |
| `morava_476` | Morava Valley Communities | Quadi |
| `moray_476` | Moray Communities | Decantae |
| `natangia_communities_476` | Pregel district Communities | Galindae |
| `norrland_476` | Northern Gulf Households | Haelsings |
| `north_coast_476` | Northern coastal households | Carbones |
| `northern_britons_476` | Northern British Communities | Northern Britons |
| `norwegian_coast_476` | Northern Coastal Communities | Arochi |
| `oman_coast_476` | Omani Coastal Communities | Mazun |
| `oman_inland_476` | Omani Oasis Communities | Omana |
| `onega_district_local_476` | Onega communities | Aunxis |
| `pripet_476` | Pripet Communities | Sclaveni |
| `raetian_476` | Raetian Communities | Raetians |
| `riga_communities_476` | Lower Daugava Communities | Chesinos |
| `roscommon_local_476` | Upper Shannon Communities | Cruachain |
| `sambia_communities_476` | Sambian coast Communities | Aestii |
| `samogitia_communities_476` | Lower Nemunas Communities | Chronos |
| `sarysu_corridor_local_476` | Sarysu seasonal communities | Kangju |
| `savo_communities_476` | Eastern Finnish lakes | Saimaa |
| `saxon_coast_476` | Continental Saxon Communities | Old Saxons |
| `sirmium_local_451` | Sirmium District | Sirmium |
| `siwa_oasis_local_476` | Siwa oasis | Ammon |
| `southern_baltic_476` | Southern Baltic Settlements | Vidivarii |
| `southern_settlers_476` | Southern Saxon Communities | South Saxons |
| `svear_476` | Svear Communities | Svear |
| `tafilalt_476` | Tafilalt Oasis Communities | Ger |
| `taman_coast_476` | Taman Coastal Communities | Hermonassa |
| `tara_local_476` | Tara district Communities | Teamhair |
| `tartu_communities_476` | Emajogi communities | Thiudos |
| `tay_476` | Tay Communities | Venicones |
| `thar_margin_local_476` | Western Thar communities | Maru |
| `thuringian_districts_476` | Thuringian Districts | Thuringians |
| `tingitana_476` | Tingitanian Communities | Tingitana |
| `tir_eoghain_local_476` | Northwestern Irish districts Communities | Ailech |
| `torne_district_local_476` | Northern Gulf river communities | Screrefennae |
| `tuam_local_476` | Western inland districts Communities | Connachta |
| `turku_communities_476` | Southwestern Finnish coast | Aeningia |
| `ulaid_local_476` | Eastern Ulster Communities | Ulaid |
| `upper_alamannic_476` | Upper Alamannic Communities | Upper Alamanni |
| `upper_dnieper_476` | Upper Dnieper Communities | Neuri |
| `upper_kama_local_476` | Upper Kama communities | Thyssagetae |
| `upper_vistula_476` | Upper Vistula Settlements | Carrodunum |
| `upper_volga_476` | Upper Volga Communities | Merens |
| `usrushana_court_476` | Ustrushana districts Court | Ustrushana |
| `vilnius_communities_476` | Neris district Communities | Rudon |
| `vychegda_district_local_476` | Vychegda communities | Beormas |
| `warta_476` | Warta Settlements | Lugii |
| `welsh_britons_476` | Western British Communities | Western Britons |
| `western_arabia_476` | Western Arabian Communities | Macoraba |
| `wexford_local_476` | Southeastern Irish coast Communities | Laigin |
| `yamama_476` | Yamama Communities | Yamama |
| `yathrib_476` | Yathrib Oasis Households | Yathrib |

### 493 (76 realms)

| Realm id | Was | Now |
|---|---|---|
| `alan_493` | Alan Highland Households | Alans |
| `armorica_493` | Armorican Communities | Armoricans |
| `atlas_493` | Atlas Foothill Households | Atlas |
| `baltic_coast_493` | Southern Baltic Coastal Households | Varini |
| `bohemian_493` | Bohemian Basin Households | Boihaemum |
| `bouregreg_493` | Bou Regreg Households | Sala |
| `bukhara_493` | Bukhara Oasis Court | Bukhara |
| `danish_islands_493` | Danish Island Households | Danes |
| `daugava_493` | Daugava Households | Chesinos |
| `don_493` | Lower Don Households | Tanais |
| `east_anglian_493` | Eastern British Lowland Households | East Angles |
| `estonian_493` | Estonian Households | Estonians |
| `finnish_493` | Southwestern Finnish Households | Finns |
| `frisian_coast_493` | North Sea Coastal Households | Frisians |
| `gotaland_493` | Southern Swedish Households | Geats |
| `gotland_493` | Gotland Households | Vagoth |
| `gulf_493` | Eastern Arabian Court | Qatif |
| `halogaland_493` | Northern Coastal Households | Adogit |
| `highland_horn_493` | Southern Highland Households | Agau |
| `horn_coast_493` | Horn Coastal Households | Avalites |
| `ilmen_493` | Ilmen and Volkhov Households | Ilmen |
| `indus_493` | Lower Indus Court | Sindhu |
| `iona_local_493` | Inner Hebridean households | Iona |
| `jenne_district_local_493` | Middle Niger settlements | Nigritae |
| `jylland_493` | Jutland Households | Jutes |
| `kabul_493` | Kabul Valley Court | Kabul |
| `kath_district_local_493` | Lower Amu Darya settlements | Khwarazm |
| `lewis_local_493` | Outer Hebridean households | Dumna |
| `main_493` | Main Valley Court | Bucinobantes |
| `man_local_493` | Irish Sea island households | Manavia |
| `middle_dnieper_493` | Middle Dnieper Households | Antes |
| `middle_nile_493` | Middle Nile Court | Makouria |
| `middle_volga_493` | Middle Volga Households | Rha |
| `morava_493` | Morava Valley Households | Quadi |
| `munster_493` | Southern Irish Kingships | Mumu |
| `nemunas_493` | Nemunas Households | Chronos |
| `northern_britons_493` | Northern British Court | Northern Britons |
| `northern_gulf_493` | Northern Gulf Households | Haelsings |
| `oder_493` | Oder Basin Households | Silingae |
| `oman_coast_493` | Omani Coastal Court | Mazun |
| `oman_inland_493` | Omani Interior Households | Omana |
| `onega_district_local_493` | Onega communities | Aunxis |
| `oslofjord_493` | Oslofjord Households | Raumarici |
| `pictish_east_493` | Eastern Pictish Court | Venicones |
| `pictish_north_493` | Northern Pictish Households | Decantae |
| `pontic_493` | Pontic River Households | Axiaces |
| `pripet_493` | Pripet Basin Households | Sclaveni |
| `prussian_493` | Southeastern Baltic Households | Aestii |
| `raetian_interior_493` | Raetian Interior Households | Raetians |
| `saimaa_493` | Eastern Lake Households | Saimaa |
| `saxon_493` | Lower Saxon Communities | Old Saxons |
| `south_coast_493` | Southern Coastal Households | South Saxons |
| `south_norway_493` | Southern Norwegian Households | Augandzi |
| `southeast_irish_493` | Southeastern Irish Kingships | Osraige |
| `southern_britons_493` | Southern British Court | Belgae |
| `svear_493` | Upland Lake Court | Svear |
| `tafilalt_493` | Tafilalt Oasis Households | Ger |
| `thames_493` | Thames Valley Households | Trinovantes |
| `tingitana_493` | Tingitanian Communities | Tingitana |
| `torne_district_local_493` | Northern Gulf river communities | Screrefennae |
| `trent_493` | Trent Valley Households | Letocetum |
| `trondelag_493` | Trondelag Households | Throwend |
| `ulster_493` | Northern Irish Kingships | Ulaid |
| `upper_dnieper_493` | Upper Dnieper Households | Neuri |
| `upper_kama_local_493` | Upper Kama communities | Thyssagetae |
| `upper_nile_493` | Upper Nile Court | Alodia |
| `upper_volga_493` | Upper Volga Households | Merens |
| `vistula_493` | Vistula Basin Households | Vistula |
| `volga_493` | Lower Volga Households | Onoguri |
| `warta_493` | Warta Basin Households | Lugii |
| `west_irish_493` | Western Irish Kingships | Connachta |
| `west_norway_493` | Western Norwegian Households | Arochi |
| `western_arabia_493` | Western Arabian Households | Macoraba |
| `western_britons_493` | Western British Courts | Western Britons |
| `yamama_493` | Yamama Households | Yamama |
| `yathrib_493` | Yathrib Oasis Households | Yathrib |

### 568 (104 realms)

| Realm id | Was | Now |
|---|---|---|
| `alan_568` | Alan Highland Households | Alans |
| `armorica_568` | Armorican Communities | Armoricans |
| `atlas_568` | Atlas Foothill Households | Atlas |
| `awjila_oasis_local_568` | Awjila oasis | Augila |
| `baltic_coast_568` | Southern Baltic Coastal Households | Varini |
| `basque_568` | Western Pyrenean Communities | Vascones |
| `bavaria_568` | Bavarian districts | Baiuvarii |
| `bernicia_568` | Bernician communities | Bernicia |
| `bohemian_568` | Bohemian Basin Households | Boihaemum |
| `bouregreg_568` | Bou Regreg Households | Sala |
| `bukhara_568` | Bukhara Oasis Court | Bukhara |
| `cantabrian_568` | Cantabrian Communities | Cantabri |
| `chad_lakeshore_local_568` | Lake Chad communities | Agisymba |
| `chester_britons_568` | Chester British districts | Caer Legion |
| `cordoba_568` | Corduban civic districts | Corduba |
| `danish_islands_568` | Danish Island Households | Danes |
| `daugava_568` | Daugava Households | Chesinos |
| `deira_568` | Deiran communities | Deira |
| `don_568` | Lower Don Households | Tanais |
| `draa_oases_local_568` | Draa oases | Daras |
| `east_anglian_568` | Eastern lowland communities | East Angles |
| `eastern_alps_568` | Eastern Alpine communities | Noricum |
| `estonian_568` | Estonian Households | Estonians |
| `finnish_568` | Southwestern Finnish Households | Finns |
| `frisian_coast_568` | Frisian coastal communities | Frisians |
| `gao_district_local_568` | Niger bend communities | Kawkaw |
| `ghadames_oasis_local_568` | Ghadames oasis | Cidamus |
| `gomal_valley_local_568` | Gomal valley households | Gomati |
| `gotaland_568` | Southern Swedish Households | Geats |
| `gotland_568` | Gotland Households | Vagoth |
| `gulf_568` | Gulf coastal communities | Qatif |
| `gurganj_district_local_568` | Lower Amu Darya district households | Gurganj |
| `halogaland_568` | Northern Coastal Households | Adogit |
| `highland_horn_568` | Southern Highland Households | Agau |
| `horn_coast_568` | Horn Coastal Households | Avalites |
| `ilmen_568` | Ilmen and Volkhov Households | Ilmen |
| `indus_568` | Lower Indus Court | Sindhu |
| `iona_local_568` | Inner Hebridean households | Iona |
| `jenne_district_local_568` | Middle Niger settlements | Nigritae |
| `jylland_568` | Jutland Households | Jutes |
| `kabul_568` | Kabul Valley Court | Kabul |
| `kath_district_local_568` | Lower Amu Darya settlements | Khwarazm |
| `kent_568` | Kentish communities | Kent |
| `kumbi_district_local_568` | Western Sahel district households | Wagadu |
| `lewis_local_568` | Outer Hebridean households | Dumna |
| `lower_syr_darya_local_568` | Lower Syr Darya communities | Iaxartes |
| `man_local_568` | Irish Sea island households | Manavia |
| `middle_dnieper_568` | Middle Dnieper Households | Antes |
| `middle_volga_568` | Middle Volga Households | Rha |
| `midland_irish_568` | Midland Irish districts | Mide |
| `morava_568` | Morava Valley Households | Moravians |
| `munster_568` | Munster districts | Mumu |
| `najran_oasis_local_568` | Najran communities | Najran |
| `nemunas_568` | Nemunas Households | Chronos |
| `northern_britons_568` | Northern British districts | Caer Ligualid |
| `northern_gulf_568` | Northern Gulf Households | Haelsings |
| `oder_568` | Oder Basin Households | Silingae |
| `oman_coast_568` | Omani coastal communities | Mazun |
| `oman_inland_568` | Omani interior communities | Omana |
| `onega_district_local_568` | Onega communities | Aunxis |
| `oslofjord_568` | Oslofjord Households | Raumarici |
| `pictish_east_568` | Eastern Pictish Court | Venicones |
| `pictish_north_568` | Northern Pictish Households | Decantae |
| `pontic_568` | Pontic River Households | Axiaces |
| `powys_568` | Upper Severn Communities | Powys |
| `pripet_568` | Pripet Basin Households | Sclaveni |
| `prussian_568` | Southeastern Baltic Households | Aestii |
| `saimaa_568` | Eastern Lake Households | Saimaa |
| `samandar_568` | Caspian Coastal Households | Sabiri |
| `sarysu_corridor_local_568` | Sarysu seasonal communities | Kangju |
| `saxon_568` | Lower Saxon Communities | Old Saxons |
| `siwa_oasis_local_568` | Siwa oasis | Siwa |
| `south_coast_568` | South Saxon coast | South Saxons |
| `south_norway_568` | Southern Norwegian Households | Augandzi |
| `south_wales_568` | Southern Welsh Communities | Dyfed |
| `southeast_irish_568` | Southeastern Irish districts | Osraige |
| `southern_britons_568` | Southern British districts | Caer Loyw |
| `svear_568` | Upland Lake Court | Svear |
| `tafilalt_568` | Tafilalt Oasis Households | Ger |
| `tayma_oasis_local_568` | Tayma communities | Tayma |
| `thames_568` | Thames and East Saxon communities | East Saxons |
| `thar_margin_local_568` | Western Thar communities | Maru |
| `thuringian_568` | Thuringian districts | Thuringians |
| `timbuktu_district_local_568` | Niger bend margin households | Gaetuli |
| `tingitana_568` | Tingitanian Communities | Tingitana |
| `torne_district_local_568` | Northern Gulf river communities | Screrefennae |
| `trent_568` | Trent communities | Mercia |
| `trondelag_568` | Trondelag Households | Throwend |
| `ulster_568` | Northern Irish districts | Ulaid |
| `upper_dnieper_568` | Upper Dnieper Households | Neuri |
| `upper_kama_local_568` | Upper Kama communities | Thyssagetae |
| `upper_volga_568` | Upper Volga Households | Merens |
| `vistula_568` | Vistula Basin Households | Vistula |
| `volga_568` | Lower Volga Households | Onoguri |
| `vychegda_district_local_568` | Vychegda communities | Beormas |
| `warta_568` | Warta Basin Households | Lugii |
| `wessex_568` | West Saxon communities | West Saxons |
| `west_irish_568` | Western Irish districts | Connachta |
| `west_norway_568` | Western Norwegian Households | Arochi |
| `western_arabia_568` | Western Arabian communities | Quraysh |
| `western_britons_568` | Northwestern British Court | Gwynedd |
| `western_turks_568` | Western Turkic Following | Turk Khaganate |
| `yamama_568` | Yamama communities | Yamama |
| `yathrib_568` | Yathrib communities | Yathrib |

### 634 (95 realms)

| Realm id | Was | Now |
|---|---|---|
| `alan_634` | Alan Highland Households | Alans |
| `altava_634` | Altava district communities | Altava |
| `armorica_634` | Armorican Communities | Armoricans |
| `atlas_634` | Atlas Foothill Households | Atlas |
| `avars_634` | Danubian Avar communities | Avars |
| `awjila_oasis_local_634` | Awjila oasis | Awjila |
| `baltic_coast_634` | Southern Baltic Coastal Households | Varini |
| `basque_634` | Western Pyrenean Communities | Vascones |
| `bavaria_634` | Bavarian districts | Baiuvarii |
| `bohemian_634` | Bohemian Basin Households | Bohemia |
| `bouregreg_634` | Bou Regreg Households | Salé |
| `bukhara_634` | Bukhara Oasis Court | Bukhara |
| `cantabrian_634` | Cantabrian Communities | Cantabri |
| `chad_lakeshore_local_634` | Lake Chad communities | Agisymba |
| `chester_britons_634` | Chester British districts | Caer Legion |
| `danish_islands_634` | Danish Island Households | Danes |
| `daugava_634` | Daugava Households | Chesinos |
| `don_634` | Lower Don Households | Tanais |
| `draa_oases_local_634` | Draa oases | Daras |
| `east_anglian_634` | Eastern lowland communities | East Angles |
| `eastern_alps_634` | Eastern Alpine communities | Carantania |
| `estonian_634` | Estonian Households | Estonians |
| `finnish_634` | Southwestern Finnish Households | Finns |
| `frisian_coast_634` | Frisian coastal communities | Frisians |
| `gao_district_local_634` | Niger bend communities | Kawkaw |
| `ghadames_oasis_local_634` | Ghadames oasis | Ghadamis |
| `gomal_valley_local_634` | Gomal valley households | Gomati |
| `gotaland_634` | Southern Swedish Households | Geats |
| `gotland_634` | Gotland Households | Vagoth |
| `gurganj_district_local_634` | Lower Amu Darya district households | Gurganj |
| `halogaland_634` | Northern Coastal Households | Adogit |
| `highland_horn_634` | Southern Highland Households | Agau |
| `horn_coast_634` | Horn Coastal Households | Avalites |
| `ilmen_634` | Ilmen and Volkhov Households | Ilmen |
| `indus_634` | Lower Indus Court | Sindhu |
| `iona_local_634` | Inner Hebridean households | Iona |
| `jenne_district_local_634` | Middle Niger settlements | Nigritae |
| `jylland_634` | Jutland Households | Jutes |
| `kabul_634` | Kabul Valley Court | Kabul |
| `kath_district_local_634` | Lower Amu Darya settlements | Khwarazm |
| `kent_634` | Kentish communities | Kent |
| `kumbi_district_local_634` | Western Sahel district households | Wagadu |
| `lewis_local_634` | Outer Hebridean households | Dumna |
| `lower_syr_darya_local_634` | Lower Syr Darya communities | Iaxartes |
| `man_local_634` | Irish Sea island households | Manavia |
| `middle_dnieper_634` | Middle Dnieper Households | Antes |
| `middle_volga_634` | Middle Volga Households | Rha |
| `midland_irish_634` | Midland Irish districts | Mide |
| `morava_634` | Morava Valley Households | Moravians |
| `munster_634` | Munster districts | Mumu |
| `nemunas_634` | Nemunas Households | Chronos |
| `northern_britons_634` | Northern British districts | Caer Ligualid |
| `northern_gulf_634` | Northern Gulf Households | Haelsings |
| `oder_634` | Oder Basin Households | Silingae |
| `onega_district_local_634` | Onega communities | Aunxis |
| `oslofjord_634` | Oslofjord Households | Raumarici |
| `pictish_east_634` | Eastern Pictish Court | Venicones |
| `pictish_north_634` | Northern Pictish Households | Decantae |
| `pontic_634` | Pontic River Households | Axiaces |
| `powys_634` | Upper Severn Communities | Powys |
| `pripet_634` | Pripet Basin Households | Sclaveni |
| `prussian_634` | Southeastern Baltic Households | Aestii |
| `saimaa_634` | Eastern Lake Households | Saimaa |
| `samandar_634` | Caspian Coastal Households | Sabiri |
| `sarysu_corridor_local_634` | Sarysu seasonal communities | Kangju |
| `saxon_634` | Lower Saxon Communities | Old Saxons |
| `siwa_oasis_local_634` | Siwa oasis | Siwa |
| `south_coast_634` | South Saxon coast | South Saxons |
| `south_norway_634` | Southern Norwegian Households | Augandzi |
| `south_wales_634` | Southern Welsh Communities | Dyfed |
| `southeast_irish_634` | Southeastern Irish districts | Osraige |
| `southern_britons_634` | Southern British districts | Caer Loyw |
| `svear_634` | Upland Lake Court | Svear |
| `tafilalt_634` | Tafilalt Oasis Households | Tafilalt |
| `thames_634` | Thames and East Saxon communities | East Saxons |
| `thar_margin_local_634` | Western Thar communities | Maru |
| `thuringian_634` | Thuringian districts | Thuringians |
| `timbuktu_district_local_634` | Niger bend margin households | Gaetuli |
| `tingitana_634` | Tingitanian Communities | Tingitana |
| `torne_district_local_634` | Northern Gulf river communities | Screrefennae |
| `trent_634` | Trent communities | Mercia |
| `trondelag_634` | Trondelag Households | Throwend |
| `ulster_634` | Northern Irish districts | Ulaid |
| `upper_dnieper_634` | Upper Dnieper Households | Neuri |
| `upper_kama_local_634` | Upper Kama communities | Thyssagetae |
| `upper_volga_634` | Upper Volga Households | Merens |
| `vistula_634` | Vistula Basin Households | Vistula |
| `volga_634` | Lower Volga Households | Onoguri |
| `vychegda_district_local_634` | Vychegda communities | Beormas |
| `warta_634` | Warta Basin Households | Lugii |
| `wessex_634` | West Saxon communities | West Saxons |
| `west_irish_634` | Western Irish districts | Connachta |
| `west_norway_634` | Western Norwegian Households | Arochi |
| `western_britons_634` | Northwestern British Court | Gwynedd |
| `western_turks_634` | Western Turkic Following | Turk Khaganate |

### 711 (23 realms)

| Realm id | Was | Now |
|---|---|---|
| `achila_711` | Northeastern Gothic Kingdom | Gothic Septimania |
| `aksum_711` | Aksumite highlands | Aksum |
| `alans_711` | Alan communities | Alans |
| `balkan_slavs_711` | Balkan Slavic communities | Sklaviniai |
| `baltic_chiefs_711` | Baltic communities | Aestii |
| `baltic_slavs_711` | Baltic Slavic communities | Wends |
| `berber_chiefs_711` | Western Berber communities | Masmuda |
| `carantania_711` | Carantanian communities | Carantania |
| `dal_riata_711` | Dal Riata and island communities | Dal Riata |
| `danish_chiefs_711` | Danish communities | Danes |
| `dnieper_chiefs_711` | Dnieper and Dvina communities | Polyane |
| `finnic_chiefs_711` | Finnic communities | Finns |
| `forest_chiefs_711` | Northern forest communities | Chud |
| `ghadames_711` | Ghadames oasis community | Ghadamis |
| `middle_niger_711` | Middle Niger communities | Nigritae |
| `niger_bend_711` | Niger bend communities | Kawkaw |
| `norwegian_chiefs_711` | Norwegian coastal communities | Agder |
| `saxons_711` | Saxon communities | Saxons |
| `swedish_chiefs_711` | Svear and Geat communities | Svear and Geats |
| `vascones_711` | Vasconian uplands | Vascones |
| `vistula_chiefs_711` | Vistula and Oder communities | Vistulans |
| `volga_chiefs_711` | Volga communities | Volga Bulgars |
| `western_slavs_711` | Western Slavic communities | Moravians |

### 800 (8 realms)

| Realm id | Was | Now |
|---|---|---|
| `bavandids_800` | Bavandid highlands | Bavandids |
| `croatia` | Croatian communities | Croats |
| `ilmen_800` | Ilmen and northern communities | Ilmen Slovenes |
| `magyars` | Magyar steppe communities | Magyars |
| `moravia` | Moravian communities | Moravia |
| `polans` | Polanian communities | Polans |
| `serbia` | Serbian communities | Serbs |
| `turov` | Pripet communities | Dregovichi |

### 1096 (8 realms)

| Realm id | Was | Now |
|---|---|---|
| `awjila_local_1096` | Awjila oasis | Awjila |
| `baltic_finnic_courts_1096` | Livonian and Estonian districts | Livonians and Estonians |
| `cuman_courts_1096` | Cuman steppe courts | Cumans |
| `ghadames_local_1096` | Ghadames oasis | Ghadamis |
| `lithuanian_courts_1096` | Lithuanian districts | Lithuanians |
| `lower_syr_local_1096` | Lower Syr Darya court | Oghuz |
| `pomeranian_courts_1096` | Pomeranian districts | Pomeranians |
| `prussian_courts_1096` | Old Prussian districts | Prussians |

### 1204 (4 realms)

| Realm id | Was | Now |
|---|---|---|
| `balearic_1204` | Almoravid Balearic Islands | Almoravid Mayurqa |
| `najd_1204` | Arabian Interior | Najd |
| `qipchaq_following_1204` | Eastern Qipchaq following | Qipchaq following |
| `siwa_households_1204` | Siwa households | Siwa |

### 1241 (12 realms)

| Realm id | Was | Now |
|---|---|---|
| `alan_local_1241` | Alan local communities | Alans |
| `arabia_interior_1241` | Arabian interior communities | Najd |
| `finland_local_1241` | Finnic local communities | Finns |
| `iran_west_local_1241` | Western Iranian local administration | Jibal |
| `jenne_households_1241` | Jenne-jeno households | Jenne |
| `karelia_local_1241` | Karelian local communities | Karelians |
| `kumbi_local_1241` | Kumbi district court | Ghana |
| `livonian_local_1241` | Livonian local communities | Livonians |
| `prussian_local_1241` | Prussian local communities | Prussians |
| `sevilla_local_1241` | Lower Guadalquivir local court | Ishbiliya |
| `siwa_households_1241` | Siwa households | Siwa |
| `steppe_local_1241` | Steppe local households | Cumans |

## Names and sources

Names found in `data/county_names_476.js` need no note; the rest follow. Confidence is high, medium or low.

| Name | Starts | Source or basis | Confidence |
|---|---|---|---|
| Agder | 711 | region name for the south Norwegian coast (Old Norse Agdir) | low |
| Almoravid Mayurqa | 1204 | Mayurqa is the Arabic name of Mallorca that the 1241 table already shows; the Almoravid rulers of the island keep their adjective | medium |
| Altava | 634 | Altava, the Roman and Mauro-Roman centre; the realm’s own capital name | medium |
| Avars | 634 | the Avar khaganate; the people the realm stands for; no page opened, the usual form of the name | medium |
| Awjila | 1096, 634 | capital county name in that start (docs/research/place-names-starts.md) | medium |
| Baiuvarii | 568, 634 | Latin form first attested in the 6th century, in Jordanes (551) and Venantius Fortunatus; https://en.wikipedia.org/wiki/Bavarii opened as a pointer | medium |
| Bavandids | 800 | the Bavandid dynasty of Tabaristan; the people the realm stands for; no page opened, the usual form of the name | medium |
| Belgae | 493 | tribe of Venta Belgarum (Winchester); the people the realm stands for; no page opened, the usual form of the name | low |
| Bernicia | 568 | the Anglian kingdom; the people the realm stands for; no page opened, the usual form of the name | high |
| Bohemia | 634 | region name, replacing Boihaemum in 634 where the capital county shows Praha | medium |
| Caer Legion | 568, 634 | capital county name in that start (docs/research/place-names-starts.md) | medium |
| Caer Ligualid | 568, 634 | capital county name in that start (docs/research/place-names-starts.md); Rheged was considered, but its centre is uncertain (https://en.wikipedia.org/wiki/Rheged, opened) | medium |
| Caer Loyw | 568, 634 | capital county name in that start (docs/research/place-names-starts.md) | medium |
| Carantania | 634, 711 | the Slavic principality of the eastern Alps; the people the realm stands for; no page opened, the usual form of the name | medium |
| Chud | 711 | Primary Chronicle name for the Finnic peoples of the north; https://en.wikipedia.org/wiki/Chud opened as a pointer, which does not place them at Novgorod | low |
| Corduba | 568 | Latin name of Córdoba, as the 476 file names Roman cities | medium |
| Croats | 800 | the people the realm stands for; no page opened, the usual form of the name | high |
| Cumans | 1096, 1241 | the people the realm stands for; no page opened, the usual form of the name | high |
| Dal Riata | 711 | the Gaelic kingdom of Argyll and the isles; the people the realm stands for; no page opened, the usual form of the name | high |
| Deira | 568 | the Anglian kingdom; the people the realm stands for; no page opened, the usual form of the name | high |
| Dregovichi | 800 | East Slavic tribe of the Pripet marshes, named in the Primary Chronicle; capital Turov | medium |
| Dyfed | 568, 634 | the Welsh kingdom around Carmarthen (Demetae); the people the realm stands for; no page opened, the usual form of the name | medium |
| East Saxons | 568, 634 | the kingdom around London; the people the realm stands for; no page opened, the usual form of the name | high |
| Estonians | 493, 568, 634 | the people the realm stands for; no page opened, the usual form of the name | medium |
| Finns | 1241, 493, 568, 634, 711 | the people the realm stands for; no page opened, the usual form of the name | medium |
| Gaetuli | 568, 634 | Roman name of the Berber peoples south of the Atlas and on the Sahara margin; https://en.wikipedia.org/wiki/Gaetuli opened as a pointer. The Niger bend margin is far to the south, so this is a stand-in | low |
| Gepids | 451 | the people the realm stands for; no page opened, the usual form of the name | medium |
| Ghadamis | 1096, 634, 711 | capital county name in that start (docs/research/place-names-starts.md) | medium |
| Ghana | 1241 | the Soninke realm Arabic sources call Ghana; capital Kumbi | medium |
| Gothic Septimania | 711 | Achila’s Gothic lands around Narbonne; replaces a compass description | low |
| Gurganj | 568, 634 | medieval name of the Khwarazmian city; the realm’s own capital | medium |
| Gwynedd | 568, 634 | capital county name in that start (docs/research/place-names-starts.md) | high |
| Ilmen Slovenes | 800 | the Slovenes by Lake Ilmen of the Primary Chronicle | medium |
| Iona | 493, 568, 634 | the island and its community; the people the realm stands for; no page opened, the usual form of the name | medium |
| Ishbiliya | 1241 | Arabic name of Seville, as the table gives it for the Muslim starts | high |
| Jenne | 1241 | Jenne (Djenne), the trading town of the Middle Niger; the people the realm stands for; no page opened, the usual form of the name | medium |
| Jibal | 1241 | Arabic name of the highlands of western Iran | medium |
| Jutes | 493, 568, 634 | the people the realm stands for; no page opened, the usual form of the name | medium |
| Karelians | 1241 | the people the realm stands for; no page opened, the usual form of the name | high |
| Kent | 568, 634 | the kingdom; the people the realm stands for; no page opened, the usual form of the name | high |
| Khwarazm | 493, 568, 634 | the region of the lower Amu Darya | high |
| Lithuanians | 1096 | the people the realm stands for; no page opened, the usual form of the name | high |
| Livonians | 1241 | the people the realm stands for; no page opened, the usual form of the name | high |
| Livonians and Estonians | 1096 | the people the realm stands for; no page opened, the usual form of the name | high |
| Magyars | 800 | the people the realm stands for; no page opened, the usual form of the name | high |
| Masmuda | 711 | Berber confederation of the High Atlas whose seat was Aghmat; https://en.wikipedia.org/wiki/Masmuda opened as a pointer | medium |
| Mercia | 568, 634 | the kingdom of Tamworth; the people the realm stands for; no page opened, the usual form of the name | high |
| Mide | 568, 634 | Old Irish name of the midlands kingdom around Tara | medium |
| Moravia | 800 | the polity of the Morava valley | high |
| Moravians | 568, 634, 711 | the Slavs of the Morava valley; the form is later than 634 | low |
| Mumu | 493, 568, 634 | Old Irish name of Munster | medium |
| Najd | 1204, 1241 | Arabic name of the Arabian interior; the table names the capital county Yamama | medium |
| Najran | 568 | the oasis settlement; the realm’s own capital | high |
| Noricum | 568 | Roman province of the eastern Alps, before Carantania | low |
| Oghuz | 1096 | Turkic people of the lower Syr Darya in 1096 | medium |
| Polans | 800 | the people the realm stands for; no page opened, the usual form of the name | high |
| Polyane | 711 | the eastern Polans of Kyiv, named in the Primary Chronicle; https://en.wikipedia.org/wiki/Polans_(eastern) opened as a pointer | medium |
| Pomeranians | 1096 | the people the realm stands for; no page opened, the usual form of the name | high |
| Powys | 568, 634 | the Welsh kingdom; the people the realm stands for; no page opened, the usual form of the name | high |
| Prussians | 1096, 1241 | the people the realm stands for; no page opened, the usual form of the name | high |
| Qipchaq following | 1204 | the Qipchaq following of the lower Syr Darya; only the compass word is dropped, as the start and story text still call it a following | medium |
| Quraysh | 568 | the tribe that held Mecca | high |
| Salé | 634 | capital county name in 634 (docs/research/place-names-starts.md) | high |
| Saxons | 711 | the people the realm stands for; no page opened, the usual form of the name | high |
| Serbs | 800 | the people the realm stands for; no page opened, the usual form of the name | high |
| Sirmium | 451 | the Roman city of the realm’s capital county | high |
| Siwa | 1204, 1241, 568, 634 | capital county name in that start (docs/research/place-names-starts.md) | high |
| Sklaviniai | 711 | Byzantine term for Slav-held lands; https://en.wikipedia.org/wiki/Sclaveni opened as a pointer | medium |
| Svear and Geats | 711 | the people the realm stands for; no page opened, the usual form of the name | high |
| Tafilalt | 634 | capital county name in 634 (docs/research/place-names-starts.md) | high |
| Tayma | 568 | the oasis town; the realm’s own capital | high |
| Teamhair | 451 | capital county name in 451 (docs/research/place-names-starts.md); the 476 file uses the older Temair | high |
| Trinovantes | 493 | tribe around London; the people the realm stands for; no page opened, the usual form of the name | low |
| Turk Khaganate | 568, 634 | the Turkic khaganate whose western part held Chach | medium |
| Vistulans | 711 | the people the realm stands for; no page opened, the usual form of the name | medium |
| Volga Bulgars | 711 | the people the realm stands for; no page opened, the usual form of the name | medium |
| Wagadu | 568, 634 | Soninke name of the realm Arabic sources call Ghana | low |
| Wends | 711 | English and German name of the western Slavs of the Baltic coast | medium |
| West Saxons | 568, 634 | the kingdom of Winchester; the people the realm stands for; no page opened, the usual form of the name | high |

## Not changed

- Duchy and kingdom names built from a realm’s old name ("Alan Highland Households districts" in 493, 568 and
  634, "Pontic coast" in 451 and 476). They are titles of regions, not realms, and are left for a later card.
- The 1066 institution city "Kumbi district" (`data/african_religious_rollout.js`): the county itself still shows
  that description.
- The 451 congregations of Qatif, "Eastern Arabian oases": the county’s main settlement in 451 still shows that
  description. The other six congregations of the same kind take their main settlement.
- `FBDATA.assemblyOpenings.north_coast_476.name` (`data/assembly_polities.js`) is a sample record that no start
  reads.
- The 1204 start scenario name "Eastern Qipchaq following" and the story text that quotes it name the following,
  not the realm.

## Doubtful names

Gaetuli (568, 634 Niger bend margin), Noricum (568), Moravians (568, 634, 711), Wagadu (568, 634), Belgae, Trinovantes,
Gothic Septimania and Chud are low confidence; the owner may replace them.

Files that quote a changed name: none of the specs expects a renamed realm in a running start. The fixtures
under `tests/e2e/fixtures/` that quote old names hold their own copies of a world, except
`authoring/world-451-corrections-c.json`, whose checks compare the live 451 realms, and it was updated.
