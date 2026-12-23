'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_poses.js',
  'js/portrait_anatomy.js',
  'js/portrait_figure.js',
  'js/portrait_carry.js',
  'js/mods.js',
  'data/figure_poses.js',
  'data/item_carry.js',
  'data/map_data.js',
  'data/economy.js',
  'data/items_early_medieval.js',
  'data/items_high_medieval.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openGameWithMods } = require('../support/figure-files');

test.describe.configure({ mode:'parallel' });

/* The poses and rows this task adds; the spec asserts on these ids only. */
const POSES = ['relaxed', 'handOnBelt', 'handOnHilt', 'clasped', 'holdingBook', 'holdingTool', 'holdingWeapon'];
const ROWS = ['ruleRelaxed', 'ruleBeltFree', 'ruleBeltLord', 'ruleHiltArmed', 'ruleHiltLord', 'ruleClasped',
  'ruleBook', 'ruleTool', 'ruleWeapon'];

/* Page helpers: a probe that builds test characters and reads the selected
   pose from the descriptor's look, and the paint hash of a figure. */
function installProbe() {
  const state = { start:{ id:'867' }, date:{ year:867, season:0, day:1 } };
  const hands = {
    sword:{ defId:'ulfberht_sword', visualSeed:7, quality:'plain' },
    spear:{ defId:'winged_spear', visualSeed:8, quality:'plain' },
    book:{ defId:'paper_notebook', visualSeed:9, quality:'plain' },
    crossbow:{ defId:'war_crossbow', visualSeed:10, quality:'plain' },
    spade:{ defId:'irrigation_spade', visualSeed:11, quality:'plain' },
    billhook:{ defId:'woodland_billhook', visualSeed:12, quality:'plain' },
    tally:{ defId:'tally_stick', visualSeed:13, quality:'plain' }
  };
  function person(id, sex, age, extra) {
    return Object.assign({ id:id, name:'Pose ' + id, sex:sex, born:867 - age, culture:'frankish',
      religion:'catholic', dyn:'of Pose', health:8, traits:[], station:0, role:'none' }, extra || {});
  }
  function opts(tier, profession, hand, extra) {
    const loadout = {};
    if (hand) loadout[hand === 'book' ? 'leftHand' : 'rightHand'] = hands[hand];
    return Object.assign({ figure:true, tier:tier, profession:profession || 'none', loadout:loadout }, extra || {});
  }
  function look(c, tier, profession, hand) {
    return FB.characterLook(c, 867, state, opts(tier, profession, hand));
  }
  /* The distinct poses (and their counts) of count figures of one kind. */
  function sample(count, sex, age, tier, profession, hand, extra) {
    const poses = {}, tools = {};
    for (let i = 0; i < count; i++) {
      const spec = look(person('p' + i, sex, age, extra), tier, profession, hand);
      poses[spec.pose] = (poses[spec.pose] || 0) + 1;
      if (spec.poseTool) tools[spec.pose + ':' + spec.poseTool] = true;
    }
    return { poses:poses, names:Object.keys(poses).sort(), tools:Object.keys(tools).sort() };
  }
  function key(c, tier, profession, hand, figure) {
    /* Period tokens are percent-encoded in the key; compare them decoded. */
    return decodeURIComponent(FB.characterVisualKey(state, c, opts(tier, profession, hand, { figure:figure })));
  }
  function hash(c, tier, profession, hand) {
    FB.clearPortraitCache();
    const out = document.createElement('canvas');
    out.width = 192; out.height = 360;
    FB.paintPaperDoll(out, c, state, opts(tier, profession, hand));
    const data = out.getContext('2d').getImageData(0, 0, out.width, out.height).data;
    let value = 2166136261;
    for (let i = 0; i < data.length; i++) { value ^= data[i]; value = Math.imul(value, 16777619); }
    return value >>> 0;
  }
  /* Runs fn with the pose records kept and only the given rows. */
  function withRows(rows, fn) {
    const saved = FBDATA.figurePoses, table = {};
    Object.keys(saved).forEach(function (id) { if (saved[id].arms) table[id] = saved[id]; });
    FBDATA.figurePoses = Object.assign(table, rows);
    try { return fn(); } finally { FBDATA.figurePoses = saved; }
  }
  window.__pose = { state:state, person:person, look:look, sample:sample, key:key, hash:hash, withRows:withRows,
    snapshot:function () {
      return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
    } };
}

