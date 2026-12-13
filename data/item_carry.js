/* Item carry: how a hand item is carried on the standing figure, keyed by
   item art kind. A kind with no entry stays in the figure card's inset
   panels. A record gives:

     name        display text, read through the carried painter's label;
     rest        where the item rides when the figure's pose gives that
                 hand no anchor: hip (sheathed on the belt), belt (tucked
                 in it), back (slung), arm (on the forearm), held (in the
                 hand), grounded (upright, its foot on the ground) or
                 across (held in both hands across the body);
     anchored    the placement when the pose anchors this hand (default
                 held; a shield stays on the arm);
     twoHanded   the placement when one item fills both hands (default
                 rest);
     length      the object's length in head heights;
     top, bottom, half
                 the item picture's extent in its own units (about -50 to
                 50): the object's height above and below its middle and
                 half its width. The inset panels scale the picture by
                 them so the object fills its box;
     grip        the picture's y where a hand or belt holds it (default 0);
     gripX       the picture's x where a hand holds it, outward on the
                 holding side, from -half to half (default 0, the middle),
                 so a book is held by its outer edge;
     grasp       how the hand closes on it: fist (the default) round it,
                 the thumb over the fingers, or pinch on its edge, the
                 fingers across the front and the thumb hidden behind;
     tilt        -90 to 90, default 0: degrees the picture draws its shaft
                 leaning, its top toward the picture's right; the body
                 turns the picture back by it, so a closed hand wraps
                 across the shaft (the inset panels draw it as drawn);
     narrow      0.2 to 1, default 1: how much of its width a long thin
                 object keeps on the body, so a spear's shaft stays slender
                 at the figure's scale (the inset panels draw it whole);
     places      per placement, { at, x, y, angle } overriding where it
                 sits: at is a body frame point (neckBase, chest, bust,
                 waist, hip, shoulder, knee, ankle, sole) or an arm point
                 (wrist, elbow, forearm, hand), x and y are offsets in
                 head heights (x outward, y down) and angle is degrees,
                 positive leaning the top outward;
     sheath      for a hip placement, the scabbard drawn with the hilt
                 above it: { length (hilt to tip), hilt, width, guard } in
                 head heights.

   docs/MODDING.md (Carried items on the body and larger insets) is the
   reference. */
window.FBDATA = window.FBDATA || {};

