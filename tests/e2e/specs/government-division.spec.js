'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_division.js', 'js/government_powers.js', 'js/governments.js',
  'js/royal_settlements.js', 'js/story_settlements.js', 'js/wars.js', 'js/justice.js',
  'js/world.js', 'js/model.js', 'js/main.js', 'js/treasury.js', 'js/authority.js', 'js/mods.js',
  'js/save.js', 'js/save_v4.js', 'js/ui_modals.js', 'js/ui_panels.js',
  'data/government_powers.js', 'data/political_institutions.js', 'data/starts_rulers_568.js',
  'data/breakaway_profiles.js',
  'data/story_ruler_agendas_568.js',
  'data/bookmark_568.js', 'data/bookmark_800_history.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixture(name) {
  return JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-division-' + name + '.json'), 'utf8'));
}

/* Page helpers. ledger() lists every county that is lost, held twice or held
   outside its sovereign. */
async function installHelpers(page) {
  await page.evaluate(function () {
    window.divisionTest = {
      ledger:function () {
        const s = FB.state, seen = {}, faults = [];
        FB.invalidateRealmCache();
        Object.keys(s.realms).forEach(function (rid) {
          const realm = s.realms[rid];
          if (!realm.alive || realm.liege) return;
          FB.realmTerritory(s, rid).forEach(function (pid) { seen[pid] = (seen[pid] || 0) + 1; });
        });
        Object.keys(s.owner).forEach(function (pid) {
          const holder = s.holder[pid] || s.owner[pid];
          if (!s.owner[pid]) return;
          if (seen[pid] !== 1) faults.push([pid, 'times', seen[pid] || 0]);
          if (!s.realms[s.owner[pid]] || !s.realms[s.owner[pid]].alive) faults.push([pid, 'owner', s.owner[pid]]);
          if (!s.realms[holder] || !s.realms[holder].alive || FB.topRealm(s, holder) !== s.owner[pid])
            faults.push([pid, 'holder', holder]);
          if ((holder === 'player') !== ((s.player.provs || []).indexOf(pid) >= 0)) faults.push([pid, 'provs', holder]);
        });
        return faults;
      },
      land:function (rid) { return FB.realmTerritory(FB.state, rid).slice().sort(); },
      // Is the land one connected piece?
      joined:function (land) {
        const queue = [land[0]], seen = {};
        seen[land[0]] = true;
        while (queue.length) {
          const pid = queue.pop();
          land.forEach(function (other) {
            if (!seen[other] && FB.world.adj[pid][other]) { seen[other] = true; queue.push(other); }
          });
        }
        return Object.keys(seen).length === land.length;
      },
      pure:function (run) {
        const s = FB.state, before = [JSON.stringify(s), FB.getRngState(), FB.getUidCounter()];
        const value = run();
        return { value:value, pure:JSON.stringify([JSON.stringify(s), FB.getRngState(), FB.getUidCounter()]) === JSON.stringify(before) };
      },
      /* Chilperic's declared sons (HF04) die before the case, which then
         stages exactly the heirs it needs. */
      loseSons:function () {
        const s = FB.state;
        FB.childrenOf(s, s.chars[s.player.charId]).forEach(function (c) { c.dead = true; c.died = s.date.year; });
        FB.touchFamily();
      },
      child:function (name, sex, age) {
        const s = FB.state, king = s.chars[s.player.charId];
        const c = FB.makeCharacter(s, { name:name, sex:sex, culture:king.culture, religion:king.religion,
          born:s.date.year - age, dyn:king.dyn, station:4, fatherId:king.id });
        king.childrenIds.push(c.id);
        return c.id;
      },
      // Everything a division decides, for comparing two runs.
      facts:function () {
        const s = FB.state;
        return JSON.parse(JSON.stringify({ owner:s.owner, holder:s.holder, home:s.player.provinceId, head:s.player.charId,
          provs:s.player.provs.slice().sort(), truces:s.truces || {}, division:s.realmDivision || null,
          realms:Object.keys(s.realms).filter(function (rid) { return /^heirs_|^player$/.test(rid); }).map(function (rid) {
            const r = s.realms[rid];
            return [rid, r.alive, r.liege || null, r.rank, r.capital, r.color, r.ruler.name,
              FB.governments.forRealm(s, rid).id, FB.realmNameParam(s, r)];
          }) }));
      }
    };
  });
}