test('the rule table picks the expected pose for test characters and the shipped records are valid',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function (ids) {
      const P = window.__pose, out = {};
      out.records = ids.poses.map(function (id) {
        const record = FBDATA.figurePoses[id];
        return !!record && !!record.arms && record.arms.right.hand !== undefined && record.arms.left.hand !== undefined;
      });
      out.rows = ids.rows.map(function (id) { return !!FBDATA.figurePoses[id] && !!FBDATA.figurePoses[id].select; });
      out.faults = FB.mods.figurePoseFaults(FBDATA);
      out.default = Object.keys(FBDATA.figurePoses).filter(function (id) { return FBDATA.figurePoses[id].default === true; });
      out.shape = { hilt:FBDATA.figurePoses.handOnHilt.arms.left.hand, tools:FBDATA.figurePoses.holdingTool.tools };
      const n = 120;
      out.child = P.sample(n, 'm', 9, 4, 'noble').names;
      out.farmer0 = P.sample(n, 'm', 30, 0, 'farmer');
      out.farmer1 = P.sample(n, 'f', 30, 1, 'farmer').names;
      out.farmerSpade = P.sample(n, 'm', 30, 0, 'farmer', 'spade');
      out.farmerSword = P.sample(n, 'm', 30, 0, 'farmer', 'sword').names;
      out.craft = P.sample(n, 'm', 30, 0, 'craftsman', 'billhook').tools;
      out.merchant = P.sample(n, 'm', 30, 0, 'merchant', 'tally').tools;
      /* With both hands empty no pose closes a hand on an item. */
      out.emptyGrips = [];
      ['farmer', 'craftsman', 'merchant', 'soldier', 'monk', 'priest', 'scholar', 'noble', 'none'].forEach(function (job) {
        [0, 1, 2, 4].forEach(function (tier) {
          P.sample(n, 'f', 30, tier, job).names.forEach(function (id) {
            const arms = FBDATA.figurePoses[id].arms;
            if ([arms.right.hand, arms.left.hand].some(function (hand) { return hand === 'holding' || hand === 'onHilt'; })) {
              out.emptyGrips.push(job + ' ' + tier + ' ' + id);
            }
          });
        });
      });
      out.youthLord = P.sample(n, 'm', 14, 4, 'noble').names;
      out.lord = P.sample(n, 'm', 30, 4, 'noble').names;
      out.lordSword = P.sample(n, 'm', 30, 4, 'noble', 'sword').names;
      out.lordSpear = P.sample(n, 'm', 30, 4, 'noble', 'spear').names;
      out.monk = P.sample(n, 'm', 30, 0, 'monk').names;
      out.monkBook = P.sample(n, 'm', 30, 0, 'monk', 'book').names;
      out.priestBook = P.sample(n, 'm', 30, 1, 'priest', 'book').names;
      out.scholar = P.sample(n, 'm', 30, 0, 'scholar').names;
      out.scholarBook = P.sample(n, 'm', 30, 0, 'scholar', 'book').names;
      out.soldier = P.sample(n, 'm', 30, 1, 'soldier').names;
      out.soldierSpear = P.sample(n, 'm', 30, 1, 'soldier', 'spear').names;
      out.soldierSword = P.sample(n, 'm', 30, 1, 'soldier', 'sword').names;
      out.noProfession = P.sample(n, 'm', 30, 0, 'none').names;
      return out;
    }, { poses:POSES, rows:ROWS });

    expect(result.records).toEqual(POSES.map(function () { return true; }));
    expect(result.rows).toEqual(ROWS.map(function () { return true; }));
    expect(result.faults).toEqual([]);
    expect(result.default).toEqual(['today']);
    expect(result.shape).toEqual({ hilt:'onHilt', tools:{ labor:'spade', craft:'billhook', trading:'tally' } });
    expect(result.child).toEqual(['relaxed']);
    expect(result.emptyGrips).toEqual([]);
    expect(result.farmer0.names).toEqual(['relaxed']);
    expect(result.farmer0.tools).toEqual([]);
    expect(result.farmer1).toEqual(['handOnBelt', 'relaxed']);
    expect(result.farmerSpade.names).toEqual(['holdingTool', 'relaxed']);
    expect(result.farmerSpade.tools).toEqual(['holdingTool:spade']);
    expect(result.farmerSword).toEqual(['relaxed']);
    expect(result.craft).toEqual(['holdingTool:billhook']);
    expect(result.merchant).toEqual(['holdingTool:tally']);
    expect(result.youthLord).toEqual(['handOnBelt', 'relaxed']);
    expect(result.lord).toEqual(['handOnBelt', 'relaxed']);
    expect(result.lordSword).toEqual(['handOnBelt', 'handOnHilt', 'relaxed']);
    expect(result.lordSpear).toEqual(['handOnBelt', 'relaxed']);
    expect(result.monk).toEqual(['clasped', 'relaxed']);
    expect(result.monkBook).toEqual(['clasped', 'holdingBook', 'relaxed']);
    expect(result.priestBook).toEqual(['clasped', 'handOnBelt', 'holdingBook', 'relaxed']);
    expect(result.scholar).toEqual(['relaxed']);
    expect(result.scholarBook).toEqual(['holdingBook', 'relaxed']);
    expect(result.soldier).toEqual(['handOnBelt', 'relaxed']);
    expect(result.soldierSpear).toEqual(['handOnBelt', 'holdingWeapon', 'relaxed']);
    expect(result.soldierSword).toEqual(['handOnBelt', 'handOnHilt', 'holdingWeapon', 'relaxed']);
    expect(result.noProfession).toEqual(['relaxed']);
  });

