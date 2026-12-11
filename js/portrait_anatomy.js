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
     from the scaffold body js/portrait.js measures (fullBodyFrame). Central
     points (neckBase, chest, bust on a woman's frame, waist, hip) carry x,
     y and a half width; the right and left sides (the wearer's own, so
     right is the viewer's left, side -1) carry the shoulder joint with its
     slope, and the knee, ankle and sole. The neck base is where the garment
     meets the sides of the neck; a shoulder's slope is how far the joint
     drops below the neck base per pixel outward. */
  function frameSide(b, side) {
    var shoulder={x:b.cx+side*b.shoulderJointX,y:b.shoulderJointY};
    shoulder.slope=(b.shoulderJointY-b.neckY)/
      Math.max(1,b.shoulderJointX-b.neckHalf);
    var ankleX=b.cx+side*b.ankleX;
    return {
      shoulder:shoulder,
      knee:{x:b.cx+side*b.kneeX,y:b.kneeY,half:b.legKnee},
      ankle:{x:ankleX,y:b.ankleY,half:b.legAnkle},
      sole:{x:ankleX+side*b.shoeLen*.35,y:b.soleY,half:b.shoeW}
    };
  }
  function bodyFrame(b) {
    return {
      cx:b.cx,headH:b.headH,
      neckBase:{x:b.cx,y:b.neckY,half:b.neckHalf},
      chest:{x:b.cx,y:b.chestY,half:b.chestHalf},
      bust:b.fem?{x:b.cx,y:b.bustY,half:b.bustHalf}:null,
      waist:{x:b.cx,y:b.waistY,half:b.waistHalf},
      hip:{x:b.cx,y:b.hipY,half:b.hipHalf},
      right:frameSide(b,-1),
      left:frameSide(b,1)
    };
  }
  /* A hem at the hip or below flares from the hip, widest at the floor; a
     hem above the hip (a doublet's) ends between the waist and the hip. */
  function hemReachesHip(b) {
    return b.hemY>b.hipY+b.headH*.04;
  }
  function hemHalf(b) {
    if(b.floorLength)return b.hipHalf*1.62;
    if(hemReachesHip(b))return b.hipHalf*1.18;
    var t=(b.hemY-b.waistY)/Math.max(1,b.hipY-b.waistY);
    return mixV2(b.waistHalf,b.hipHalf,Math.max(0,Math.min(1,t)))*1.06;
  }
  /* One side of the torso, from the neck down to the hem corner, as cubic
     segments [c1x, c1y, c2x, c2y, x, y], x measured outward from the
     middle. The shoulder runs off the neck down the trapezius slope to the
     joint and rounds over it into the arm with no corner; a woman's side
     swells at the bust, draws in to a defined waist and rounds out over
     wider hips. */
  function torsoSide(b) {
    var hh=b.headH,n=b.neckHalf,ny=b.neckY;
    var jx=b.shoulderJointX,jy=b.shoulderJointY,drop=jy-ny;
    var sh=Math.max(b.shoulderHalf,jx+hh*.05),ch=b.chestHalf;
    var wh=b.waistHalf,hp=b.hipHalf,wy=b.waistY,arm=jy+hh*.16;
    var seg=[
      [n+(jx-n)*.2,ny+drop*.6,n+(jx-n)*.6,jy-drop*.04,jx,jy],
      [jx+(sh-jx)*.6,jy+hh*.005,sh,jy+hh*.05,sh,arm]
    ];
    if(b.fem){
      var by=b.bustY,bh=b.bustHalf,pit=b.chestY-hh*.04;
      seg.push([sh,arm+hh*.08,ch,pit-hh*.12,ch,pit]);
      seg.push([ch+(bh-ch)*.6,pit+(by-pit)*.25,bh,by-(by-pit)*.5,bh,by]);
      seg.push([bh*.99,by+(wy-by)*.3,wh*1.02,wy-(wy-by)*.35,wh,wy]);
    }else{
      seg.push([sh,arm+hh*.1,ch,b.chestY-hh*.14,ch,b.chestY]);
      seg.push([ch,b.chestY+(wy-b.chestY)*.45,wh*1.01,wy-(wy-b.chestY)*.25,wh,wy]);
    }
    var hem=hemHalf(b);
    if(hemReachesHip(b)){
      var rise=b.hipY-wy,fall=b.hemY-b.hipY;
      seg.push([wh,wy+rise*.35,hp,b.hipY-rise*(b.fem?.45:.35),hp,b.hipY]);
      seg.push([hp*1.02,b.hipY+fall*.5,hem*.96,b.hemY-fall*.12,hem,b.hemY]);
    }else{
      var below=b.hemY-wy;
      seg.push([wh,wy+below*.4,hem*.99,b.hemY-below*.3,hem,b.hemY]);
    }
    return seg;
  }
  /* A leg tapers from a full thigh through the knee and the swell of the
     calf to a narrow ankle. The thighs meet at the crotch and overlap above
     it, so no gap shows between them under a short garment. */
  function legPath(ctx, b, side) {
    var hh=b.headH,s=side,cx=b.cx;
    var kx=cx+s*b.kneeX,ax=cx+s*b.ankleX;
    var kY=b.kneeY,aY=b.ankleY,hY=b.hipY,cY=b.crotchY;
    var thigh=kY-cY,shin=aY-kY;
    var lk=b.legKnee,lc=b.legCalf,la=b.legAnkle;
    var top=Math.min(hY,b.hemY)-hh*.06;
    var inX=cx-s*hh*.025,hipX=cx+s*b.hipHalf*.97;
    var waistX=cx+s*Math.min(b.hipHalf,b.waistHalf*1.06)*.96;
    ctx.beginPath();
    ctx.moveTo(inX,top);
    ctx.lineTo(waistX,top);
    ctx.quadraticCurveTo(hipX,top+(hY-top)*.55,hipX,hY);
    /* the outer thigh eases in to the knee */
    ctx.bezierCurveTo(hipX+s*hh*.01,hY+thigh*.35,kx+s*lk*1.22,kY-thigh*.38,
      kx+s*lk*1.02,kY-hh*.07);
    ctx.quadraticCurveTo(kx+s*lk*1.06,kY+hh*.02,kx+s*lk*.98,kY+hh*.1);
    /* the outer calf swells high, then tapers to the ankle bone */
    ctx.bezierCurveTo(kx+s*lc*1.3,kY+shin*.3,ax+s*la*1.25,aY-shin*.3,
      ax+s*la,aY-hh*.05);
    ctx.quadraticCurveTo(ax+s*la*1.16,aY+hh*.01,ax+s*la*1.02,aY+hh*.08);
    ctx.lineTo(ax-s*la*1.02,aY+hh*.08);
    /* the inner ankle bone sits higher and the inner calf swells lower */
    ctx.quadraticCurveTo(ax-s*la*1.2,aY-hh*.02,ax-s*la*1.02,aY-hh*.09);
    ctx.bezierCurveTo(ax-s*la*1.3,aY-shin*.35,kx-s*lc*1.35,kY+shin*.45,
      kx-s*lk*.95,kY+hh*.12);
    ctx.quadraticCurveTo(kx-s*lk*1.1,kY,kx-s*lk*.96,kY-hh*.1);
    /* the inner thigh keeps close to its fellow up to the crotch */
    ctx.bezierCurveTo(kx-s*lk,kY-thigh*.4,inX+s*hh*.01,cY+thigh*.25,inX,cY);
    ctx.closePath();
  }
  /* Hose were two legs seamed up the back. A working man bound his shins
     with long strips wound spirally from the ankle up to the knee: each
     turn crosses the shin on a slant and bows down over its round front,
     with the next turn's edge showing beneath it. */
  function legDetail(ctx, b, spec, hose, side, q) {
    var hh=b.headH,s=side,cx=b.cx;
    var kx=cx+s*b.kneeX,ax=cx+s*b.ankleX,kY=b.kneeY,aY=b.ankleY;
    var lk=b.legKnee,shin=aY-kY;
    var g,t,y,x,w,lift;
    ctx.save();
    legPath(ctx,b,side);
    ctx.clip();
    ink(ctx,1.1,shadeV2(hose,-.28),.5,q);
    ctx.beginPath();
    ctx.moveTo(cx+s*b.hipHalf*.62,b.hipY);
    ctx.bezierCurveTo(cx+s*b.hipHalf*.6,(b.hipY+kY)*.5,kx+s*lk*.5,kY-hh*.14,
      kx+s*lk*.45,kY);
    ctx.bezierCurveTo(kx+s*b.legCalf*.62,kY+shin*.3,ax+s*b.legAnkle*.5,
      aY-shin*.3,ax+s*b.legAnkle*.4,aY);
    ctx.stroke();
    /* the kneecap */
    ink(ctx,1,shadeV2(hose,-.26),.55,q);
    ctx.beginPath();
    ctx.ellipse(kx,kY-hh*.015,lk*.42,hh*.065,0,Math.PI*.12,Math.PI*.88);
    ctx.stroke();
    ink(ctx,.9,shadeV2(hose,-.2),.35,q);
    ctx.beginPath();
    ctx.ellipse(kx,kY-hh*.015,lk*.42,hh*.065,0,Math.PI*1.2,Math.PI*1.8);
    ctx.stroke();
    if(!FB.station.isLanded(spec, null)||FB.professionHasRole(spec.profession,'arms')){
      var top=kY+hh*.1,bottom=aY-hh*.03,turns=7;
      var wrap=shadeV2(hose,.1),edge=shadeV2(wrap,-.34),lit=shadeV2(wrap,.16);
      ctx.fillStyle=E.cssV2(wrap);
      ctx.fillRect(Math.min(kx,ax)-lk*2,top,Math.abs(ax-kx)+lk*4,bottom-top);
      for(g=0;g<=turns;g++){
        t=g/turns;
        y=mixV2(top,bottom,t);
        x=mixV2(kx,ax,t);
        w=mixV2(b.legCalf,b.legAnkle,t)*1.4;
        lift=s*hh*.03;
        ink(ctx,1,edge,.7,q);
        ctx.beginPath();
        ctx.moveTo(x-w,y-lift);
        ctx.quadraticCurveTo(x,y+hh*.05,x+w,y+lift);
        ctx.stroke();
        if(g<turns){
          ink(ctx,.8,lit,.4,q);
          ctx.beginPath();
          ctx.moveTo(x-w,y-lift+hh*.024);
          ctx.quadraticCurveTo(x,y+hh*.074,x+w,y+lift+hh*.024);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  /* Footwear by kind. Front on, with the toes turned a little out, a foot
     shows its length running out and down from the ankle to the toe. A
     shoe closes at the ankle and a boot's shaft rises up the shin; mail
     keeps a blunt round toe and plate sabatons end in a point. The caller
     names the worn kind (shoes, boots, mail_boots or plate_boots) or sets
     it as the body's footwear; any other kind draws the shoe. */
  var FOOTWEAR = {
    shoes:{shaft:0,toe:1,round:1,point:0},
    boots:{shaft:2.05,toe:1.03,round:1,point:0},
    mail_boots:{shaft:2.3,toe:.95,round:1.25,point:0},
    plate_boots:{shaft:2.2,toe:1.15,round:.7,point:1}
  };
  function footwearForm(kind) {
    return Object.prototype.hasOwnProperty.call(FOOTWEAR,kind)?FOOTWEAR[kind]:FOOTWEAR.shoes;
  }
  function shoePath(ctx, b, side, kind) {
    var form=footwearForm(kind||b.footwear);
    var hh=b.headH,ax=b.cx+side*b.ankleX,sole=b.soleY;
    var la=b.legAnkle*1.08,sw=b.shoeW,sh=b.shoeH,len=b.shoeLen*form.toe;
    var throat=sole-sh,top=form.shaft?sole-sh*form.shaft:throat;
    var toeY=sole+hh*.025,round=form.round,wide=form.shaft?1.12:1;
    function X(dx){return ax+side*dx;}
    ctx.beginPath();
    ctx.moveTo(X(-la*wide),top);
    if(form.shaft){
      ctx.quadraticCurveTo(X(0),top-hh*.025,X(la*wide),top);
      ctx.bezierCurveTo(X(la*1.14),top+(throat-top)*.5,X(la*1.02),throat-sh*.2,
        X(la),throat+sh*.06);
    }else{
      ctx.quadraticCurveTo(X(0),throat-sh*.1,X(la),throat+sh*.06);
    }
    /* over the instep, out and down to the toe */
    ctx.bezierCurveTo(X(la+len*.3),throat+sh*.32,X(len-sw*.35*round),
      toeY-sh*.62,X(len),toeY-sh*.3*round);
    if(form.point){
      ctx.lineTo(X(len+sw*.6),toeY-sh*.04);
      ctx.quadraticCurveTo(X(len+sw*.1),toeY+hh*.01,X(len-sw*.3),toeY);
    }else{
      ctx.quadraticCurveTo(X(len+sw*.3*round),toeY-sh*.02,X(len-sw*.3),toeY);
    }
    /* back along the sole under the heel, then up the inner side */
    ctx.quadraticCurveTo(X(len*.3),sole+hh*.03,X(-sw*.72),sole);
    ctx.bezierCurveTo(X(-sw*.95),sole-sh*.3,X(-la*1.15),throat+sh*.35,
      X(-la),form.shaft?throat:top);
    if(form.shaft){
      ctx.bezierCurveTo(X(-la*1.02),throat-sh*.2,X(-la*1.14),
        top+(throat-top)*.5,X(-la*wide),top);
    }
    ctx.closePath();
  }
  /* The garment outline: down one side of the torso, across the hem, up
     the other side, and the front neckline dipping between the sides of
     the neck. */
  function gownPath(ctx, b) {
    var seg=torsoSide(b),cx=b.cx,i,p,prev;
    var neck=[0,0,0,0,b.neckHalf,b.neckY];
    var sag=b.headH*(b.floorLength?.07:.05),hem=hemHalf(b);
    ctx.beginPath();
    ctx.moveTo(cx-b.neckHalf,b.neckY);
    for(i=0;i<seg.length;i++){
      p=seg[i];
      ctx.bezierCurveTo(cx-p[0],p[1],cx-p[2],p[3],cx-p[4],p[5]);
    }
    ctx.quadraticCurveTo(cx,b.hemY+sag,cx+hem,b.hemY);
    for(i=seg.length-1;i>=0;i--){
      p=seg[i];prev=i?seg[i-1]:neck;
      ctx.bezierCurveTo(cx+p[2],p[3],cx+p[0],p[1],cx+prev[4],prev[5]);
    }
    ctx.quadraticCurveTo(cx,2*b.necklineY-b.neckY,cx-b.neckHalf,b.neckY);
    ctx.closePath();
  }
  function hemLine(ctx, b, rise) {
    var hem=hemHalf(b);
    var sag=b.headH*(b.floorLength?.07:.05);
    ctx.beginPath();
    ctx.moveTo(b.cx-hem*.97,b.hemY-rise);
    ctx.quadraticCurveTo(b.cx,b.hemY+sag-rise,b.cx+hem*.97,b.hemY-rise);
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