async function observe(page, bookmark) {
  await page.evaluate(function (bookmark) {
    return new Promise(function (resolve, reject) {
      FB.activateBookmark(bookmark, null, function (error) { if (error) reject(error); else resolve(); });
    });
  }, bookmark);
  await page.evaluate(function () {
    FB.game.pending = { seed:'HEIRS-DIVIDE' };
    if (FB.game.startObserve() === false) throw new Error(JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
    FB.game.setPaused(true);
  });
  await installHelpers(page);
}

/* Chilperic I rules 18 counties of 568 with three declared sons (HF04). */
async function beginKing(page, testInfo) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
  await page.evaluate(function () { FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill('FRANK568-568-chilperic_568-laon-m-Chilperic_I-standard');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#cg-name')).toHaveValue('Chilperic I');
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () { FB.game.setPaused(true); });
  await installHelpers(page);
}

/* The ids of every FBDATA table, collected as content-id-ratchet.spec.js does. */
function collectDataIds() {
  function plain(value) { return !!value && Object.prototype.toString.call(value) === '[object Object]'; }
  const out = {};
  function walk(name, value, depth) {
    if (Array.isArray(value)) {
      out[name] = value.filter(function (row) { return plain(row) && typeof row.id === 'string'; })
        .map(function (row) { return row.id; });
      return;
    }
    if (!plain(value)) return;
    const keys = Object.keys(value);
    if (!keys.length) return;
    if (keys.every(function (key) { return plain(value[key]); })) { out[name] = keys; return; }
    if (depth >= 2) return;
    keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
  }
  Object.keys(FBDATA).forEach(function (key) { walk(key, FBDATA[key], 0); });
  return out;
}

test('the bundled rows are valid, bad mod numbers are refused, and the engine file names no content',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const good = fixture('two-heirs');
    const result = await page.evaluate(function (good) {
      const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
      function refused(change) {
        const mod = JSON.parse(JSON.stringify(good));
        change(mod.governmentPowers.two_heirs_share.numbers);
        return FB.mods.validate(mod).length > 0;
      }
      return { faults:FB.governmentPowers.faults(FBDATA.governmentPowers), good:FB.mods.validate(good),
        refused:[
          refused(function (n) { n.minCounties = 1; }), refused(function (n) { n.maxShares = 1; }),
          refused(function (n) { n.claimChance = 2; }), refused(function (n) { delete n.truceDays; }),
          refused(function (n) { n.support = 'much'; }), refused(function (n) { n.extra = 1; })
        ],
        review:FBDATA.techImpactReviews.features.dividing_the_realm.mode,
        pure:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
    }, good);
    expect(result).toEqual({ faults:[], good:[], refused:[true, true, true, true, true, true], review:'none', pure:true });

    const tables = await page.evaluate(collectDataIds);
    const allowlist = require('../fixtures/engine-ids/content-id-allowlist.json');
    const ignored = allowlist.ignoredTables.map(function (row) { return row.table; });
    const ids = new Set();
    Object.keys(tables).forEach(function (name) {
      if (ignored.some(function (table) { return name === table || name.indexOf(table + '.') === 0; })) return;
      tables[name].forEach(function (id) { if (typeof id === 'string' && id.length >= 3) ids.add(id); });
    });
    const quoted = [];
    quotedCounts(engineSources().filter(function (source) { return source.file === 'js/government_division.js'; }))
      .forEach(function (count, key) { if (ids.has(key.split('\n')[1])) quoted.push(key.split('\n')[1]); });
    expect(quoted).toEqual([]);
  });

test('a court king’s sons divide the realm, a child among them, and a small realm stays whole',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixture('hills'));
    await observe(page, 'hill_heirs_world');
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.divisionTest, crown = s.realms.hill_crown, out = {};
      function die(rid) { FB.killChar(s, FB.realmRulerCharacter(s, rid)); }
      out.before = T.ledger();
      out.custom = ['hill_crown', 'hill_small', 'hill_outer'].map(function (rid) { return !!FB.realmDivision.custom(s, rid); });
      crown.treasury.gold = 900; crown.treasury.militaryAccrued = 0;
      s.truces = s.truces || {};
      s.truces[JSON.stringify(['hill_crown', 'hill_outer'])] = s.turn + 100;
      die('hill_crown');
      const made = Object.keys(s.realms).filter(function (rid) { return rid.indexOf('heirs_hill_crown_') === 0; });
      out.after = T.ledger();
      out.rulers = [crown.ruler.name].concat(made.map(function (rid) { return s.realms[rid].ruler.name; }));
      out.sizes = ['hill_crown'].concat(made).map(function (rid) { return T.land(rid).length; });
      out.joined = ['hill_crown'].concat(made).map(function (rid) { return T.joined(T.land(rid)); });
      out.seats = ['hill_crown'].concat(made).map(function (rid) { return s.holder[s.realms[rid].capital] === rid; });
      out.capital = crown.capital;
      out.free = made.map(function (rid) {
        const r = s.realms[rid];
        return [r.alive, r.liege || null, r.rank, FB.governments.forRealm(s, rid).id, r.nameStyle.kind];
      });
      out.money = ['hill_crown'].concat(made).map(function (rid) { return Math.round(s.realms[rid].treasury.gold); });
      out.truces = made.map(function (rid) {
        return [FB.truceExpiry(s, rid, 'hill_crown') - s.turn, FB.truceExpiry(s, rid, 'hill_outer') - s.turn];
      });
      out.twice = crown.succession.order.filter(function (id) {
        return FB.realmIdForRulerCharacter(s, crown.succession.members[id].charId);
      });
      out.news = s.log.filter(function (row) { return row.msg && row.msg.key === 'news.realm.divided'; }).length;
      die('hill_small');
      out.small = [s.realms.hill_small.ruler.name, T.land('hill_small'),
        Object.keys(s.realms).filter(function (rid) { return rid.indexOf('heirs_hill_small_') === 0; })];
      out.last = T.ledger();
      return out;
    });
    expect(result.before).toEqual([]);
    expect(result.custom).toEqual([true, true, false]);
    expect(result.after).toEqual([]);
    expect(result.rulers).toEqual(['Aro', 'Bero', 'Cuno']);
    expect(result.sizes).toEqual([3, 3, 3]);
    expect(result.joined).toEqual([true, true, true]);
    expect(result.seats).toEqual([true, true, true]);
    expect(result.capital).toBe('hill_a1');
    expect(result.free).toEqual([[true, null, 3, 'regnum', 'kingdom'], [true, null, 3, 'regnum', 'kingdom']]);
    expect(result.money).toEqual([300, 300, 300]);
    expect(result.truces).toEqual([[360, 100], [360, 100]]);
    expect(result.twice).toEqual([]);
    expect(result.news).toBe(1);
    expect(result.small).toEqual(['Gero', ['hill_b4', 'hill_c4'], []]);
    expect(result.last).toEqual([]);
  });

