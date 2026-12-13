'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/events_settlements.js',
  'data/local_folk.js',
  'data/local_folk_west.js',
  'data/settlements.js',
  'data/technology.js',
  'js/util.js',
  'js/model.js',
  'js/world.js',
  'js/holywar.js',
  'js/papacy.js',
  'js/population.js',
  'js/settlement.js',
  'js/travel.js',
  'js/localfolk.js',
  'js/events.js',
  'js/economy.js',
  'js/main.js',
  'js/keys.js',
  'js/ui_misc.js',
  'js/ui_panels.js',
  'js/ui_modals.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
});

test('local households are bounded, linked, deterministic, and RNG-isolated',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      const first = s.localFolk[pid];
      const people = FB.localFolkAt(s, pid);
      const snapshot = people.map(function (c) {
        return {
          id:c.id, name:c.name, dyn:c.dyn, born:c.born, sex:c.sex,
          station:FB.stationOf(c), fatherId:c.fatherId,
          motherId:c.motherId, spouseId:c.spouseId,
          childrenIds:(c.childrenIds || []).slice(),
          settlement:c.localFolk.settlement,
          role:c.localFolk.role,
          profession:c.career && c.career.profession
        };
      });
      const ids = people.map(function (c) { return c.id; });
      ids.forEach(function (id) { delete s.chars[id]; });
      delete s.localFolk[pid];
      const before = FB.getRngState();
      FB.localFolkEnsure(s, pid);
      const after = FB.getRngState();
      const rebuilt = FB.localFolkAt(s, pid).map(function (c) {
        return {
          id:c.id, name:c.name, dyn:c.dyn, born:c.born, sex:c.sex,
          station:FB.stationOf(c), fatherId:c.fatherId,
          motherId:c.motherId, spouseId:c.spouseId,
          childrenIds:(c.childrenIds || []).slice(),
          settlement:c.localFolk.settlement,
          role:c.localFolk.role,
          profession:c.career && c.career.profession
        };
      });
      const adults = rebuilt.filter(function (c) {
        return s.date.year - c.born >= 16;
      });
      const children = rebuilt.filter(function (c) {
        return s.date.year - c.born < 16;
      });
      const linkedChildren = rebuilt.filter(function (c) {
        return c.role === 'child';
      }).every(function (c) {
        const father = s.chars[c.fatherId];
        const mother = s.chars[c.motherId];
        return !!(father && mother &&
          father.childrenIds.indexOf(c.id) >= 0 &&
          mother.childrenIds.indexOf(c.id) >= 0);
      });
      const couplesLinked = s.localFolk[pid].households.slice(0, 2)
        .every(function (household) {
          const members = household.memberIds.map(function (id) {
            return s.chars[id];
          });
          const father = members[0], mother = members[1];
          return father.spouseId === mother.id && mother.spouseId === father.id;
        });
      const agingChild = FB.localFolkAt(s, pid).filter(function (c) {
        return c.localFolk.role === 'child';
      })[0];
      agingChild.born = s.date.year - 16;
      FB.localFolkYear(s);
      return {
        householdCount:first.households.length,
        peopleCount:rebuilt.length,
        adultCount:adults.length,
        childCount:children.length,
        stationBounds:rebuilt.every(function (c) {
          return c.station >= 0 && c.station <= 2;
        }),
        linkedChildren:linkedChildren,
        couplesLinked:couplesLinked,
        agedUp:agingChild.localFolk.role === 'adult' &&
          agingChild.career.rank === 'journeyman' && agingChild.career.chosen,
        deterministic:JSON.stringify(snapshot) === JSON.stringify(rebuilt),
        rngUnchanged:before === after
      };
    });

    expect(result).toEqual({
      householdCount:3,
      peopleCount:expect.any(Number),
      adultCount:expect.any(Number),
      childCount:expect.any(Number),
      stationBounds:true,
      linkedChildren:true,
      couplesLinked:true,
      agedUp:true,
      deterministic:true,
      rngUnchanged:true
    });
    expect(result.peopleCount).toBeGreaterThanOrEqual(7);
    expect(result.peopleCount).toBeLessThanOrEqual(10);
    expect(result.adultCount).toBeGreaterThanOrEqual(5);
    expect(result.adultCount).toBeLessThanOrEqual(6);
    expect(result.childCount).toBeGreaterThanOrEqual(2);
    expect(result.childCount).toBeLessThanOrEqual(4);
  });