test('a rule with no matching figure falls back to relaxed, handOnHilt needs a sheathed weapon, and rank and sex rows apply',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const P = window.__pose, out = {}, n = 30;
      const hilt = { onlyHilt:FBDATA.figurePoses.ruleHiltArmed };
      out.hilt = P.withRows(hilt, function () {
        return { bare:P.sample(n, 'm', 30, 4, 'noble').names, spear:P.sample(n, 'm', 30, 4, 'noble', 'spear').names,
          sword:P.sample(n, 'm', 30, 4, 'noble', 'sword').names, child:P.sample(n, 'm', 9, 4, 'noble', 'sword').names,
          lowTier:P.sample(n, 'm', 30, 0, 'noble', 'sword').names };
      });
      out.empty = P.withRows({}, function () { return P.sample(n, 'm', 30, 4, 'noble', 'sword').names; });
      const rank = { rankRow:{ select:'clasped', weight:3, rank:{ min:2 } } };
      out.rank = P.withRows(rank, function () {
        return { high:P.sample(n, 'm', 30, 1, 'none', null, { rank:3 }).names,
          low:P.sample(n, 'm', 30, 1, 'none', null, { rank:1 }).names,
          none:P.sample(n, 'm', 30, 1, 'none').names };
      });
      const sex = { womenRow:{ select:'handOnBelt', weight:3, sex:['f'], notRoles:['clergy'] } };
      out.sex = P.withRows(sex, function () {
        return { f:P.sample(n, 'f', 30, 1, 'farmer').names, m:P.sample(n, 'm', 30, 1, 'farmer').names,
          priest:P.sample(n, 'f', 30, 1, 'priest').names };
      });
      /* No relaxed record at all: a child no row can match selects nothing,
         so the default pose draws. */
      const saved = FBDATA.figurePoses, table = Object.assign({}, saved);
      delete table.relaxed;
      FBDATA.figurePoses = table;
      try { out.noRecord = P.look(P.person('pn', 'm', 9), 0, 'none').pose; } finally { FBDATA.figurePoses = saved; }
      out.restored = P.look(P.person('pn', 'm', 9), 0, 'none').pose;
      return out;
    });

    expect(result.hilt).toEqual({ bare:['relaxed'], spear:['relaxed'], sword:['handOnHilt'], child:['relaxed'],
      lowTier:['relaxed'] });
    expect(result.empty).toEqual(['relaxed']);
    expect(result.rank).toEqual({ high:['clasped'], low:['relaxed'], none:['relaxed'] });
    expect(result.sex).toEqual({ f:['handOnBelt'], m:['relaxed'], priest:['relaxed'] });
    expect(result.noRecord).toBeUndefined();
    expect(result.restored).toBe('relaxed');
  });

