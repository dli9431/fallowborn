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
  /* ----- end selected poses ----- */
};