test('new local households use their settlement mix without rewriting existing residents',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      const authored = FB.world.byId[pid].culture + '.' +
        FB.world.byId[pid].religion;
      const existing = FB.localFolkAt(s, pid);
      const existingIdentities = existing.map(function (person) {
        return person.culture + '.' + person.religion;
      });

      const rec = s.population.counties[pid];
      s.dev[pid] = Math.max(5, s.dev[pid] || 1);
      const rows = FB.settlementPopulations(s, pid);
      const identities = [
        { culture:'gaelic', religion:'norse_pagan' },
        { culture:'norse', religion:'catholic' },
        { culture:'english', religion:'orthodox' }
      ];
      const grouped = {};
      for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
        const identity = identities[rowIndex % identities.length];
        const key = identity.culture + '.' + identity.religion;
        if (!grouped[key]) grouped[key] = {
          culture:identity.culture, religion:identity.religion,
          count:0, bySettlement:rows.map(function () { return 0; })
        };
        grouped[key].count += rows[rowIndex];
        grouped[key].bySettlement[rowIndex] = rows[rowIndex];
      }
      rec.communities = Object.keys(grouped).map(function (key) {
        return grouped[key];
      });
      FB.reconcileCountyCommunities(s, pid);
      const livePairs = rows.map(function (_, settlement) {
        return FB.settlementCommunities(s, pid, settlement).map(
          function (community) {
            return community.culture + '.' + community.religion;
          });
      });

      const oldIds = existing.map(function (person) { return person.id; });
      oldIds.forEach(function (id) { delete s.chars[id]; });
      delete s.localFolk[pid];
      const beforeRng = FB.getRngState();
      FB.localFolkEnsure(s, pid);
      const afterRng = FB.getRngState();
      const generated = FB.localFolkAt(s, pid);
      const generatedIdentities = generated.map(function (person) {
        return person.culture + '.' + person.religion;
      });
      const generatedLocal = generated.every(function (person) {
        return livePairs[person.localFolk.settlement].indexOf(
          person.culture + '.' + person.religion) >= 0;
      });

      rec.communities = [{
        culture:'english', religion:'catholic', count:rec.count
      }];
      FB.reconcileCountyCommunities(s, pid);
      return {
        authored:authored,
        authoredAfter:FB.world.byId[pid].culture + '.' +
          FB.world.byId[pid].religion,
        existingIdentities:existingIdentities,
        livePairs:livePairs,
        generatedIdentities:generatedIdentities,
        generatedLocal:generatedLocal,
        generatedStable:generated.every(function (person) {
          return person.culture + '.' + person.religion ===
            generatedIdentities[generated.indexOf(person)];
        }),
        rngUnchanged:beforeRng === afterRng
      };
    });

    expect(result.authoredAfter).toBe(result.authored);
    expect(result.livePairs.length).toBeGreaterThanOrEqual(3);
    expect(result.generatedIdentities.length).toBeGreaterThan(0);
    expect(result.generatedLocal).toBe(true);
    expect(result.generatedStable).toBe(true);
    expect(result.rngUnchanged).toBe(true);
    expect(result.existingIdentities.length).toBeGreaterThan(0);
  });

