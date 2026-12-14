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
  var sideRamp = E.shading.sideRamp, shadowCurve = E.shading.shadowCurve,
    coreCurve = E.shading.coreCurve, softBlob = E.shading.softBlob,
    creaseStroke = E.shading.creaseStroke;
  var legPath = A.legPath, legDetail = A.legDetail, shoePath = A.shoePath,
    gownPath = A.gownPath, hemLine = A.hemLine, armPoints = A.armPoints,
    sleevePath = A.sleevePath, sleeveDetail = A.sleeveDetail;

  /* ---------- the standing figure ----------
     Ported from the reference: hose with garters, splayed shoes, a
     gown with the one detail that names its cloth kind, sleeves with
     cuffs, and hands with fingers and a thumb web. The cloth is the
     wardrobe garment's, or a worn layer's own color over its trim and
     fur. */
  function figureCloth(spec, color) {
    var raw=color||spec.cloth.raw;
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
     The figure paints its layers in the order docs/designs/characters.md
     (Figures and garments) fixes: back, legs, feet, under, body, waist,
     over, cloak front, sleeves, hands or gloves and carried. The neck goes
     under the garment's neckline and the neck item over the finished body,
     both from the head stack in js/portrait.js; the inset panels paint
     last. Each layer is worn from the wardrobe (the garment and the
     resolved under, over and cloak layers in spec.layers) or from an
     equipped item, and paints through the painter registered for its
     declared kind (FBDATA.figureKinds), or its fallback:
     - body: the garment outline, shaded through kit.formShade, then the
       body kind's painter or the built-in detail, then the variation,
       finish and motif decorations, and the ruler's hem trim;
     - under, over and cloak: their registered painters (figure, or the
       cloak's back and front); with none registered the layer draws
       nothing, so a wardrobe may name one early;
     - sleeves: from the outermost sleeved layer that paints (over, then
       body, then under), in that layer's cloth: the outline, kit.formShade,
       its sleeves painter or the built-in detail and a registered
       garment's sleeves layer, then the variation and finish decorations;
     - feet and hands: the feet kind's painter or the shoes, and the glove
       kind's painter or the bare hands.
     A body item of an under, over or cloak kind whose painter is
     registered is worn at that layer in its own colors, over the wardrobe
     garment. Any other body item replaces the garment and recolors it
     from its art: a declared under, body or over kind draws its fallback
     (an armour fallback also shortens the hem), the legacy jack and chest
     art kinds, which name no declared kind, the gambeson, and any other
     art kind keeps the wardrobe garment's cut. */
  var FIGURE_LAYERS = ['back', 'legs', 'feet', 'under', 'body', 'waist', 'over',
    'cloakFront', 'sleeves', 'hands', 'carried', 'neck', 'insets'];
  var WORN_GARMENT_LAYERS = ['under', 'body', 'over'];
  /* The layers a wardrobe dresses over or under the garment. */
  var DRESSED_LAYERS = ['under', 'over', 'cloak'];
  /* Where the sleeves come from, outermost first. */
  var SLEEVE_ORDER = ['over', 'body', 'under'];
  function declaredKind(id, layers) {
    var record = E.figureKind(id);
    return record && layers.indexOf(record.layer) >= 0 ? record : null;
  }
  /* Whether a declared under, over or cloak kind paints at its own layer:
     a painter is registered for it. */
  function paintsOwnLayer(record, kind) {
    if (!record || DRESSED_LAYERS.indexOf(record.layer) < 0) return false;
    return !!E.figureShape(record.layer === DRESSED_LAYERS[2] ? 'cloak' : 'bodyKind', kind);
  }
  /* The garment a body item that replaces the wardrobe garment paints as:
     a declared under, body or over kind's fallback, the gambeson for the
     legacy jack and chest art kinds, else the wardrobe garment (empty). */
  function wornBodyKind(kind) {
    var record = declaredKind(kind, WORN_GARMENT_LAYERS);
    if (record) return record.fallback;
    return kind === 'jack' || kind === 'chest' ? 'gambeson' : '';
  }
  /* The cloth an item paints in: its first metal, cloth or leather and its
     first thread, trim or gem, picked by its seed, over the wardrobe's
     trim and fur. */
  function itemCloth(spec, item) {
    var cl=figureCloth(spec);
    var bc=hexToRgbV2(pickArt(item,['metals','cloths','leathers'],'#5b402b',2));
    var bt=hexToRgbV2(pickArt(item,['threads','trims','gems'],'#c5a454',3));
    if(bc){
      cl.base=bc;cl.dark=shadeV2(bc,-.12);
      cl.deep=shadeV2(bc,-.22);cl.light=shadeV2(bc,.11);
    }
    if(bt)cl.trim=bt;
    return cl;
  }
  function wornFeet(item) {
    var record = item ? declaredKind(item.art.kind, ['feet']) : null;
    if (!record || E.figureShape('bodyKind', item.art.kind)) return item;
    return Object.assign({}, item, { art:Object.assign({}, item.art, { kind:record.fallback }) });
  }
  /* The worn layers, each { layer, kind, record, item, cloth }. The under,
     over and cloak layers come from the cloak slot's item (the cloak
     layer), a body item of that layer's kind, or the wardrobe's resolved
     layer in its own color; the body from a body item of a body kind, else
     the wardrobe garment's declared kind or the garment itself; the feet
     and gloves from items of their kinds. A kind the preview names is worn
     at its layer. The sleeves are the outermost sleeved layer that
     paints. */
  function wornLayers(fig, view) {
    var spec=fig.spec, b=fig.b, loadout=fig.descriptor.loadout, dressed=spec.layers || {}, out={};
    var bodyItem=fig.bodyItem, worn=bodyItem ? E.figureKind(bodyItem.art.kind) : null;
    var cloak=DRESSED_LAYERS[2], body=WORN_GARMENT_LAYERS[1];
    var cloakItem=loadout.cloak && declaredKind(loadout.cloak.art.kind, [cloak]) ? loadout.cloak : null;
    function wear(layer, kind, item, cloth) {
      out[layer]={ layer:layer, kind:kind, record:E.figureKind(kind), item:item || null, cloth:cloth };
    }
    DRESSED_LAYERS.forEach(function (layer) {
      if (layer === cloak && cloakItem) {
        wear(layer, cloakItem.art.kind, cloakItem, itemCloth(spec, cloakItem));
      } else if (worn && worn.layer === layer) {
        wear(layer, bodyItem.art.kind, bodyItem, fig.gear ? fig.cl : itemCloth(spec, bodyItem));
      } else if (dressed[layer]) {
        wear(layer, dressed[layer].kind, null, figureCloth(spec, dressed[layer].raw));
      }
    });
    if (worn && worn.layer === body) wear(body, bodyItem.art.kind, bodyItem, fig.cl);
    else wear(body, b.kind === spec.cloth.kind && spec.cloth.figureKind ? spec.cloth.figureKind : b.kind,
      fig.gear, fig.cl);
    var feet=loadout.feet;
    if (feet && declaredKind(feet.art.kind, ['feet'])) wear('feet', feet.art.kind, feet, itemCloth(spec, feet));
    var gloves=loadout.gloves;
    if (gloves && declaredKind(gloves.art.kind, ['gloves'])) {
      wear('gloves', gloves.art.kind, gloves, itemCloth(spec, gloves));
    }
    var shown=view && view.kind ? E.figureKind(view.kind) : null;
    if (shown) {
      var had=out[shown.layer];
      wear(shown.layer, view.kind, had ? had.item : null, had ? had.cloth : fig.cl);
    }
    out.sleeves=sleeveLayer(out);
    return out;
  }
  /* The outermost sleeved layer that paints: an over or under kind with
     sleeves and a registered painter, else the body (a built-in garment
     always has sleeves, and the arms are never bare). */
  function sleeveLayer(out) {
    var body=out[WORN_GARMENT_LAYERS[1]], i, entry, record;
    for (i = 0; i < SLEEVE_ORDER.length; i++) {
      entry=out[SLEEVE_ORDER[i]];
      record=entry ? entry.record : null;
      if (!entry || (record && record.silhouette && record.silhouette.sleeves === 'none')) continue;
      if (entry === body || E.figureShape('bodyKind', entry.kind)) return entry;
    }
    return body;
  }
  function figureState(scaffold, descriptor, q, view) {
    var spec=descriptor.spec,b=scaffold.body,cx=b.cx;
    var cl=figureCloth(spec);
    /* Worn gear is integrated, never pasted: a body item dresses its own
       layer or recolors the garment it replaces, a belt recolors the belt
       construction, boots recolor the shoes and rise over the ankle. */
    var bodyItem=descriptor.loadout.body||null;
    var layered=!!bodyItem&&paintsOwnLayer(E.figureKind(bodyItem.art.kind),bodyItem.art.kind);
    var gear=bodyItem&&!layered?bodyItem:null;
    if(gear){
      cl=itemCloth(spec,gear);
      var shape=wornBodyKind(gear.art.kind);
      if(shape){
        b.kind=shape;
        if(garmentShape(shape).detail==='armor'){
          b.floorLength=false; b.hemY=b.hipY+b.headH*.45;
        }
      }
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
    b.pose=poseForHands(view&&view.pose||figurePose(spec),descriptor.loadout);
    var fig={spec:spec,b:b,cx:cx,cl:cl,q:q,descriptor:descriptor,bodyItem:bodyItem,gear:gear,
      hose:hose,feetItem:feetItem,shoe:shoe,armoredFeet:armoredFeet,sx:-spec.lightSide};
    fig.layers=wornLayers(fig,view);
    fig.kinds={};
    Object.keys(fig.layers).forEach(function (layer) { fig.kinds[layer]=fig.layers[layer].kind; });
    carriedGrips(fig);
    return fig;
  }
  /* The pose record the figure takes: the selected pose, else the default
     record (data/figure_poses.js). */
  function figurePose(spec) {
    var poses = FBDATA.figurePoses || {};
    if (spec.pose && Object.prototype.hasOwnProperty.call(poses, spec.pose)) return poses[spec.pose];
    return A.defaultPose();
  }
  /* A pose whose anchor names the hand that holds its item is taken as
     the mirror image when that hand is empty and the other hand holds
     an item, so the hand the pose raises is the one carrying the item:
     the arms trade places and the anchor moves to the other side. */
  var POSE_SIDE_NAMES = { right:'left', left:'right' };
  var mirroredPoses = typeof WeakMap === 'function' ? new WeakMap() : null;
  function heldBy(item) { return !!(item && item.art && item.art.kind); }
  function poseForHands(pose, loadout) {
    return uprightGrip(mirrorForHands(pose, loadout), loadout);
  }
  function mirrorForHands(pose, loadout) {
    var anchor = pose && pose.anchor, arms = pose && pose.arms;
    if (!anchor || !arms || !loadout) return pose;
    var side = anchor.side === -1 ? 'right' : anchor.side === 1 ? 'left' : anchor.side;
    if (!Object.prototype.hasOwnProperty.call(POSE_SIDE_NAMES, side)) return pose;
    var other = POSE_SIDE_NAMES[side];
    if (heldBy(loadout[side + 'Hand']) || !heldBy(loadout[other + 'Hand'])) return pose;
    var mirror = mirroredPoses && mirroredPoses.get(pose);
    if (!mirror) {
      mirror = Object.assign({}, pose, {
        arms:Object.assign({}, arms, { right:arms.left, left:arms.right }),
        anchor:Object.assign({}, anchor, { side:other })
      });
      if (mirroredPoses) mirroredPoses.set(pose, mirror);
    }
    return mirror;
  }
  /* A hand that would close on an item standing on the ground while its
     arm hangs (a spear or staff grounded at the side) takes the arm of
     the pose record marked uprightGrip instead, the forearm forward with
     the item upright in the fist and anchored there, so the sleeve's
     opening faces the viewer. A small item hanging from the hand (a book)
     stays. Only a pose with no anchor of its own changes; the copies are
     cached per pose and side. */
  var uprightPoses = typeof WeakMap === 'function' ? new WeakMap() : null;
  function uprightRecord() {
    var poses = FBDATA.figurePoses || {}, id, rec;
    for (id in poses) {
      if (!Object.prototype.hasOwnProperty.call(poses, id)) continue;
      rec = poses[id];
      if (rec && rec.uprightGrip && rec.arms && rec.anchor) return rec;
    }
    return null;
  }
  function uprightGrip(pose, loadout) {
    var C = FB.portraitCarry, arms = pose && pose.arms;
    if (!arms || pose.anchor || !loadout || !C || !C.grounded) return pose;
    var rec = uprightRecord();
    if (!rec) return pose;
    var from = rec.anchor.side === -1 || rec.anchor.side === 'right' ? 'right' : 'left';
    var sides = ['right', 'left'], i, side, item, s;
    for (i = 0; i < sides.length; i++) {
      side = sides[i]; item = loadout[side + 'Hand']; s = side === 'right' ? -1 : 1;
      if (!heldBy(item) || !arms[side]) continue;
      if (!C.grounded(item.art.kind, pose, s)) continue;
      var cached = uprightPoses && uprightPoses.get(pose), copy = cached && cached[side];
      if (!copy) {
        var swapped = {};
        swapped[side] = rec.arms[from];
        copy = Object.assign({}, pose, {
          arms:Object.assign({}, arms, swapped),
          anchor:Object.assign({}, rec.anchor, { side:side })
        });
        if (uprightPoses) {
          if (!cached) { cached = {}; uprightPoses.set(pose, cached); }
          cached[side] = copy;
        }
      }
      return copy;
    }
    return pose;
  }
  /* The part a layer painter receives (docs/designs/characters.md, Figures
     and garments: the part object). */
  function figurePart(fig, layer, kind, item) {
    return {layer:layer, view:'figure', kind:kind || '', frame:fig.b.frame, pose:fig.b.pose,
      body:fig.b, cloth:fig.cl, item:E.itemPart(item), spec:fig.spec, quality:fig.q,
      kit:E.kit};
  }
  /* The part for a worn layer, in that layer's cloth and with its item. */
  function layerPart(fig, entry, layer) {
    var part = figurePart(fig, layer || entry.layer, entry.kind, entry.item);
    part.cloth = entry.cloth;
    return part;
  }
  function consult(ctx, fig, table, painter, layer, kind, item, side) {
    if (!kind) return false;
    var part = figurePart(fig, layer, kind, item);
    if (side) part.side = side;
    return E.paintFigureShape(table, kind, painter, ctx, part);
  }
  function consultLayer(ctx, fig, table, painter, layer, entry, side) {
    if (!entry || !entry.kind) return false;
    var part = layerPart(fig, entry, layer);
    if (side) part.side = side;
    return E.paintFigureShape(table, entry.kind, painter, ctx, part);
  }
  /* The variation and finish kit hooks decorate a painted layer and, on
     the layer its item is worn at, a registered motif; by default they add
     nothing. */
  function decorate(ctx, part, motif) {
    E.decorate(ctx, part, part.kit.variation(part));
    E.decorate(ctx, part, part.kit.finish(part));
    if (motif !== false && part.item && part.item.motif) {
      E.paintFigureShape('motif', part.item.motif, 'paint', ctx, Object.assign({}, part));
    }
  }
  /* An item worn at a layer its painter drew carries its motif there. */
  function layerMotif(ctx, fig, entry, layer) {
    if (entry.item && entry.item.motif) {
      E.paintFigureShape('motif', entry.item.motif, 'paint', ctx, layerPart(fig, entry, layer));
    }
  }
  function paintBack(ctx, fig) {
    consultLayer(ctx,fig,'cloak','back','back',fig.layers.cloak);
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
    if(consultLayer(ctx,fig,'bodyKind','figure','feet',fig.layers.feet))return;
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
  /* The under and over layers paint only through their registered figure
     painters. */
  function paintDressed(ctx, fig, layer) {
    var entry=fig.layers[layer];
    if(consultLayer(ctx,fig,'bodyKind','figure',layer,entry))layerMotif(ctx,fig,entry,layer);
  }
  function paintUnder(ctx, fig) {
    paintDressed(ctx,fig,DRESSED_LAYERS[0]);
  }
  /* The body: the garment outline in its cloth, shaded, then a body kind's
     painter or the built-in detail inside it, the decorations and the
     ruler's hem trim. A garment of another layer's kind (an armour
     fallback, say) keeps the built-in detail. */
  function paintBody(ctx, fig) {
    var spec=fig.spec,b=fig.b,cx=fig.cx,cl=fig.cl,q=fig.q,entry=fig.layers.body;
    var part=layerPart(fig,entry);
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
    var bodyKind=!!entry.record&&entry.record.layer===WORN_GARMENT_LAYERS[1];
    if(!bodyKind||!consultLayer(ctx,fig,'bodyKind','figure','body',entry)){
      E.garmentDetail(ctx,b,spec,cl,q,topDetail);
    }
    decorate(ctx,part);
    ctx.restore();
    paintRulerHem(ctx,fig);
  }
  function paintOver(ctx, fig) {
    paintDressed(ctx,fig,DRESSED_LAYERS[1]);
  }
  function paintCloakFront(ctx, fig) {
    var entry=fig.layers.cloak;
    if(consultLayer(ctx,fig,'cloak','front','cloakFront',entry))layerMotif(ctx,fig,entry,'cloakFront');
  }
  /* The body the sleeves are drawn on: the figure's own for the body
     layer, else one cut as the sleeve layer's fallback garment, so the
     built-in detail (plate couters, quilting, court cuffs) follows it. */
  function sleeveBody(fig, entry) {
    if(entry===fig.layers.body||!entry.record)return fig.b;
    return Object.assign({},fig.b,{kind:entry.record.fallback});
  }
  /* A registered garment (FB.portraitShapes garment table) decorates its
     own sleeves: its painter receives layer sleeves and the side, inside
     the sleeve after the built-in detail. */
  function paintGarmentSleeve(ctx, fig, b, side) {
    var record=FB.portraitShapes.get('garment',b.kind);
    if(!record)return;
    var part={layer:'sleeves',side:side,body:b,cloth:fig.cl,spec:fig.spec,quality:fig.q,
      id:b.kind,kit:E.kit};
    ctx.save();
    try{record.paint(ctx,part);}finally{ctx.restore();}
  }
  /* The sleeves of the outermost sleeved layer, in its cloth: the outline,
     form shading, its sleeves painter or the built-in detail and the
     registered garment's sleeves, then the variation and finish. */
  function paintSleeves(ctx, fig) {
    var spec=fig.spec,q=fig.q,entry=fig.layers.sleeves,cl=entry.cloth,side;
    var b=sleeveBody(fig,entry),onBody=entry===fig.layers.body;
    function sleeve(side) {
      var part=layerPart(fig,entry,'sleeves');
      part.body=b;part.side=side;
      sleevePath(ctx,b,side);
      fillStrokeA(ctx,side===spec.lightSide?cl.base:shadeV2(cl.base,-.06),
        cl.deep,1.8,.9,q);
      ctx.save();
      sleevePath(ctx,b,side);
      ctx.clip();
      part.kit.formShade(ctx,part,function () { sleevePath(ctx,b,side); });
      if(!E.paintFigureShape('bodyKind',entry.kind,'sleeves',ctx,Object.assign({},part))){
        sleeveDetail(ctx,b,side,cl,q);
        if(onBody)paintGarmentSleeve(ctx,fig,b,side);
      }
      decorate(ctx,part,false);
      ctx.restore();
    }
    for(side=-1;side<=1;side+=2)sleeve(side);
  }
  function paintHands(ctx, fig) {
    var spec=fig.spec,b=fig.b,q=fig.q,descriptor=fig.descriptor,side,a;
    if(!consultLayer(ctx,fig,'gloves','hands','hands',fig.layers.gloves)){
      for(side=-1;side<=1;side+=2){
        a=armPoints(b,side);
        A.paintHand(ctx,b,side,a.wristX,a.wristY-b.headH*.015,spec,q);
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
        /* across the ring finger, the third from the thumb, below its
           knuckle */
        var hand=FB.portraitArms.handShape(b,1,a.wristX,a.wristY-b.headH*.015);
        var r0=FB.portraitArms.handPoint(hand,.04,.62),r1=FB.portraitArms.handPoint(hand,.38,.62);
        var rx=(r0.x+r1.x)/2,ry=(r0.y+r1.y)/2;
        ink(ctx,b.handW*.16,rm,1,q);
        ctx.beginPath();
        ctx.moveTo(r0.x,r0.y);
        ctx.lineTo(r1.x,r1.y);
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
  /* a ruler's gown carries a broad trim band above the hem, part of the
     body layer */
  function paintRulerHem(ctx, fig) {
    var spec=fig.spec,b=fig.b,cl=fig.cl,q=fig.q;
    if(FB.station.rulesRealm(spec, null)){
      ink(ctx,2.4,cl.trim,.85,q);
      hemLine(ctx,b,3);
      ctx.stroke();
    }
  }
  /* Stages in the layer order; the neck and the inset panels are painted
     outside the body. */
  var STAGES = [
    {layer:FIGURE_LAYERS[0], paint:paintBack},
    {layer:FIGURE_LAYERS[1], paint:paintLegs},
    {layer:FIGURE_LAYERS[2], paint:paintFeet},
    {layer:FIGURE_LAYERS[3], paint:paintUnder},
    {layer:FIGURE_LAYERS[4], paint:paintBody},
    {layer:FIGURE_LAYERS[5], paint:paintWaist},
    {layer:FIGURE_LAYERS[6], paint:paintOver},
    {layer:FIGURE_LAYERS[7], paint:paintCloakFront},
    {layer:FIGURE_LAYERS[8], paint:paintSleeves},
    {layer:FIGURE_LAYERS[9], paint:paintHands},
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
     The form shading kit hook, formShade(ctx, part, path), shades the form
     inside the outline path() traces, in soft gradients rather than one flat
     split. On the standing figure the side away from spec.lightSide ramps
     into the cloth's deep shade, a light core sits on the lit side, the
     underarms and the inner leg darken, cloth bunches over the belt, folds
     fan out from the belt and hang from the shoulders, and a long garment's
     hem rides a little uneven. At bust size the same key shades the
     shoulders; js/portrait.js paints that, since busts paint before this
     file loads, and shares its soft ramp, blob and crease helpers.
     Sleeves take a lighter version (the arm's own shadow side,
     its underside and the elbow). Every painter calls the hook, so every
     kind gets it. A painter whose hem is not the body frame's may pass it as
     part.hemY. Pure: no randomness and no state; the hem's phase comes from
     the item's visual seed. flatFormShade keeps the earlier flat wash: a
     half-alpha polygon in the cloth's deep shade down the side away from
     the light. */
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
  function seedPhase(part) {
    var seed=part.item&&part.item.visualSeed,text=seed===undefined||seed===null?'':String(seed),h=0,i;
    for(i=0;i<text.length;i++)h=(h*31+text.charCodeAt(i))%9973;
    return h/9973*TAU;
  }
  function figureSleeveShade(ctx, part) {
    var b=part.body,cl=part.cloth,hh=b.headH,s=part.side||1,sx=-part.spec.lightSide;
    var ax=b.cx+s*hh*.7,span=hh*.13;
    ctx.fillStyle=sideRamp(ctx,ax-sx*span,ax+sx*span,cl.deep,.46,shadowCurve);
    ctx.fillRect(ax-hh*.4,b.shoulderY-hh*.2,hh*.8,b.hipY-b.shoulderY+hh*.6);
    ctx.fillStyle=sideRamp(ctx,ax-sx*span,ax+sx*span,shadeV2(cl.base,.3),.3,coreCurve);
    ctx.fillRect(ax-hh*.4,b.shoulderY-hh*.2,hh*.8,b.hipY-b.shoulderY+hh*.6);
    /* the underside against the body and the crook of the elbow */
    softBlob(ctx,ax-s*hh*.15,b.chestY+hh*.1,hh*.1,hh*.32,cl.deep,.3);
    softBlob(ctx,ax,b.waistY+hh*.04,hh*.15,hh*.07,cl.deep,.3);
  }
  function figureShade(ctx, part) {
    var b=part.body,cl=part.cloth,hh=b.headH,cx=b.cx,sx=-part.spec.lightSide,q=part.quality;
    var fine=!(q&&q.icon),W=Math.max(b.chestHalf,b.hipHalf*1.7),s,i;
    var top=b.shoulderY-hh*.3,hemY=typeof part.hemY==='number'?part.hemY:b.hemY;
    var floorLen=!!b.floorLength,long=hemY-b.hipY>hh*.3;
    var hemHalf=b.hipHalf*(floorLen?1.62:1.18);
    var light=shadeV2(cl.base,.3);
    /* the shadow side and the light core */
    ctx.fillStyle=sideRamp(ctx,cx-sx*W,cx+sx*W,cl.deep,.55,shadowCurve);
    ctx.fillRect(cx-W*1.2,top,W*2.4,hemY-top+hh*.6);
    ctx.fillStyle=sideRamp(ctx,cx-sx*W,cx+sx*W,light,.3,coreCurve);
    ctx.fillRect(cx-W*1.2,top,W*2.4,hemY-top+hh*.6);
    /* darker underarm on both sides, deeper on the shadow side */
    for(s=-1;s<=1;s+=2){
      softBlob(ctx,cx+s*b.chestHalf*.94,(b.chestY+b.waistY)/2-hh*.04,hh*.1,
        (b.waistY-b.chestY)*.62+hh*.06,cl.deep,s===sx?.42:.3);
    }
    /* the inner leg: the cloth falls into the gap between the legs */
    if(long){
      softBlob(ctx,cx,(b.hipY+hemY)/2+hh*.08,hh*.085+(floorLen?hh*.03:0),
        (hemY-b.hipY)*.52,cl.deep,.34);
    }
    /* cloth gathered over the belt: a lit ridge above it, a shadow below */
    softBlob(ctx,cx,b.waistY-hh*.05,b.waistHalf*1.02,hh*.055,light,.5);
    softBlob(ctx,cx,b.waistY+hh*.14,b.waistHalf*.98,hh*.075,cl.deep,.42);
    if(!fine)return;
    var weight=function (side) { return side===sx?1:.6; };
    /* creases pinch in over the belt */
    for(i=-3;i<=3;i++){
      (function (k) {
        var x=cx+k*b.waistHalf*.3,y=b.waistY;
        creaseStroke(ctx,function (dx) {
          ctx.beginPath();
          ctx.moveTo(x+dx,y+hh*.01);
          ctx.quadraticCurveTo(x+k*1.2+dx,y-hh*.05,x+k*2.4+dx,y-hh*.1);
        },1.1,cl.deep,.2*weight(k<0?-1:1),light,-sx*1.6);
      })(i);
    }
    /* folds hang from the shoulders and run into the gathers */
    for(s=-1;s<=1;s+=2){
      [[.3,.62,.72],[.62,.9,1.02]].forEach(function (row) {
        var x0=cx+s*b.shoulderHalf*row[0],x1=cx+s*b.waistHalf*row[1];
        var xm=cx+s*b.shoulderHalf*row[2];
        var y0=b.shoulderY+hh*.1,y1=b.waistY-hh*.05;
        creaseStroke(ctx,function (dx) {
          ctx.beginPath();
          ctx.moveTo(x0+dx,y0);
          ctx.quadraticCurveTo(xm+dx,(y0+y1)/2,x1+dx,y1);
        },hh*.03,cl.deep,.17*weight(s),light,-sx*hh*.04);
      });
    }
    /* folds fan out from the belt to the hem */
    if(hemY-b.waistY>hh*.25){
      var spread=hemHalf/Math.max(1,b.waistHalf)*.86,n=5,sway=floorLen?.1:.05;
      for(i=0;i<n;i++){
        (function (k) {
          var u=(k/(n-1)-.5)*2,x0=cx+u*b.waistHalf*.8,x1=cx+u*b.waistHalf*spread;
          var y0=b.waistY+hh*.12,y1=hemY-hh*.02;
          creaseStroke(ctx,function (dx) {
            ctx.beginPath();
            ctx.moveTo(x0+dx,y0);
            ctx.bezierCurveTo(x0+u*hh*sway+dx,y0+(y1-y0)*.35,
              x1-u*hh*sway*.6+dx,y0+(y1-y0)*.75,x1+dx,y1);
          },hh*.034,cl.deep,.15*weight(u<0?-1:1)+.04,light,-sx*hh*.045);
        })(i);
      }
    }
    /* a long garment's hem rides a little uneven */
    if(long){
      var ph=seedPhase(part),amp=hh*.022,steps=18,x,y;
      ctx.beginPath();
      for(i=0;i<=steps;i++){
        x=cx-hemHalf*1.12+i/steps*hemHalf*2.24;
        y=hemY-hh*.05+amp*(Math.sin(i*.9+ph)*.6+Math.sin(i*1.9+ph*1.7)*.4);
        if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
      ctx.lineTo(cx+hemHalf*1.12,hemY+hh*.4);
      ctx.lineTo(cx-hemHalf*1.12,hemY+hh*.4);
      ctx.closePath();
      ctx.fillStyle=cssV2(cl.deep,.3);
      ctx.fill();
    }
  }
  function formShade(ctx, part, path) {
    var cl=part&&part.cloth;
    if(!cl||!part.spec||!Array.isArray(cl.deep)||!Array.isArray(cl.base)||typeof path!=='function')return;
    if(part.view!=='figure'){E.shading.bust(ctx,part,path);return;}
    if(!(part.body&&part.body.headH>0))return;
    ctx.save();
    try{
      path();
      ctx.clip();
      if(part.side||part.layer==='sleeves')figureSleeveShade(ctx,part);
      else figureShade(ctx,part);
    }finally{
      ctx.restore();
    }
  }
  FB.portraitShapes.figure.setHook('formShade', formShade);
  /* ===== end form shading ===== */

  /* ===== Figures and garments: carried items =====
     A hand item whose art kind has a registered carry painter is drawn on
     the figure; a shared two-handed item is drawn once. */
  /* A placement behind the body (a bow, quiver or slung shield) paints in
     the back layer, every other in the carried layer. A kind with no
     registered painter paints from its record in FBDATA.itemCarry when the
     carried painters are loaded. */
  function carriedPart(fig, layer, h) {
    var kind=h.item.art.kind,part=figurePart(fig,layer,kind,h.item);
    part.side=h.side;part.twoHanded=h.two;part.hilt=!!h.hilt;
    return part;
  }
  function carryConsult(ctx, fig, layer, h) {
    var kind=h.item.art.kind,part=carriedPart(fig,layer,h);
    /* the worn gloves, so a closed hand over the item wears them too */
    part.gloves=fig.layers.gloves||null;
    if(E.paintFigureShape('carry',kind,'paint',ctx,part))return true;
    return !!(FB.portraitCarry&&FB.portraitCarry.paintData(ctx,part,kind));
  }
  /* The hand items the carried stage paints: the right hand's, then the
     left hand's unless one two-handed item fills both. A pose that rests
     a hand on a hilt rests it on the weapon sheathed at that hip: its own
     hand's, else the other hand's, which then hangs on the hilt hand's
     side. */
  function carriedItems(fig) {
    var loadout=fig.descriptor.loadout,right=loadout.rightHand,left=loadout.leftHand,out=[];
    var two=!!(right&&left&&right.grip===2&&left.grip===2&&right.ref===left.ref);
    [right,two?null:left].forEach(function (item, i) {
      if(item&&item.art&&item.art.kind)out.push({item:item,side:i?1:-1,two:two,hilt:false});
    });
    var C=FB.portraitCarry,hilt=FB.portraitArms&&FB.portraitArms.hiltSide(fig.b);
    if(hilt&&C&&C.sheathed&&!two){
      var sheathed=out.filter(function (h) {
        return C.sheathed(h.item.art.kind,fig.b.pose,h.side,false);
      });
      var rest=sheathed.filter(function (h) { return h.side===hilt; })[0]||sheathed[0];
      if(rest){rest.side=hilt;rest.hilt=true;}
    }
    return out;
  }
  /* The hands that close on a carried item, and the axis each grips
     (b.gripAxes, read by js/portrait_anatomy.js): such a hand takes the
     carrying form whatever its pose names, and grips the item's own axis,
     so the hand drawn under the item and the grip drawn over it are one
     hand. A hand on a hilt also closes where the hilt is. The forms are
     set first, since the placements read them. */
  function carriedGrips(fig) {
    var C=FB.portraitCarry,b=fig.b,axes={},closed=[];
    b.gripAxes=axes;
    if(!C||!C.fists)return;
    carriedItems(fig).forEach(function (h) {
      var sides=C.fists(h.item.art.kind,b.pose,h.side,h.two,h.hilt);
      sides.forEach(function (side) { axes[side]={axisX:0,axisY:-1}; });
      if(sides.length)closed.push(h);
    });
    closed.forEach(function (h) {
      var part=carriedPart(fig,FIGURE_LAYERS[10],h),placed;
      part.id=h.item.art.kind;
      placed=C.resolve(part);
      if(placed)placed.fists.forEach(function (f) {
        var g={axisX:Math.sin(placed.angle),axisY:-Math.cos(placed.angle)};
        if(f.hilt){g.x=f.x;g.y=f.y;}
        else if(placed.pinch)g.pinch=true;
        axes[f.side]=g;
      });
    });
  }
  function carriedStage(ctx, fig, behind) {
    carriedItems(fig).forEach(function (h) {
      var back=!!(FB.portraitCarry&&
        FB.portraitCarry.behind(h.item.art.kind,fig.b.pose,h.side,h.two));
      if(back===behind)carryConsult(ctx,fig,FIGURE_LAYERS[behind?0:10],h);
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
    formShade:formShade,
    flatFormShade:flatFormShade,
    poseForHands:poseForHands
  };
})();