test('a pose holding its item in an empty hand is mirrored to the hand that carries the item',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const F = FB.portraitFigure, item = { art:{ kind:'spear' } }, out = {};
      ['holdingWeapon', 'holdingBook'].forEach(function (id) {
        const pose = FBDATA.figurePoses[id], held = pose.anchor.side, other = held === 'right' ? 'left' : 'right';
        const load = function (side) { const l = {}; if (side) l[side + 'Hand'] = item; return l; };
        const both = load(held); both[other + 'Hand'] = item;
        const swapped = F.poseForHands(pose, load(other));
        out[id] = {
          own:F.poseForHands(pose, load(held)) === pose,
          empty:F.poseForHands(pose, load(null)) === pose,
          both:F.poseForHands(pose, both) === pose,
          side:swapped.anchor.side === other,
          arms:swapped.arms[other] === pose.arms[held] && swapped.arms[held] === pose.arms[other],
          kept:swapped.anchor.x === pose.anchor.x && swapped.anchor.y === pose.anchor.y,
          same:F.poseForHands(pose, load(other)) === swapped,
          untouched:FBDATA.figurePoses[id].anchor.side === held
        };
      });
      return out;
    });
    const all = { own:true, empty:true, both:true, side:true, arms:true, kept:true, same:true, untouched:true };
    expect(result.holdingWeapon).toEqual(all);
    expect(result.holdingBook).toEqual(all);
  });

test('a hand gripping an item at its side takes the forearm-forward arm of the upright grip record',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const F = FB.portraitFigure, poses = FBDATA.figurePoses, relaxed = poses.relaxed;
      const grip = Object.keys(poses).filter(function (id) { return poses[id] && poses[id].uprightGrip; });
      const rec = poses[grip[0]], from = rec.anchor.side === 'right' || rec.anchor.side === -1 ? 'right' : 'left';
      const spear = { art:{ kind:'spear' } }, sword = { art:{ kind:'sword' } };
      const out = { records:grip.length };
      ['leftHand', 'rightHand'].forEach(function (slot) {
        const side = slot === 'leftHand' ? 'left' : 'right', other = side === 'left' ? 'right' : 'left';
        const load = {}; load[slot] = spear;
        const got = F.poseForHands(relaxed, load);
        out[side] = {
          arm:got.arms[side] === rec.arms[from],
          kept:got.arms[other] === relaxed.arms[other],
          anchor:got.anchor.side === side && got.anchor.x === rec.anchor.x && got.anchor.y === rec.anchor.y &&
            got.anchor.angle === rec.anchor.angle,
          same:F.poseForHands(relaxed, load) === got
        };
      });
      const sheathed = F.poseForHands(relaxed, { leftHand:sword });
      out.atRest = sheathed === relaxed && F.poseForHands(relaxed, { leftHand:{ art:{ kind:'book' } } }) === relaxed;
      out.empty = F.poseForHands(relaxed, {}) === relaxed;
      out.untouched = !relaxed.anchor && poses.relaxed === relaxed;
      return out;
    });
    const all = { arm:true, kept:true, anchor:true, same:true };
    expect(result.records).toBe(1);
    expect(result.left).toEqual(all);
    expect(result.right).toEqual(all);
    expect(result.atRest).toBe(true);
    expect(result.empty).toBe(true);
    expect(result.untouched).toBe(true);
  });