test('a king dies at war: the defense goes with the county fought over and his own war stays',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixture('hills'));
    await observe(page, 'hill_heirs_world');
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.divisionTest;
      // The far corner from the capital always goes to the second heir.
      const defense = FB.registerOrdinaryWar(s, 'hill_small', { enemy:'hill_crown', target:'hill_c3', legacy:false,
        casus:{ type:'border' }, objectives:[{ target:'hill_c3', type:'border' }, { target:'hill_a1', type:'border' }] });
      const attack = FB.registerOrdinaryWar(s, 'hill_crown', { enemy:'hill_outer', target:'hill_a4', legacy:false,
        casus:{ type:'border' } });
      FB.killChar(s, FB.realmRulerCharacter(s, 'hill_crown'));
      const heir = s.owner.hill_c3;
      return { heir:heir !== 'hill_crown' && s.realms[heir].ruler.name, ledger:T.ledger(),
        defense:[defense.status, defense.attacker, defense.defender === heir, defense.target,
          defense.objectives.map(function (one) { return one.target; })],
        attack:[attack.status, attack.attacker, attack.defender],
        crown:FB.realmWars(s, 'hill_crown').map(function (war) { return war.id === attack.id; }) };
    });
    expect(result).toEqual({ heir:'Bero', ledger:[], defense:['active', 'hill_small', true, 'hill_c3', ['hill_c3']],
      attack:['active', 'hill_crown', 'hill_outer'], crown:[true] });
  });

