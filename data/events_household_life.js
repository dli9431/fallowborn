/* Household life. The three life packs are declared here once for the
   household, faith and public life files; each event names its own pack.
   late_life serves late antiquity. medieval_life is open by period in both
   medieval eras and takes no state readers. later_life holds reader and dated
   events for the later starts it names. */
(function () {
  'use strict';
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.late_life = { eras:['late_antique'] };
  FBDATA.eventPacks.medieval_life = { eras:['early_medieval','high_medieval'] };
  FBDATA.eventPacks.later_life = { eras:['early_medieval','high_medieval'], bookmarkIds:['711','800','1096','1204','1241'] };
}());
