/* Fallowborn: the standing figure's anatomy. Loaded after js/portrait.js;
   figure-only, so the bust never needs it. The body and legs block draws
   the legs, feet and gown outline and computes the body frame, the named
   points poses and garment painters place things against. The arms and
   hands block draws the sleeves and hands and places the arm joints from
   the figure's pose (data/figure_poses.js). Every function is a pure
   drawing of the scaffold body js/portrait.js measures; no randomness and
   no state. docs/designs/characters.md (Figures and garments) is the
   reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var E = FB.portraitFigureBridge;
  if (!E) return;
  var shadeV2 = E.shadeV2, mixV2 = E.mixV2, ink = E.ink, garmentShape = E.garmentShape;

  /* ===== Figures and garments: body and legs =====
     The body frame: named points of the standing figure in design pixels,
     computed from today's proportions. Central points (neckBase, chest,
     bust on a woman's frame, waist, hip) carry x, y and a half width; the
     right and left sides (the wearer's own, so right is the viewer's left,
     side -1) carry the shoulder joint with its slope, and the knee, ankle
     and sole. A shoulder's slope is how far the joint drops below the neck
     base per pixel outward. */
  function frameSide(b, side) {
    var hh=b.headH;
    var shoulder={x:b.cx+side*hh*(b.fem?.600:.655),y:b.shoulderY-hh*.02};
    var neckX=b.cx+side*b.shoulderHalf*.34,neckY=b.shoulderY-4;
    shoulder.slope=(shoulder.y-neckY)/Math.max(1,Math.abs(shoulder.x-neckX));
    return {
      shoulder:shoulder,
      knee:{x:b.cx+side*b.stance,y:b.kneeY,half:b.legKnee},
      ankle:{x:b.cx+side*b.stance*.92,y:b.ankleY,half:b.legAnkle},
      sole:{x:b.cx+side*b.stance*.95,y:b.soleY,half:b.shoeW}
    };
  }
  function bodyFrame(b) {
    return {
      cx:b.cx,headH:b.headH,
      neckBase:{x:b.cx,y:b.shoulderY-4,half:b.shoulderHalf*.34},
      chest:{x:b.cx,y:b.chestY,half:b.chestHalf},
      bust:b.fem?{x:b.cx,y:b.chestY,half:b.chestHalf}:null,
      waist:{x:b.cx,y:b.waistY,half:b.waistHalf},
      hip:{x:b.cx,y:b.hipY,half:b.hipHalf},
      right:frameSide(b,-1),
      left:frameSide(b,1)
    };
  }
  function legPath(ctx, b, side) {
    var xh=b.cx+side*b.stance,xa=b.cx+side*b.stance*.92;
    var tk=b.hipY+(b.kneeY-b.hipY)*.5;
    var ta=b.kneeY+(b.ankleY-b.kneeY)*.5;
    ctx.beginPath();
    ctx.moveTo(xh-b.legTop,b.hipY-4);
    ctx.bezierCurveTo(xh-b.legTop*.98,tk,xh-b.legKnee*1.04,b.kneeY-6,
      xh-b.legKnee,b.kneeY);
    ctx.bezierCurveTo(xh-b.legKnee*.92,ta,xa-b.legAnkle*1.1,
      b.ankleY-12,xa-b.legAnkle,b.ankleY);
    ctx.lineTo(xa+b.legAnkle,b.ankleY);
    ctx.bezierCurveTo(xa+b.legAnkle*1.1,b.ankleY-12,
      xh+b.legKnee*.92,ta,xh+b.legKnee,b.kneeY);
    ctx.bezierCurveTo(xh+b.legKnee*1.04,b.kneeY-6,xh+b.legTop*.98,tk,
      xh+b.legTop,b.hipY-4);
    ctx.closePath();
  }
  /* hose were two legs seamed up the back, bound with windings below a
     working hem */
  function legDetail(ctx, b, spec, hose, side, q) {
    var hh=b.headH;
    var xh=b.cx+side*b.stance,xa=b.cx+side*b.stance*.92;
    var mid=(b.hipY+b.kneeY)*.5;
    var g,gy,gx,gw,t;
    ctx.save();
    legPath(ctx,b,side);
    ctx.clip();
    ink(ctx,1.1,shadeV2(hose,-.28),.5,q);
    ctx.beginPath();
    ctx.moveTo(xh+side*b.legTop*.34,b.hipY);
    ctx.bezierCurveTo(xh+side*b.legKnee*.40,mid,
      xh+side*b.legKnee*.34,b.kneeY,
      xa+side*b.legAnkle*.30,b.ankleY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(xh-b.legKnee*.82,b.kneeY-hh*.025);
    ctx.quadraticCurveTo(xh,b.kneeY+hh*.035,xh+b.legKnee*.82,
      b.kneeY-hh*.025);
    ctx.stroke();
    if(!FB.station.isLanded(spec, null)||FB.professionHasRole(spec.profession,'arms')){
      ink(ctx,hh*.038,shadeV2(hose,-.36),.85,q);
      for(g=0;g<3;g++){
        t=.18+g*.26;
        gy=b.kneeY+(b.ankleY-b.kneeY)*t;
        gx=mixV2(xh,xa,t);
        gw=mixV2(b.legKnee,b.legAnkle,t)*1.5;
        ctx.beginPath();
        ctx.moveTo(gx-gw,gy-hh*.022);
        ctx.lineTo(gx+gw,gy+hh*.022);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  /* nearly front on, a foot shows its breadth and splays outward */
  function shoePath(ctx, b, side) {
    var x=b.cx+side*b.stance*.95;
    var top=b.soleY-b.shoeH;
    var inner=x-side*b.shoeW*.78;
    var outer=x+side*b.shoeW*1.16;
    ctx.beginPath();
    ctx.moveTo(inner,top+b.shoeH*.18);
    ctx.quadraticCurveTo(x,top-b.shoeH*.12,x+side*b.shoeW*.58,top+b.shoeH*.1);
    ctx.bezierCurveTo(outer,top+b.shoeH*.42,outer,b.soleY-b.shoeH*.12,
      outer-side*b.shoeW*.1,b.soleY);
    ctx.lineTo(inner-side*b.shoeW*.06,b.soleY);
    ctx.quadraticCurveTo(inner-side*b.shoeW*.16,b.soleY-b.shoeH*.45,
      inner,top+b.shoeH*.18);
    ctx.closePath();
  }
  function gownPath(ctx, b) {
    var hemHalf=b.hipHalf*(b.floorLength?1.62:1.18);
    ctx.beginPath();
    ctx.moveTo(b.cx-b.shoulderHalf*.34,b.shoulderY-4);
    ctx.bezierCurveTo(b.cx-b.shoulderHalf*.86,b.shoulderY+2,
      b.cx-b.chestHalf,b.chestY-8,b.cx-b.chestHalf,b.chestY);
    ctx.bezierCurveTo(b.cx-b.chestHalf,b.waistY-10,
      b.cx-b.waistHalf,b.waistY-6,b.cx-b.waistHalf,b.waistY);
    ctx.bezierCurveTo(b.cx-b.waistHalf,b.hipY-12,
      b.cx-b.hipHalf,b.hipY-8,b.cx-b.hipHalf,b.hipY);
    ctx.bezierCurveTo(b.cx-b.hipHalf*1.02,b.hipY+(b.hemY-b.hipY)*.55,
      b.cx-hemHalf*.96,b.hemY-10,b.cx-hemHalf,b.hemY);
    ctx.quadraticCurveTo(b.cx,b.hemY+b.headH*(b.floorLength?.07:.05),
      b.cx+hemHalf,b.hemY);
    ctx.bezierCurveTo(b.cx+hemHalf*.96,b.hemY-10,
      b.cx+b.hipHalf*1.02,b.hipY+(b.hemY-b.hipY)*.55,b.cx+b.hipHalf,b.hipY);
    ctx.bezierCurveTo(b.cx+b.hipHalf,b.hipY-8,
      b.cx+b.waistHalf,b.hipY-12,b.cx+b.waistHalf,b.waistY);
    ctx.bezierCurveTo(b.cx+b.waistHalf,b.waistY-6,
      b.cx+b.chestHalf,b.waistY-10,b.cx+b.chestHalf,b.chestY);
    ctx.bezierCurveTo(b.cx+b.chestHalf,b.chestY-8,
      b.cx+b.shoulderHalf*.86,b.shoulderY+2,
      b.cx+b.shoulderHalf*.34,b.shoulderY-4);
    ctx.closePath();
  }
  function hemLine(ctx, b, rise) {
    var hemHalf=b.hipHalf*(b.floorLength?1.62:1.18);
    var sag=b.headH*(b.floorLength?.07:.05);
    ctx.beginPath();
    ctx.moveTo(b.cx-hemHalf*.97,b.hemY-rise);
    ctx.quadraticCurveTo(b.cx,b.hemY+sag-rise,b.cx+hemHalf*.97,b.hemY-rise);
  }
  /* ===== end body and legs ===== */

  /* ===== Figures and garments: arms and hands =====
     A pose target is a body frame point plus an offset in head units, x
     outward from the figure's middle and y downward; a woman's frame uses
     the target's female offsets where it gives them. The figure's pose is
     the record the figure painter set on the body, else the default record
     of data/figure_poses.js. */
  function defaultPose() {
    var poses = FBDATA.figurePoses || {}, ids = Object.keys(poses), i;
    for (i = 0; i < ids.length; i++) {
      if (poses[ids[i]] && poses[ids[i]].default === true) return poses[ids[i]];
    }
    return null;
  }
  function poseArm(b, side) {
    var pose=b.pose||defaultPose();
    return side<0?pose.arms.right:pose.arms.left;
  }
  function poseTarget(b, side, target) {
    var frame=b.frame||bodyFrame(b),hh=b.headH;
    var own=side<0?frame.right:frame.left;
    var base=own[target.at]||frame[target.at]||frame.chest;
    var shift=b.fem&&target.female?target.female:target;
    var x=shift.x!==undefined?shift.x:target.x,y=shift.y!==undefined?shift.y:target.y;
    return {x:base.x+side*hh*x,y:base.y+hh*y};
  }
  /* The arm's three joints from the pose. The default pose leaves the
     shoulder angled out and hangs the hand just clear of the hem. */
  function armPoints(b, side) {
    var arm=poseArm(b,side);
    var s=poseTarget(b,side,arm.shoulder),e=poseTarget(b,side,arm.elbow);
    var w=poseTarget(b,side,arm.wrist);
    return {
      shoulderX:s.x,
      elbowX:e.x,
      wristX:w.x,
      shoulderY:s.y,
      elbowY:e.y,
      wristY:w.y
    };
  }
  function sleevePath(ctx, b, side) {
    var a=armPoints(b,side);
    var eR=b.armR*.84;
    ctx.beginPath();
    ctx.moveTo(a.shoulderX-side*b.armR,a.shoulderY);
    ctx.bezierCurveTo(a.shoulderX-side*b.armR*1.05,b.chestY-4,
      a.elbowX-side*eR*1.15,b.chestY+8,a.elbowX-side*eR,a.elbowY);
    ctx.bezierCurveTo(a.elbowX-side*eR*.95,a.elbowY+b.headH*.14,
      a.wristX-side*b.wristR,a.wristY-b.headH*.12,
      a.wristX-side*b.wristR,a.wristY);
    ctx.lineTo(a.wristX+side*b.wristR,a.wristY);
    ctx.bezierCurveTo(a.wristX+side*b.wristR*1.15,
      a.wristY-b.headH*.14,a.elbowX+side*eR*1.08,
      a.elbowY+b.headH*.04,a.elbowX+side*eR*1.05,a.elbowY-b.headH*.04);
    ctx.bezierCurveTo(a.elbowX+side*eR*1.08,b.chestY,
      b.cx+side*b.shoulderHalf*.99,b.shoulderY+b.headH*.09,
      b.cx+side*b.shoulderHalf*.95,a.shoulderY+b.headH*.05);
    ctx.quadraticCurveTo(b.cx+side*b.shoulderHalf*.70,
      a.shoulderY-b.headH*.045,a.shoulderX-side*b.armR,a.shoulderY);
    ctx.closePath();
  }
  function sleeveDetail(ctx, b, side, cl, q) {
    var a=armPoints(b,side),hh=b.headH;
    var court=!!garmentShape(b.kind).cuffs;
    if(b.kind==='plate'){
      ink(ctx,1.2,shadeV2(cl.deep,-.12),.8,q);
      ctx.beginPath();ctx.moveTo(a.shoulderX,a.shoulderY);
      ctx.lineTo(a.elbowX,a.elbowY);ctx.lineTo(a.wristX,a.wristY);ctx.stroke();
      ctx.beginPath();ctx.ellipse(a.elbowX,a.elbowY,b.armR*.86,hh*.06,0,0,Math.PI*2);ctx.stroke();
    }
    if(garmentShape(b.kind).quilted){
      var eR=b.armR*.84,g;
      ink(ctx,1.05,shadeV2(cl.deep,-.12),.5,q);
      for(g=-1;g<=1;g+=2){
        ctx.beginPath();
        ctx.moveTo(a.shoulderX+side*g*b.armR*.42,a.shoulderY+hh*.09);
        ctx.bezierCurveTo(a.elbowX+side*g*eR*.46,b.chestY+hh*.06,
          a.elbowX+side*g*eR*.44,a.elbowY,
          a.wristX+side*g*b.wristR*.46,a.wristY-hh*.1);
        ctx.stroke();
      }
    }
    ink(ctx,court?2.1:1.15,court?cl.trim:shadeV2(cl.deep,-.14),
      court?.8:.55,q);
    ctx.beginPath();
    ctx.moveTo(a.wristX-side*b.wristR*1.04,a.wristY-hh*.085);
    ctx.quadraticCurveTo(a.wristX,a.wristY-hh*.045,
      a.wristX+side*b.wristR*1.04,a.wristY-hh*.085);
    ctx.stroke();
  }
  /* The hand is read from its web: the deep notch between thumb and
     forefinger that nothing else on a hand has. Fingers end at
     different heights and the thumb hangs a quarter past the notch. */
  var HAND = {
    tips:[
      {cx:.86,cy:1.01,vx:.56,vy:.80},
      {cx:.34,cy:1.135,vx:.12,vy:.89},
      {cx:-.10,cy:1.18,vx:-.32,vy:.91},
      {cx:-.59,cy:1.085,vx:-.66,vy:.76}
    ],
    seams:[[.56,.60,.56,.79],[.12,.65,.12,.88],[-.32,.63,-.32,.90]]
  };
  function handPath(ctx, b, side, hx, hy) {
    var w=b.handW,L=b.handLen,i;
    function X(v) { return hx+side*w*v; }
    function Y(t) { return hy+L*t; }
    ctx.beginPath();
    ctx.moveTo(X(.52),Y(0));
    ctx.bezierCurveTo(X(.80),Y(.14),X(.94),Y(.30),X(.95),Y(.52));
    ctx.bezierCurveTo(X(.95),Y(.62),X(.93),Y(.66),X(.92),Y(.70));
    for(i=0;i<HAND.tips.length;i++){
      var tip=HAND.tips[i];
      ctx.quadraticCurveTo(X(tip.cx),Y(tip.cy),X(tip.vx),Y(tip.vy));
    }
    ctx.bezierCurveTo(X(-.70),Y(.66),X(-.62),Y(.52),X(-.52),Y(.42));
    ctx.bezierCurveTo(X(-.78),Y(.48),X(-1.02),Y(.58),X(-1.16),Y(.68));
    ctx.bezierCurveTo(X(-1.30),Y(.68),X(-1.34),Y(.56),X(-1.26),Y(.46));
    ctx.bezierCurveTo(X(-1.16),Y(.30),X(-.88),Y(.12),X(-.52),Y(0));
    ctx.closePath();
  }
  function handDetail(ctx, b, side, hx, hy, spec, q) {
    var w=b.handW,L=b.handLen,i;
    var inkC=shadeV2(spec.skin.base,-.34);
    function X(v) { return hx+side*w*v; }
    function Y(t) { return hy+L*t; }
    ink(ctx,1.05,inkC,.7,q);
    ctx.beginPath();
    ctx.moveTo(X(.88),Y(.54));
    ctx.quadraticCurveTo(X(.05),Y(.68),X(-.58),Y(.56));
    ctx.stroke();
    for(i=0;i<HAND.seams.length;i++){
      var s=HAND.seams[i];
      ctx.beginPath();
      ctx.moveTo(X(s[0]),Y(s[1]));
      ctx.lineTo(X(s[2]),Y(s[3]));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(X(-.56),Y(.40));
    ctx.quadraticCurveTo(X(-.70),Y(.26),X(-.72),Y(.08));
    ctx.stroke();
    ink(ctx,.85,inkC,.42,q);
    ctx.beginPath();
    ctx.moveTo(X(.82),Y(.71));
    ctx.quadraticCurveTo(X(.05),Y(.83),X(-.60),Y(.75));
    ctx.moveTo(X(-1.24),Y(.52));
    ctx.lineTo(X(-.98),Y(.56));
    ctx.stroke();
  }
  /* ===== end arms and hands ===== */

  /* ===== Figures and garments: children and infants ===== */
  /* ===== end children and infants ===== */

  FB.portraitAnatomy = {
    bodyFrame:bodyFrame,
    defaultPose:defaultPose,
    poseTarget:poseTarget,
    legPath:legPath,
    legDetail:legDetail,
    shoePath:shoePath,
    gownPath:gownPath,
    hemLine:hemLine,
    armPoints:armPoints,
    sleevePath:sleevePath,
    sleeveDetail:sleeveDetail,
    handPath:handPath,
    handDetail:handDetail
  };
})();
