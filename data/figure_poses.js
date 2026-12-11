/* Figure poses: where the standing figure's arms and hands go. A pose
   record gives, for each side of the figure (right and left are the
   wearer's own, so the right arm is on the viewer's left):

     shoulder, elbow, wrist  targets { at, x, y }: a body frame point
                             (shoulder, neckBase, chest, bust, waist, hip,
                             knee, ankle or sole) and an offset in head
                             units, x outward from the figure's middle and
                             y downward. A target may carry female:{ x, y }
                             offsets used on a woman's frame instead;
     hand                    the hand form: relaxed, fist, open, clasped,
                             onBelt, onHilt or holding.

   A record may add anchor:{ side, x, y, angle }, where a held item sits
   relative to that side's wrist, in head units and degrees. The record
   marked default:true is the pose every figure takes unless a pose is
   selected. An entry with select instead of arms is a rule row that
   chooses a pose record by weight (js/portrait_poses.js).
   docs/designs/characters.md (Figures and garments) is the reference. */
window.FBDATA = window.FBDATA || {};

FBDATA.figurePoses = {
  /* ----- Base pose ----- */
  /* The relaxed base pose: each shoulder on its joint, the arms a little
     away from the body with a slight bend at the elbow, and the hands
     turned in beside the thighs, the wrists above the hip line and so
     clear of every hem. */
  today:{ default:true,
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' }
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
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.705, y:.04, female:{ x:.645 } },
        wrist:{ at:'hip', x:.75, y:.1, female:{ x:.69 } },
        hand:'relaxed' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.705, y:.04, female:{ x:.645 } },
        wrist:{ at:'hip', x:.75, y:.1, female:{ x:.69 } },
        hand:'relaxed' }
    } },
  /* The right hand rests on the belt, the elbow out. */
  handOnBelt:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.86, y:.0, female:{ x:.8 } },
        wrist:{ at:'waist', x:.34, y:.04, female:{ x:.3 } },
        hand:'onBelt' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.705, y:.04, female:{ x:.645 } },
        wrist:{ at:'hip', x:.75, y:.1, female:{ x:.69 } },
        hand:'relaxed' }
    } },
  /* The left hand rests on the hilt of a sheathed weapon at the hip. */
  handOnHilt:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.705, y:.04, female:{ x:.645 } },
        wrist:{ at:'hip', x:.75, y:.1, female:{ x:.69 } },
        hand:'relaxed' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.84, y:.02, female:{ x:.78 } },
        wrist:{ at:'hip', x:.5, y:-.02, female:{ x:.46 } },
        hand:'onHilt' }
    } },
  /* Both hands clasped before the waist. */
  clasped:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.68, y:.0, female:{ x:.62 } },
        wrist:{ at:'waist', x:.08, y:.12, female:{ x:.07 } },
        hand:'clasped' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.68, y:.0, female:{ x:.62 } },
        wrist:{ at:'waist', x:.08, y:.12, female:{ x:.07 } },
        hand:'clasped' }
    } },
  /* A book held at the chest in the left hand, the right hand under it. */
  holdingBook:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.66, y:-.1, female:{ x:.6 } },
        wrist:{ at:'waist', x:.3, y:-.45, female:{ x:.27 } },
        hand:'open' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.68, y:-.12, female:{ x:.62 } },
        wrist:{ at:'waist', x:.24, y:-.45, female:{ x:.21 } },
        hand:'holding' }
    },
    anchor:{ side:'left', x:-.1, y:-.25, angle:0 } },
  /* A work tool held upright at the right side; tools names the item art
     kind drawn for each career role. */
  holdingTool:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.72, y:.04, female:{ x:.66 } },
        wrist:{ at:'hip', x:.78, y:.02, female:{ x:.72 } },
        hand:'holding' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.705, y:.04, female:{ x:.645 } },
        wrist:{ at:'hip', x:.75, y:.1, female:{ x:.69 } },
        hand:'relaxed' }
    },
    anchor:{ side:'right', x:.08, y:-.7, angle:0 },
    tools:{ labor:'spade', craft:'billhook', trading:'tally' } },
  /* A weapon held upright in the right hand. */
  holdingWeapon:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.8, y:-.02, female:{ x:.74 } },
        wrist:{ at:'waist', x:.86, y:-.32, female:{ x:.8 } },
        hand:'holding' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.705, y:.04, female:{ x:.645 } },
        wrist:{ at:'hip', x:.75, y:.1, female:{ x:.69 } },
        hand:'relaxed' }
    },
    anchor:{ side:'right', x:.05, y:-1.1, angle:0 } },

  /* Rule rows. Anyone may stand relaxed; the other rows lean a figure
     toward the pose its station, work, age and carried items suggest. */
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
    stages:['youth', 'adult', 'elder'] },
  ruleWeapon:{ select:'holdingWeapon', weight:8, roles:['arms'], stages:['youth', 'adult', 'elder'],
    hand:['sword', 'seax', 'dagger', 'axe', 'mace', 'spear', 'bow', 'crossbow', 'handgun'] },
  /* ----- end selected poses ----- */
};