test('a second JSON row divides another realm by its own numbers and leaves its neighbors alone',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixture('two-heirs'));
    await observe(page, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.divisionTest, rid = 'east_francia', out = {};
      const family = s.realms[rid].succession, size = T.land(rid).length;
      // Generated courts vary, so give this one three sons.
      family.order.forEach(function (id) { family.members[id].sex = 'm'; });
      out.sons = family.order.length > 1;
      out.custom = [!!FB.realmDivision.custom(s, rid), !!FB.realmDivision.custom(s, 'west_francia')];
      FB.killChar(s, FB.realmRulerCharacter(s, rid));
      const made = Object.keys(s.realms).filter(function (id) { return id.indexOf('heirs_east_francia_') === 0; });
      out.made = made.length;
      out.kept = T.land(rid).length + made.reduce(function (sum, id) { return sum + T.land(id).length; }, 0) === size;
      out.least = [rid].concat(made).every(function (id) { return T.land(id).length >= 4; });
      out.truce = made.map(function (id) { return FB.truceExpiry(s, id, rid); });
      out.ledger = T.ledger();
      return out;
    });
    expect(result).toEqual({ sons:true, custom:[true, false], made:1, kept:true, least:true, truce:[0], ledger:[] });
  });

test('an authored inheritance settlement that is still open decides its own realm',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixture('two-heirs'));
    await observe(page, '800');
    expect(await page.evaluate(function () {
      const s = FB.state;
      return [!!FB.governmentPowers.get(s, 'carolingian_800', 'realm_division'), FB.realmDivision.custom(s, 'carolingian_800')];
    })).toEqual([true, null]);
  });

test('a player king sees the shares before choosing, keeps the chosen share, and saves restore it',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const plan = await page.evaluate(function () {
      const s = FB.state, T = window.divisionTest;
      // His declared sons, eldest first, who live away from his court.
      const sons = ['theudebert', 'merovech_son', 'clovis_son'].map(function (id) { return 'ro_neustria_568_authored_' + id; });
      T.child('Rigunth', 'f', 11);
      s.player.gold = 1000;
      const read = T.pure(function () { return FB.realmDivision.outlook(s, sons[1]); });
      // A neighbor attacks the capital, which goes to the eldest son.
      const defense = FB.registerOrdinaryWar(s, 'austrasia_568', { enemy:'player', target:s.realms.player.capital,
        legacy:false, casus:{ type:'border' } });
      return { sons:sons, pure:read.pure, shares:read.value.shares, mine:read.value.mine, war:defense.id,
        capital:s.realms.player.capital, total:T.land('player').length, before:T.ledger(), text:FB.save.serialize() };
    });
    expect(plan.before).toEqual([]);
    expect(plan.pure).toBe(true);
    expect(plan.shares.map(function (share) { return share.charId; })).toEqual(plan.sons);
    const sizes = plan.shares.map(function (share) { return share.counties.length; });
    expect(sizes.reduce(function (sum, n) { return sum + n; }, 0)).toBe(plan.total);
    expect(Math.min.apply(null, sizes)).toBeGreaterThanOrEqual(3);
    expect(Math.max.apply(null, sizes) - Math.min.apply(null, sizes), 'sizes ' + sizes).toBeLessThanOrEqual(3);

    await page.evaluate(function () { FB.game.die('A fever.'); });
    const shown = page.locator('[data-heir-division]');
    await expect(shown).toBeVisible();
    for (const name of ['Theudebert', 'Merovech', 'Clovis']) await expect(shown).toContainText(name);
    await expect(shown).not.toContainText('Rigunth');
    const choice = page.locator('[data-heir="' + plan.sons[1] + '"]');
    await expect(choice).toContainText('Share: ' + plan.mine.counties.length + ' counties');
    await choice.click();

    const after = await page.evaluate(function (plan) {
      const s = FB.state, T = window.divisionTest;
      return { ledger:T.ledger(), head:s.player.charId, land:T.land('player'), home:s.player.provinceId,
        capital:s.realms.player.capital, gold:s.player.gold, tier:s.player.tier, liege:s.player.liege || null,
        brothers:plan.shares.filter(function (share) { return share.charId !== plan.sons[1]; }).map(function (share) {
          const rid = FB.realmIdForRulerCharacter(s, share.charId);
          return { land:T.land(rid), liege:s.realms[rid].liege || null, capital:s.realms[rid].capital,
            truce:FB.truceExpiry(s, rid, 'player') - s.turn };
        }),
        wars:FB.realmWars(s, 'player').length,
        defense:FB.realmWars(s, 'austrasia_568').map(function (war) {
          return [war.defender === FB.realmIdForRulerCharacter(s, plan.sons[0]), war.target];
        }), facts:T.facts(), text:FB.save.serialize() };
    }, plan);
    expect(after.ledger).toEqual([]);
    expect(after.head).toBe(plan.sons[1]);
    expect(after.land).toEqual(plan.mine.counties.slice().sort());
    expect([after.home, after.capital]).toEqual([plan.mine.seat, plan.mine.seat]);
    expect([after.gold, after.tier, after.liege]).toEqual([900, 6, null]);
    expect(after.brothers).toEqual(plan.shares.filter(function (share) { return share.charId !== plan.sons[1]; })
      .map(function (share) {
        return { land:share.counties.slice().sort(), liege:null, capital:share.seat, truce:720 };
      }));
    expect(after.brothers[0].capital).toBe(plan.capital);
    expect(after.wars).toBe(0);
    expect(after.defense).toEqual([[true, plan.capital]]);

    // A save from just after the division keeps it.
    await restoreBookmark(page, after.text);
    await installHelpers(page);
    expect(await page.evaluate(function () { return window.divisionTest.facts(); })).toEqual(after.facts);
    // A save from just before the death leads to the same division.
    await restoreBookmark(page, plan.text);
    await installHelpers(page);
    expect(await page.evaluate(function (heirId) {
      FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(heirId);
      return window.divisionTest.facts();
    }, plan.sons[1])).toEqual(after.facts);
  });

