/* Fallowborn: the standing figure's layer pipeline. Loaded after
   js/portrait.js and js/portrait_anatomy.js; figure-only, so the bust never
   needs it. js/portrait.js measures the scaffold and paints the head; this
   file paints the body in layers, each a stage that draws the built-in
   shape or the painter registered for the layer's kind
   (FB.portraitShapes.figure), and the inset panels of hand items. The form
   shading block holds the default form shading kit hook and the carried
   items block the carried-item stage. Painting is pure: no randomness and
   no state. docs/designs/characters.md (Figures and garments) is the
   reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var E = FB.portraitFigureBridge, A = FB.portraitAnatomy;
  if (!E || !A) return;
  var shadeV2 = E.shadeV2, ink = E.ink, fillStrokeA = E.fillStrokeA, fEll = E.fEll,
    gemDot = E.gemDot, cssV2 = E.cssV2, hexToRgbV2 = E.hexToRgbV2, pickArt = E.pickArt,
    garmentShape = E.garmentShape, drawItemArt = E.drawItemArt, GOLD = E.GOLD, TAU = E.TAU;
  var legPath = A.legPath, legDetail = A.legDetail, shoePath = A.shoePath,
    gownPath = A.gownPath, hemLine = A.hemLine, armPoints = A.armPoints,
    sleevePath = A.sleevePath, sleeveDetail = A.sleeveDetail, handPath = A.handPath,
    handDetail = A.handDetail;

  /* ---------- the standing figure ----------
     Ported from the reference: hose with garters, splayed shoes, a
     gown with the one detail that names its cloth kind, sleeves with
     cuffs, and hands with fingers and a thumb web. */
  function figureCloth(spec) {
    var raw=spec.cloth.raw;
    return {base:raw,dark:shadeV2(raw,-.12),deep:shadeV2(raw,-.22),
      light:shadeV2(raw,.11),
      trim:spec.cloth.trimRaw.slice(),fur:spec.cloth.furRaw.slice()};
  }
  /* each cloth kind gets the one feature that names it: quilting on a
     gambeson, buttons on a doublet and cassock, a scapular on a habit,
     banded trim on court dress, fur on royal, a laced slit on a tunic */
  function topDetail(ctx, b, spec, cl, q) {
    var hh=b.headH;
    var nHalf=b.shoulderHalf*.34,nY=b.shoulderY-4;
    var kind=b.kind,shape=garmentShape(kind),detail=shape.detail;
    var seam=shadeV2(cl.deep,-.12);
    var i,x,y,n,qx;
    if(detail==='clavi'){
      /* Vertical clavi and a fastened mantle identify late antique rank. */
      ink(ctx,shape.mantle?2.4:1.5,cl.trim,.78,q);
      for(i=-1;i<=1;i+=2){
        x=b.cx+i*b.waistHalf*.43;
        ctx.beginPath();ctx.moveTo(x,b.shoulderY+hh*.14);
        ctx.lineTo(x,b.hemY-hh*.07);ctx.stroke();
      }
      if(shape.mantle){
        ctx.beginPath();
        ctx.moveTo(b.cx-b.shoulderHalf*.9,b.shoulderY+hh*.1);
        ctx.quadraticCurveTo(b.cx,b.chestY+hh*.1,
          b.cx+b.shoulderHalf*.9,b.shoulderY+hh*.03);
        ctx.lineTo(b.cx+b.shoulderHalf*.65,b.shoulderY+hh*.26);
        ctx.quadraticCurveTo(b.cx,b.chestY+hh*.28,
          b.cx-b.shoulderHalf*.8,b.shoulderY+hh*.26);
        ctx.closePath();
        fillStrokeA(ctx,cl.dark,cl.trim,1.4,.8,q);
        gemDot(ctx,b.cx+b.shoulderHalf*.67,b.shoulderY+hh*.1,
          hh*.05,cl.trim,q);
      }
    }else if(detail==='armor'){
      ink(ctx,1,seam,.75,q);
      if(kind==='plate'){
        ctx.beginPath();ctx.moveTo(b.cx,b.shoulderY);ctx.lineTo(b.cx,b.waistY);ctx.stroke();
        for(y=b.waistY;y<b.hemY;y+=hh*.12){
          ctx.beginPath();ctx.moveTo(b.cx-b.hipHalf,y);
          ctx.quadraticCurveTo(b.cx,y+hh*.12,b.cx+b.hipHalf,y);ctx.stroke();
        }
      }else{
        var step=kind==='mail'?hh*.075:hh*.15;
        for(y=b.shoulderY;y<b.hemY;y+=step){
          for(x=b.cx-b.waistHalf;x<b.cx+b.waistHalf;x+=step){
            if(kind==='lamellar')ctx.strokeRect(x,y,step*.8,step*.9);
            else{ctx.beginPath();ctx.arc(x,y,step*.35,0,Math.PI*2);ctx.stroke();}
          }
        }
      }
    }else if(detail==='quilted'){
      ink(ctx,1.15,seam,.6,q);
      for(x=-3;x<=3;x++){
        qx=b.cx+x*hh*.155;
        ctx.beginPath();
        ctx.moveTo(qx,b.shoulderY+hh*.18);
        ctx.bezierCurveTo(qx+x*1.5,b.waistY,qx+x*3,b.hipY,
          qx+x*5,b.hemY-2);
        ctx.stroke();
      }
      ink(ctx,1.4,shadeV2(cl.deep,-.2),.7,q);
      ctx.beginPath();
      ctx.moveTo(b.cx-nHalf*1.15,nY+hh*.06);
      ctx.quadraticCurveTo(b.cx,nY+hh*.16,b.cx+nHalf*1.15,nY+hh*.06);
      ctx.stroke();
    }else if(detail==='buttoned'){
      ink(ctx,1.1,seam,.6,q);
      ctx.beginPath();
      ctx.moveTo(b.cx-hh*.055,nY+2);
      ctx.lineTo(b.cx-hh*.055,b.hemY-hh*.03);
      ctx.stroke();
      for(i=0;i<6;i++){
        y=nY+hh*.09+(b.hemY-nY-hh*.16)*(i/5);
        gemDot(ctx,b.cx+hh*.012,y,hh*.016,cl.trim,q);
      }
    }else if(detail==='buttons'){
      n=b.floorLength?11:7;
      for(i=0;i<n;i++){
        y=nY+hh*.09+(b.hemY-nY-hh*.18)*(i/(n-1));
        fEll(ctx,b.cx,y,hh*.015,hh*.015,shadeV2(cl.base,.2));
      }
      ink(ctx,1.3,shadeV2(cl.light,-.02),.5,q);
      ctx.beginPath();
      ctx.moveTo(b.cx-nHalf,nY+hh*.04);
      ctx.quadraticCurveTo(b.cx,nY+hh*.13,b.cx+nHalf,nY+hh*.04);
      ctx.stroke();
    }else if(detail==='scapular'){
      var sw=b.waistHalf*.58;
      ctx.beginPath();
      ctx.moveTo(b.cx-sw,nY+hh*.05);
      ctx.lineTo(b.cx-sw*1.14,b.hemY-hh*.10);
      ctx.lineTo(b.cx+sw*1.14,b.hemY-hh*.10);
      ctx.lineTo(b.cx+sw,nY+hh*.05);
      ctx.closePath();
      fillStrokeA(ctx,shadeV2(cl.dark,-.07),shadeV2(cl.deep,-.16),1.3,.75,q);
    }else if(detail==='banded'){
      ink(ctx,2.6,cl.trim,.85,q);
      ctx.beginPath();
      ctx.moveTo(b.cx-nHalf-hh*.06,nY+hh*.05);
      ctx.quadraticCurveTo(b.cx,nY+hh*.19,b.cx+nHalf+hh*.06,nY+hh*.05);
      ctx.stroke();
      ink(ctx,2.1,cl.trim,.78,q);
      ctx.beginPath();
      ctx.moveTo(b.cx,nY+hh*.17);
      ctx.lineTo(b.cx,b.hemY-hh*.05);
      ctx.stroke();
      if(shape.ermine){
        /* the ermine mantle hangs over the shoulders and dips at the
           breast, ticked rather than drawn hair by hair */
        var sh2=b.shoulderHalf;
        ctx.beginPath();
        ctx.moveTo(b.cx-sh2*.88,b.shoulderY+hh*.13);
        ctx.bezierCurveTo(b.cx-sh2*.58,b.shoulderY-hh*.02,
          b.cx-nHalf*1.05,nY-2,b.cx,nY);
        ctx.bezierCurveTo(b.cx+nHalf*1.05,nY-2,
          b.cx+sh2*.58,b.shoulderY-hh*.02,
          b.cx+sh2*.88,b.shoulderY+hh*.13);
        ctx.bezierCurveTo(b.cx+sh2*.46,b.shoulderY+hh*.21,
          b.cx-sh2*.46,b.shoulderY+hh*.21,
          b.cx-sh2*.88,b.shoulderY+hh*.13);
        ctx.closePath();
        fillStrokeA(ctx,cl.fur,shadeV2(cl.fur,-.3),1.3,.9,q);
        ink(ctx,.8,shadeV2(cl.fur,-.34),.45,q);
        for(i=-4;i<=4;i++){
          x=b.cx+i*sh2*.18;
          y=b.shoulderY+hh*(.075+.05*(1-Math.abs(i)/4));
          ctx.beginPath();
          ctx.arc(x,y,hh*.028,.3,Math.PI*.85);
          ctx.stroke();
        }
      }
    }else{
      /* a tunic is got into through a laced slit at the throat */
      ink(ctx,1.2,seam,.6,q);
      ctx.beginPath();
      ctx.moveTo(b.cx,nY+1);
      ctx.lineTo(b.cx,nY+hh*.17);
      ctx.stroke();
      ink(ctx,1,seam,.55,q);
      ctx.beginPath();
      for(i=0;i<4;i++){
        x=b.cx+(i%2?1:-1)*hh*.048;
        y=nY+hh*(.05+i*.038);
        if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
      ctx.stroke();
      if(shape.placket){
        ink(ctx,1.1,seam,.5,q);
        ctx.beginPath();
        ctx.moveTo(b.cx,nY+hh*.19);
        ctx.lineTo(b.cx,b.hemY-hh*.04);
        ctx.stroke();
      }
    }
    if(shape.hemLine){
      ink(ctx,1.2,seam,.45,q);
      hemLine(ctx,b,b.headH*.05);
      ctx.stroke();
    }
  }

  /* ===== Figures and garments: figure layer pipeline =====
     Each stage paints one layer of the figure. A declared kind (FBDATA.
     figureKinds) whose painter is not registered draws as its fallback: a
     worn body, under or over kind swaps the garment for its fallback shape
     (an armour fallback also shortens the hem) and a feet kind draws its
     fallback footwear. A body kind keeps its fallback outline even once its
     painter registers; the painter then replaces the garment detail. The
     stages run in today's paint order; the layer order the figure is
     moving to is in docs/designs/characters.md. */
  var FIGURE_LAYERS = ['back', 'legs', 'feet', 'under', 'body', 'waist', 'over',
    'cloakFront', 'sleeves', 'hands', 'carried', 'neck', 'insets'];
  var WORN_GARMENT_LAYERS = ['under', 'body', 'over'];
  function declaredKind(id, layers) {
    var record = E.figureKind(id);
    return record && layers.indexOf(record.layer) >= 0 ? record : null;
  }
  /* The art kind a worn body item paints as: its own kind, the fallback
     of a declared body kind or of an under or over kind whose painter is
     not registered, or nothing for an under or over kind whose painter
     paints it at its own layer. */
  function wornBodyKind(kind) {
    var record = declaredKind(kind, WORN_GARMENT_LAYERS);
    if (!record) return kind;
    if (record.layer !== WORN_GARMENT_LAYERS[1] && E.figureShape('bodyKind', kind)) return '';
    return record.fallback;
  }
  function wornFeet(item) {
    var record = item ? declaredKind(item.art.kind, ['feet']) : null;
    if (!record || E.figureShape('bodyKind', item.art.kind)) return item;
    return Object.assign({}, item, { art:Object.assign({}, item.art, { kind:record.fallback }) });
  }
  /* The declared kind worn at each layer: the worn body item's own kind
     for its layer, else the wardrobe's resolved layers (spec.layers) and
     the wardrobe garment's declared kind. */
  function layerKinds(fig, view) {
    var spec = fig.spec, b = fig.b, out = {}, layers = spec.layers || {};
    var bodyItem = fig.bodyItem, worn = bodyItem ? E.figureKind(bodyItem.art.kind) : null;
    ['under', 'over', 'cloak'].forEach(function (layer) {
      if (worn && worn.layer === layer) out[layer] = bodyItem.art.kind;
      else if (layers[layer]) out[layer] = layers[layer].kind;
    });
    if (worn && worn.layer === WORN_GARMENT_LAYERS[1]) out.body = bodyItem.art.kind;
    else out.body = b.kind === spec.cloth.kind && spec.cloth.figureKind ? spec.cloth.figureKind : b.kind;
    var feet = fig.descriptor.loadout.feet;
    if (feet && declaredKind(feet.art.kind, ['feet'])) out.feet = feet.art.kind;
    var gloves = fig.descriptor.loadout.gloves;
    if (gloves && declaredKind(gloves.art.kind, ['gloves'])) out.gloves = gloves.art.kind;
    var shown = view && view.kind ? E.figureKind(view.kind) : null;
    if (shown) out[shown.layer] = view.kind;
    var over = out.over ? E.figureKind(out.over) : null;
    out.sleeves = over && over.silhouette.sleeves !== 'none' ? out.over : out.body;
    return out;
  }
  function figureState(scaffold, descriptor, q, view) {
    var spec=descriptor.spec,b=scaffold.body,cx=b.cx;
    var cl=figureCloth(spec);
    /* Worn gear is integrated, never pasted: a jack recolors the
       garment it replaces and quilts it, a belt recolors the belt
       construction, boots recolor the shoes and rise over the ankle.
       Carried gear (hands, ring) is not composited onto the body at
       all; the equipment grid names it. */
    var bodyItem=descriptor.loadout.body;
    if(bodyItem){
      var bc=hexToRgbV2(pickArt(bodyItem,['metals','cloths','leathers'],'#5b402b',2));
      var bt=hexToRgbV2(pickArt(bodyItem,['threads','trims','gems'],'#c5a454',3));
      if(bc){
        cl.base=bc;cl.dark=shadeV2(bc,-.12);
        cl.deep=shadeV2(bc,-.22);cl.light=shadeV2(bc,.11);
      }
      if(bt)cl.trim=bt;
      var artKind=wornBodyKind(bodyItem.art.kind);
      if(artKind==='jack'||artKind==='chest')b.kind='gambeson';
      if(['mail','lamellar','plate'].indexOf(artKind)>=0){
        b.kind=artKind; b.floorLength=false; b.hemY=b.hipY+b.headH*.45;
      }else if(artKind&&artKind!==bodyItem.art.kind)b.kind=artKind;
    }
    var hose=shadeV2(cl.deep,-.04);
    var feetItem=wornFeet(descriptor.loadout.feet);
    var shoe=[52,40,32];
    if(feetItem){
      var armoredFeet=feetItem.art.kind==='mail_boots'||feetItem.art.kind==='plate_boots';
      var fc=hexToRgbV2(pickArt(feetItem,armoredFeet?['metals']:['leathers','cloths'],'#5b402b',2));
      if(fc)shoe=fc;
    }
    b.frame=A.bodyFrame(b);
    b.pose=view&&view.pose||figurePose(spec);
    var fig={spec:spec,b:b,cx:cx,cl:cl,q:q,descriptor:descriptor,bodyItem:bodyItem,
      hose:hose,feetItem:feetItem,shoe:shoe,armoredFeet:armoredFeet,sx:-spec.lightSide};
    fig.kinds=layerKinds(fig,view);
    return fig;
  }
  /* The pose record the figure takes: the selected pose, else the default
     record (data/figure_poses.js). */
  function figurePose(spec) {
    var poses = FBDATA.figurePoses || {};
    if (spec.pose && Object.prototype.hasOwnProperty.call(poses, spec.pose)) return poses[spec.pose];
    return A.defaultPose();
  }
  /* The part a layer painter receives (docs/designs/characters.md, Figures
     and garments: the part object). */
  function figurePart(fig, layer, kind, item) {
    return {layer:layer, view:'figure', kind:kind || '', frame:fig.b.frame, pose:fig.b.pose,
      body:fig.b, cloth:fig.cl, item:E.itemPart(item), spec:fig.spec, quality:fig.q,
      kit:E.kit};
  }
  function consult(ctx, fig, table, painter, layer, kind, item, side) {
    if (!kind) return false;
    var part = figurePart(fig, layer, kind, item);
    if (side) part.side = side;
    return E.paintFigureShape(table, kind, painter, ctx, part);
  }
  /* The variation and finish kit hooks and a registered motif decorate
     a painted layer; by default they add nothing. */
  function decorate(ctx, part) {
    E.decorate(ctx, part, part.kit.variation(part));
    E.decorate(ctx, part, part.kit.finish(part));
    if (part.item && part.item.motif) {
      E.paintFigureShape('motif', part.item.motif, 'paint', ctx, Object.assign({}, part));
    }
  }
  function paintBack(ctx, fig) {
    consult(ctx,fig,'cloak','back','back',fig.kinds.cloak,fig.bodyItem);
  }
  function paintLegs(ctx, fig) {
    var spec=fig.spec,b=fig.b,cx=fig.cx,hose=fig.hose,feetItem=fig.feetItem,shoe=fig.shoe,q=fig.q;
    var side;
    /* legs and shoes first; everything else overlaps them */
    if(!b.floorLength){
      if(b.hemY<b.hipY){
        /* hose are joined at the seat under a short doublet */
        var seatW=b.stance+b.legTop;
        var seatTop=b.hemY-b.headH*.12;
        ctx.beginPath();
        ctx.moveTo(cx-seatW*.86,seatTop);
        ctx.bezierCurveTo(cx-seatW*.96,b.hipY-b.headH*.14,
          cx-seatW,b.hipY-b.headH*.08,cx-seatW,b.hipY);
        ctx.lineTo(cx+seatW,b.hipY);
        ctx.bezierCurveTo(cx+seatW,b.hipY-b.headH*.08,
          cx+seatW*.96,b.hipY-b.headH*.14,cx+seatW*.86,seatTop);
        ctx.closePath();
        fillStrokeA(ctx,hose,shadeV2(hose,-.22),1.8,.9,q);
      }
      for(side=-1;side<=1;side+=2){
        legPath(ctx,b,side);
        fillStrokeA(ctx,hose,shadeV2(hose,-.22),1.8,.9,q);
        legDetail(ctx,b,spec,hose,side,q);
        if(feetItem&&feetItem.art.kind==='mail_boots'){
          ctx.save();legPath(ctx,b,side);ctx.clip();
          ctx.fillStyle=cssV2(shoe);ctx.fill();
          ctx.strokeStyle=cssV2(shadeV2(shoe,-.35));ctx.lineWidth=.6;
          for(var ly=b.hipY;ly<b.soleY;ly+=3){
            for(var lx=cx-45;lx<cx+45;lx+=3){
              ctx.beginPath();ctx.arc(lx,ly,1.1,0,Math.PI*2);ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
      /* the far leg reads back by a wash */
      ctx.save();
      ctx.globalAlpha=.3;
      legPath(ctx,b,-spec.lightSide);
      ctx.fillStyle=cssV2(shadeV2(hose,-.3));
      ctx.fill();
      ctx.restore();
    }
  }
  function paintFeet(ctx, fig) {
    var spec=fig.spec,b=fig.b,cx=fig.cx,feetItem=fig.feetItem,shoe=fig.shoe,q=fig.q;
    var armoredFeet=fig.armoredFeet,side;
    if(consult(ctx,fig,'bodyKind','figure','feet',fig.kinds.feet,feetItem))return;
    for(side=-1;side<=1;side+=2){
      if(feetItem&&!b.floorLength){
        /* the boot shaft rises over the ankle before the shoe */
        ctx.fillStyle=cssV2(shadeV2(shoe,-.06));
        ctx.fillRect(cx+side*b.stance*.95-b.legAnkle*1.05,
          b.soleY-b.shoeH*2.1,b.legAnkle*2.1,b.shoeH*1.5);
      }
      shoePath(ctx,b,side);
      fillStrokeA(ctx,side===spec.lightSide?shoe:shadeV2(shoe,-.1),
        shadeV2(shoe,-.3),1.6,.9,q);
      if(feetItem&&armoredFeet){
        ctx.save();shoePath(ctx,b,side);ctx.clip();
        ctx.strokeStyle=cssV2(shadeV2(shoe,-.35));ctx.lineWidth=.7;
        for(var fy=b.soleY-b.shoeH*2;fy<b.soleY+4;fy+=3){
          if(feetItem.art.kind==='plate_boots'){
            ctx.beginPath();ctx.moveTo(cx-45,fy);ctx.lineTo(cx+45,fy+2);ctx.stroke();
          }else for(var fx=cx-45;fx<cx+45;fx+=3){
            ctx.beginPath();ctx.arc(fx,fy,1.1,0,Math.PI*2);ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
  }
  function paintUnder(ctx, fig) {
    consult(ctx,fig,'bodyKind','figure','under',fig.kinds.under,fig.bodyItem);
  }
  function paintGown(ctx, fig) {
    var spec=fig.spec,b=fig.b,cx=fig.cx,cl=fig.cl,q=fig.q;
    var part=figurePart(fig,'body',fig.kinds.body,fig.bodyItem);
    gownPath(ctx,b);
    fillStrokeA(ctx,cl.base,cl.deep,2,.9,q);
    ctx.save();
    gownPath(ctx,b);
    ctx.clip();
    part.kit.formShade(ctx,part,function () { gownPath(ctx,b); });
    if(garmentShape(b.kind).folds){
      ink(ctx,1.1,shadeV2(cl.deep,-.05),.45,q);
      var fold,fx;
      for(fold=-2;fold<=2;fold++){
        if(!fold)continue;
        fx=cx+fold*b.waistHalf*.42;
        ctx.beginPath();
        ctx.moveTo(fx,b.waistY+4);
        ctx.quadraticCurveTo(fx+fold*2.5,(b.waistY+b.hemY)/2,
          fx+fold*(b.floorLength?9:5),b.hemY-2);
        ctx.stroke();
      }
    }
    if(!consult(ctx,fig,'bodyKind','figure','body',fig.kinds.body,fig.bodyItem)){
      E.garmentDetail(ctx,b,spec,cl,q,topDetail);
    }
    decorate(ctx,part);
    ctx.restore();
  }
  function paintOver(ctx, fig) {
    consult(ctx,fig,'bodyKind','figure','over',fig.kinds.over,fig.bodyItem);
  }
  function paintCloakFront(ctx, fig) {
    consult(ctx,fig,'cloak','front','cloakFront',fig.kinds.cloak,fig.bodyItem);
  }
  function paintSleeves(ctx, fig) {
    var spec=fig.spec,b=fig.b,cl=fig.cl,q=fig.q,side;
    for(side=-1;side<=1;side+=2){
      sleevePath(ctx,b,side);
      fillStrokeA(ctx,side===spec.lightSide?cl.base:shadeV2(cl.base,-.06),
        cl.deep,1.8,.9,q);
      ctx.save();
      sleevePath(ctx,b,side);
      ctx.clip();
      if(!consult(ctx,fig,'bodyKind','sleeves','sleeves',fig.kinds.sleeves,fig.bodyItem,side)){
        sleeveDetail(ctx,b,side,cl,q);
      }
      ctx.restore();
    }
  }
  function paintHands(ctx, fig) {
    var spec=fig.spec,b=fig.b,q=fig.q,descriptor=fig.descriptor,side,a;
    var gloves=fig.descriptor.loadout.gloves||null;
    if(!consult(ctx,fig,'gloves','hands','hands',fig.kinds.gloves,gloves)){
      for(side=-1;side<=1;side+=2){
        a=armPoints(b,side);
        handPath(ctx,b,side,a.wristX,a.wristY-b.headH*.015);
        fillStrokeA(ctx,spec.skin.base,shadeV2(spec.skin.base,-.3),1.4,.9,q);
        handDetail(ctx,b,side,a.wristX,a.wristY-b.headH*.015,spec,q);
      }
    }
    if(descriptor.loadout.ring){
      /* a ring is worn, not carried: a band across the ring finger in
         the item's metal, with its stone if it has one */
      var ringItem=descriptor.loadout.ring;
      var rm=hexToRgbV2(pickArt(ringItem,['metals'],'#c5a454',1))||GOLD;
      a=armPoints(b,1);
      if(ringItem.art.arm){
        /* an arm ring sits broad above the wrist instead */
        var armY=a.wristY-b.headH*.14;
        ink(ctx,b.handW*.3,rm,1,q);
        ctx.beginPath();
        ctx.moveTo(a.wristX-b.handW*.42,armY);
        ctx.quadraticCurveTo(a.wristX,armY+b.handW*.18,
          a.wristX+b.handW*.42,armY);
        ctx.stroke();
      }else{
        var rx=a.wristX+b.handW*.12;
        var ry=a.wristY-b.headH*.015+b.handLen*.66;
        ink(ctx,b.handW*.16,rm,1,q);
        ctx.beginPath();
        ctx.moveTo(rx-b.handW*.22,ry);
        ctx.lineTo(rx+b.handW*.22,ry);
        ctx.stroke();
        var ringGem=hexToRgbV2(pickArt(ringItem,['gems'],'#c5a454',3));
        if(ringGem)gemDot(ctx,rx,ry-b.handW*.06,b.handW*.12,ringGem,q);
      }
    }
  }
  function paintWaist(ctx, fig) {
    var spec=fig.spec,b=fig.b,cx=fig.cx,cl=fig.cl,q=fig.q,descriptor=fig.descriptor;
    var waistItem=descriptor.loadout.waist;
    if(!waistItem&&garmentShape(b.kind).cord){
      /* the cord, knotted and hanging at the hip */
      ink(ctx,2.2,[176,158,118],.9,q);
      ctx.beginPath();
      ctx.moveTo(cx-b.waistHalf,b.waistY+2);
      ctx.quadraticCurveTo(cx,b.waistY+b.headH*.07,cx+b.waistHalf,b.waistY+2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx+b.waistHalf*.55,b.waistY+b.headH*.05);
      ctx.lineTo(cx+b.waistHalf*.62,b.waistY+b.headH*.38);
      ctx.stroke();
    }else{
      var beltC=FB.station.rulesRealm(spec, null)?cl.trim:shadeV2(cl.deep,-.1);
      var buckle=FB.station.isLanded(spec, null)?GOLD:null;
      if(waistItem){
        var wc=hexToRgbV2(pickArt(waistItem,['leathers','cloths'],'#5b402b',2));
        if(wc)beltC=wc;
        buckle=hexToRgbV2(pickArt(waistItem,['metals'],'#c5a454',1))||GOLD;
      }
      ctx.beginPath();
      ctx.moveTo(cx-b.waistHalf*1.02,b.waistY);
      ctx.quadraticCurveTo(cx,b.waistY+b.headH*.05,
        cx+b.waistHalf*1.02,b.waistY);
      ctx.lineTo(cx+b.waistHalf*1.02,b.waistY+b.headH*.075);
      ctx.quadraticCurveTo(cx,b.waistY+b.headH*.125,
        cx-b.waistHalf*1.02,b.waistY+b.headH*.075);
      ctx.closePath();
      fillStrokeA(ctx,beltC,shadeV2(beltC,-.32),1.4,.9,q);
      if(buckle){
        ctx.beginPath();
        ctx.arc(cx,b.waistY+b.headH*.062,b.headH*.036,0,TAU);
        fillStrokeA(ctx,buckle,shadeV2(buckle,-.3),1.2,.9,q);
      }
      if(waistItem&&waistItem.art.pouch){
        /* the plated pouch hangs from the belt at the hip */
        var px=cx+b.waistHalf*.62,py=b.waistY+b.headH*.12,pw=b.headH*.12;
        ctx.beginPath();
        ctx.moveTo(px-pw,py);ctx.lineTo(px+pw,py);ctx.lineTo(px+pw,py+pw*1.2);
        ctx.quadraticCurveTo(px,py+pw*2.6,px-pw,py+pw*1.2);
        ctx.closePath();
        fillStrokeA(ctx,beltC,shadeV2(beltC,-.32),1.4,.9,q);
        ctx.beginPath();
        ctx.arc(px,py+pw*.85,pw*.65,0,TAU);
        fillStrokeA(ctx,buckle,shadeV2(buckle,-.3),1.2,.9,q);
      }
    }
  }
  /* a ruler's gown carries a broad trim band above the hem */
  function paintRulerHem(ctx, fig) {
    var spec=fig.spec,b=fig.b,cl=fig.cl,q=fig.q;
    if(FB.station.rulesRealm(spec, null)){
      ink(ctx,2.4,cl.trim,.85,q);
      hemLine(ctx,b,3);
      ctx.stroke();
    }
  }
  /* Stages in paint order. The ruler's hem trim belongs to the body layer
     but paints over the belt. */
  var STAGES = [
    {layer:FIGURE_LAYERS[0], paint:paintBack},
    {layer:FIGURE_LAYERS[1], paint:paintLegs},
    {layer:FIGURE_LAYERS[2], paint:paintFeet},
    {layer:FIGURE_LAYERS[3], paint:paintUnder},
    {layer:FIGURE_LAYERS[4], paint:paintGown},
    {layer:FIGURE_LAYERS[6], paint:paintOver},
    {layer:FIGURE_LAYERS[7], paint:paintCloakFront},
    {layer:FIGURE_LAYERS[8], paint:paintSleeves},
    {layer:FIGURE_LAYERS[9], paint:paintHands},
    {layer:FIGURE_LAYERS[5], paint:paintWaist},
    {layer:FIGURE_LAYERS[4], paint:paintRulerHem},
    {layer:FIGURE_LAYERS[10], paint:paintCarried}
  ];
  /* Paints the figure's body layers. view (the preview painter's, passed
     in or left on the descriptor) may name one layer to paint alone, a
     declared kind to wear at its layer and a pose record. */
  function paintFigure(ctx, scaffold, descriptor, q, view) {
    view=view||descriptor.previewView||null;
    var fig=figureState(scaffold,descriptor,q,view),only=view&&view.layer||'',i;
    for(i=0;i<STAGES.length;i++){
      if(!only||only===STAGES[i].layer)STAGES[i].paint(ctx,fig);
    }
    return fig;
  }
  /* ===== end figure layer pipeline ===== */

  /* ===== Figures and garments: form shading =====
     The default form shading kit hook: on the standing figure, a flat
     half-alpha wash in the cloth's deep shade down the side away from the
     light, inside the outline the painter has clipped. Elsewhere it draws
     nothing. */
  function flatFormShade(ctx, part, path) {
    var b=part&&part.body,cl=part&&part.cloth;
    if(!b||!cl||part.view!=='figure')return;
    var cx=b.cx,sx=-part.spec.lightSide;
    ctx.globalAlpha=.5;
    /* deep, not dark: at half alpha a -12% shade vanishes on the dark
       wardrobes, and the gown reads flat beside the reference */
    ctx.fillStyle=cssV2(cl.deep);
    ctx.beginPath();
    ctx.moveTo(cx+sx*b.shoulderHalf*1.2,b.shoulderY-10);
    ctx.lineTo(cx+sx*b.hipHalf*1.8,b.hemY+20);
    ctx.lineTo(cx+sx*b.hipHalf*.1,b.hemY+20);
    ctx.lineTo(cx+sx*b.chestHalf*.2,b.shoulderY-10);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=1;
  }
  FB.portraitShapes.figure.setHook('formShade', flatFormShade);
  /* ===== end form shading ===== */

  /* ===== Figures and garments: carried items =====
     A hand item whose art kind has a registered carry painter is drawn on
     the figure; a shared two-handed item is drawn once. */
  /* A placement behind the body (a bow, quiver or slung shield) paints in
     the back layer, every other in the carried layer. A kind with no
     registered painter paints from its record in FBDATA.itemCarry when the
     carried painters are loaded. */
  function carryConsult(ctx, fig, layer, item, side, two) {
    var kind=item.art.kind,part=figurePart(fig,layer,kind,item);
    part.side=side;part.twoHanded=two;
    if(E.paintFigureShape('carry',kind,'paint',ctx,part))return true;
    return !!(FB.portraitCarry&&FB.portraitCarry.paintData(ctx,part,kind));
  }
  function carriedStage(ctx, fig, behind) {
    var loadout=fig.descriptor.loadout,right=loadout.rightHand,left=loadout.leftHand;
    var two=!!(right&&left&&right.grip===2&&left.grip===2&&right.ref===left.ref);
    [right,two?null:left].forEach(function (item, i) {
      if(!item||!item.art||!item.art.kind)return;
      var side=i?1:-1,back=!!(FB.portraitCarry&&
        FB.portraitCarry.behind(item.art.kind,fig.b.pose,side,two));
      if(back===behind)carryConsult(ctx,fig,FIGURE_LAYERS[behind?0:10],item,side,two);
    });
  }
  function paintCarried(ctx, fig) { carriedStage(ctx,fig,false); }
  function paintBackCarried(ctx, fig) { carriedStage(ctx,fig,true); }
  STAGES.splice(1,0,{layer:FIGURE_LAYERS[0],paint:paintBackCarried});
  /* ===== end carried items ===== */

  /* The inset panels: boxes in the figure's bottom corners (design
     pixels) and the share of a box its object's longer side fills. The
     object's extent comes from FBDATA.itemCarry (through the carried
     painters); an object without one is drawn as an item picture of about
     100 units. */
  var INSET = {size:78,y:394,left:8,right:170,fill:.84};
  function drawInsetArt(ctx, item, cx, cy, size) {
    var kind=item.art&&item.art.kind,C=FB.portraitCarry;
    var extent=C&&kind?C.extent(kind):{span:100,middle:0};
    var scale=size*INSET.fill/extent.span;
    drawItemArt(ctx,item,cx,cy-extent.middle*scale,scale,0,false);
  }

  function insetPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath();
  }
  /* Hand objects cannot be worn convincingly, so the figure card shows
     them as framed inset panels in the bottom corners, below the
     figure: the right hand's object in the viewer-left box, the left
     hand's in the viewer-right box, and a shared two-handed object in
     the viewer-left box alone. Drawn last, they overlay a wide hem
     rather than fighting it for space. */
  function paintFigureInsets(ctx, descriptor, q) {
    var left=descriptor.loadout.leftHand;
    var right=descriptor.loadout.rightHand;
    if(!left&&!right)return;
    var two=right&&left&&right.grip===2&&left.grip===2&&
      right.ref===left.ref?right:null;
    var size=INSET.size,y=INSET.y,i,entry;
    var slots=two
      ? [{item:two,x:INSET.left}]
      : [right?{item:right,x:INSET.left}:null,left?{item:left,x:INSET.right}:null];
    for(i=0;i<slots.length;i++){
      entry=slots[i];
      if(!entry)continue;
      insetPath(ctx,entry.x,y,size,size,7);
      ctx.fillStyle='rgba(24,19,13,.88)';
      ctx.fill();
      insetPath(ctx,entry.x,y,size,size,7);
      ctx.strokeStyle=entry.item.quality==='masterwork'
        ? 'rgba(235,201,102,.85)' : 'rgba(122,99,58,.9)';
      ctx.lineWidth=2;
      ctx.stroke();
      drawInsetArt(ctx,entry.item,entry.x+size/2,y+size/2,size);
    }
  }

  FB.portraitFigure = {
    layers:FIGURE_LAYERS.slice(),
    paint:paintFigure,
    insets:paintFigureInsets,
    insetBox:INSET,
    flatFormShade:flatFormShade
  };
})();
