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
  var shadeV2 = E.shadeV2, mixV2 = E.mixV2, ink = E.ink, garmentShape = E.garmentShape,
    cssV2 = E.cssV2, TAU = E.TAU;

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
     outward from the figure's middle, y downward and z toward the viewer;
     a woman's frame uses the target's female offsets where it gives them.
     The figure's pose is the record the figure painter set on the body,
     else the default record of data/figure_poses.js. An arm is two
     segments of fixed length hung from its frame shoulder joint: the pose
     names where the wrist goes (its depth included) and how far the elbow
     swivels from pointing out (0 degrees) toward pointing back (90), and
     the elbow is solved in three dimensions from the two lengths, the
     wrist pulled in along its line when out of reach. The picture is the
     joints seen from the front, so a forearm that points toward the viewer
     draws shorter; each joint keeps its depth. A pose may shrug or drop
     the shoulder a little but never moves it off the joint, and the elbow
     swivels out until it clears the body. The sleeve is the
     arm's outline: a cap rising from the shoulder line over the joint, the
     upper arm tapering to the elbow, the bend joined along its bisector,
     and the forearm swelling below the elbow and narrowing to the wrist.
     Each hand form draws its own outline and marks in the hand's frame:
     u across it in hand widths (outward while the hand hangs) and t along
     it in hand lengths, from the wrist toward the fingertips. */
  /* how far a pose may move the shoulder off its joint, in head units */
  var SHOULDER_PLAY = .12;
  /* the hands stage starts a hand this far above the sleeve's end */
  var WRIST_LIFT = .015;
  /* at most this share of the elbow's width overlaps the torso */
  var ELBOW_OVERLAP = .5;
  /* the drawn hand, wrist to fingertip, is this many of the body's hand
     lengths and its width this many of the body's hand widths: about
     three quarters of the face (two thirds of the head's height) on an
     adult and a third as wide as it is long, and a child's or youth's
     hand keeps the body's own smaller measures */
  var HAND_LENGTH = 1.04, HAND_WIDTH = 1.2;
  /* a clasped wrist sits this share of the drawn hand from the clasp
     point, so the fingers of the two hands overlap past it */
  var CLASP_REACH = .62;
  /* a gripping hand closes around its grip this far along the drawn hand,
     and stretches between these shares of its length to meet an anchor */
  var GRIP_AT = .36, GRIP_MIN = .7, GRIP_MAX = 1.3;
  /* the arm solves a fixed grip's wrist again this many times so the grip
     lies on the forearm's line */
  var FIXED_PASSES = 2;
  /* The arm's lengths are measured on the body's own frame from the arm
     at rest: the elbow this far out from the middle at the waist line and
     the wrist this far out just above the hip line (x outward, y down, in
     head units; xf on a woman's frame). Build, age and sex then scale the
     arm with the body. */
  var REST_ELBOW = { x:.8, xf:.74, y:-.03 }, REST_WRIST = { x:.79, xf:.76, y:-.06 };
  /* an elbow inside the body tries swivels this many degrees apart, up
     to this many steps either side of the one asked for, until one
     clears it */
  var SWIVEL_STEP = 10, SWIVEL_STEPS = 12;
  /* the torso's cross-section is an ellipse this share as deep as it is
     wide, centred on the drawing plane */
  var TORSO_DEPTH = .75;
  var SIDES = { right:-1, left:1 };
  function finite(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? value : fallback;
  }
  function ownValue(table, key) {
    return table && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;
  }
  function framePoint(p) {
    return p && typeof p.x === 'number' && typeof p.y === 'number' ? p : null;
  }
  function unit(x, y) {
    var l=Math.sqrt(x*x+y*y);
    return l>1e-6?{x:x/l,y:y/l,len:l}:{x:0,y:1,len:0};
  }
  function defaultPose() {
    var poses = FBDATA.figurePoses || {}, ids = Object.keys(poses), i;
    for (i = 0; i < ids.length; i++) {
      if (poses[ids[i]] && poses[ids[i]].default === true) return poses[ids[i]];
    }
    return null;
  }
  function armOf(pose, side) {
    var arms=pose&&pose.arms,arm=arms?(side<0?arms.right:arms.left):null;
    return arm&&arm.wrist&&typeof arm.wrist==='object'?arm:null;
  }
  function poseArm(b, side) {
    return armOf(b.pose,side)||armOf(defaultPose(),side);
  }
  function poseTarget(b, side, target) {
    var frame=b.frame||bodyFrame(b),hh=b.headH;
    var own=side<0?frame.right:frame.left;
    var base=framePoint(ownValue(own,target.at))||framePoint(ownValue(frame,target.at))||frame.chest;
    var shift=b.fem&&target.female?target.female:target;
    var x=finite(shift.x,finite(target.x,0)),y=finite(shift.y,finite(target.y,0));
    var z=finite(shift.z,finite(target.z,0));
    return {x:base.x+side*hh*x,y:base.y+hh*y,z:hh*z};
  }
  /* the torso's half width at a height, from the frame's chest, waist and
     hip */
  function torsoHalf(frame, y) {
    var rows=[frame.chest,frame.waist,frame.hip],i,p,q;
    if(y<=rows[0].y)return rows[0].half;
    for(i=1;i<rows.length;i++){
      p=rows[i-1];q=rows[i];
      if(y<=q.y)return p.half+(q.half-p.half)*(y-p.y)/Math.max(1e-6,q.y-p.y);
    }
    return rows[rows.length-1].half;
  }
  /* How far a joint sits outside the torso, as a share of the torso's
     cross-section grown by the share of an elbow that may not overlap it:
     0 on its edge, below 0 inside. A joint on the drawing plane clears it
     by its side alone; one in front of or behind it clears it sooner. */
  function elbowClearance(b, side, p) {
    var frame=b.frame||bodyFrame(b),clear=b.armR*.84*(1-ELBOW_OVERLAP);
    var half=torsoHalf(frame,p.y),across=half+clear,deep=half*TORSO_DEPTH+clear;
    var x=Math.max(0,(p.x-frame.cx)*side)/across,z=finite(p.z,0)/deep;
    return Math.sqrt(x*x+z*z)-1;
  }
  function handFormOf(arm) {
    var id=arm&&arm.hand;
    return typeof id==='string'&&ownValue(HAND_FORMS,id)?id:FORM_IDS[0];
  }
  /* The axis a hand grips when it closes on a carried item: the figure's
     carried stage sets b.gripAxes ({ axisX, axisY } by side, with the
     grip's x and y when the item fixes where the hand closes, as a
     sheathed hilt does) from the carry records before the hands paint.
     Null for an empty hand. */
  function heldAxis(b, side) {
    var g=ownValue(b.gripAxes,side);
    return g&&typeof g.axisX==='number'&&typeof g.axisY==='number'?g:null;
  }
  /* The arm's two lengths in design pixels, from the arm at rest on this
     body's frame. */
  function armLengths(b, side) {
    var frame=b.frame||bodyFrame(b),hh=b.headH;
    var joint=(side<0?frame.right:frame.left).shoulder;
    var ex=frame.waist.x+side*hh*(b.fem?REST_ELBOW.xf:REST_ELBOW.x),ey=frame.waist.y+hh*REST_ELBOW.y;
    var wx=frame.hip.x+side*hh*(b.fem?REST_WRIST.xf:REST_WRIST.x),wy=frame.hip.y+hh*REST_WRIST.y;
    return {upper:Math.hypot(ex-joint.x,ey-joint.y),fore:Math.hypot(wx-ex,wy-ey)};
  }
  function restWrist(b, side) {
    var frame=b.frame||bodyFrame(b),hh=b.headH;
    return {x:frame.hip.x+side*hh*(b.fem?REST_WRIST.xf:REST_WRIST.x),y:frame.hip.y+hh*REST_WRIST.y,z:0};
  }
  /* The shoulder and the wrist the pose asks for, before the arm is
     solved, and the hand form. With no usable record the arm hangs at
     rest. A hand that closes at a fixed grip (a hilt) puts its wrist the
     grip reach from it, toward the wrist the pose asks for. A hand that
     closes on a carried item takes the carrying form whatever its pose
     names, so no open fingers hang below the grip. */
  function armTarget(b, side) {
    var arm=poseArm(b,side),frame=b.frame||bodyFrame(b),hh=b.headH;
    var joint=(side<0?frame.right:frame.left).shoulder;
    var s={x:joint.x,y:joint.y,z:0},w=arm?poseTarget(b,side,arm.wrist):restWrist(b,side);
    var shrug=arm&&arm.shrug&&typeof arm.shrug==='object'?arm.shrug:null;
    if(shrug){
      var off=unit(side*finite(shrug.x,0),finite(shrug.y,0)),play=Math.min(off.len,SHOULDER_PLAY)*hh;
      s={x:joint.x+off.x*play,y:joint.y+off.y*play,z:0};
    }
    var held=heldAxis(b,side),fixed=null,reach=b.handLen*HAND_LENGTH*GRIP_AT;
    if(held&&typeof held.x==='number'&&typeof held.y==='number'){
      fixed={x:held.x,y:held.y};
      w=gripWrist(b,fixed,reach,w.x,w.y,w.z);
    }
    var form=handFormOf(arm);
    return {s:s,w:w,swivel:arm?finite(arm.swivel,0):0,fixed:fixed,reach:reach,
      hand:held&&!HAND_FORMS[form].grip?CARRY_FORM:form};
  }
  /* the wrist a grip's reach from a fixed grip, toward (x, y) */
  function gripWrist(b, g, reach, x, y, z) {
    var back=unit(x-g.x,y-g.y);
    return {x:g.x+back.x*reach,y:g.y+back.y*reach+b.headH*WRIST_LIFT,z:z};
  }
  function sub3(p, q) { return {x:p.x-q.x,y:p.y-q.y,z:p.z-q.z}; }
  function dot3(p, q) { return p.x*q.x+p.y*q.y+p.z*q.z; }
  function scale3(p, k) { return {x:p.x*k,y:p.y*k,z:p.z*k}; }
  function norm3(p) {
    var l=Math.sqrt(dot3(p,p));
    return l>1e-6?scale3(p,1/l):null;
  }
  /* A unit vector at right angles to dir, from want with its part along
     dir (and along also, when given) taken away; null when want lies
     along them. */
  function across3(want, dir, also) {
    var v=sub3(want,scale3(dir,dot3(want,dir)));
    if(also)v=sub3(v,scale3(also,dot3(v,also)));
    var l=Math.sqrt(dot3(v,v));
    return l>.2?scale3(v,1/l):null;
  }
  /* Two-segment reach in three dimensions: the elbow lies on the circle
     of points the upper arm's length from the shoulder and the forearm's
     length from the wrist, and the swivel picks the point on it, turning
     from out (0 degrees) toward back (90). A wrist out of reach is pulled
     in along its line from the shoulder. An elbow that would sit inside
     the torso swivels until it clears it. */
  function solveArm(b, side, s, w, swivel) {
    var len=armLengths(b,side),U=len.upper,F=len.fore;
    var line=sub3(w,s),d=Math.sqrt(dot3(line,line)),dir=norm3(line)||{x:0,y:1,z:0};
    var far=(U+F)*.999,near=Math.abs(U-F)*1.001+1e-3;
    if(d>far||d<near){d=Math.max(near,Math.min(far,d));w={x:s.x+dir.x*d,y:s.y+dir.y*d,z:s.z+dir.z*d};}
    var a=(U*U-F*F+d*d)/(2*d),r=Math.sqrt(Math.max(0,U*U-a*a));
    var c={x:s.x+dir.x*a,y:s.y+dir.y*a,z:s.z+dir.z*a};
    var out=across3({x:side,y:0,z:0},dir)||across3({x:0,y:1,z:0},dir);
    var back=across3({x:0,y:0,z:-1},dir,out)||across3({x:0,y:1,z:0},dir,out);
    /* the swivels nearest the one asked for are tried first, alternately
       either side of it; with none clear of the body, the elbow takes
       the one that sets it furthest out */
    var e,i,k,rad,best=null,bestOut=-Infinity,o;
    function at(deg) {
      rad=deg*Math.PI/180;
      return {x:c.x+r*(Math.cos(rad)*out.x+Math.sin(rad)*back.x),
        y:c.y+r*(Math.cos(rad)*out.y+Math.sin(rad)*back.y),
        z:c.z+r*(Math.cos(rad)*out.z+Math.sin(rad)*back.z)};
    }
    for(i=0;i<=SWIVEL_STEPS*2;i++){
      k=Math.ceil(i/2)*(i%2?1:-1);
      e=at(swivel+k*SWIVEL_STEP);
      o=elbowClearance(b,side,e);
      if(o>=0)return {e:e,w:w};
      if(o>bestOut){bestOut=o;best=e;}
    }
    return {e:best,w:w};
  }
  /* The arm's joints, solved, and its hand form. */
  function rawArm(b, side) {
    var t=armTarget(b,side),j=solveArm(b,side,t.s,t.w,t.swivel);
    return {s:t.s,e:j.e,w:j.w,hand:t.hand};
  }
  /* Clasped hands meet at the middle of the two clasped wrists the pose
     asks for, a little below them; a hand clasped alone meets the
     figure's middle. */
  function claspPoint(b, t, side) {
    var other=armTarget(b,-side),frame=b.frame||bodyFrame(b);
    var mid=HAND_FORMS[other.hand].clasp
      ?{x:(t.w.x+other.w.x)/2,y:(t.w.y+other.w.y)/2}
      :{x:frame.cx,y:t.w.y};
    return {x:mid.x,y:mid.y+b.handLen*.12};
  }
  /* The arm's three joints from the pose, with their depths, and its
     hand form. A clasped wrist is set its reach from the clasp point, on
     its own side, before the arm is solved. */
  function armPoints(b, side) {
    var t=armTarget(b,side),w=t.w,clasp=null;
    if(HAND_FORMS[t.hand].clasp){
      clasp=claspPoint(b,t,side);
      var to=unit(side*Math.max(Math.abs(w.x-clasp.x),b.handW*.5),w.y-clasp.y);
      var reach=b.handLen*HAND_LENGTH*CLASP_REACH;
      w={x:clasp.x+to.x*reach,y:clasp.y+to.y*reach,z:w.z};
    }
    var j=solveArm(b,side,t.s,w,t.swivel),k;
    /* a fixed grip (a hilt) lies on the forearm's line: the wrist moves
       toward the elbow it gets until the hand goes on straight */
    for(k=0;t.fixed&&k<FIXED_PASSES;k++){
      j=solveArm(b,side,t.s,gripWrist(b,t.fixed,t.reach,j.e.x,j.e.y,w.z),t.swivel);
    }
    return {
      shoulderX:t.s.x,
      elbowX:j.e.x,
      wristX:j.w.x,
      shoulderY:t.s.y,
      elbowY:j.e.y,
      wristY:j.w.y,
      shoulderZ:t.s.z,
      elbowZ:j.e.z,
      wristZ:j.w.z,
      hand:t.hand,
      clasp:clasp
    };
  }
  /* An arm folds when its elbow bends sharply in the picture or its
     forearm comes toward the viewer: the bend is wider than this cosine
     allows, or the forearm draws shorter than this share of its length. */
  var FOLD_COS = .34, FOLD_SHORT = .7;
  /* The sleeve's measures: joints, segment directions and outward
     normals, the elbow's bisector and the radii at shoulder, elbow and
     wrist. A folded arm (fold) is drawn as two tubes, the forearm over
     the upper arm with a rounded elbow; near is how far the forearm
     points toward the viewer (0 in the picture plane, 1 straight out),
     which rounds its open end into the cuff seen end on. */
  function armGeometry(b, side) {
    var a=armPoints(b,side),frame=b.frame||bodyFrame(b);
    var joint=(side<0?frame.right:frame.left).shoulder;
    var S={x:a.shoulderX,y:a.shoulderY},E={x:a.elbowX,y:a.elbowY},W={x:a.wristX,y:a.wristY};
    var u1=unit(E.x-S.x,E.y-S.y),u2=unit(W.x-E.x,W.y-E.y);
    var n1={x:side*u1.y,y:-side*u1.x},n2={x:side*u2.y,y:-side*u2.x};
    var nb=unit(n1.x+n2.x,n1.y+n2.y);
    if(nb.len<.2)nb={x:n1.x,y:n1.y,len:1};
    var fore=Math.sqrt(u2.len*u2.len+Math.pow(finite(a.wristZ,0)-finite(a.elbowZ,0),2));
    var near=fore>1e-6?Math.abs(finite(a.wristZ,0)-finite(a.elbowZ,0))/fore:0;
    var fold=u1.x*u2.x+u1.y*u2.y<FOLD_COS||u2.len<fore*FOLD_SHORT;
    var miter=fold?1:Math.min(1.6,1/Math.max(.62,nb.x*n1.x+nb.y*n1.y));
    return {a:a,S:S,E:E,W:W,u1:u1,u2:u2,n1:n1,n2:n2,nb:nb,fold:fold,near:near,
      rS:b.armR,rE:b.armR*.84*miter,rW:b.wristR,slope:finite(joint.slope,0),hh:b.headH};
  }
  /* A folded arm's outline: the upper arm open at the elbow (its fill
     closes across the elbow, under the forearm's rounded end), then the
     forearm as its own tube from a round elbow to the wrist, whose open
     end is a half ellipse as deep as the forearm points toward the
     viewer. Both run the same way round, so the fill joins them and the
     forearm's edge draws across the upper arm it lies over. */
  function foldedSleevePath(ctx, g, side, inX, inY, dX, dY, pitX, pitY) {
    var S=g.S,E=g.E,W=g.W,u1=g.u1,u2=g.u2,n1=g.n1,n2=g.n2,rS=g.rS,rE=g.rE,rW=g.rW,hh=g.hh;
    var L1=u1.len,L2=u2.len,k=.5523,deep=rW*g.near;
    ctx.moveTo(E.x-n1.x*rE,E.y-n1.y*rE);
    ctx.bezierCurveTo(E.x-n1.x*rE-u1.x*L1*.3,E.y-n1.y*rE-u1.y*L1*.3,
      pitX+u1.x*L1*.25,pitY+u1.y*L1*.25,pitX,pitY);
    ctx.quadraticCurveTo(inX+(pitX-inX)*.15,inY+(pitY-inY)*.45,inX,inY);
    ctx.bezierCurveTo(S.x-side*rS*.2,S.y-g.slope*rS*.2-hh*.035,
      dX-u1.x*rS*.6,dY-u1.y*rS*.6,dX,dY);
    ctx.bezierCurveTo(dX+u1.x*L1*.3+n1.x*rS*.05,dY+u1.y*L1*.3+n1.y*rS*.05,
      E.x+n1.x*rE-u1.x*L1*.3,E.y+n1.y*rE-u1.y*L1*.3,E.x+n1.x*rE,E.y+n1.y*rE);
    var eo={x:E.x+n2.x*rE,y:E.y+n2.y*rE},ei={x:E.x-n2.x*rE,y:E.y-n2.y*rE};
    var wo={x:W.x+n2.x*rW,y:W.y+n2.y*rW},wi={x:W.x-n2.x*rW,y:W.y-n2.y*rW};
    var tip={x:W.x+u2.x*deep,y:W.y+u2.y*deep},back={x:E.x-u2.x*rE,y:E.y-u2.y*rE};
    ctx.moveTo(eo.x,eo.y);
    ctx.quadraticCurveTo(E.x+u2.x*L2*.45+n2.x*(rE+rW)*.53,E.y+u2.y*L2*.45+n2.y*(rE+rW)*.53,wo.x,wo.y);
    ctx.bezierCurveTo(wo.x+u2.x*deep*k,wo.y+u2.y*deep*k,tip.x+n2.x*rW*k,tip.y+n2.y*rW*k,tip.x,tip.y);
    ctx.bezierCurveTo(tip.x-n2.x*rW*k,tip.y-n2.y*rW*k,wi.x+u2.x*deep*k,wi.y+u2.y*deep*k,wi.x,wi.y);
    ctx.quadraticCurveTo(E.x+u2.x*L2*.45-n2.x*(rE+rW)*.5,E.y+u2.y*L2*.45-n2.y*(rE+rW)*.5,ei.x,ei.y);
    ctx.bezierCurveTo(ei.x-u2.x*rE*k,ei.y-u2.y*rE*k,back.x-n2.x*rE*k,back.y-n2.y*rE*k,back.x,back.y);
    ctx.bezierCurveTo(back.x+n2.x*rE*k,back.y+n2.y*rE*k,eo.x-u2.x*rE*k,eo.y-u2.y*rE*k,eo.x,eo.y);
    ctx.closePath();
  }
  /* A folded arm's forearm between two shares of its drawn length (0 at
     the elbow, 1 at the wrist, where the open end rounds), a little
     wider than the sleeve so it covers the sleeve's edge, as a polygon;
     null for an arm that is not folded. A painter that covers the
     sleeve only part of the way down uses it to keep the forearm that
     lies over the upper arm clear. */
  function foreTube(b, side, t0, t1) {
    var g=armGeometry(b,side);
    if(!g.fold)return null;
    var E=g.E,u2=g.u2,n2=g.n2,L2=u2.len,grow=1.08,pts=[],i,t,r,a,deep=g.rW*g.near*grow;
    function at(t, k) {
      r=(g.rE+(g.rW-g.rE)*t)*grow*k;
      return {x:E.x+u2.x*L2*t+n2.x*r,y:E.y+u2.y*L2*t+n2.y*r};
    }
    for(i=0;i<=4;i++){t=t0+(t1-t0)*i/4;pts.push(at(t,1));}
    if(t1>=1){
      for(i=1;i<8;i++){
        a=Math.PI*i/8;
        pts.push({x:g.W.x+n2.x*g.rW*grow*Math.cos(a)+u2.x*deep*Math.sin(a),
          y:g.W.y+n2.y*g.rW*grow*Math.cos(a)+u2.y*deep*Math.sin(a)});
      }
    }
    for(i=4;i>=0;i--){t=t0+(t1-t0)*i/4;pts.push(at(t,-1));}
    return pts;
  }
  function sleevePath(ctx, b, side) {
    var g=armGeometry(b,side),S=g.S,E=g.E,W=g.W,u1=g.u1,u2=g.u2,n1=g.n1,n2=g.n2,nb=g.nb;
    var rS=g.rS,rE=g.rE,rW=g.rW,L1=u1.len,L2=u2.len,hh=g.hh;
    /* the cap starts inside the joint on the shoulder line, rises a
       little over the joint and rounds down the outside of the arm */
    var inX=S.x-side*rS*.95,inY=S.y-g.slope*rS*.95;
    var dX=S.x+n1.x*rS+u1.x*rS*.4,dY=S.y+n1.y*rS+u1.y*rS*.4;
    var pitX=S.x-n1.x*rS*.92+u1.x*rS*1.25,pitY=S.y-n1.y*rS*.92+u1.y*rS*1.25;
    if(g.fold){
      ctx.beginPath();
      foldedSleevePath(ctx,g,side,inX,inY,dX,dY,pitX,pitY);
      return;
    }
    var eoX=E.x+nb.x*rE,eoY=E.y+nb.y*rE,eiX=E.x-nb.x*rE,eiY=E.y-nb.y*rE;
    var woX=W.x+n2.x*rW,woY=W.y+n2.y*rW,wiX=W.x-n2.x*rW,wiY=W.y-n2.y*rW;
    ctx.beginPath();
    ctx.moveTo(inX,inY);
    ctx.bezierCurveTo(S.x-side*rS*.2,S.y-g.slope*rS*.2-hh*.035,
      dX-u1.x*rS*.6,dY-u1.y*rS*.6,dX,dY);
    ctx.bezierCurveTo(dX+u1.x*L1*.3+n1.x*rS*.05,dY+u1.y*L1*.3+n1.y*rS*.05,
      eoX-u1.x*L1*.3,eoY-u1.y*L1*.3,eoX,eoY);
    ctx.bezierCurveTo(eoX+u2.x*L2*.28+n2.x*rE*.1,eoY+u2.y*L2*.28+n2.y*rE*.1,
      woX-u2.x*L2*.35,woY-u2.y*L2*.35,woX,woY);
    if(g.near>END_ON){
      /* seen end on, the opening rounds out toward the viewer */
      var deep=rW*g.near,k=.5523,tipX=W.x+u2.x*deep,tipY=W.y+u2.y*deep;
      ctx.bezierCurveTo(woX+u2.x*deep*k,woY+u2.y*deep*k,tipX+n2.x*rW*k,tipY+n2.y*rW*k,tipX,tipY);
      ctx.bezierCurveTo(tipX-n2.x*rW*k,tipY-n2.y*rW*k,wiX+u2.x*deep*k,wiY+u2.y*deep*k,wiX,wiY);
    }
    else ctx.lineTo(wiX,wiY);
    ctx.bezierCurveTo(wiX-u2.x*L2*.35,wiY-u2.y*L2*.35,
      eiX+u2.x*L2*.28-n2.x*rE*.05,eiY+u2.y*L2*.28-n2.y*rE*.05,eiX,eiY);
    ctx.bezierCurveTo(eiX-u1.x*L1*.3,eiY-u1.y*L1*.3,
      pitX+u1.x*L1*.25,pitY+u1.y*L1*.25,pitX,pitY);
    ctx.quadraticCurveTo(inX+(pitX-inX)*.15,inY+(pitY-inY)*.45,inX,inY);
    ctx.closePath();
  }
  /* A forearm pointing this far toward the viewer (the share of its
     length out of the picture) is seen end on: its sleeve ends in the
     ring of its opening and the hand comes out of it toward the viewer. */
  var END_ON = .3;
  /* Where the hand meets its sleeve, before the hand is painted: this
     saves the canvas and clips, and the caller restores. A hand on a
     forearm seen end on comes out of the opening toward the viewer, its
     wrist running back into the opening (handShape's opening); the clip
     keeps the far half of the ring round the opening, from the opening
     out past the ring (ring, the radius of a wider ring such as a
     glove's cuff, if any), so the ring lies over the wrist where the
     wrist goes into it; a fist over the opening is wholly in front of
     the ring and is not clipped. Otherwise the hand goes into the sleeve: the clip
     takes the forearm's end away, so the hand's root is hidden under the
     sleeve however the wrist bends. */
  function handInSleeve(ctx, b, side, ring) {
    var g=armGeometry(b,side),W=g.W,u2=g.u2,n2=g.n2,hh=g.hh,r=g.rW*1.15;
    if(g.near>END_ON){
      ctx.save();
      if(fistOverOpening(b,side,W))return true;
      var R=Math.max(g.rW*1.05,finite(ring,0)),w=hh*.02,rot=Math.atan2(-side*u2.x,side*u2.y);
      var inner={a:g.rW*.9,b:Math.max(g.rW*.2,g.rW*g.near*.9)};
      var outer={a:R+w,b:Math.max(R*.2,R*g.near)+w};
      ctx.beginPath();
      ctx.rect(W.x-hh*20,W.y-hh*20,hh*40,hh*40);
      ringHalf(ctx,W,rot,outer,inner,{x:-u2.y,y:u2.x},{x:-u2.x,y:-u2.y});
      ctx.clip('evenodd');
      return true;
    }
    var back=Math.min(u2.len*.5,hh*.5),edge=hh*.01;
    var ex=W.x+u2.x*edge,ey=W.y+u2.y*edge,bx=W.x-u2.x*back,by=W.y-u2.y*back;
    ctx.save();
    ctx.beginPath();
    ctx.rect(W.x-hh*20,W.y-hh*20,hh*40,hh*40);
    ctx.moveTo(ex+n2.x*r,ey+n2.y*r);
    ctx.lineTo(ex-n2.x*r,ey-n2.y*r);
    ctx.lineTo(bx-n2.x*r*1.3,by-n2.y*r*1.3);
    ctx.lineTo(bx+n2.x*r*1.3,by+n2.y*r*1.3);
    ctx.closePath();
    ctx.clip('evenodd');
    return true;
  }
  /* Whether a gripping hand's fist sits over the opening at W, so the
     whole hand is in front of the ring and nothing of it is clipped: W
     lies inside the box the front of the grip covers. */
  function fistOverOpening(b, side, W) {
    var h=handShape(b,side),g=h.grip;
    if(!g)return false;
    var w=b.handW*HAND_WIDTH,dx=W.x-g.x,dy=W.y-g.y;
    var s=(dx*g.axisX+dy*g.axisY)/w,uo=(dx*-side*g.axisY+dy*side*g.axisX)/w;
    return Math.abs(s)<.8&&Math.abs(uo)<.6;
  }
  /* Half of the band between two ellipses about c turned by rot (outer
     and inner, {a, b}), cut by the line through c along across, on the
     side toward toward: a closed shape added to the current path. */
  function ringHalf(ctx, c, rot, outer, inner, across, toward) {
    var cs=Math.cos(rot),sn=Math.sin(rot);
    function angle(e, v) { return Math.atan2((-v.x*sn+v.y*cs)/e.b,(v.x*cs+v.y*sn)/e.a); }
    function arc(e, from, back) {
      var mid=angle(e,toward),TWO=Math.PI*2;
      var ccw=((mid-from)%TWO+TWO)%TWO>Math.PI;
      if(back)ctx.ellipse(c.x,c.y,e.a,e.b,rot,from+(ccw?-Math.PI:Math.PI),from,!ccw);
      else ctx.ellipse(c.x,c.y,e.a,e.b,rot,from,from+(ccw?-Math.PI:Math.PI),ccw);
    }
    var o0=angle(outer,across),i0=angle(inner,across);
    ctx.moveTo(c.x+outer.a*Math.cos(o0)*cs-outer.b*Math.sin(o0)*sn,c.y+outer.a*Math.cos(o0)*sn+outer.b*Math.sin(o0)*cs);
    arc(outer,o0,false);
    arc(inner,i0,true);
    ctx.closePath();
  }
  function sleeveDetail(ctx, b, side, cl, q) {
    var g=armGeometry(b,side),S=g.S,E=g.E,W=g.W,u1=g.u1,u2=g.u2,n1=g.n1,n2=g.n2,nb=g.nb;
    var hh=g.hh,court=!!garmentShape(b.kind).cuffs,k;
    if(b.kind==='plate'){
      ink(ctx,1.2,shadeV2(cl.deep,-.12),.8,q);
      ctx.beginPath();ctx.moveTo(S.x,S.y);
      ctx.lineTo(E.x,E.y);ctx.lineTo(W.x,W.y);ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(E.x,E.y,b.armR*.86,hh*.06,Math.atan2(nb.y,nb.x),0,Math.PI*2);
      ctx.stroke();
    }
    if(garmentShape(b.kind).quilted){
      /* quilting runs down the arm on either side of its middle */
      ink(ctx,1.05,shadeV2(cl.deep,-.12),.5,q);
      for(k=-1;k<=1;k+=2){
        ctx.beginPath();
        ctx.moveTo(S.x+n1.x*k*g.rS*.42+u1.x*hh*.09,S.y+n1.y*k*g.rS*.42+u1.y*hh*.09);
        ctx.lineTo(E.x+nb.x*k*g.rE*.44,E.y+nb.y*k*g.rE*.44);
        ctx.lineTo(W.x+n2.x*k*g.rW*.46-u2.x*hh*.1,W.y+n2.y*k*g.rW*.46-u2.y*hh*.1);
        ctx.stroke();
      }
    }
    /* the cuff crosses the forearm just above the wrist; a forearm that
       comes toward the viewer shows its open end, a ring as deep as it
       points out of the picture */
    ink(ctx,court?2.1:1.15,court?cl.trim:shadeV2(cl.deep,-.14),
      court?.8:.55,q);
    if(g.near>END_ON){
      ctx.beginPath();
      ctx.ellipse(W.x,W.y,g.rW*.98,Math.max(g.rW*.2,g.rW*g.near*.98),Math.atan2(n2.y,n2.x),0,Math.PI*2);
      ctx.stroke();
      return;
    }
    var cx=W.x-u2.x*hh*.085,cy=W.y-u2.y*hh*.085;
    ctx.beginPath();
    ctx.moveTo(cx-n2.x*g.rW*1.04,cy-n2.y*g.rW*1.04);
    ctx.quadraticCurveTo(W.x-u2.x*hh*.045,W.y-u2.y*hh*.045,
      cx+n2.x*g.rW*1.04,cy+n2.y*g.rW*1.04);
    ctx.stroke();
  }
  /* A pose's anchor: where the held item sits, relative to the named
     side's wrist (x outward, y down, in head units), and the item's axis.
     The angle is in degrees: 0 points the item straight up from the
     grip, and a positive angle leans its top outward on that side. */
  function poseAnchor(b) {
    var pose=b.pose||defaultPose(),anchor=pose&&pose.anchor,side;
    if(!anchor||typeof anchor!=='object')return null;
    side=anchor.side===-1||anchor.side===1?anchor.side:ownValue(SIDES,anchor.side);
    if(side!==-1&&side!==1)return null;
    var a=armPoints(b,side),hh=b.headH,deg=finite(anchor.angle,0),rad=deg*Math.PI/180;
    return {side:side,x:a.wristX+side*hh*finite(anchor.x,0),y:a.wristY+hh*finite(anchor.y,0),
      angle:deg,axisX:side*Math.sin(rad),axisY:-Math.cos(rad)};
  }
  /* A point of the hand: u across it in hand widths, t along it in
     drawn hand lengths. */
  function handPoint(h, u, t) {
    var ax=h.side*h.dirY,ay=-h.side*h.dirX;
    return {x:h.x+ax*u*h.width+h.dirX*t*h.length,y:h.y+ay*u*h.width+h.dirY*t*h.length};
  }
  function aimAlong(h, x, y) {
    var d=unit(x,y);
    if(d.len){h.dirX=d.x;h.dirY=d.y;}
  }
  /* a hanging hand mostly falls, following its forearm a little */
  function hangAim(h, b, a, fore) { aimAlong(h,fore.x*.4,fore.y*.4+1); }
  /* clasped hands point through the clasp point, which sits a little
     below the wrists, so they tip down toward each other */
  function claspAim(h, b, a) { aimAlong(h,a.clasp.x-h.x,a.clasp.y-h.y); }
  /* a hand on the belt bends down at the wrist over it */
  function beltAim(h, b, a, fore) { aimAlong(h,fore.x,fore.y+1.4); }
  /* A gripping hand points at its side's anchor or at a grip fixed where
     the item is (a hilt) and closes around it, stretching a little to
     meet it; the arm puts a fixed grip on the forearm's line, so the hand
     goes on straight from the sleeve. Without either, the hand goes on
     along the forearm, drawn as short as the forearm's own share of the
     picture, so a forearm coming toward the viewer has the fist over its
     end and the wrist hidden behind the fingers. The other hand of a pose
     with an anchor grips the same item's axis. A hand closed on a carried
     item grips that item's own axis (and pinches when the item is held by
     an edge), so the front of the grip the hands stage draws lies under
     the one the carried stage draws over the item. */
  /* GRIP_CUFF: how far below the wrist a glove's cuff ends, in head
     heights; GRIP_TOP: the front of the grip's top above its centre, in
     drawn hand widths (FRONT reaches .56) */
  var GRIP_SHORT = .25, GRIP_PALM = .45, GRIP_CUFF = .03, GRIP_TOP = .56;
  /* How far a gripping hand turns its knuckles toward the viewer, 0 to
     1: a hand that runs along its item's axis (a shaft held upright in a
     hand hanging at the side) is seen from the knuckles, so the back of
     the hand shortens to a stub under the fist instead of reaching past
     it */
  function gripTurn(h, axis) {
    var par=Math.abs(h.dirX*axis.axisX+h.dirY*axis.axisY);
    return Math.max(0,Math.min(1,(par-.6)/.3));
  }
  function gripAim(h, b, a, fore) {
    var anchor=poseAnchor(b),held=heldAxis(b,h.side),L=h.length;
    var target=held&&typeof held.x==='number'&&typeof held.y==='number'?held
      :anchor&&anchor.side===h.side?anchor:null;
    var axis=held||anchor||{axisX:0,axisY:-1};
    hangAim(h,b,a,fore);
    if(target){
      var to=unit(target.x-h.x,target.y-h.y);
      if(to.len>L*.12){h.dirX=to.x;h.dirY=to.y;}
      var least=GRIP_MIN+(GRIP_SHORT-GRIP_MIN)*gripTurn(h,axis);
      h.length=L*Math.min(GRIP_MAX,Math.max(least,to.len/(L*GRIP_AT)));
    }
    var grip=target?{x:target.x,y:target.y}:null;
    if(!target){
      if(fore.len)aimAlong(h,fore.x,fore.y);
      var drawn=Math.max(GRIP_SHORT,Math.min(1,finite(fore.share,1)));
      h.length=L*(drawn+(GRIP_SHORT-drawn)*gripTurn(h,axis));
      /* the item lies across the palm, inward of the wrist, so the wrist
         joins the knuckles' side of the fist; the more the hand runs
         along the item, the more it shifts, until the hand turns its
         knuckles to the viewer and the item goes through the fist over
         the wrist; the turned fist hangs below the wrist, its top where
         the wrist (or a glove's cuff) goes into it */
      var par=Math.abs(h.dirX*axis.axisX+h.dirY*axis.axisY),turn=gripTurn(h,axis);
      var shift=h.width*GRIP_PALM*par*(1-turn);
      var below=b.headH*GRIP_CUFF+b.handW*HAND_WIDTH*GRIP_TOP;
      grip=handPoint(h,0,GRIP_AT+(below/h.length-GRIP_AT)*turn);
      grip={x:grip.x+h.side*axis.axisY*shift,y:grip.y-h.side*axis.axisX*shift};
    }
    h.grip={x:grip.x,y:grip.y,axisX:axis.axisX,axisY:axis.axisY,pinch:!!(held&&held.pinch)};
  }
  /* The hand's geometry: its form, its start (by default where the hands
     stage draws it), the direction it points, its width and drawn length,
     the thumb's tip, whether the palm faces out, and the clasp point or
     the grip with the held item's axis. */
  function handShape(b, side, hx, hy) {
    var a=armPoints(b,side),form=HAND_FORMS[a.hand];
    if(typeof hx!=='number'||typeof hy!=='number'){
      hx=a.wristX;hy=a.wristY-b.headH*WRIST_LIFT;
    }
    var fore=unit(a.wristX-a.elbowX,a.wristY-a.elbowY);
    var dz=finite(a.wristZ,0)-finite(a.elbowZ,0),len3=Math.sqrt(fore.len*fore.len+dz*dz);
    var near=len3>1e-6?Math.abs(dz)/len3:0;
    fore.share=len3>1e-6?fore.len/len3:1;
    var h={form:a.hand,side:side,x:hx,y:hy,dirX:0,dirY:1,width:b.handW*HAND_WIDTH,
      length:b.handLen*HAND_LENGTH,palm:!!form.palm,clasp:a.clasp,
      grip:null,thumb:null,cuff:null};
    form.aim(h,b,a,fore);
    /* the wrist bends between the forearm and the hand: the hand starts
       past the cuff, along the forearm, as far as puts the inside of the
       bend on the cuff's edge, then aims again from there; a gripping
       hand goes on along the forearm or into the fist and starts on the
       cuff */
    var bend=wristBend(h,fore,near,form.outline);
    if(form.grip)bend.reach=0;
    if(bend.reach>1e-6){
      h.x=hx+bend.dx*bend.reach;h.y=hy+bend.dy*bend.reach;
      h.dirX=0;h.dirY=1;h.length=b.handLen*HAND_LENGTH;h.grip=null;
      form.aim(h,b,a,fore);
      bend=wristBend(h,fore,near,form.outline);
    }
    h.cuff={x:hx,y:hy,dx:bend.dx,dy:bend.dy,turn:bend.turn};
    /* on a forearm seen end on the wrist runs back from the cuff into the
       sleeve's opening, as far as the inside of its ring */
    if(near>END_ON){
      h.opening={x:a.wristX,y:a.wristY,a:b.wristR*.9,b:Math.max(b.wristR*.2,b.wristR*near*.9),
        rot:Math.atan2(-side*fore.x,side*fore.y)};
    }
    h.thumb=handPoint(h,form.thumb[0],form.thumb[1]);
    return h;
  }
  /* The wrist's bend: the forearm's direction in the picture, which the
     sleeve's opening is cut across, so the hand's base lies on the
     opening (the hand's own direction only when the forearm points
     straight at the viewer), the side the hand turns to (1 toward the
     hand's outer side), and how far past the cuff the bent hand starts. */
  var WRIST_HALF_MAX = 50*Math.PI/180;
  function wristBend(h, fore, near, outline) {
    var d=fore.len>1e-6&&near<.98?{x:fore.x,y:fore.y,len:1}:{x:h.dirX,y:h.dirY,len:1};
    var nx=h.side*d.y,ny=-h.side*d.x,toward=h.dirX*nx+h.dirY*ny;
    var turn=toward>1e-6?1:toward<-1e-6?-1:0;
    var cos=Math.max(-1,Math.min(1,d.x*h.dirX+d.y*h.dirY));
    var inner=turn>0?outline[0]:-outline[outline.length-2];
    var reach=inner*h.width*Math.tan(Math.min(Math.acos(cos)/2,WRIST_HALF_MAX));
    return {dx:d.x,dy:d.y,turn:turn,reach:reach};
  }
  /* Outlines are a start point and cubic curves, [u,t, then c1, c2 and
     end as u,t pairs]. Every outline runs from the wrist's outer side
     round the fingertips to its inner side: a short wrist about 0.8 hand
     widths across tapers out of the sleeve before the hand widens, and
     the wrist edge that closes the outline is never stroked, so the hand
     comes out of the cuff with no line across it. Marks are quadratic
     strokes [weight, start, control, end], weight 1 for the thumb's and
     the palm's lines and 0 for the finger seams; both stay light.
     A form's thumb is its thumb tip. A bare or fingered hand shows each
     fingertip, rounded, with a notch between it and the next, the middle
     finger longest and the little finger shortest, and a seam from each
     notch back to the knuckles; a mitten keeps the form's mitt outline,
     the fingers in one smooth edge. */
  /* relaxed: turned in to show the back and the thumb, the fingers
     together and curled a little toward the palm, the thumb hanging
     beside the forefinger */
  var RELAXED = [.42,0,
    .42,.04, .40,.08, .40,.12,
    .42,.20, .60,.26, .60,.40,
    .60,.50, .61,.64, .58,.76,
    .55,.84, .50,.88, .45,.87,
    .40,.86, .37,.84, .36,.80,
    .36,.88, .31,.96, .24,.96,
    .17,.96, .13,.92, .12,.88,
    .11,.95, .06,1.0, 0,1.0,
    -.06,1.0, -.11,.96, -.12,.90,
    -.13,.94, -.18,.97, -.24,.96,
    -.30,.95, -.34,.90, -.35,.82,
    -.35,.76, -.34,.70, -.33,.66,
    -.38,.72, -.44,.76, -.50,.74,
    -.58,.72, -.64,.56, -.62,.42,
    -.60,.28, -.46,.22, -.40,.12,
    -.40,.08, -.44,.04, -.46,0];
  var RELAXED_MITT = [.42,0,
    .42,.04, .40,.08, .40,.12,
    .42,.20, .62,.28, .62,.42,
    .62,.56, .58,.70, .50,.80,
    .42,.90, .28,.98, .12,.98,
    -.02,.98, -.14,.95, -.18,.88,
    -.22,.80, -.28,.72, -.30,.64,
    -.36,.66, -.46,.68, -.52,.62,
    -.58,.56, -.64,.46, -.62,.36,
    -.60,.26, -.44,.20, -.40,.12,
    -.40,.08, -.44,.04, -.46,0];
  var RELAXED_MARKS = [
    [1, -.33,.64, -.40,.46, -.42,.28],
    [0, .36,.80, .37,.71, .38,.62],
    [0, .12,.88, .12,.76, .13,.64],
    [0, -.12,.90, -.12,.78, -.12,.66]];
  /* a fist seen from the thumb side, the thumb laid over the fingers */
  var FIST = [.42,0,
    .42,.04, .40,.08, .40,.12,
    .44,.20, .62,.26, .62,.38,
    .64,.48, .62,.56, .56,.60,
    .46,.68, .20,.70, 0,.68,
    -.22,.68, -.44,.66, -.50,.58,
    -.58,.50, -.62,.42, -.60,.34,
    -.58,.24, -.44,.18, -.40,.12,
    -.40,.08, -.44,.04, -.46,0];
  var FIST_MARKS = [
    [1, -.58,.32, -.24,.34, .10,.46],
    [1, -.50,.52, -.20,.54, .10,.46],
    [0, .40,.52, .39,.60, .36,.66],
    [0, .16,.54, .15,.62, .13,.68]];
  /* The open hand shows its palm, the fingers together with their tips
     just parted and the thumb out on the outer side. */
  var OPEN = [.44,0,
    .46,.05, .48,.10, .50,.14,
    .62,.24, .86,.30, .98,.42,
    1.08,.50, 1.10,.56, 1.06,.60,
    1.02,.66, .94,.66, .90,.62,
    .80,.56, .70,.48, .62,.46,
    .66,.60, .68,.76, .66,.86,
    .64,.96, .50,.98, .40,.96,
    .36,.94, .30,.92, .28,.92,
    .24,1.02, .12,1.06, .04,1.04,
    -.04,1.02, -.14,.98, -.18,.94,
    -.24,1.0, -.34,1.0, -.42,.98,
    -.48,.96, -.52,.92, -.52,.88,
    -.56,.90, -.66,.88, -.72,.82,
    -.80,.76, -.82,.64, -.80,.56,
    -.78,.36, -.50,.22, -.44,.12,
    -.42,.08, -.44,.04, -.44,0];
  var OPEN_MARKS = [
    [1, .62,.48, .10,.50, -.62,.60],
    [0, .56,.20, .66,.32, .62,.46],
    [0, .30,.90, .31,.80, .32,.70],
    [0, -.16,.92, -.17,.82, -.18,.72],
    [0, -.52,.86, -.53,.78, -.54,.70]];
  /* clasped: the back of the hand, the fingers together and wrapped
     over the other hand, the thumb on top beside the forefinger */
  var CLASPED = [.44,0,
    .44,.04, .42,.08, .42,.12,
    .46,.20, .66,.28, .66,.42,
    .66,.54, .68,.68, .64,.80,
    .60,.88, .55,.92, .49,.91,
    .44,.90, .41,.88, .40,.84,
    .40,.92, .34,1.0, .27,1.0,
    .20,1.0, .16,.96, .15,.92,
    .14,.99, .08,1.04, .02,1.04,
    -.04,1.04, -.09,1.0, -.10,.94,
    -.11,.98, -.17,1.01, -.24,1.0,
    -.32,.99, -.38,.94, -.40,.86,
    -.46,.78, -.50,.70, -.50,.64,
    -.54,.62, -.62,.64, -.66,.60,
    -.70,.52, -.66,.40, -.60,.30,
    -.56,.22, -.46,.18, -.42,.12,
    -.42,.08, -.46,.04, -.48,0];
  var CLASPED_MITT = [.44,0,
    .44,.04, .42,.08, .42,.12,
    .46,.20, .66,.28, .66,.42,
    .68,.58, .66,.72, .60,.82,
    .52,.94, .30,1.0, .10,1.0,
    -.12,1.0, -.34,.96, -.40,.86,
    -.46,.78, -.50,.70, -.50,.64,
    -.54,.62, -.62,.64, -.66,.60,
    -.70,.52, -.66,.40, -.60,.30,
    -.56,.22, -.46,.18, -.42,.12,
    -.42,.08, -.46,.04, -.48,0];
  var CLASPED_MARKS = [
    [1, -.50,.62, -.52,.46, -.48,.30],
    [0, .40,.84, .40,.74, .40,.64],
    [0, .15,.92, .15,.80, .15,.68],
    [0, -.10,.94, -.11,.82, -.12,.70]];
  /* on the belt: the back of the hand, the fingers together over the
     front of the belt and the thumb tucked behind it out of sight, so
     the inner side runs in one smooth edge from the wrist to the fingers */
  var BELT = [.44,0,
    .44,.04, .42,.08, .42,.12,
    .46,.20, .64,.28, .64,.42,
    .64,.54, .66,.68, .62,.78,
    .58,.86, .54,.90, .48,.89,
    .43,.88, .40,.86, .39,.82,
    .39,.90, .33,.98, .26,.98,
    .19,.98, .15,.94, .14,.90,
    .13,.97, .07,1.02, .01,1.02,
    -.05,1.02, -.10,.98, -.11,.92,
    -.12,.96, -.18,.99, -.25,.98,
    -.33,.97, -.38,.92, -.39,.84,
    -.42,.70, -.48,.56, -.51,.44,
    -.53,.32, -.52,.20, -.50,.12,
    -.49,.06, -.48,.03, -.48,0];
  var BELT_MITT = [.44,0,
    .44,.04, .42,.08, .42,.12,
    .46,.20, .64,.28, .64,.42,
    .66,.60, .64,.76, .58,.84,
    .50,.94, .28,.98, .08,.98,
    -.12,.98, -.36,.94, -.40,.84,
    -.43,.70, -.49,.56, -.51,.44,
    -.53,.32, -.52,.20, -.50,.12,
    -.49,.06, -.48,.03, -.48,0];
  /* the thumb along the inner side, its base swelling out of the wrist:
     a fill reaching inside the hand's edge, so no line parts it from the
     hand, and its outer edge, from the wrist round the tip back to the
     hand. thumbBase paints it down to the belt's top, behind which the
     rest of it is tucked. */
  var BELT_THUMB = [-.38,.02,
    -.52,.04, -.68,.16, -.74,.32,
    -.78,.48, -.76,.66, -.68,.80,
    -.62,.90, -.52,.94, -.44,.88,
    -.36,.72, -.34,.30, -.38,.02];
  var BELT_THUMB_EDGE = [-.47,.04,
    -.56,.07, -.68,.16, -.74,.32,
    -.78,.48, -.76,.66, -.68,.80,
    -.62,.90, -.52,.94, -.42,.86];
  /* the creases between the fingers, from their tips about halfway up
     the hand; the thumb goes behind the belt, so no thumb line */
  var BELT_MARKS = [
    [0, .39,.84, .40,.68, .40,.50],
    [0, .14,.90, .14,.72, .15,.52],
    [0, -.11,.92, -.12,.74, -.13,.54]];
  /* holding and on the hilt: the wrist and the back of a closed hand
     behind the held item, ending just past the grip, so the front of the
     grip drawn over it (gripFront) covers all of it past the wrist and
     none of it shows beside the fist */
  var HOLD = [.40,0,
    .40,.04, .40,.08, .42,.11,
    .46,.13, .46,.17, .46,.23,
    .46,.30, .44,.37, .36,.40,
    .20,.42, -.16,.42, -.30,.40,
    -.38,.37, -.40,.30, -.40,.23,
    -.40,.17, -.40,.13, -.38,.11,
    -.38,.08, -.38,.04, -.38,0];
  /* The front of a closed hand around a held item, in hand widths: uo
     outward across the item and s up its axis from the grip. The fist is
     seen edge on, about one hand width across and taller than it is
     wide: the four fingers stack down the item, forefinger on top and
     the little finger shortest at the bottom, each wrapping across the
     front of the item from its knuckle on the outer side to its own
     rounded tip on the inner side. */
  var FRONT = [.58,.74,
    .34,.84, -.12,.86, -.42,.80,
    -.62,.78, -.66,.40, -.48,.36,
    -.68,.34, -.70,-.04, -.50,-.06,
    -.68,-.08, -.66,-.46, -.46,-.48,
    -.60,-.50, -.58,-.86, -.36,-.90,
    -.12,-.96, .34,-.96, .50,-.84,
    .62,-.70, .62,-.40, .60,-.20,
    .58,0, .66,.20, .64,.40,
    .64,.56, .64,.68, .58,.74];
  /* the same fist in a mitten: the fingers in one pocket, so its inner
     side is one smooth edge */
  var FRONT_MITT = [.58,.74,
    .34,.84, -.12,.86, -.42,.80,
    -.66,.74, -.72,.30, -.70,-.04,
    -.70,-.40, -.66,-.80, -.36,-.90,
    -.12,-.96, .34,-.96, .50,-.84,
    .62,-.70, .62,-.40, .60,-.20,
    .58,0, .66,.20, .64,.40,
    .64,.56, .64,.68, .58,.74];
  /* the creases between the fingers, from the notch between two tips
     fading out short of the knuckles */
  var FRONT_SEAMS = [[-.48,.36, -.05,.33, .42,.37], [-.50,-.06, -.05,-.09, .44,-.05],
    [-.46,-.48, -.05,-.51, .40,-.47]];
  /* a pinch on an edge: the fingers lie flat across the front at their
     full length, from where they turn over the edge to their tips,
     forefinger on top, the middle finger longest and the little finger
     shortest; and the same in a mitten, one smooth pocket */
  var FRONT_PINCH = [.62,.46,
    .30,.56, -.95,.56, -1.20,.52,
    -1.36,.48, -1.36,.32, -1.20,.28,
    -1.44,.26, -1.50,.06, -1.32,.02,
    -1.46,-.02, -1.44,-.24, -1.26,-.28,
    -1.28,-.32, -1.24,-.52, -1.04,-.56,
    -.60,-.62, .20,-.62, .50,-.54,
    .64,-.44, .62,-.24, .60,-.12,
    .58,0, .66,.12, .64,.26,
    .64,.36, .64,.42, .62,.46];
  var FRONT_PINCH_MITT = [.62,.46,
    .30,.56, -.95,.56, -1.22,.50,
    -1.50,.40, -1.52,-.14, -1.32,-.38,
    -1.22,-.52, -.98,-.60, -.60,-.62,
    .10,-.62, .40,-.60, .50,-.54,
    .64,-.44, .62,-.24, .60,-.12,
    .58,0, .66,.12, .64,.26,
    .64,.36, .64,.42, .62,.46];
  var PINCH_SEAMS = [[-1.20,.28, -.40,.27, .36,.28], [-1.32,.02, -.40,0, .36,0],
    [-1.26,-.28, -.40,-.28, .36,-.28]];
  /* The thumb closes the other way from the fingers: it rises up the
     inner side over the forefinger's curled tip, which it covers, and is
     seen end on, its tip pointing up the item with the nail showing along
     its outer edge. It stands from the crease under the forefinger to
     the top of the fist, a little over the fist's inner edge and well
     short of the knuckles. */
  var THUMB_OVER = [-.34,.34,
    -.30,.50, -.30,.70, -.38,.80,
    -.44,.86, -.58,.86, -.64,.78,
    -.70,.66, -.70,.46, -.64,.34,
    -.56,.28, -.42,.28, -.34,.34];
  var THUMB_NAIL = [-.48,.80, -.52,.60, -.46,.40];
  function bez(ctx, c1, c2, p) { ctx.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,p.x,p.y); }
  function traceCurves(ctx, P, pts, close) {
    var p=P(pts[0],pts[1]),i;
    ctx.beginPath();
    ctx.moveTo(p.x,p.y);
    for(i=2;i+5<pts.length;i+=6)bez(ctx,P(pts[i],pts[i+1]),P(pts[i+2],pts[i+3]),P(pts[i+4],pts[i+5]));
    if(close)ctx.closePath();
  }
  /* A hand's outline from the cuff: each side starts on the cuff, across
     the forearm, and reaches the hand's start round the wrist. The outer
     side of a bent wrist rounds over the joint; the inner side meets the
     hand's edge at the cuff, where the bend's crease is. open leaves it
     open across the cuff, so no line crosses the wrist there. */
  function traceOutline(ctx, h, outline, open) {
    function P(u, t) { return handPoint(h,u,t); }
    var c=h.cuff;
    if(!c){traceCurves(ctx,P,outline,!open);return;}
    var n=outline.length,ro=outline[0]*h.width,ri=-outline[n-2]*h.width,i;
    var nx=h.side*c.dy,ny=-h.side*c.dx;
    var Ho=P(outline[0],outline[1]),Hi=P(outline[n-2],outline[n-1]);
    var O0={x:c.x+nx*ro,y:c.y+ny*ro},I0={x:c.x-nx*ri,y:c.y-ny*ri};
    /* a wrist going into an opening seen end on starts at the inside of
       its ring, so its sides run on into the hand's edges */
    var t=h.opening,Oe=t&&openingEnd(t,O0,c),Ie=t&&openingEnd(t,I0,c),tube=!!(Oe&&Ie);
    ctx.beginPath();
    if(tube){ctx.moveTo(Oe.x,Oe.y);ctx.lineTo(O0.x,O0.y);}
    else ctx.moveTo(O0.x,O0.y);
    if(c.turn<0)wristArc(ctx,h,{x:h.x+nx*ro,y:h.y+ny*ro},Ho,ro);
    else ctx.lineTo(Ho.x,Ho.y);
    for(i=2;i+5<n;i+=6)bez(ctx,P(outline[i],outline[i+1]),P(outline[i+2],outline[i+3]),P(outline[i+4],outline[i+5]));
    if(c.turn>0)wristArc(ctx,h,Hi,{x:h.x-nx*ri,y:h.y-ny*ri},ri);
    ctx.lineTo(I0.x,I0.y);
    if(tube)ctx.lineTo(Ie.x,Ie.y);
    if(open)return;
    if(tube)openingArc(ctx,t,Ie,Oe,c);
    ctx.closePath();
  }
  /* Where a wrist side from p, running back along the forearm from the
     cuff c, meets the inside of the opening's ring t ({x, y, a, b, rot}),
     or null when p lies outside it. */
  function openingLocal(t, x, y) {
    var cs=Math.cos(t.rot),sn=Math.sin(t.rot);
    return {x:x*cs+y*sn,y:-x*sn+y*cs};
  }
  function openingEnd(t, p, c) {
    var q=openingLocal(t,p.x-t.x,p.y-t.y),v=openingLocal(t,-c.dx,-c.dy);
    var a2=t.a*t.a,b2=t.b*t.b;
    var A=v.x*v.x/a2+v.y*v.y/b2,B=2*(q.x*v.x/a2+q.y*v.y/b2),C=q.x*q.x/a2+q.y*q.y/b2-1;
    if(A<1e-12||C>0)return null;
    var s=(-B+Math.sqrt(Math.max(0,B*B-4*A*C)))/(2*A);
    return {x:p.x-c.dx*s,y:p.y-c.dy*s};
  }
  /* the inside of the ring from one wrist side round its far side, back
     along the forearm, to the other */
  function openingArc(ctx, t, from, to, c) {
    function angle(p) { var q=openingLocal(t,p.x-t.x,p.y-t.y); return Math.atan2(q.y/t.b,q.x/t.a); }
    var v=openingLocal(t,-c.dx,-c.dy),a0=angle(from),a1=angle(to),far=Math.atan2(v.y/t.b,v.x/t.a);
    var TWO=Math.PI*2,span=((a1-a0)%TWO+TWO)%TWO,toFar=((far-a0)%TWO+TWO)%TWO;
    ctx.ellipse(t.x,t.y,t.a,t.b,t.rot,a0,a1,toFar>span);
  }
  /* the outer side of a bent wrist, round the joint at the hand's start */
  function wristArc(ctx, h, from, to, r) {
    var a0=Math.atan2(from.y-h.y,from.x-h.x),a1=Math.atan2(to.y-h.y,to.x-h.x),d=a1-a0;
    while(d>Math.PI)d-=2*Math.PI;
    while(d<-Math.PI)d+=2*Math.PI;
    ctx.lineTo(from.x,from.y);
    ctx.arc(h.x,h.y,r,a0,a0+d,d<0);
  }
  /* firm draws only the weight 1 marks: a mitten keeps its thumb line
     and loses the finger seams */
  function strokeMarks(ctx, h, marks, inkC, q, firm) {
    var weight,i,m,a,c,e;
    for(weight=1;weight>=(firm?1:0);weight--){
      ink(ctx,weight?.85:.75,inkC,weight?.5:.42,q);
      ctx.beginPath();
      for(i=0;i<marks.length;i++){
        m=marks[i];
        if(m[0]!==weight)continue;
        a=handPoint(h,m[1],m[2]);c=handPoint(h,m[3],m[4]);e=handPoint(h,m[5],m[6]);
        ctx.moveTo(a.x,a.y);
        ctx.quadraticCurveTo(c.x,c.y,e.x,e.y);
      }
      ctx.stroke();
    }
  }
  /* The front of the grip at g ({x, y, axisX, axisY}, the axis pointing
     up the item, and pinch when the hand holds an edge between the
     fingers in front and the thumb behind, so no thumb shows) on the hand
     of that side. look gives its fill and line colours, mitt for a
     mitten's smooth fist with no finger seams, and shade, called with a function tracing each
     filled shape, to shade it as the rest of a gloved hand is shaded.
     Hand painters draw it over a gripping hand, and the
     carried stage draws it again over the item, so the fingers sit in
     front of the shaft. */
  function gripFront(ctx, b, side, g, look, q) {
    var w=b.handW*HAND_WIDTH,ox=-side*g.axisY,oy=side*g.axisX,i,m,a,c,e;
    function P(uo, s) { return {x:g.x+ox*uo*w+g.axisX*s*w,y:g.y+oy*uo*w+g.axisY*s*w}; }
    /* a shape filled, shaded as the rest of the hand is (look.shade, given
       a function that traces it) and outlined */
    function part(pts) {
      function trace() { traceCurves(ctx,P,pts,true); }
      trace();
      if(!look.shade){E.fillStrokeA(ctx,look.fill,look.line,1.1,.85,q);return;}
      ctx.fillStyle=cssV2(look.fill);
      ctx.fill();
      look.shade(trace);
      trace();
      ink(ctx,1.1,look.line,.85,q);
      ctx.stroke();
    }
    var seams=g.pinch?PINCH_SEAMS:FRONT_SEAMS;
    part(g.pinch?(look.mitt?FRONT_PINCH_MITT:FRONT_PINCH):(look.mitt?FRONT_MITT:FRONT));
    if(!look.mitt){
      ink(ctx,.75,look.line,.4,q);
      ctx.beginPath();
      for(i=0;i<seams.length;i++){
        m=seams[i];a=P(m[0],m[1]);c=P(m[2],m[3]);e=P(m[4],m[5]);
        ctx.moveTo(a.x,a.y);
        ctx.quadraticCurveTo(c.x,c.y,e.x,e.y);
      }
      ctx.stroke();
    }
    /* a pinch on an edge keeps the thumb behind the item */
    if(g.pinch)return;
    part(THUMB_OVER);
    if(!look.mitt){
      ink(ctx,.7,look.line,.35,q);
      ctx.beginPath();
      a=P(THUMB_NAIL[0],THUMB_NAIL[1]);c=P(THUMB_NAIL[2],THUMB_NAIL[3]);e=P(THUMB_NAIL[4],THUMB_NAIL[5]);
      ctx.moveTo(a.x,a.y);
      ctx.quadraticCurveTo(c.x,c.y,e.x,e.y);
      ctx.stroke();
    }
  }
  /* The hand forms, the rest form first: a hand whose pose names no
     known form is drawn relaxed. */
  var HAND_FORMS = {
    relaxed:{ outline:RELAXED, mitt:RELAXED_MITT, marks:RELAXED_MARKS, thumb:[-.50,.74], aim:hangAim },
    fist:{ outline:FIST, marks:FIST_MARKS, thumb:[.10,.46], aim:hangAim },
    open:{ outline:OPEN, marks:OPEN_MARKS, thumb:[1.06,.60], aim:hangAim, palm:true },
    clasped:{ outline:CLASPED, mitt:CLASPED_MITT, marks:CLASPED_MARKS, thumb:[-.66,.60], aim:claspAim, clasp:true },
    onBelt:{ outline:BELT, mitt:BELT_MITT, marks:BELT_MARKS, tucked:{ fill:BELT_THUMB, edge:BELT_THUMB_EDGE }, thumb:[-.54,.40], aim:beltAim },
    onHilt:{ outline:HOLD, marks:[], thumb:[.40,.20], aim:gripAim, grip:true, hilt:true },
    holding:{ outline:HOLD, marks:[], thumb:[.40,.20], aim:gripAim, grip:true, carries:true }
  };
  var FORM_IDS = Object.keys(HAND_FORMS);
  /* the form a hand takes when it closes on a carried item */
  var CARRY_FORM = FORM_IDS.filter(function (id) { return HAND_FORMS[id].carries; })[0];
  /* The side whose pose rests the hand on a hilt, or 0. */
  function hiltSide(b) {
    var side;
    for(side=-1;side<=1;side+=2){
      if(HAND_FORMS[handFormOf(poseArm(b,side))].hilt)return side;
    }
    return 0;
  }
  /* the outline a hand form draws: its fingers, or in a mitten its mitt
     outline where it has one */
  function formOutline(form, mitt) {
    var f=HAND_FORMS[form];
    return mitt&&f.mitt?f.mitt:f.outline;
  }
  /* the hand's closed outline, to fill or clip; mitt for a mitten */
  function handPath(ctx, b, side, hx, hy, mitt) {
    var h=handShape(b,side,hx,hy);
    traceOutline(ctx,h,formOutline(h.form,mitt),false);
  }
  /* the same outline left open at the wrist, to stroke */
  function handEdge(ctx, b, side, hx, hy, mitt) {
    var h=handShape(b,side,hx,hy);
    traceOutline(ctx,h,formOutline(h.form,mitt),true);
  }
  /* the form's marks in one colour; firm keeps only the weight 1 lines */
  function handMarks(ctx, h, inkC, q, firm) {
    strokeMarks(ctx,h,HAND_FORMS[h.form].marks,inkC,q,firm);
  }
  function handDetail(ctx, b, side, hx, hy, spec, q) {
    var h=handShape(b,side,hx,hy),skin=spec.skin.base;
    handMarks(ctx,h,shadeV2(skin,-.34),q,false);
    if(h.grip){
      gripFront(ctx,b,side,h.grip,{fill:skin,line:shadeV2(skin,-.3)},q);
    }
  }
  /* The thumb of a hand whose form tucks it behind the belt, after the
     hand's edge and before its marks: its base painted as part of the
     hand down to the top of the belt (or the cord), so the belt painted
     before shows where the rest of it goes behind. look gives its fill
     and line colours and shade, as gripFront's. */
  function thumbBase(ctx, b, side, hx, hy, look, q) {
    var h=handShape(b,side,hx,hy),form=HAND_FORMS[h.form],tucked=form&&form.tucked;
    if(!tucked)return;
    var hh=b.headH,cx=b.cx,far=hh*5,cord=!!garmentShape(b.kind).cord;
    var top=cord?b.waistY+2:b.waistY,dip=hh*(cord?.07:.05),half=b.waistHalf*1.02,lift=hh*.008;
    function P(u, t) { return handPoint(h,u,t); }
    function trace() { traceCurves(ctx,P,tucked.fill,true); }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx-far,top-far);
    ctx.lineTo(cx+far,top-far);
    ctx.lineTo(cx+far,top-lift);
    ctx.lineTo(cx+half,top-lift);
    ctx.quadraticCurveTo(cx,top+dip-lift,cx-half,top-lift);
    ctx.lineTo(cx-far,top-lift);
    ctx.closePath();
    ctx.clip();
    trace();
    ctx.fillStyle=cssV2(look.fill);
    ctx.fill();
    if(look.shade)look.shade(trace);
    traceCurves(ctx,P,tucked.edge,false);
    ink(ctx,look.width||1.2,look.line,look.alpha||.85,q);
    ctx.stroke();
    ctx.restore();
  }
  /* A bare hand: the skin, an edge open at the wrist, the marks and, on a
     gripping hand, the front of the grip. The figure's hands stage and a
     one-handed glove's bare hand both draw it. */
  function paintHand(ctx, b, side, hx, hy, spec, q) {
    var skin=spec.skin.base,clipped=handInSleeve(ctx,b,side);
    handPath(ctx,b,side,hx,hy);
    ctx.fillStyle=cssV2(skin);
    ctx.fill();
    handEdge(ctx,b,side,hx,hy);
    ink(ctx,1.2,shadeV2(skin,-.3),.85,q);
    ctx.stroke();
    thumbBase(ctx,b,side,hx,hy,{fill:skin,line:shadeV2(skin,-.3)},q);
    handDetail(ctx,b,side,hx,hy,spec,q);
    if(clipped)ctx.restore();
  }
  /* What garment, glove and carried-item painters read of the arms. */
  FB.portraitArms = {
    handForms:FORM_IDS.slice(),
    handShape:handShape,
    handPoint:handPoint,
    gripReach:function (b) { return b.handLen*HAND_LENGTH*GRIP_AT; },
    hiltSide:hiltSide,
    poseAnchor:poseAnchor,
    armGeometry:armGeometry
  };
  /* ===== end arms and hands ===== */

  /* ===== Figures and garments: children and infants =====
     Children keep the standing figure and take their proportions from the
     child factors in fullBodyFrame (js/portrait.js). A character younger
     than FB.figureChildren.infantAge is an infant: it has no standing
     figure, no legs, feet, arms or hands and no worn gear, and is drawn as
     one cloth bundle under the head, swaddled (a newborn) or in a carrying
     cloth (an older infant), resting on the figure's ground line. The
     bundle is a pure drawing of the body frame; it asks no randomness and
     reads no state. */
  var INFANT_LINEN = [226,219,200];
  function infantStyle(spec) {
    return spec.age<1?'swaddle':'sling';
  }
  /* The bundle: its top at the base of the neck, its foot on the ground
     line, and its half width at a fraction t of the way down. */
  function infantBundle(b, style) {
    var hh=b.headH,top=b.neckY-hh*.02,bottom=b.soleY-hh*.02;
    var w=hh*(style==='sling'?.58:.5);
    var keys=style==='sling'
      ?[[0,.62],[.1,.86],[.32,1],[.62,.97],[.88,.78],[1,.5]]
      :[[0,.7],[.1,.9],[.3,1],[.6,.96],[.88,.66],[1,.42]];
    function half(t) {
      var i=1;
      while(i<keys.length-1&&keys[i][0]<t)i++;
      var a=keys[i-1],c=keys[i],u=(t-a[0])/(c[0]-a[0]);
      u=u*u*(3-2*u);
      return w*mixV2(a[1],c[1],u);
    }
    return {cx:b.cx,top:top,bottom:bottom,len:bottom-top,w:w,half:half,style:style};
  }
  function bundlePath(ctx, g) {
    var steps=36,i,t,y;
    ctx.beginPath();
    for(i=0;i<=steps;i++){
      t=i/steps;y=g.top+g.len*t;
      if(i)ctx.lineTo(g.cx-g.half(t),y);else ctx.moveTo(g.cx-g.half(t),y);
    }
    for(i=steps;i>=0;i--){
      t=i/steps;y=g.top+g.len*t;
      ctx.lineTo(g.cx+g.half(t),y);
    }
    ctx.closePath();
  }
  function infantCloth(spec, style) {
    var raw=spec.cloth.raw,base=raw;
    if(style==='swaddle'){
      base=[Math.round(mixV2(raw[0],INFANT_LINEN[0],.62)),
        Math.round(mixV2(raw[1],INFANT_LINEN[1],.62)),
        Math.round(mixV2(raw[2],INFANT_LINEN[2],.62))];
    }
    return {base:base,dark:shadeV2(base,-.12),deep:shadeV2(base,-.22),
      light:shadeV2(base,.11),band:raw.slice(),
      trim:spec.cloth.trimRaw.slice(),fur:spec.cloth.furRaw.slice()};
  }
  /* The body the standing garment shading reads, restated for the bundle:
     its wrap line is the belt and its foot the hem. */
  function bundleBody(b, g) {
    var out={},key;
    for(key in b)out[key]=b[key];
    out.shoulderHalf=g.w*.9;out.shoulderY=g.top+g.len*.04;
    out.chestHalf=g.w*.95;out.chestY=g.top+g.len*.3;
    out.waistHalf=g.w;out.waistY=g.top+g.len*.55;
    out.hipHalf=g.w*.5;out.hipY=g.bottom-b.headH*.1;
    out.hemY=g.bottom;out.floorLength=false;
    return out;
  }
  function wrapBand(ctx, g, t, lean, color, alpha, thick) {
    var y=g.top+g.len*t,hw=g.half(t)*1.04;
    ctx.beginPath();
    ctx.moveTo(g.cx-hw,y-lean);
    ctx.quadraticCurveTo(g.cx,y+thick*.4,g.cx+hw,y+lean);
    ctx.lineTo(g.cx+hw,y+lean+thick);
    ctx.quadraticCurveTo(g.cx,y+thick*1.4,g.cx-hw,y-lean+thick);
    ctx.closePath();
    ctx.fillStyle=cssV2(color,alpha);
    ctx.fill();
  }
  function wrapEdge(ctx, g, t, lean) {
    var y=g.top+g.len*t,hw=g.half(t)*1.04;
    ctx.beginPath();
    ctx.moveTo(g.cx-hw,y-lean);
    ctx.quadraticCurveTo(g.cx,y+hw*.04,g.cx+hw,y+lean);
    ctx.stroke();
  }
  function swaddleDetail(ctx, g, cl, hh, q, fine) {
    var cx=g.cx;
    /* the cloth crosses over the chest in a V, one turn tucked over the
       other */
    ink(ctx,1.2,cl.deep,.7,q);
    ctx.beginPath();
    ctx.moveTo(cx-g.half(.12)*.96,g.top+g.len*.1);
    ctx.quadraticCurveTo(cx-g.w*.2,g.top+g.len*.2,cx+g.w*.55,g.top+g.len*.36);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx+g.half(.12)*.96,g.top+g.len*.1);
    ctx.quadraticCurveTo(cx+g.w*.2,g.top+g.len*.22,cx-g.w*.5,g.top+g.len*.4);
    ctx.stroke();
    /* two binding bands in the garment's own colour wrap the bundle */
    wrapBand(ctx,g,.5,hh*.03,cl.band,.82,hh*.1);
    wrapBand(ctx,g,.72,-hh*.02,cl.band,.82,hh*.1);
    if(!fine)return;
    ink(ctx,.9,cl.deep,.55,q);
    wrapEdge(ctx,g,.5,hh*.03);
    wrapEdge(ctx,g,.72,-hh*.02);
    ctx.beginPath();
    ctx.moveTo(cx,g.top+g.len*.78);
    ctx.quadraticCurveTo(cx+hh*.02,g.top+g.len*.9,cx-hh*.01,g.bottom-hh*.04);
    ctx.stroke();
  }
  function slingDetail(ctx, g, cl, hh, q, fine) {
    var cx=g.cx,x0=cx-g.half(.1)*.9,y0=g.top+g.len*.06;
    var x1=cx+g.half(.7)*1.05,y1=g.top+g.len*.74,i,t;
    /* a broad band carries the bundle across from one shoulder */
    ctx.beginPath();
    ctx.moveTo(x0,y0);
    ctx.lineTo(x0+hh*.2,y0-hh*.02);
    ctx.lineTo(x1+hh*.03,y1-hh*.1);
    ctx.lineTo(x1,y1+hh*.12);
    ctx.closePath();
    ctx.fillStyle=cssV2(cl.trim,.9);
    ctx.fill();
    ink(ctx,1.1,shadeV2(cl.trim,-.3),.65,q);
    ctx.stroke();
    /* the pouch gathers at its foot */
    ink(ctx,1,cl.deep,.55,q);
    for(i=-2;i<=2;i++){
      t=i*g.w*.2;
      ctx.beginPath();
      ctx.moveTo(cx+t,g.bottom-hh*.5);
      ctx.quadraticCurveTo(cx+t*1.1,g.bottom-hh*.25,cx+t*.55,g.bottom-hh*.04);
      ctx.stroke();
    }
    /* the knot at the shoulder, with its two short tails */
    var kx=x0+hh*.02,ky=y0+hh*.06;
    ctx.fillStyle=cssV2(shadeV2(cl.trim,-.1));
    ctx.beginPath();
    ctx.ellipse(kx,ky,hh*.09,hh*.07,-.3,0,TAU);
    ctx.fill();
    ink(ctx,1,shadeV2(cl.trim,-.35),.75,q);
    ctx.stroke();
    if(!fine)return;
    ctx.beginPath();
    ctx.moveTo(kx,ky+hh*.05);
    ctx.quadraticCurveTo(kx-hh*.05,ky+hh*.17,kx-hh*.02,ky+hh*.27);
    ctx.moveTo(kx+hh*.03,ky+hh*.05);
    ctx.quadraticCurveTo(kx+hh*.06,ky+hh*.16,kx+hh*.11,ky+hh*.23);
    ctx.stroke();
  }
  /* Paints the infant's bundle in place of the standing figure and
     returns its geometry. */
  function paintInfant(ctx, scaffold, descriptor, q) {
    var spec=descriptor.spec,b=scaffold.body,style=infantStyle(spec);
    var g=infantBundle(b,style),cl=infantCloth(spec,style),hh=b.headH;
    var fine=!(q&&q.icon);
    bundlePath(ctx,g);
    E.fillStrokeA(ctx,cl.base,cl.deep,2,.9,q);
    ctx.save();
    bundlePath(ctx,g);
    ctx.clip();
    E.kit.formShade(ctx,{layer:'body',view:'figure',kind:'',frame:null,pose:null,
      body:bundleBody(b,g),cloth:cl,item:null,spec:spec,quality:q,kit:E.kit,
      infant:true},function () { bundlePath(ctx,g); });
    if(style==='sling')slingDetail(ctx,g,cl,hh,q,fine);
    else swaddleDetail(ctx,g,cl,hh,q,fine);
    ctx.restore();
    return g;
  }
  /* ===== end children and infants ===== */

  FB.portraitAnatomy = {
    bodyFrame:bodyFrame,
    defaultPose:defaultPose,
    poseTarget:poseTarget,
    armLengths:armLengths,
    elbowClearance:elbowClearance,
    foreTube:foreTube,
    legPath:legPath,
    legDetail:legDetail,
    shoePath:shoePath,
    gownPath:gownPath,
    hemLine:hemLine,
    armPoints:armPoints,
    sleevePath:sleevePath,
    sleeveDetail:sleeveDetail,
    endOn:END_ON,
    handInSleeve:handInSleeve,
    thumbBase:thumbBase,
    handPath:handPath,
    handEdge:handEdge,
    handDetail:handDetail,
    handMarks:handMarks,
    gripFront:gripFront,
    paintHand:paintHand,
    paintInfant:paintInfant,
    infantBundle:infantBundle,
    infantStyle:infantStyle
  };
})();