test('the pose id and tool join the visual key, reach the paint and leave the bust alone; a row of figures varies',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const P = window.__pose, out = {};
      const man = P.person('key-man', 'm', 30), farmer = P.person('key-farmer', 'm', 30);
      const belt = { only:{ select:'handOnBelt', weight:1 } }, relaxed = { only:{ select:'relaxed', weight:1 } };
      const tool = { only:{ select:'holdingTool', weight:1, roles:['labor'] } };
      const key = function (c, tier, profession, hand, figure) { return P.key(c, tier, profession, hand, figure); };
      const keys = {
        belt:P.withRows(belt, function () { return key(man, 4, 'noble', null, true); }),
        relaxed:P.withRows(relaxed, function () { return key(man, 4, 'noble', null, true); }),
        again:P.withRows(belt, function () { return key(man, 4, 'noble', null, true); }),
        bust:P.withRows(belt, function () { return key(man, 4, 'noble', null, false); }),
        tool:P.withRows(tool, function () { return key(farmer, 0, 'farmer', null, true); })
      };
      out.key = { beltToken:keys.belt.indexOf('pose=handOnBelt') >= 0, relaxedToken:keys.relaxed.indexOf('pose=relaxed') >= 0,
        differs:keys.belt !== keys.relaxed, stable:keys.belt === keys.again,
        bustHasPose:keys.bust.indexOf('pose=') >= 0, toolToken:keys.tool.indexOf('poseTool=spade') >= 0,
        beltHasTool:keys.belt.indexOf('poseTool') >= 0 };
      const hashes = {
        belt:P.withRows(belt, function () { return P.hash(man, 4, 'noble'); }),
        relaxed:P.withRows(relaxed, function () { return P.hash(man, 4, 'noble'); }),
        again:P.withRows(belt, function () { return P.hash(man, 4, 'noble'); })
      };
      out.paint = { differs:hashes.belt !== hashes.relaxed, stable:hashes.belt === hashes.again };
      const row = P.sample(60, 'm', 30, 4, 'noble');
      out.variety = { poses:row.names.length >= 2, again:JSON.stringify(row.poses) === JSON.stringify(P.sample(60, 'm', 30, 4, 'noble').poses) };
      return out;
    });

    expect(result.key).toEqual({ beltToken:true, relaxedToken:true, differs:true, stable:true, bustHasPose:false,
      toolToken:true, beltHasTool:false });
    expect(result.paint).toEqual({ differs:true, stable:true });
    expect(result.variety).toEqual({ poses:true, again:true });
  });

