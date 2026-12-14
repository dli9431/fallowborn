'use strict';
/* Leaf helpers for historical-families.spec.js only: a probe around the two
   family loaders, an in-place save round trip and the declared families the
   spec adds inside its own isolated pages. */

// Record the shared stream and character counter around each loader call.
async function installFamilyProbe(page) {
  await page.evaluate(function () {
    window.__familyProbe = [];
    ['adoptStartFamily', 'materializeStartingCourtGenealogy'].forEach(function (name) {
      const original = FB[name];
      FB[name] = function () {
        const before = [FB.getRngState() >>> 0, FB.getUidCounter()];
        const result = original.apply(this, arguments);
        window.__familyProbe.push({ name:name, result:result,
          same:JSON.stringify(before) === JSON.stringify([FB.getRngState() >>> 0, FB.getUidCounter()]) });
        return result;
      };
    });
  });
}

async function probe(page) {
  return page.evaluate(function () { return window.__familyProbe; });
}

// Serialize and restore the running campaign in the same world.
async function roundTrip(page) {
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
}

// Add a family to a shipped start inside this page only.
async function declareFamily(page, scenarioId, family) {
  await page.evaluate(function (input) {
    const sc = FBDATA.startScenarios.find(function (row) { return row.id === input.id; });
    if (!sc) throw new Error('Missing start ' + input.id);
    sc.family = input.family;
  }, { id:scenarioId, family:family });
}

/* Begin a fixed-person start through the ordinary seed input with its full
   code, culture and faith included, as the landmark route starts do. */
async function beginFixedStart(page, bookmarkId, scenarioId) {
  const { expect } = require('./fixture');
  const code = await page.evaluate(function (input) {
    FBDATA.bookmarks[input.bookmark].hidden = false;
    FB.startProgression.noteTier(3);
    const scenario = FBDATA.startScenarios.find(function (sc) { return sc.id === input.scenario; });
    scenario.hidden = false;
    const bookmark = FB.bookmark(input.bookmark), sc = FB.startIdentity(scenario, bookmark);
    return ['FAMILY', input.bookmark, input.scenario, sc.fixedProvinceId, sc.sex || 'm',
      sc.characterName.replace(/-/g, '').replace(/\s+/g, '_'), Object.keys(sc.familyPresets)[0],
      FB.startSettlementIndex(sc, bookmark), sc.startCulture + '.' + sc.startReligion].join('-');
  }, { bookmark:bookmarkId, scenario:scenarioId });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await page.evaluate(function () { FB.game.setPaused(true); });
  expect(await page.evaluate(function () { return [FB.state.start.id, FB.state.start.scenarioId]; }))
    .toEqual([bookmarkId, scenarioId]);
}

/* Hiltrud of the church-ruler example mod with a deep declared line:
   thirteen generations of dead fathers, mothers and uncles above her, and a
   living brother at Ward. 41 members, 39 of them dead. */
function deepFenFamily() {
  const person = { culture:'german', religion:'catholic' };
  const members = [Object.assign({ id:'hiltrud', name:'Hiltrud', sex:'f', born:1110,
    fatherId:'father_1', motherId:'mother_1' }, person)];
  for (let g = 1; g <= 13; g++) {
    const born = 1110 - 25 * g;
    const parents = g < 13 ? { fatherId:'father_' + (g + 1), motherId:'mother_' + (g + 1) } : {};
    members.push(Object.assign({ id:'father_' + g, name:'Hartmut', sex:'m', born:born,
      alive:false, died:born + 50 }, person, parents));
    members.push(Object.assign({ id:'mother_' + g, generated:true, sex:'f', born:born + 2,
      alive:false, died:born + 52 }, person));
    members.push(Object.assign({ id:'uncle_' + g, name:'Wigbert', sex:'m', born:born + 3,
      alive:false, died:born + 40 }, person, parents));
  }
  members.push(Object.assign({ id:'wigand', name:'Wigand', sex:'m', born:1105,
    fatherId:'father_1', motherId:'mother_1', homeProvinceId:'fen_ward' }, person));
  return { playerMemberId:'hiltrud', founderId:'father_13', dynasty:'of Fen', members:members };
}

/* Declare fictional test courts on 1204 realms inside this page only, check
   them with the court validator in their world, and begin Theodore
   Laskaris's ruler start of Nicaea through its ordinary seed code. */
async function beginLaskarisWithCourts(page, courts) {
  const { expect } = require('./fixture');
  const faults = await page.evaluate(function (input) {
    const bookmark = FBDATA.bookmarks['1204'];
    bookmark.hidden = false;
    bookmark.revision = 'baseline';
    FB.startProgression.noteTier(3);
    Object.keys(input).forEach(function (rid) {
      const realm = bookmark.realms.find(function (r) { return r.id === rid; });
      if (!realm) throw new Error('Missing realm ' + rid);
      realm.royalCourt = input[rid];
    });
    // The world gate the start runs, so a refused court is named here.
    const world = FB.validateBookmark(bookmark).filter(function (fault) { return /royalCourt/.test(fault); });
    if (!Array.isArray(bookmark.provinces)) return world;
    const provinces = {};
    bookmark.provinces.forEach(function (p) { provinces[p.id] = p; });
    return Object.keys(input).reduce(function (all, rid) {
      const realm = bookmark.realms.find(function (r) { return r.id === rid; });
      return all.concat(FB.royalCourtFaults(realm.royalCourt, realm.ruler, bookmark.date.year, provinces, undefined, bookmark.realms)
        .map(function (fault) { return rid + ': ' + fault; }));
    }, world);
  }, courts);
  expect(faults).toEqual([]);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill('LINKS-1204-laskaris_1204-nicaea-m-Theodore_Laskaris-standard');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await page.evaluate(function () { FB.game.setPaused(true); });
  expect(await page.evaluate(function () { return [FB.state.start.id, FB.state.start.scenarioId, FB.state.player.provinceId]; }))
    .toEqual(['1204', 'laskaris_1204', 'nicaea']);
}

/* The Fen world's two lay realms with a fictional linked family: Alda of
   Ward is the daughter of the dead elder Otto, declared once in the Crown's
   court, and King Otto has two living wives under a declared exception to
   the one-wife law, the second living at Ward. */
function fenCourts() {
  const person = { culture:'german', religion:'catholic' };
  return {
    fen_crown_realm:{ dynasty:'of Fen', founderId:'old_otto', rulerFatherId:'old_otto', spouseId:'gisela',
      rulerAdditionalSpouseIds:['irmgard'], rulerMarriageLawException:true, members:[
        Object.assign({ id:'old_otto', name:'Otto', sex:'m', born:1085, alive:false, died:1140 }, person),
        Object.assign({ id:'gisela', name:'Gisela', sex:'f', born:1120, spouseId:'ruler' }, person),
        Object.assign({ id:'irmgard', name:'Irmgard', sex:'f', born:1125, spouseId:'ruler', homeProvinceId:'fen_ward' }, person)
      ] },
    fen_ward_realm:{ founderId:'old_otto', rulerFatherId:'old_otto', members:[
      { id:'old_otto', link:{ realmId:'fen_crown_realm', memberId:'old_otto' } }
    ] }
  };
}

module.exports = { installFamilyProbe, probe, roundTrip, declareFamily, deepFenFamily, beginFixedStart,
  beginLaskarisWithCourts, fenCourts };
