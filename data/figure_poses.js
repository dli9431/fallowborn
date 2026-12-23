/* Figure poses: where the standing figure's arms and hands go. A pose
   record gives, for each side of the figure (right and left are the
   wearer's own, so the right arm is on the viewer's left):

     wrist   where the wrist goes, { at, x, y, z }: a body frame point
             (shoulder, neckBase, chest, bust, waist, hip, knee, ankle or
             sole) and an offset in head units, x outward from the
             figure's middle, y downward and z toward the viewer (0 is the
             plane of the shoulders). It may carry female:{ x, y, z }
             offsets used on a woman's frame instead;
     swivel  optional, degrees: which way the elbow points, from out to
             the side (0, the default) toward straight back (90);
     shrug   optional { x, y }: the shoulder raised (negative y) or moved
             out, at most an eighth of a head;
     hand    the hand form: relaxed, fist, open, clasped, onBelt, onHilt
             or holding.

   The arm's upper arm and forearm keep the body's own lengths, so the
   elbow follows from the wrist and the swivel, and a forearm that comes
   toward the viewer draws shorter. A record may add
   anchor:{ side, x, y, angle }, where a held item sits relative to that
   side's wrist, in head units and degrees. The record marked default:true
   is the pose every figure takes unless a pose is selected. An entry with
   select instead of arms is a rule row that chooses a pose record by
   weight (js/portrait_poses.js). docs/designs/characters.md (Figures and
   garments) is the reference. */
window.FBDATA = window.FBDATA || {};

FBDATA.figurePoses = {
  /* ----- Base pose ----- */
  /* The relaxed base pose: the arms hang a little away from the body with
     a slight bend at the elbow, and the hands turn in beside the thighs,
     the wrists above the hip line and so clear of every hem. */
  today:{ default:true,
    arms:{
      right:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' },
      left:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' }
    } },
  /* ----- end base pose ----- */

  /* ----- Selected poses ----- */
  /* Pose records chosen by the rule rows below (js/portrait_poses.js). A
     rule row is a table entry with select naming a pose record and these
     optional conditions: tier and rank { min, max }, roles and notRoles
     (career roles), stages (child, youth, adult, elder), sex (m, f) and
     hand (art kinds; one hand item must be of a listed kind). Every row
     whose conditions hold joins a weighted draw taken from the figure's
     identity; a figure no row matches takes relaxed. A pose record may add
     tools, an item art kind per career role, for the carry table. */
  relaxed:{
    arms:{
      right:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' },
      left:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' }
    } },
  /* The right hand rests on the front of the belt, the elbow out, the
     wrist a little above the belt so the thumb shows going in behind it. */
  handOnBelt:{
    arms:{
      right:{ wrist:{ at:'waist', x:.34, y:-.09, z:.35, female:{ x:.3 } }, hand:'onBelt' },
      left:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' }
    } },
  /* The left hand rests on the hilt of a weapon sheathed at the left hip,
     the elbow out and a little back. The wrist sits a grip's reach from
     the hilt, on the side of the wrist given here. */
  handOnHilt:{
    arms:{
      right:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' },
      left:{ wrist:{ at:'waist', x:.95, y:-.04, z:.2, female:{ x:.9 } }, swivel:40, hand:'onHilt' }
    } },
  /* Both hands clasped in front below the belt, the elbows back at the
     sides and the forearms coming forward to meet. */
  clasped:{
    arms:{
      right:{ wrist:{ at:'hip', x:.18, y:-.05, z:.6, female:{ x:.16 } }, swivel:60, hand:'clasped' },
      left:{ wrist:{ at:'hip', x:.18, y:-.05, z:.6, female:{ x:.16 } }, swivel:60, hand:'clasped' }
    } },
  /* A book held upright against the chest in the left hand, closed on its
     outer edge, the elbow down at the side and the forearm coming forward;
     the right arm hangs at the side. */
  holdingBook:{
    arms:{
      right:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' },
      left:{ wrist:{ at:'waist', x:.4, y:-.22, z:.55, female:{ x:.36 } }, swivel:80, hand:'holding' }
    },
    anchor:{ side:'left', x:-.14, y:-.16, angle:0 } },
  /* A work tool held upright at the right side, the elbow back at the side
     and the forearm forward, so the wrist is seen end on behind the fist
     and the sleeve's opening faces the viewer; tools names the usual tool
     of each career role. The figure draws only the item equipped, so the
     rule row below asks for a tool in hand. */
  holdingTool:{
    arms:{
      right:{ wrist:{ at:'waist', x:.8, y:.14, z:.5, female:{ x:.74 } }, swivel:90, hand:'holding' },
      left:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' }
    },
    anchor:{ side:'right', x:0, y:.04, angle:0 },
    tools:{ labor:'spade', craft:'billhook', trading:'tally' } },
  /* A weapon held upright in the right hand, grounded beside the foot:
     the elbow stays down at the side and the forearm comes forward, the
     fist on the shaft just above the wrist so the sleeve's end reaches the
     bottom of the hand, the shaft straight up. uprightGrip: its anchored
     arm is the one any pose gives a hand that would grip an item hanging
     at its side, so an item held upright always has the forearm forward. */
  holdingWeapon:{
    arms:{
      right:{ wrist:{ at:'waist', x:.8, y:-.45, z:1, female:{ x:.75 } }, swivel:90, hand:'holding' },
      left:{ wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } }, hand:'relaxed' }
    },
    anchor:{ side:'right', x:.02, y:-.14, angle:0 }, uprightGrip:true },

  /* Rule rows. Anyone may stand relaxed; the other rows lean a figure
     toward the pose its station, work, age and carried items suggest. A
     row whose pose closes a hand on an item names the item kinds in hand,
     so an empty hand never grips the air. */
  ruleRelaxed:{ select:'relaxed', weight:4 },
  ruleBeltFree:{ select:'handOnBelt', weight:3, tier:{ min:1 }, stages:['adult', 'elder'] },
  ruleBeltLord:{ select:'handOnBelt', weight:5, tier:{ min:3 }, stages:['youth', 'adult', 'elder'] },
  ruleHiltArmed:{ select:'handOnHilt', weight:5, tier:{ min:1 }, stages:['youth', 'adult', 'elder'],
    hand:['sword', 'seax', 'dagger'] },
  ruleHiltLord:{ select:'handOnHilt', weight:4, tier:{ min:3 }, stages:['youth', 'adult', 'elder'],
    hand:['sword', 'seax', 'dagger'] },
  ruleClasped:{ select:'clasped', weight:8, roles:['clergy', 'cloister'], stages:['youth', 'adult', 'elder'] },
  ruleBook:{ select:'holdingBook', weight:10, roles:['clergy', 'cloister', 'learned'],
    stages:['youth', 'adult', 'elder'], hand:['book'] },
  ruleTool:{ select:'holdingTool', weight:6, roles:['labor', 'craft', 'trading'], tier:{ max:2 },
    stages:['youth', 'adult', 'elder'],
    hand:['spade', 'crook', 'peel', 'hook', 'sickle', 'billhook', 'tally'] },
  ruleWeapon:{ select:'holdingWeapon', weight:8, roles:['arms'], stages:['youth', 'adult', 'elder'],
    hand:['sword', 'seax', 'dagger', 'axe', 'mace', 'spear', 'bow', 'crossbow', 'handgun'] },
  /* ----- end selected poses ----- */
};
