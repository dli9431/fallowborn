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
   selected. docs/designs/characters.md (Figures and garments) is the
   reference. */
window.FBDATA = window.FBDATA || {};

FBDATA.figurePoses = {
  /* ----- Base pose ----- */
  /* Arms at rest: the shoulder angled out, the elbow just below the waist
     and the open hand hanging clear of the hem. */
  today:{ default:true,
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
  /* ----- end base pose ----- */

  /* ----- Selected poses ----- */
  /* ----- end selected poses ----- */
};