test('activities introduce exact adults and unlock the standard relationship card',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const adult = FB.localFolkCurrent(s).filter(function (c) {
        return FB.ageOf(c, s.date.year) >= 16;
      })[0];
      const before = FB.ui.characterInteractionCard(s, adult.id);
      const queued = FB.beginLocalFolkActivity(s, adult.id, 'commons');
      const item = s.eventQueue.pop();
      const event = FB.eventById(item.id);
      const receipt = FB.resolveEventOption(s, event, event.options[0], item.ctx, {
        automated:false
      });
      const after = FB.ui.characterInteractionCard(s, adult.id);
      const contact = s.player.friendContacts[adult.id];
      const initiallyCultivated = contact.cultivated;
      const cooldown = FB.localFolkActivityStatus(s, adult.id, 'work');
      const cultivated = FB.socialAttentionAssign(s, adult);
      const household = FB.localFolkHouseholdOf(s, adult.id);
      return {
        id:adult.id,
        spouseId:adult.spouseId,
        familyIds:household.members.filter(function (member) {
          return !member.dead && member.id !== adult.id;
        }).map(function (member) { return member.id; }),
        beforeActions:before.actions.length,
        expectedVenueIds:FB.localFolkVenueIds(s, adult.id),
        spouseVenueCount:FB.localFolkVenueIds(s, adult.spouseId).length,
        queued:queued,
        eventId:event.id,
        exactParticipant:item.ctx.participants.resident,
        receipt:!!receipt,
        afterActions:after.actions.map(function (action) { return action.route; }),
        contactSource:contact.source,
        initiallyCultivated:initiallyCultivated,
        cooldown:cooldown.remaining,
        cultivated:cultivated,
        cultivatedAfter:s.player.friendContacts[adult.id].cultivated
      };
    });

    // The built-in venues, then the English moot.
    expect(result.expectedVenueIds).toEqual([
      'commons', 'work', 'worship', 'hospitality', 'west_moot'
    ]);
    expect(result.beforeActions).toBe(result.expectedVenueIds.length);
    expect(result.queued).toBe(true);
    expect(result.eventId).toBe('local_folk_commons');
    expect(result.exactParticipant).toBe(result.id);
    expect(result.receipt).toBe(true);
    expect(result.afterActions).toContain('attention-assign');
    expect(result.afterActions).toContain('character-gift');
    expect(result.contactSource).toBe('local_folk');
    expect(result.initiallyCultivated).toBe(false);
    expect(result.cooldown).toBe(30);
    expect(result.cultivated).toBe(true);
    expect(result.cultivatedAfter).toBe(true);
    await page.evaluate(function (id) { FB.ui.showCharModal(id); }, result.id);
    const family = page.locator('.local-folk-household-card');
    await expect(family).toBeVisible();
    await expect(family).toHaveClass(/court-strip/);
    await expect(family.locator(':scope > h3, :scope > p')).toHaveCount(0);
    const familyIds = await family.locator('.ftchip').evaluateAll(
      function (chips) {
        return chips.map(function (chip) {
          return chip.getAttribute('data-interaction-character');
        });
      });
    expect(familyIds).toEqual(result.familyIds);
    await expect(family.locator('canvas.pface')).toHaveCount(
      result.familyIds.length);
    await expect.poll(function () {
      return family.locator('canvas.pface').evaluateAll(function (canvases) {
        return canvases.length > 0 && canvases.every(function (canvas) {
          const pixels = canvas.getContext('2d').getImageData(
            0, 0, canvas.width, canvas.height).data;
          for (let i = 3; i < pixels.length; i += 4) {
            if (pixels[i]) return true;
          }
          return false;
        });
      });
    }).toBe(true);
    const subjectRelations = await family.locator('.frel').allTextContents();
    expect(subjectRelations).toEqual(expect.arrayContaining([
      expect.stringMatching(/^Wife · age /),
      expect.stringMatching(/^(Son|Daughter) · age /)
    ]));
    await family.locator('[data-interaction-character="' +
      result.spouseId + '"]').click();
    await expect(family.locator('.frel').filter({ hasText:'Husband · age ' }))
      .toHaveCount(1);
    await expect(page.locator(
      '[data-interaction-action^="local-folk.activity."]')).toHaveCount(
      result.spouseVenueCount);
  });

