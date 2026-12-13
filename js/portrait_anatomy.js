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
     outward from the figure's middle and y downward; a woman's frame uses
     the target's female offsets where it gives them. The figure's pose is
     the record the figure painter set on the body, else the default record
     of data/figure_poses.js. An arm hangs from its frame shoulder joint: a
     pose may shrug or drop the shoulder a little but never moves it off
     the joint, and the elbow stays beside the body. The sleeve is the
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
    return arm&&arm.shoulder&&arm.elbow&&arm.wrist?arm:null;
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
    return {x:base.x+side*hh*x,y:base.y+hh*y};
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
  /* The arm's joints as the pose asks for them, held to the body: the
     shoulder within reach of its joint and the elbow beside the torso.
     With no usable record the arm hangs at rest. A hand that closes on a
     carried item takes the carrying form whatever its pose names, so no
     open fingers hang below the grip. */
  function rawArm(b, side) {
    var arm=poseArm(b,side),frame=b.frame||bodyFrame(b),hh=b.headH;
    var joint=(side<0?frame.right:frame.left).shoulder,s,e,w;
    if(arm){
      s=poseTarget(b,side,arm.shoulder);
      e=poseTarget(b,side,arm.elbow);
      w=poseTarget(b,side,arm.wrist);
    }else{
      s={x:joint.x,y:joint.y};
      e={x:frame.waist.x+side*hh*.8,y:frame.waist.y};
      w={x:frame.hip.x+side*hh*.8,y:frame.hip.y};
    }
    /* a hand that closes at a fixed grip (a hilt) puts its wrist the grip
       reach from it, toward the wrist the pose asks for */
    var held=heldAxis(b,side);
    if(held&&typeof held.x==='number'&&typeof held.y==='number'){
      var back=unit(w.x-held.x,w.y-held.y),reach=b.handLen*HAND_LENGTH*GRIP_AT;
      w={x:held.x+back.x*reach,y:held.y+back.y*reach+hh*WRIST_LIFT};
    }
    var off=unit(s.x-joint.x,s.y-joint.y),play=hh*SHOULDER_PLAY;
    if(off.len>play)s={x:joint.x+off.x*play,y:joint.y+off.y*play};
    var clear=torsoHalf(frame,e.y)+b.armR*.84*(1-ELBOW_OVERLAP);
    if((e.x-frame.cx)*side<clear)e={x:frame.cx+side*clear,y:e.y};
    var form=handFormOf(arm);
    return {s:s,e:e,w:w,hand:heldAxis(b,side)&&!HAND_FORMS[form].grip?CARRY_FORM:form};
  }
  /* Clasped hands meet at the middle of the two clasped wrists, a little
     below them; a hand clasped alone meets the figure's middle. */
  function claspPoint(b, r, side) {
    var other=rawArm(b,-side),frame=b.frame||bodyFrame(b);
    var mid=HAND_FORMS[other.hand].clasp
      ?{x:(r.w.x+other.w.x)/2,y:(r.w.y+other.w.y)/2}
      :{x:frame.cx,y:r.w.y};
    return {x:mid.x,y:mid.y+b.handLen*.12};
  }
  /* The arm's three joints from the pose, and its hand form. A clasped
     wrist is set its reach from the clasp point, on its own side. */
  function armPoints(b, side) {
    var r=rawArm(b,side),w=r.w,clasp=null;
    if(HAND_FORMS[r.hand].clasp){
      clasp=claspPoint(b,r,side);
      var to=unit(side*Math.max(Math.abs(w.x-clasp.x),b.handW*.5),w.y-clasp.y);
      var reach=b.handLen*HAND_LENGTH*CLASP_REACH;
      w={x:clasp.x+to.x*reach,y:clasp.y+to.y*reach};
    }
    return {
      shoulderX:r.s.x,
      elbowX:r.e.x,
      wristX:w.x,
      shoulderY:r.s.y,
      elbowY:r.e.y,
      wristY:w.y,
      hand:r.hand,
      clasp:clasp
    };
  }
  /* The sleeve's measures: joints, segment directions and outward
     normals, the elbow's bisector and the radii at shoulder, elbow and
     wrist. */
  function armGeometry(b, side) {
    var a=armPoints(b,side),frame=b.frame||bodyFrame(b);
    var joint=(side<0?frame.right:frame.left).shoulder;
    var S={x:a.shoulderX,y:a.shoulderY},E={x:a.elbowX,y:a.elbowY},W={x:a.wristX,y:a.wristY};
    var u1=unit(E.x-S.x,E.y-S.y),u2=unit(W.x-E.x,W.y-E.y);
    var n1={x:side*u1.y,y:-side*u1.x},n2={x:side*u2.y,y:-side*u2.x};
    var nb=unit(n1.x+n2.x,n1.y+n2.y);
    if(nb.len<.2)nb={x:n1.x,y:n1.y,len:1};
    var miter=Math.min(1.6,1/Math.max(.62,nb.x*n1.x+nb.y*n1.y));
    return {a:a,S:S,E:E,W:W,u1:u1,u2:u2,n1:n1,n2:n2,nb:nb,
      rS:b.armR,rE:b.armR*.84*miter,rW:b.wristR,slope:finite(joint.slope,0),hh:b.headH};
  }
  function sleevePath(ctx, b, side) {
    var g=armGeometry(b,side),S=g.S,E=g.E,W=g.W,u1=g.u1,u2=g.u2,n1=g.n1,n2=g.n2,nb=g.nb;
    var rS=g.rS,rE=g.rE,rW=g.rW,L1=u1.len,L2=u2.len,hh=g.hh;
    /* the cap starts inside the joint on the shoulder line, rises a
       little over the joint and rounds down the outside of the arm */
    var inX=S.x-side*rS*.95,inY=S.y-g.slope*rS*.95;
    var dX=S.x+n1.x*rS+u1.x*rS*.4,dY=S.y+n1.y*rS+u1.y*rS*.4;
    var pitX=S.x-n1.x*rS*.92+u1.x*rS*1.25,pitY=S.y-n1.y*rS*.92+u1.y*rS*1.25;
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
    ctx.lineTo(wiX,wiY);
    ctx.bezierCurveTo(wiX-u2.x*L2*.35,wiY-u2.y*L2*.35,
      eiX+u2.x*L2*.28-n2.x*rE*.05,eiY+u2.y*L2*.28-n2.y*rE*.05,eiX,eiY);
    ctx.bezierCurveTo(eiX-u1.x*L1*.3,eiY-u1.y*L1*.3,
      pitX+u1.x*L1*.25,pitY+u1.y*L1*.25,pitX,pitY);
    ctx.quadraticCurveTo(inX+(pitX-inX)*.15,inY+(pitY-inY)*.45,inX,inY);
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
    /* the cuff crosses the forearm just above the wrist */
    ink(ctx,court?2.1:1.15,court?cl.trim:shadeV2(cl.deep,-.14),
      court?.8:.55,q);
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
  /* A gripping hand points at its side's anchor and closes around it
     when the anchor lies within its reach of the wrist; without one it
     hangs and grips an upright item. The other hand of a pose with an
     anchor grips the same item's axis. A hand closed on a carried item
     grips that item's own axis, so the front of the grip the hands stage
     draws lies under the one the carried stage draws over the item. */
  function gripAim(h, b, a, fore) {
    var anchor=poseAnchor(b),held=heldAxis(b,h.side),L=h.length,reach=L*GRIP_AT;
    var target=held&&typeof held.x==='number'&&typeof held.y==='number'?held
      :anchor&&anchor.side===h.side?anchor:null;
    hangAim(h,b,a,fore);
    if(target){
      var to=unit(target.x-h.x,target.y-h.y);
      if(to.len>L*.12){h.dirX=to.x;h.dirY=to.y;}
      reach=to.len;
    }
    h.length=L*Math.min(GRIP_MAX,Math.max(GRIP_MIN,reach/(L*GRIP_AT)));
    var grip=handPoint(h,0,GRIP_AT),axis=held||anchor||{axisX:0,axisY:-1};
    h.grip={x:grip.x,y:grip.y,axisX:axis.axisX,axisY:axis.axisY};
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
    var h={form:a.hand,side:side,x:hx,y:hy,dirX:0,dirY:1,width:b.handW*HAND_WIDTH,
      length:b.handLen*HAND_LENGTH,palm:!!form.palm,clasp:a.clasp,
      grip:null,thumb:null};
    form.aim(h,b,a,fore);
    h.thumb=handPoint(h,form.thumb[0],form.thumb[1]);
    return h;
  }
  /* Outlines are a start point and cubic curves, [u,t, then c1, c2 and
     end as u,t pairs]. Every outline runs from the wrist's outer side
     round the fingertips to its inner side: a short wrist about 0.8 hand
     widths across tapers out of the sleeve before the hand widens, and
     the wrist edge that closes the outline is never stroked, so the hand
     comes out of the cuff with no line across it. Marks are quadratic
     strokes [weight, start, control, end], weight 1 for the thumb's and
     the palm's lines and 0 for the faint finger seams; both stay light.
     A form's thumb is its thumb tip. */
  /* relaxed: turned in to show the back and the thumb, the fingers
     together and curled a little toward the palm, the thumb hanging
     beside the forefinger */
  var RELAXED = [.42,0,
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
    [1, -.30,.62, -.40,.46, -.42,.28],
    [0, .30,.72, .29,.82, .26,.90],
    [0, .06,.74, .05,.84, .02,.92]];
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
    [0, .62,.50, .10,.56, -.44,.50],
    [0, .34,.68, .32,.80, .30,.92],
    [0, .08,.70, .07,.82, .06,.94],
    [0, -.18,.68, -.19,.78, -.20,.88]];
  /* on the belt: the back of the hand, the fingers together over the
     belt and the thumb hooked behind it */
  var BELT = [.44,0,
    .44,.04, .42,.08, .42,.12,
    .46,.20, .64,.28, .64,.42,
    .66,.60, .64,.76, .58,.84,
    .50,.94, .28,.98, .08,.98,
    -.12,.98, -.36,.94, -.40,.84,
    -.46,.72, -.54,.56, -.52,.44,
    -.52,.30, -.46,.18, -.42,.12,
    -.42,.08, -.46,.04, -.48,0];
  var BELT_MARKS = [
    [0, .60,.50, .06,.56, -.48,.48],
    [0, .34,.66, .32,.78, .30,.90],
    [0, .08,.68, .07,.80, .06,.92],
    [0, -.18,.66, -.19,.76, -.20,.86]];
  /* holding and on the hilt: the wrist and the back of a closed hand
     behind the held item, turned edge on so the fist is narrower than
     the hand is long; the front of the grip is drawn over it (gripFront)
     and covers all of it below the wrist */
  var HOLD = [.40,0,
    .40,.04, .40,.08, .42,.11,
    .46,.14, .46,.20, .46,.28,
    .46,.38, .44,.48, .36,.53,
    .20,.56, -.16,.56, -.30,.53,
    -.38,.48, -.40,.38, -.40,.28,
    -.40,.20, -.40,.14, -.38,.11,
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
  /* the creases between the fingers, from the notch between two tips
     fading out short of the knuckles */
  var FRONT_SEAMS = [[-.48,.36, -.05,.33, .42,.37], [-.50,-.06, -.05,-.09, .44,-.05],
    [-.46,-.48, -.05,-.51, .40,-.47]];
  /* The thumb wraps the other way from the fingers: it comes out of the
     palm on the inner side over the forefinger's tip, which it covers,
     and bends across the fist low, its pad over the crease between the
     forefinger and the middle finger, so the forefinger shows above it.
     It is a little thicker than a finger and shorter: its tip ends past
     the middle of the fist, pointing toward the knuckles on the outer
     side, and a faint line marks its joint. */
  var THUMB_OVER = [-.64,.90,
    -.40,.86, -.10,.64, .06,.58,
    .22,.54, .24,.22, .08,.18,
    -.14,.14, -.46,.18, -.66,.16,
    -.78,.28, -.80,.80, -.64,.90];
  var THUMB_NAIL = [-.28,.76, -.33,.48, -.27,.20];
  function bez(ctx, c1, c2, p) { ctx.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,p.x,p.y); }
  function traceCurves(ctx, P, pts, close) {
    var p=P(pts[0],pts[1]),i;
    ctx.beginPath();
    ctx.moveTo(p.x,p.y);
    for(i=2;i+5<pts.length;i+=6)bez(ctx,P(pts[i],pts[i+1]),P(pts[i+2],pts[i+3]),P(pts[i+4],pts[i+5]));
    if(close)ctx.closePath();
  }
  function traceOutline(ctx, h, outline, open) {
    traceCurves(ctx,function (u, t) { return handPoint(h,u,t); },outline,!open);
  }
  /* firm draws only the weight 1 marks: a mitten keeps its thumb line
     and loses the finger seams */
  function strokeMarks(ctx, h, marks, inkC, q, firm) {
    var weight,i,m,a,c,e;
    for(weight=1;weight>=(firm?1:0);weight--){
      ink(ctx,weight?.85:.7,inkC,weight?.5:.28,q);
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
     up the item) on the hand of that side. look gives its fill and line
     colours, and mitt to leave out the finger seams. Hand painters draw it over a gripping hand, and the
     carried stage draws it again over the item, so the fingers sit in
     front of the shaft. */
  function gripFront(ctx, b, side, g, look, q) {
    var w=b.handW*HAND_WIDTH,ox=-side*g.axisY,oy=side*g.axisX,i,m,a,c,e;
    function P(uo, s) { return {x:g.x+ox*uo*w+g.axisX*s*w,y:g.y+oy*uo*w+g.axisY*s*w}; }
    traceCurves(ctx,P,FRONT,true);
    E.fillStrokeA(ctx,look.fill,look.line,1.1,.85,q);
    if(!look.mitt){
      ink(ctx,.75,look.line,.4,q);
      ctx.beginPath();
      for(i=0;i<FRONT_SEAMS.length;i++){
        m=FRONT_SEAMS[i];a=P(m[0],m[1]);c=P(m[2],m[3]);e=P(m[4],m[5]);
        ctx.moveTo(a.x,a.y);
        ctx.quadraticCurveTo(c.x,c.y,e.x,e.y);
      }
      ctx.stroke();
    }
    traceCurves(ctx,P,THUMB_OVER,true);
    E.fillStrokeA(ctx,look.fill,look.line,1.1,.85,q);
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
    relaxed:{ outline:RELAXED, marks:RELAXED_MARKS, thumb:[-.52,.62], aim:hangAim },
    fist:{ outline:FIST, marks:FIST_MARKS, thumb:[.10,.46], aim:hangAim },
    open:{ outline:OPEN, marks:OPEN_MARKS, thumb:[1.06,.60], aim:hangAim, palm:true },
    clasped:{ outline:CLASPED, marks:CLASPED_MARKS, thumb:[-.66,.60], aim:claspAim, clasp:true },
    onBelt:{ outline:BELT, marks:BELT_MARKS, thumb:[-.50,.30], aim:beltAim },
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
  /* the hand's closed outline, to fill or clip */
  function handPath(ctx, b, side, hx, hy) {
    var h=handShape(b,side,hx,hy);
    traceOutline(ctx,h,HAND_FORMS[h.form].outline,false);
  }
  /* the same outline left open at the wrist, to stroke */
  function handEdge(ctx, b, side, hx, hy) {
    var h=handShape(b,side,hx,hy);
    traceOutline(ctx,h,HAND_FORMS[h.form].outline,true);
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
  /* A bare hand: the skin, an edge open at the wrist, the marks and, on a
     gripping hand, the front of the grip. The figure's hands stage and a
     one-handed glove's bare hand both draw it. */
  function paintHand(ctx, b, side, hx, hy, spec, q) {
    var skin=spec.skin.base;
    handPath(ctx,b,side,hx,hy);
    ctx.fillStyle=cssV2(skin);
    ctx.fill();
    handEdge(ctx,b,side,hx,hy);
    ink(ctx,1.2,shadeV2(skin,-.3),.85,q);
    ctx.stroke();
    handDetail(ctx,b,side,hx,hy,spec,q);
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
    legPath:legPath,
    legDetail:legDetail,
    shoePath:shoePath,
    gownPath:gownPath,
    hemLine:hemLine,
    armPoints:armPoints,
    sleevePath:sleevePath,
    sleeveDetail:sleeveDetail,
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
