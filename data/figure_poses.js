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
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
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
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' }
    } },
  /* The left hand rests on the hilt of a weapon sheathed at the left hip,
     the elbow cocked out and up. The wrist sits a grip's reach from the
     hilt, on the side of the wrist given here. */
  handOnHilt:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:1.25, y:-.22, female:{ x:1.18 } },
        wrist:{ at:'waist', x:.95, y:-.04, female:{ x:.9 } },
        hand:'onHilt' }
    } },
  /* Both hands clasped below the belt, the elbows bent at the waist and
     the forearms falling in to meet. */
  clasped:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.74, y:.04, female:{ x:.68 } },
        wrist:{ at:'hip', x:.18, y:-.05, female:{ x:.16 } },
        hand:'clasped' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.74, y:.04, female:{ x:.68 } },
        wrist:{ at:'hip', x:.18, y:-.05, female:{ x:.16 } },
        hand:'clasped' }
    } },
  /* A book held upright against the chest in the left hand, closed on its
     lower edge; the right arm hangs at the side. */
  holdingBook:{
    arms:{
      right:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' },
      left:{
        shoulder:{ at:'shoulder', x:0, y:0 },
        elbow:{ at:'waist', x:.74, y:.02, female:{ x:.68 } },
        wrist:{ at:'waist', x:.4, y:-.22, female:{ x:.36 } },
        hand:'holding' }
    },
    anchor:{ side:'left', x:-.14, y:-.16, angle:0 } },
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
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' }
    },
    anchor:{ side:'right', x:.08, y:.2, angle:0 },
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
        elbow:{ at:'waist', x:.8, y:-.03, female:{ x:.74 } },
        wrist:{ at:'hip', x:.79, y:-.06, female:{ x:.76 } },
        hand:'relaxed' }
    },
    anchor:{ side:'right', x:.05, y:.2, angle:0 } },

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