test('local meeting venues use standard actions below Standing with specific details',
  async function ({ page }) {
    const resident = await page.evaluate(function () {
      const s = FB.state;
      const adult = FB.localFolkCurrent(s).filter(function (c) {
        return FB.ageOf(c, s.date.year) >= 16;
      })[0];
      return { id:adult.id, venues:FB.localFolkVenueIds(s, adult.id) };
    });
    expect(resident.venues).toEqual([
      'commons', 'work', 'worship', 'hospitality', 'west_moot'
    ]);
    await page.evaluate(function (cid) { FB.ui.showCharModal(cid); }, resident.id);

    const card = page.locator('[data-interaction-kind="character"]');
    const actions = card.locator(
      '[data-interaction-action^="local-folk.activity."]');
    await expect(actions).toHaveCount(resident.venues.length);
    await expect(page.locator('.local-folk-activities')).toHaveCount(0);
    await expect(page.locator('.character-interaction-modal')).not.toContainText(
      'Choose one setting. The meeting spends the day');
    expect(await card.evaluate(function (root) {
      const standing = root.querySelector('.interaction-standing');
      const firstAction = root.querySelector(
        '[data-interaction-action^="local-folk.activity."]');
      return !!(standing && firstAction &&
        (standing.compareDocumentPosition(firstAction) &
          Node.DOCUMENT_POSITION_FOLLOWING));
    })).toBe(true);

    const rows = actions.locator('..');
    await expect(rows).toHaveCount(resident.venues.length);
    expect(await rows.evaluateAll(function (entries) {
      return entries.every(function (entry) {
        return entry.classList.contains('interaction-action-entry') &&
          !!entry.querySelector('.settcard-info');
      });
    })).toBe(true);
    const details = await card.locator(
      '[id^="interaction-action-details-local-folk-activity-"]')
      .allTextContents();
    expect(details).toEqual(expect.arrayContaining([
      expect.stringContaining('listen, tell a story, or debate'),
      expect.stringContaining('labor, improve the work, or hire help'),
      expect.stringContaining('worship, give alms, or discuss belief'),
      expect.stringContaining('offer food, bargain, or trade rumors'),
      expect.stringContaining('swear to their good name or urge both sides to settle')
    ]));
    expect(details.every(function (detail) {
      return detail.indexOf('30-day cooldown') >= 0;
    })).toBe(true);

    await actions.first().hover();
    await expect(page.locator('#tooltip')).toContainText(
      'listen, tell a story, or debate');
    await expect(page.locator('#tooltip')).toContainText('30-day cooldown');

    const mootAction = card.locator(
      '[data-interaction-action="local-folk.activity.west_moot"]');
    await expect(mootAction).toContainText('The moot');
    await mootAction.hover();
    await expect(page.locator('#tooltip')).toContainText(
      'swear to their good name or urge both sides to settle');
  });