FBDATA.itemCarry = {
  /* ----- Carried items ----- */
  /* Blades ride sheathed at the hip. A seax lies nearly across the belt. */
  sword:{ name:'Sword', rest:'hip', twoHanded:'across', length:2.4,
    top:-45, bottom:43, half:14, grip:20,
    places:{ hip:{ at:'waist', x:.5, y:.02, angle:-8 } },
    sheath:{ length:2.7, hilt:.54, width:.15, guard:.38 } },
  seax:{ name:'Seax', rest:'hip', length:1.3,
    top:-31, bottom:43, half:12, grip:20,
    places:{ hip:{ at:'waist', x:.36, y:.09, angle:-68 } },
    sheath:{ length:1.3, hilt:.4, width:.16, guard:.22 } },

  /* Axes and maces ride in the belt, or in the hand when the pose holds
     one. */
  axe:{ name:'Axe', rest:'belt', twoHanded:'grounded', length:2.3,
    top:-46, bottom:47, half:27, grip:8,
    places:{ belt:{ at:'waist', x:.5, y:.03, angle:12 } } },
  flangedMace:{ name:'Flanged mace', rest:'belt', twoHanded:'grounded', length:1.9,
    top:-46, bottom:46, half:18, grip:10,
    places:{ belt:{ at:'waist', x:.5, y:.03, angle:12 } } },

  /* Shields ride on the forearm of their own side, or slung on the back. */
  shield:{ name:'Round shield', rest:'arm', anchored:'arm', length:1.3,
    top:-33, bottom:33, half:33 },
  hideShield:{ name:'Hide shield', rest:'arm', anchored:'arm', length:1.1,
    top:-34, bottom:34, half:34 },
  kiteShield:{ name:'Kite shield', rest:'arm', anchored:'arm', length:1.9,
    top:-46, bottom:46, half:28,
    places:{ arm:{ at:'forearm', x:.12, y:-.05, angle:4 } } },

  /* Spears and staves are held upright, their foot on the ground. */
  spear:{ name:'Spear', rest:'grounded', twoHanded:'grounded', length:6.2,
    top:-55, bottom:52, half:15, grip:0, narrow:.4 },
  staff:{ name:'Staff', rest:'grounded', twoHanded:'grounded', length:5.8,
    top:-52, bottom:51, half:9, grip:0, narrow:.5 },

  /* Bows and quivers ride on the back, behind the body; a crossbow and a
     handgun are held across it. */
  bow:{ name:'Bow', rest:'back', length:3.4, narrow:.6,
    top:-44, bottom:44, half:26,
    places:{ back:{ at:'chest', x:.1, y:.35, angle:-24 } } },
  compositeBow:{ name:'Composite bow', rest:'back', length:3.2, narrow:.7,
    top:-46, bottom:46, half:26,
    places:{ back:{ at:'chest', x:.1, y:.35, angle:-24 } } },
  quiver:{ name:'Quiver', rest:'back', length:2.2,
    top:-48, bottom:46, half:14,
    places:{ back:{ at:'shoulder', x:-.3, y:.85, angle:20 } } },
  crossbow:{ name:'Crossbow', rest:'across', twoHanded:'across', length:1.7,
    top:-44, bottom:46, half:36, grip:10 },
  handgun:{ name:'Handgun', rest:'across', twoHanded:'across', length:1.1,
    top:-40, bottom:40, half:20 },

  /* Books, beads, horns and relics are held. */
  book:{ name:'Book', rest:'held', length:.6,
    top:-32, bottom:32, half:26, grip:6, gripX:23, grasp:'pinch',
    places:{ held:{ at:'hand', x:0, y:0, angle:180 } } },
  prayerBeads:{ name:'Prayer beads', rest:'held', length:.8,
    top:-42, bottom:44, half:30, grip:-38 },
  horn:{ name:'Horn', rest:'held', length:.95,
    top:-26, bottom:40, half:48, grip:-10,
    places:{ held:{ at:'hand', x:0, y:0, angle:20 } } },
  relic:{ name:'Relic', rest:'held', length:.72,
    top:-34, bottom:34, half:34 },
  reliquary:{ name:'Reliquary', rest:'held', length:.8,
    top:-38, bottom:40, half:38 },

  /* Work tools: long ones stand at the side, short ones hang in the belt
     or are held. */
  spade:{ name:'Spade', rest:'grounded', twoHanded:'grounded', length:3.8, narrow:.6,
    top:-42, bottom:54, half:14, grip:-10 },
  crook:{ name:'Crook', rest:'grounded', twoHanded:'grounded', length:5.2, narrow:.5,
    top:-54, bottom:52, half:31, grip:0 },
  peel:{ name:'Baker’s peel', rest:'grounded', twoHanded:'grounded', length:4.6, narrow:.6,
    top:-48, bottom:51, half:20, grip:0 },
  hook:{ name:'Hook', rest:'grounded', twoHanded:'grounded', length:4.2, narrow:.5,
    top:-49, bottom:52, half:29, grip:0 },
  sickle:{ name:'Sickle', rest:'belt', length:1.1,
    top:-38, bottom:43, half:28, grip:20,
    places:{ belt:{ at:'waist', x:.5, y:.03, angle:10 } } },
  billhook:{ name:'Billhook', rest:'belt', length:1.7,
    top:-47, bottom:49, half:24, grip:20,
    places:{ belt:{ at:'waist', x:.5, y:.03, angle:12 } } },
  picks:{ name:'Picks', rest:'held', length:1.8,
    top:-40, bottom:45, half:30, grip:0 },
  tally:{ name:'Tally stick', rest:'held', length:.7,
    top:-40, bottom:40, half:30, tilt:35 }
  /* ----- end carried items ----- */
};