test('invalid pose records and rule rows are refused before anything changes',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const P = window.__pose, out = {};
      const arms = function () { return JSON.parse(JSON.stringify(FBDATA.figurePoses.relaxed.arms)); };
      const badHand = { arms:arms() };
      badHand.arms.right.hand = 'wave';
      const badAt = { arms:arms() };
      badAt.arms.left.wrist.at = 'crown';
      /* the elbow follows from the wrist and swivel, so the old joint
         fields are refused rather than ignored */
      const oldElbow = { arms:arms() };
      oldElbow.arms.right.elbow = { at:'waist', x:.8, y:0 };
      const oldShoulder = { arms:arms() };
      oldShoulder.arms.left.shoulder = { at:'shoulder', x:0, y:0 };
      const badDepth = { arms:arms() };
      badDepth.arms.left.wrist.z = 9;
      const badSwivel = { arms:arms() };
      badSwivel.arms.right.swivel = 300;
      const badShrug = { arms:arms() };
      badShrug.arms.left.shrug = { x:0, y:2 };
      const noWrist = { arms:arms() };
      delete noWrist.arms.right.wrist;
      const candidates = [
        [{ figurePoses:{ ruleBad:{ select:'nowhere', weight:3 } } }, /figurePoses\.ruleBad\.select must name a pose record/],
        [{ figurePoses:{ ruleBad:{ select:'relaxed', weight:0 } } }, /figurePoses\.ruleBad\.weight must be a whole number from 1 to 1000/],
        [{ figurePoses:{ ruleBad:{ select:'relaxed', weight:2, stages:['baby'] } } }, /figurePoses\.ruleBad\.stages must be a nonempty list/],
        [{ figurePoses:{ ruleBad:{ select:'relaxed', weight:2, colour:1 } } }, /figurePoses\.ruleBad\.colour is not a rule field/],
        [{ figurePoses:{ ruleBad:{ select:'relaxed', weight:2, tier:{ min:9 } } } }, /figurePoses\.ruleBad\.tier\.min must be a whole number from 0 to 7/],
        [{ figurePoses:{ ruleBad:{ select:'relaxed', weight:2, hand:[] } } }, /figurePoses\.ruleBad\.hand must be a nonempty list/],
        [{ figurePoses:{ secondDefault:{ default:true, arms:arms() } } }, /needs exactly one default pose record, found 2/],
        [{ figurePoses:{ badHand:badHand } }, /figurePoses\.badHand\.arms\.right\.hand must be one of/],
        [{ figurePoses:{ badAt:badAt } }, /figurePoses\.badAt\.arms\.left\.wrist\.at must be one of/],
        [{ figurePoses:{ oldElbow:oldElbow } }, /figurePoses\.oldElbow\.arms\.right\.elbow is not an arm field: an arm takes wrist/],
        [{ figurePoses:{ oldShoulder:oldShoulder } }, /figurePoses\.oldShoulder\.arms\.left\.shoulder is not an arm field: an arm takes wrist/],
        [{ figurePoses:{ badDepth:badDepth } }, /figurePoses\.badDepth\.arms\.left\.wrist\.z must be a number from -4 to 4/],
        [{ figurePoses:{ badSwivel:badSwivel } }, /figurePoses\.badSwivel\.arms\.right\.swivel must be a number of degrees from -90 to 180/],
        [{ figurePoses:{ badShrug:badShrug } }, /figurePoses\.badShrug\.arms\.left\.shrug\.y must be a number from -1 to 1/],
        [{ figurePoses:{ noWrist:noWrist } }, /figurePoses\.noWrist\.arms\.right\.wrist must be an object/],
        [{ figurePoses:{ badAnchor:{ arms:arms(), anchor:{ side:'both', x:0, y:0, angle:0 } } } }, /figurePoses\.badAnchor\.anchor\.side must be right or left/],
        [{ figurePoses:{ badTools:{ arms:arms(), tools:{ labor:3 } } } }, /figurePoses\.badTools\.tools\.labor must be an item art kind id/],
        [{ figurePoses:{ badGrip:{ arms:arms(), anchor:{ side:'right', x:0, y:0, angle:0 }, uprightGrip:'yes' } } },
          /figurePoses\.badGrip\.uprightGrip must be true or false/],
        [{ figurePoses:{ gripNoAnchor:{ arms:arms(), uprightGrip:true } } }, /figurePoses\.gripNoAnchor\.uprightGrip needs an anchor/],
        [{ figurePoses:{ both:{ arms:arms(), select:'relaxed', weight:1 } } }, /figurePoses\.both is both a pose record and a rule row/],
        [{ figurePoses:{ stray:{ weight:1 } } }, /figurePoses\.stray needs arms \(a pose record\) or select \(a rule row\)/],
        [{ figurePoses:[] }, /figurePoses must be an object keyed by id/]
      ];
      const before = P.snapshot();
      out.rejected = candidates.map(function (row) {
        const messages = FB.mods.validate(Object.assign({ name:'Pose probe' }, row[0]));
        let thrown = '';
        try { FB.mods.apply(Object.assign({ name:'Pose probe' }, row[0])); } catch (error) { thrown = error.message; }
        return [messages.length === 1 && row[1].test(messages[0]), !!thrown && row[1].test(thrown)];
      });
      out.pure = P.snapshot() === before;
      out.valid = FB.mods.validate({ name:'Pose probe', figurePoses:{ okRow:{ select:'relaxed', weight:2, tier:{ min:1 },
        roles:['labor'], stages:['adult'], sex:['m'], hand:['spade'] } } });
      return { rejected:out.rejected, count:candidates.length, pure:out.pure, valid:out.valid };
    });

    expect(result.rejected).toEqual(Array.from({ length:result.count }, function () { return [true, true]; }));
    expect(result.pure).toBe(true);
    expect(result.valid).toEqual([]);
  });