test('one son inherits everything, and a relative outside the custom still gets a share',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.divisionTest, out = {};
      T.loseSons();
      const son = T.child('Theudo', 'm', 10), daughter = T.child('Rigunth', 'f', 9), land = T.land('player');
      out.alone = [FB.realmDivision.review(s).shares, FB.realmDivision.outlook(s, son).shares];
      const shares = FB.realmDivision.outlook(s, daughter).shares;
      out.both = shares.map(function (share) { return share.charId === son ? 'son' : share.charId === daughter ? 'daughter' : 'other'; });
      out.all = [].concat.apply([], shares.map(function (share) { return share.counties; })).sort().join() === land.join();
      FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(son);
      out.whole = T.land('player').join() === land.join();
      out.record = s.realmDivision === undefined;
      out.ledger = T.ledger();
      return out;
    });
    expect(result).toEqual({ alone:[null, null], both:['son', 'daughter'], all:true, whole:true, record:true, ledger:[] });
  });

test('a living king sets out the shares and lets a grown son rule early',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, T = window.divisionTest, D = FB.realmDivision, out = {};
      s.chars[s.player.charId].born = s.date.year - 50;
      T.loseSons();
      const eldest = T.child('Theudo', 'm', 22), second = T.child('Merovin', 'm', 19), young = T.child('Samson', 'm', 4);
      const view = T.pure(function () { return D.review(s); });
      const own = view.value.land.filter(function (unit) { return !unit.vassal && !unit.fixed; });
      // Everything to the eldest leaves the others short.
      const greedy = {};
      view.value.land.forEach(function (unit) { greedy[unit.id] = eldest; });
      out.greedy = T.pure(function () { return D.setShares(s, greedy).ok; });
      // One county of the second son moves to the youngest.
      const moved = own.filter(function (unit) { return unit.charId === second; })[1].id, choices = {};
      choices[moved] = young;
      out.set = D.setShares(s, choices).ok;
      const share = D.review(s).shares.filter(function (one) { return one.charId === young; })[0];
      out.kept = [D.review(s).set, share.counties.indexOf(moved) >= 0];
      const total = T.land('player');
      out.child = T.pure(function () { return D.giveKingdom(s, young).ok; });
      out.first = D.quoteKingdom(s, eldest).ok;
      const war = FB.registerOrdinaryWar(s, 'austrasia_568', { enemy:'player', target:s.realms.player.capital, legacy:false, casus:{ type:'border' } });
      out.war = D.quoteKingdom(s, second).ok;
      FB.settleOrdinaryWar(s, war.id, 'invalid');
      const quote = D.quoteKingdom(s, second), given = D.giveKingdom(s, second), realm = s.realms[given.realmId];
      out.early = [given.ok, realm.liege, realm.rank, realm.ruler.name, T.land(given.realmId).join() === quote.counties.slice().sort().join()];
      out.realm = T.land('player').join() === total.join();
      out.ledger = T.ledger();
      out.again = D.quoteKingdom(s, second).ok;
      const planned = D.outlook(s, eldest).shares.filter(function (one) { return one.charId === second; })[0];
      FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(eldest);
      out.free = [realm.liege || null, realm.rank, T.land(given.realmId).join() === planned.counties.slice().sort().join(),
        s.owner[moved] === FB.realmIdForRulerCharacter(s, young)];
      out.last = T.ledger();
      return Object.assign(out, { pure:view.pure });
    });
    expect(result).toEqual({ greedy:{ value:false, pure:true }, set:true, kept:[true, true], child:{ value:false, pure:true },
      first:false, war:false, early:[true, 'player', 2, 'Merovin', true], realm:true, ledger:[], again:false,
      free:[null, 3, true, true], last:[], pure:true });
  });