test('Network and settlement sheets share people while empty rosters stay hidden',
  async function ({ page }) {
    const home = await page.evaluate(function () {
      return FB.state.player.provinceId;
    });
    await page.locator('#sidetabs .tab[data-tab="network"]').click();
    await page.keyboard.press('Digit6');
    await expect(page.locator('[data-list-section="local-folk"]')).toBeVisible();
    await expect(page.locator(
      '[data-list-section="local-folk"] .large-list-target-button')).toHaveCount(
      await page.evaluate(function () { return FB.localFolkCurrent(FB.state).length; })
    );
    await expect(page.locator('[data-list-toggle="local-folk"]'))
      .toHaveAttribute('aria-current', 'true');

    const expectedHeadIds = await page.evaluate(function (pid) {
      return FB.localFolkAt(FB.state, pid, 0).map(function (c) { return c.id; });
    }, home);
    await page.evaluate(function (pid) { FB.ui.showSettlement(pid, 0); }, home);
    await expect(page.locator('#gm-body .panelh', { hasText:'People here' }))
      .toBeVisible();
    const shownIds = await page.locator('[data-settlement-folk]')
      .evaluateAll(function (buttons) {
        return buttons.map(function (button) {
          return button.getAttribute('data-settlement-folk');
        });
      });
    expect(shownIds.sort()).toEqual(expectedHeadIds.sort());
    const expectedMeta = await page.evaluate(function (pid) {
      const s = FB.state;
      return FB.localFolkAt(s, pid, 0).map(function (folk) {
        const age = FB.ageOf(folk, s.date.year);
        const relationship = age < 16 ? FB.T('Household child')
          : FB.localFolkKnown(s, folk.id) ? FB.T('Known contact') : FB.T('Unmet');
        return FB.T(
          '{gender} · Age {age} · {occupation} · {relationship}', {
            gender:FB.T(folk.sex === 'f' ? 'Woman' : 'Man'),
            age:age,
            occupation:FB.careerTitle(s, folk),
            relationship:relationship
          });
      });
    }, home);
    await expect(page.locator('[data-settlement-folk] .cmeta'))
      .toHaveText(expectedMeta);
    await expect.poll(function () {
      return page.locator('[data-settlement-folk] canvas.pface').evaluateAll(
        function (canvases) {
          return canvases.length > 0 && canvases.every(function (canvas) {
            const pixels = canvas.getContext('2d').getImageData(
              0, 0, canvas.width, canvas.height).data;
            for (let i = 3; i < pixels.length; i += 4) {
              if (pixels[i]) return true;
            }
            return false;
          });
        });
    }).toBe(true);

    await page.setViewportSize({ width:390, height:740 });
    const folkLayout = await page.locator('[data-settlement-folk]').first()
      .evaluate(function (button) {
        const face = button.querySelector('.pface').getBoundingClientRect();
        const copyElement = button.querySelector('.large-list-row-copy');
        const copy = copyElement.getBoundingClientRect();
        const name = button.querySelector('.cname').getBoundingClientRect();
        const meta = button.querySelector('.cmeta').getBoundingClientRect();
        const style = getComputedStyle(copyElement);
        return {
          display:style.display,
          direction:style.flexDirection,
          textAlign:style.textAlign,
          faceCopyTop:Math.abs(face.top - copy.top),
          copyGap:copy.left - face.right,
          lineLeft:Math.abs(name.left - meta.left),
          overflow:button.scrollWidth - button.clientWidth
        };
      });
    expect(folkLayout.display).toBe('flex');
    expect(folkLayout.direction).toBe('column');
    expect(folkLayout.textAlign).toBe('left');
    expect(folkLayout.faceCopyTop).toBeLessThanOrEqual(1);
    expect(folkLayout.copyGap).toBeGreaterThanOrEqual(8);
    expect(folkLayout.lineLeft).toBeLessThanOrEqual(1);
    expect(folkLayout.overflow).toBeLessThanOrEqual(1);

    const remote = await page.evaluate(function () {
      return FB.world.provs.filter(function (province) {
        return !province.wasteland && province.id !== FB.state.player.provinceId;
      })[0].id;
    });
    const remoteRead = await page.evaluate(function (pid) {
      const beforeState = JSON.stringify(FB.state.localFolk);
      const beforeRng = FB.getRngState();
      FB.ui.showSettlement(pid, 0);
      return {
        stateUnchanged:beforeState === JSON.stringify(FB.state.localFolk),
        rngUnchanged:beforeRng === FB.getRngState()
      };
    }, remote);
    expect(remoteRead).toEqual({ stateUnchanged:true, rngUnchanged:true });
    await expect(page.locator('#gm-body .panelh', { hasText:'People here' }))
      .toHaveCount(0);
    await expect(page.locator('[data-settlement-folk]')).toHaveCount(0);
  });