test('an imported mod adds a pose and a rule that selects it for crossbow carriers',
  async function ({ page }, testInfo) {
    const mod = require('../fixtures/authoring/figure-poses-crossbow-ready.json');
    await openGameWithMods(page, testInfo, mod);
    expect(await page.evaluate(function (candidate) { return FB.mods.validate(candidate); }, mod)).toEqual([]);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const P = window.__pose, out = {}, n = 120;
      out.added = { pose:!!FBDATA.figurePoses.crossbowReady, row:FBDATA.figurePoses.ruleCrossbowReady.select,
        faults:FB.mods.figurePoseFaults(FBDATA), kept:!!FBDATA.figurePoses.ruleBeltFree };
      out.armed = P.sample(n, 'm', 30, 1, 'soldier', 'crossbow').names;
      out.unarmed = P.sample(n, 'm', 30, 1, 'soldier').names;
      out.child = P.sample(n, 'm', 9, 1, 'soldier', 'crossbow').names;
      out.keys = [];
      for (let i = 0; i < n; i++) {
        const c = P.person('q' + i, 'm', 30);
        const spec = P.look(c, 1, 'soldier', 'crossbow');
        if (spec.pose === 'crossbowReady') {
          out.keys.push(P.key(c, 1, 'soldier', 'crossbow', true).indexOf('pose=crossbowReady') >= 0);
          out.painted = P.hash(c, 1, 'soldier', 'crossbow') !== P.withRows({ only:{ select:'relaxed', weight:1 } },
            function () { return P.hash(c, 1, 'soldier', 'crossbow'); });
          break;
        }
      }
      return out;
    });

    expect(result.added).toEqual({ pose:true, row:'crossbowReady', faults:[], kept:true });
    expect(result.armed).toEqual(['crossbowReady', 'handOnBelt', 'holdingWeapon', 'relaxed']);
    expect(result.unarmed).toEqual(['handOnBelt', 'relaxed']);
    expect(result.child).toEqual(['relaxed']);
    expect(result.keys).toEqual([true]);
    expect(result.painted).toBe(true);
  });

test('an imported mod changes the rules by replacing and adding rows without restating any pose',
  async function ({ page }, testInfo) {
    const mod = require('../fixtures/authoring/figure-poses-lord-stances.json');
    await openGameWithMods(page, testInfo, mod);
    expect(await page.evaluate(function (candidate) { return FB.mods.validate(candidate); }, mod)).toEqual([]);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const P = window.__pose, n = 120;
      const king = P.sample(n, 'm', 30, 6, 'noble').names;
      const baron = P.sample(n, 'm', 30, 3, 'noble');
      return { rows:{ relaxed:FBDATA.figurePoses.ruleRelaxed.weight, belt:FBDATA.figurePoses.ruleBeltLord.weight,
        clasped:FBDATA.figurePoses.ruleLordClasped.select, records:Object.keys(FBDATA.figurePoses).filter(function (id) {
          return !!FBDATA.figurePoses[id].arms;
        }).sort() },
      faults:FB.mods.figurePoseFaults(FBDATA), king:king, baron:baron.names, baronRelaxed:baron.poses.relaxed || 0,
      youth:P.sample(n, 'm', 14, 6, 'noble').names };
    });

    expect(result.rows.relaxed).toBe(1);
    expect(result.rows.belt).toBe(60);
    expect(result.rows.clasped).toBe('clasped');
    expect(result.rows.records).toEqual(['clasped', 'handOnBelt', 'handOnHilt', 'holdingBook', 'holdingTool',
      'holdingWeapon', 'relaxed', 'today']);
    expect(result.faults).toEqual([]);
    expect(result.king).toEqual(expect.arrayContaining(['clasped', 'handOnBelt']));
    expect(result.baron).toContain('handOnBelt');
    expect(result.baron).not.toContain('clasped');
    expect(result.baronRelaxed).toBeLessThan(12);
    expect(result.youth).toContain('handOnBelt');
    expect(result.youth).not.toContain('clasped');
  });