test('a single heir costs prestige and support, and a passed over son may rise',
  async function ({ page }, testInfo) {
    await beginKing(page, testInfo);
    const start = await page.evaluate(function () {
      const s = FB.state, T = window.divisionTest;
      s.chars[s.player.charId].born = s.date.year - 50;
      T.loseSons();
      const eldest = T.child('Theudo', 'm', 22), second = T.child('Merovin', 'm', 19);
      s.player.prestige = 10;
      const poor = T.pure(function () { return FB.realmDivision.nameSingle(s, eldest); });
      s.player.prestige = 500;
      FB.ui.showRankDetails();
      return { eldest:eldest, second:second, poor:[poor.value.ok, !!poor.value.blocker, poor.pure],
        land:T.land('player'), county:s.player.provs[0], support:FB.countySupportBase(s, s.player.provs[0]) };
    });
    expect(start.poor).toEqual([false, true, true]);

    await page.locator('#rank-realm-division').click();
    await expect(page.locator('[data-division-shares]')).toContainText('Merovin');
    await page.locator('[data-division-decision="single-' + start.eldest + '"]').click();
    await expect(page.locator('#gm-body')).toContainText('−200 prestige');
    await expect(page.locator('#gm-body')).toContainText('Merovin');
    await page.locator('#division-confirm').click();
    await page.locator('#division-continue').click();
    await expect(page.locator('[data-realm-division]')).toContainText('Theudo is your only heir.');

    const result = await page.evaluate(function (start) {
      const s = FB.state, T = window.divisionTest, D = FB.realmDivision, out = {};
      FB.ui.closeModal();
      out.cost = [s.player.prestige, FB.countySupportBase(s, start.county) - start.support];
      // Anyone else who takes over follows the custom.
      out.other = D.outlook(s, start.second).shares.length;
      FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(start.eldest);
      out.whole = T.land('player').join() === start.land.join();
      const claims = D.review(s).claims;
      out.claims = claims.map(function (claim) { return [claim.charId === start.second, claim.until - s.turn]; });
      // With good support nobody rises.
      claims[0].chance = 1;
      claims[0].counties.forEach(function (pid) { FB.setCountySupport(s, pid, 80); });
      D.year(s);
      out.calm = [FB.realmWars(s, 'player').length, D.review(s).claims.length];
      claims[0].counties.forEach(function (pid) { FB.setCountySupport(s, pid, -80); });
      D.year(s);
      const rebel = FB.realmIdForRulerCharacter(s, start.second), war = FB.ordinaryWarBetween(s, 'player', rebel);
      out.rising = [!!war, war && war.casus.type, s.realms[rebel].liege || null, s.owner[s.realms.player.capital]];
      out.spent = s.realmDivision.claims === undefined;
      out.ledger = T.ledger();
      return out;
    }, start);
    expect(result).toEqual({ cost:[300, -15], other:2, whole:true, claims:[[true, 3600]], calm:[0, 1],
      // A Frankish regnum's rising son claims the crown itself (the breakaway override of 86312bd7).
      rising:[true, 'claims', null, 'player'], spent:true, ledger:[] });
  });