test('road travel hides the roster and pruning retains only connected distant households',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const home = s.player.provinceId;
      const remote = FB.world.provs.filter(function (province) {
        return !province.wasteland && province.id !== home;
      })[0].id;
      FB.localFolkEnsure(s, remote);
      const adult = FB.localFolkAt(s, remote).filter(function (c) {
        return FB.ageOf(c, s.date.year) >= 16;
      })[0];
      const keptHousehold = adult.localFolk.householdId;
      s.player.travel = {
        phase:'arrived', currentId:remote, homeId:home,
        destinationId:remote, remainingRoute:[]
      };
      const destinationReady = FB.localFolkActivityStatus(
        s, adult.id, 'commons').ready;
      const destinationQueued = FB.beginLocalFolkActivity(
        s, adult.id, 'commons');
      s.eventQueue.pop();
      FB.noteFriendContact(s, adult, { source:'local_folk', cultivated:false });
      s.player.travel = {
        phase:'outbound', currentId:home, homeId:home,
        destinationId:remote, remainingRoute:[remote]
      };
      const onRoad = FB.localFolkCurrent(s).length;
      s.player.travel = null;
      FB.localFolkPrune(s);
      const distant = s.localFolk[remote];
      return {
        destinationReady:destinationReady,
        destinationQueued:destinationQueued,
        onRoad:onRoad,
        keptHousehold:keptHousehold,
        households:distant ? distant.households.map(function (household) {
          return household.id;
        }) : [],
        contactPresent:!!s.chars[adult.id]
      };
    });

    expect(result.destinationReady).toBe(true);
    expect(result.destinationQueued).toBe(true);
    expect(result.onRoad).toBe(0);
    expect(result.households).toHaveLength(1);
    expect(result.households).toContain(result.keptHousehold);
    expect(result.contactPresent).toBe(true);
  });

test('pruning a deceased local parent preserves the surviving family and its save identity',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, county = s.localFolk[s.player.provinceId];
      const household = county.households[0];
      const child = household.memberIds.map(function (id) { return s.chars[id]; })
        .filter(function (c) { return !!c.motherId; })[0];
      const mother = s.chars[child.motherId];
      mother.dead = true; mother.died = s.date.year;
      FB.localFolkPrune(s);
      const retained = !!s.chars[mother.id] && household.memberIds.indexOf(mother.id) >= 0;
      const family = household.memberIds.map(function (id) {
        const c = s.chars[id];
        return { id:id, father:c.fatherId, mother:c.motherId, spouse:c.spouseId, children:c.childrenIds, dead:c.dead };
      });
      FB.save.restore(JSON.parse(FB.save.serialize()));
      return { retained:retained, dead:FB.state.chars[mother.id] && FB.state.chars[mother.id].dead,
        parent:FB.state.chars[child.id].motherId === mother.id,
        family:family, restored:family.map(function (row) {
          const c = FB.state.chars[row.id];
          return c && { id:row.id, father:c.fatherId, mother:c.motherId, spouse:c.spouseId, children:c.childrenIds, dead:c.dead };
        }) };
    });
    expect(result.retained && result.dead && result.parent).toBe(true);
    expect(result.restored).toEqual(result.family);
  });

test('all four daily-life event sets and the technology review are registered',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const ids = ['local_folk_commons', 'local_folk_work',
        'local_folk_worship', 'local_folk_hospitality'];
      return {
        events:ids.map(function (id) {
          const event = FB.eventById(id);
          return event && {
            id:event.id,
            choices:event.options.length,
            participant:event.participants[0].slot,
            validator:event.contextValidator
          };
        }),
        technology:FBDATA.techImpactReviews.features
          .persistent_settlement_folk_activities
      };
    });

    expect(result.events).toEqual([
      { id:'local_folk_commons', choices:3, participant:'resident',
        validator:'local_folk_activity_valid' },
      { id:'local_folk_work', choices:3, participant:'resident',
        validator:'local_folk_activity_valid' },
      { id:'local_folk_worship', choices:3, participant:'resident',
        validator:'local_folk_activity_valid' },
      { id:'local_folk_hospitality', choices:3, participant:'resident',
        validator:'local_folk_activity_valid' }
    ]);
    expect(result.technology.mode).toBe('none');
  });
