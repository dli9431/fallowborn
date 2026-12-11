/* Fallowborn: registered item art kinds. Loaded after js/portrait.js. Each
   kind registers through FB.portraitShapes.register('itemArt', id, entry)
   with its painter and a label function returning routed display text;
   item definitions may then name it as art.kind. The kinds below draw the
   regional arms, jewellery and devotional objects the built-in item painter
   lacks. Each painter works in the item design space of about -50 to 50,
   reads only the colours drawItemArt resolved from the item's saved seed
   (metal, base, accent and polish) and takes no flags, so the inventory
   picture, the worn figure and the hand inset draw the same object. */
window.FB = window.FB || {};

(function () {
  'use strict';

  var INK = '#241d18';
  /* Fixed materials no item colour list names: arrow shafts and the bone
     laths of a steppe bow. */
  var SHAFT = '#c9ad78', BONE = '#ddd0ac';
  var SHADE = 'rgba(0,0,0,.18)', GROOVE = 'rgba(36,29,24,.55)';
  /* An item picture spans about 100 design units. Below this many device
     pixels per unit (54-pixel item rows, and the figure's hand insets and
     worn neck items on an ordinary screen) a kind thickens its outline and
     drops lines finer than a pixel so its silhouette still reads. A browser
     without getTransform draws full detail. */
  var SMALL_UNIT = .6;

  function detailOf(ctx) {
    var px = 1, m, det;
    if (ctx.getTransform) {
      m = ctx.getTransform();
      det = Math.abs(m.a * m.d - m.b * m.c);
      if (det > 0) px = Math.sqrt(det);
    }
    var small = px < SMALL_UNIT;
    return { small:small, line:small ? Math.max(2.6, 1.2 / px) : 2.2 };
  }
  /* A rod, limb or rim: an ink edge under a coloured core. */
  function rod(ctx, d, color, width, path) {
    ctx.strokeStyle = INK; ctx.lineWidth = width + d.line;
    ctx.beginPath(); path(ctx); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); path(ctx); ctx.stroke();
  }
  /* A closed shape filled and edged in ink. */
  function solid(ctx, d, color, path) {
    ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = d.line;
    ctx.beginPath(); path(ctx); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function knob(ctx, d, color, x, y, r) {
    solid(ctx, d, color, function (g) { g.arc(x, y, r, 0, Math.PI * 2); });
  }
  function dot(ctx, color, x, y, r) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function stroke(ctx, color, width, path) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); path(ctx); ctx.stroke();
  }

  /* Francisca: the Frankish throwing axe. A short bellied haft and a small
     head whose blade sweeps up to its upper point over a deep curve below. */
  function paintFrancisca(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    rod(ctx, d, c.base, 6, function (g) {
      g.moveTo(-6, 44); g.quadraticCurveTo(2, 10, -4, -26);
    });
    solid(ctx, d, c.metal, function (g) {
      g.moveTo(-12, -36); g.lineTo(-1, -38);
      g.quadraticCurveTo(14, -38, 26, -48);
      g.quadraticCurveTo(39, -34, 33, -13);
      g.quadraticCurveTo(15, -23, 1, -20);
      g.lineTo(-12, -22);
    });
    stroke(ctx, c.polish, d.small ? 2.4 : 1.4, function (g) {
      g.moveTo(27, -43); g.quadraticCurveTo(34, -33, 30, -18);
    });
    if (!d.small) {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(-6, -29, 2.4, 4, 0, 0, Math.PI * 2); ctx.fill();
      stroke(ctx, SHADE, 1.2, function (g) {
        g.moveTo(3, -35); g.quadraticCurveTo(9, -29, 5, -22);
      });
    }
  }

  /* Flanged mace: an iron head of radiating flanges, seen from the side,
     on a bound haft. */
  function paintFlangedMace(ctx, part) {
    var c = part.colors, d = detailOf(ctx), y;
    rod(ctx, d, c.base, 6, function (g) { g.moveTo(0, 44); g.lineTo(0, -16); });
    if (!d.small) {
      ctx.strokeStyle = c.accent; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (y = 25; y <= 40; y += 5) { ctx.moveTo(-3, y + 1); ctx.lineTo(3, y - 1); }
      ctx.stroke();
    }
    [-1, 1].forEach(function (side) {
      solid(ctx, d, c.metal, function (g) {
        g.moveTo(side * 4, -44); g.quadraticCurveTo(side * 21, -42, side * 19, -29);
        g.quadraticCurveTo(side * 17, -21, side * 4, -19);
      });
    });
    solid(ctx, d, c.metal, function (g) {
      g.moveTo(0, -47); g.lineTo(6, -42); g.lineTo(6, -21); g.lineTo(0, -17);
      g.lineTo(-6, -21); g.lineTo(-6, -42);
    });
    ctx.fillStyle = SHADE;
    ctx.beginPath(); ctx.moveTo(0, -47); ctx.lineTo(6, -42); ctx.lineTo(6, -21);
    ctx.lineTo(0, -17); ctx.closePath(); ctx.fill();
    solid(ctx, d, c.metal, function (g) { g.rect(-7, -17, 14, 5); });
    if (d.small) {
      stroke(ctx, c.polish, 2, function (g) { g.moveTo(-2, -41); g.lineTo(-2, -23); });
    } else {
      stroke(ctx, c.polish, 1.2, function (g) {
        g.moveTo(-8, -41); g.quadraticCurveTo(-17, -38, -16, -30);
        g.moveTo(-2, -42); g.lineTo(-2, -22);
        g.moveTo(-5, -15); g.lineTo(5, -15);
      });
    }
  }

  /* Composite bow, strung: limbs drawn back toward the string and stiff
     bone-plated ears angled forward at the tips, as the steppe peoples,
     Persians, Arabs and Byzantines carried it. */
  function compositeBowPath(g) {
    g.moveTo(5, -45); g.quadraticCurveTo(-4, -40, -4, -29);
    g.quadraticCurveTo(13, -25, 15, -8); g.lineTo(15, 8);
    g.quadraticCurveTo(13, 25, -4, 29); g.quadraticCurveTo(-4, 40, 5, 45);
  }
  function paintCompositeBow(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    stroke(ctx, c.accent, d.small ? 2 : 1.3, function (g) {
      g.moveTo(5, -45); g.lineTo(-8, -29); g.lineTo(-8, 29); g.lineTo(5, 45);
    });
    rod(ctx, d, c.base, 6, compositeBowPath);
    stroke(ctx, BONE, d.small ? 4 : 3, function (g) {
      g.moveTo(5, -44); g.quadraticCurveTo(-3, -39, -3, -31);
      g.moveTo(5, 44); g.quadraticCurveTo(-3, 39, -3, 31);
    });
    solid(ctx, d, BONE, function (g) { g.rect(11, -9, 8, 18); });
    if (!d.small) {
      stroke(ctx, c.accent, 1.2, function (g) {
        g.moveTo(11, -4); g.lineTo(19, -4); g.moveTo(11, 4); g.lineTo(19, 4);
      });
      stroke(ctx, c.polish, 1, function (g) {
        g.moveTo(16, -11); g.quadraticCurveTo(14, -24, 1, -28);
      });
    }
  }

  /* Quiver: a long steppe case flaring toward its foot, bound in metal and
     faced with a carved plate, with its arrows carried point up. */
  function arrowUp(ctx, d, metal, x, top) {
    rod(ctx, d, SHAFT, d.small ? 2.4 : 1.8, function (g) { g.moveTo(x, -20); g.lineTo(x, top); });
    solid(ctx, d, metal, function (g) {
      g.moveTo(x, top - 8); g.lineTo(x + 3, top + 1); g.lineTo(x - 3, top + 1);
    });
  }
  function paintQuiver(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    var xs = d.small ? [-5, 0, 5] : [-6, -2, 2, 6], i;
    ctx.rotate(-.12);
    for (i = 0; i < xs.length; i++) arrowUp(ctx, d, c.metal, xs[i], -33 - (i % 2) * 5);
    solid(ctx, d, c.base, function (g) {
      g.moveTo(-10, -22); g.lineTo(10, -22); g.lineTo(13, 32);
      g.quadraticCurveTo(0, 47, -13, 32);
    });
    stroke(ctx, c.metal, d.small ? 4 : 3, function (g) {
      g.moveTo(-10, -19); g.lineTo(10, -19);
      g.moveTo(-11.5, 6); g.lineTo(11.5, 6);
    });
    if (!d.small) {
      solid(ctx, d, c.accent, function (g) { g.rect(-5, -13, 10, 15); });
      stroke(ctx, c.polish, 1, function (g) {
        g.moveTo(-3, -9); g.lineTo(3, -9); g.moveTo(-3, -5); g.lineTo(3, -5);
        g.moveTo(-3, -1); g.lineTo(3, -1);
      });
      rod(ctx, d, c.metal, 1.6, function (g) {
        g.moveTo(-10, -12); g.arc(-13, -12, 3, 0, Math.PI * 2);
        g.moveTo(-11, 18); g.arc(-14, 18, 3, 0, Math.PI * 2);
      });
    }
  }

  /* Kite shield: a long almond of boards, round above and pointed below,
     with a painted device, a bound rim and a boss. */
  function kitePath(g) {
    g.moveTo(-25, -30); g.quadraticCurveTo(0, -43, 25, -30);
    g.bezierCurveTo(27, -6, 14, 24, 0, 45);
    g.bezierCurveTo(-14, 24, -27, -6, -25, -30);
    g.closePath();
  }
  function paintKiteShield(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    ctx.fillStyle = c.base;
    ctx.beginPath(); kitePath(ctx); ctx.fill();
    ctx.save();
    ctx.beginPath(); kitePath(ctx); ctx.clip();
    stroke(ctx, c.accent, d.small ? 6 : 4, function (g) {
      g.moveTo(0, -40); g.lineTo(0, 46); g.moveTo(-28, -12); g.lineTo(28, -12);
    });
    if (!d.small) {
      stroke(ctx, c.accent, 1.8, function (g) {
        g.moveTo(-22, -32); g.lineTo(22, 8); g.moveTo(22, -32); g.lineTo(-22, 8);
      });
    }
    ctx.fillStyle = SHADE; ctx.fillRect(1, -45, 30, 92);
    ctx.restore();
    rod(ctx, d, c.metal, d.small ? 4.5 : 3.5, kitePath);
    knob(ctx, d, c.metal, 0, -12, d.small ? 7.5 : 6.5);
    if (!d.small) {
      dot(ctx, c.polish, -2, -14, 2);
      stroke(ctx, c.polish, 1.2, function (g) {
        g.moveTo(-21, -26); g.bezierCurveTo(-22, -5, -13, 16, -4, 32);
      });
    }
  }

  /* Hide shield: a small round convex shield of hide over a frame, stitched
     in rings and set with bosses. */
  function paintHideShield(ctx, part) {
    var c = part.colors, d = detailOf(ctx), i, a;
    knob(ctx, d, c.base, 0, 0, 31);
    var glow = ctx.createRadialGradient(-10, -11, 3, 0, 0, 32);
    glow.addColorStop(0, 'rgba(255,244,220,.2)');
    glow.addColorStop(1, 'rgba(0,0,0,.24)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    if (d.small) {
      stroke(ctx, c.accent, 3, function (g) { g.arc(0, 0, 21, 0, Math.PI * 2); });
    } else {
      stroke(ctx, c.accent, 1.6, function (g) {
        g.arc(0, 0, 24, 0, Math.PI * 2); g.moveTo(14, 0); g.arc(0, 0, 14, 0, Math.PI * 2);
      });
      ctx.strokeStyle = c.accent; ctx.lineWidth = 1;
      ctx.beginPath();
      for (i = 0; i < 24; i++) {
        a = i * Math.PI / 12;
        ctx.moveTo(Math.cos(a) * 21, Math.sin(a) * 21);
        ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27);
      }
      ctx.stroke();
    }
    for (i = 0; i < 4; i++) {
      a = Math.PI / 4 + i * Math.PI / 2;
      knob(ctx, d, c.metal, Math.cos(a) * 18, Math.sin(a) * 18, d.small ? 4.5 : 3.5);
    }
    knob(ctx, d, c.metal, 0, 0, d.small ? 8.5 : 7.5);
    if (!d.small) dot(ctx, c.polish, -2.5, -2.5, 2.2);
  }

  /* House-shaped reliquary: a small shrine with a hipped lid, a ridge
     ending in beast heads, a set front and mounts for a carrying strap. */
  function reliquaryRoof(g) {
    g.moveTo(-31, -5); g.lineTo(-21, -26); g.lineTo(21, -26); g.lineTo(31, -5);
  }
  function paintReliquary(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    solid(ctx, d, c.metal, function (g) { g.rect(-27, -5, 54, 36); });
    solid(ctx, d, c.metal, reliquaryRoof);
    ctx.fillStyle = SHADE;
    ctx.beginPath(); reliquaryRoof(ctx); ctx.closePath(); ctx.fill();
    rod(ctx, d, c.metal, 4, function (g) { g.moveTo(-21, -29); g.lineTo(21, -29); });
    knob(ctx, d, c.metal, -24, -30, d.small ? 5 : 4);
    knob(ctx, d, c.metal, 24, -30, d.small ? 5 : 4);
    solid(ctx, d, c.base, function (g) { g.rect(-21, 1, 42, 24); });
    [-11, 0, 11].forEach(function (x) { knob(ctx, d, c.accent, x, 13, d.small ? 4.5 : 3.5); });
    if (!d.small) {
      knob(ctx, d, c.accent, 0, -15, 3.5);
      stroke(ctx, c.polish, 1.2, function (g) {
        g.moveTo(-19, -29); g.lineTo(19, -29); g.moveTo(-25, -2); g.lineTo(25, -2);
      });
      stroke(ctx, GROOVE, 1, function (g) {
        g.moveTo(-5.5, 3); g.lineTo(-5.5, 23); g.moveTo(5.5, 3); g.lineTo(5.5, 23);
      });
      rod(ctx, d, c.metal, 1.6, function (g) {
        g.moveTo(-26.5, 8); g.arc(-30, 8, 3.5, 0, Math.PI * 2);
        g.moveTo(33.5, 8); g.arc(30, 8, 3.5, 0, Math.PI * 2);
      });
    }
  }

  /* Prayer beads: a loop of thirty-three beads parted into thirds by two
     marker beads, gathered at a long terminal bead with a tassel. Small
     pictures draw fewer, larger beads. */
  function paintPrayerBeads(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    var cy = -9, rx = 27, ry = 31, gap = .45, foot = cy + ry;
    var n = d.small ? 13 : 35, r = d.small ? 4.4 : 2.25, i, a, marker, k;
    stroke(ctx, INK, d.small ? 1.8 : 1, function (g) {
      g.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
    });
    ctx.strokeStyle = INK; ctx.lineWidth = d.small ? d.line * .7 : 1;
    for (i = 0; i < n; i++) {
      a = Math.PI / 2 + gap + i * (Math.PI * 2 - gap * 2) / (n - 1);
      marker = !d.small && (i === 11 || i === 23);
      ctx.fillStyle = marker ? c.accent : c.base;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rx, cy + Math.sin(a) * ry, marker ? r + 1.3 : r, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    solid(ctx, d, c.accent, function (g) {
      g.ellipse(0, foot + 7, d.small ? 5.5 : 4.2, 7.5, 0, 0, Math.PI * 2);
    });
    stroke(ctx, c.accent, d.small ? 2.4 : 1.3, function (g) {
      for (k = -2; k <= 2; k++) { g.moveTo(0, foot + 14); g.lineTo(k * 3.2, foot + 26); }
    });
    knob(ctx, d, c.metal, 0, foot + 14, d.small ? 3.5 : 2.6);
    if (!d.small) dot(ctx, c.polish, -1.5, foot + 4, 1.3);
  }

  /* Menorah: the seven-branched lampstand, three paired branches rising in
     arcs from the stem to one height, lamps along the top and a
     three-footed base. */
  function paintMenorah(ctx, part) {
    var c = part.colors, d = detailOf(ctx), top = -24, k, x, r;
    rod(ctx, d, c.metal, d.small ? 4.5 : 3.6, function (g) {
      for (k = 1; k <= 3; k++) { g.moveTo(k * 10, top); g.arc(0, top, k * 10, 0, Math.PI); }
      g.moveTo(0, top); g.lineTo(0, 33);
      g.moveTo(-15, 45); g.lineTo(0, 33); g.lineTo(15, 45);
      g.moveTo(0, 33); g.lineTo(0, 45);
    });
    rod(ctx, d, c.metal, d.small ? 3.5 : 2.6, function (g) {
      g.moveTo(-33, top - 2); g.lineTo(33, top - 2);
    });
    for (k = -3; k <= 3; k++) {
      x = k * 10;
      if (d.small) { dot(ctx, c.accent, x, top - 9, 3.2); continue; }
      ctx.fillStyle = c.accent;
      ctx.beginPath(); ctx.moveTo(x, top - 16);
      ctx.quadraticCurveTo(x + 4, top - 8, x, top - 5);
      ctx.quadraticCurveTo(x - 4, top - 8, x, top - 16);
      ctx.fill();
    }
    if (!d.small) {
      for (k = 1; k <= 3; k++) {
        r = k * 10 * Math.SQRT1_2;
        dot(ctx, c.polish, -r, top + r, 1.6);
        dot(ctx, c.polish, r, top + r, 1.6);
        dot(ctx, c.polish, 0, top + k * 10, 1.8);
      }
    }
  }

  /* Torc: an open neck ring twisted from rods, ending in two heavy
     terminals at the front. */
  function paintTorc(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    var cy = -5, r = 27, start = Math.PI / 2 + .42, end = Math.PI * 2.5 - .42;
    var n = d.small ? 12 : 30, i, t;
    rod(ctx, d, c.metal, d.small ? 9 : 8, function (g) { g.arc(0, cy, r, start, end); });
    ctx.strokeStyle = GROOVE; ctx.lineWidth = d.small ? 1.8 : 1.1;
    ctx.beginPath();
    for (i = 1; i < n; i++) {
      t = start + (end - start) * i / n;
      ctx.moveTo(Math.cos(t) * (r - 4), cy + Math.sin(t) * (r - 4));
      ctx.lineTo(Math.cos(t + .1) * (r + 4), cy + Math.sin(t + .1) * (r + 4));
    }
    ctx.stroke();
    if (!d.small) {
      stroke(ctx, c.polish, 1.2, function (g) {
        g.arc(0, cy, r - 2, Math.PI * 1.08, Math.PI * 1.42);
      });
    }
    [start, end].forEach(function (angle) {
      var x = Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
      knob(ctx, d, c.metal, x, y, d.small ? 7 : 6);
      if (!d.small) dot(ctx, c.accent, x, y, 2.6);
    });
  }

  /* Crescent pendant: a lunula hung horns down from a loop on a cord, its
     face granulated. */
  function paintLunula(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    var n = d.small ? 3 : 7, i, a;
    stroke(ctx, c.base, d.small ? 3.5 : 2.6, function (g) {
      g.arc(0, -28, 27, Math.PI * .13, Math.PI * .87);
    });
    rod(ctx, d, c.metal, d.small ? 2.6 : 2, function (g) { g.arc(0, 2, 4, 0, Math.PI * 2); });
    solid(ctx, d, c.metal, function (g) {
      g.arc(0, 36, 30, Math.PI + .3, -.3);
      g.arc(0, 42, 22, -.5, Math.PI + .5, true);
    });
    for (i = 0; i < n; i++) {
      a = Math.PI + .65 + i * (Math.PI - 1.3) / (n - 1);
      dot(ctx, c.accent, Math.cos(a) * 26, 39 + Math.sin(a) * 26, d.small ? 3 : 1.9);
    }
    if (!d.small) {
      knob(ctx, d, c.accent, 0, 13, 3.2);
      stroke(ctx, c.polish, 1.2, function (g) {
        g.arc(0, 36, 28, Math.PI * 1.22, Math.PI * 1.45);
      });
    }
  }

  /* Amulet case: a small cylinder for a written prayer or verse, worn
     crosswise on a cord, with capped ends, bands and a set boss. */
  function amuletBody(g) {
    g.moveTo(-24, 12); g.lineTo(24, 12); g.quadraticCurveTo(29, 21, 24, 30);
    g.lineTo(-24, 30); g.quadraticCurveTo(-29, 21, -24, 12);
  }
  function paintAmuletCase(ctx, part) {
    var c = part.colors, d = detailOf(ctx);
    stroke(ctx, c.base, d.small ? 3.5 : 2.6, function (g) {
      g.moveTo(-28, -40); g.quadraticCurveTo(-24, -8, -14, 6);
      g.moveTo(28, -40); g.quadraticCurveTo(24, -8, 14, 6);
    });
    rod(ctx, d, c.metal, d.small ? 2.6 : 2, function (g) {
      g.moveTo(-10.5, 9); g.arc(-14, 9, 3.5, 0, Math.PI * 2);
      g.moveTo(17.5, 9); g.arc(14, 9, 3.5, 0, Math.PI * 2);
    });
    solid(ctx, d, c.metal, amuletBody);
    ctx.save();
    ctx.beginPath(); amuletBody(ctx); ctx.closePath(); ctx.clip();
    ctx.fillStyle = SHADE; ctx.fillRect(-30, 24, 60, 8);
    ctx.restore();
    [-1, 1].forEach(function (side) {
      solid(ctx, d, c.metal, function (g) { g.ellipse(side * 23, 21, 4, 9, 0, 0, Math.PI * 2); });
      if (!d.small) dot(ctx, c.accent, side * 28.5, 21, 2.2);
    });
    stroke(ctx, c.accent, d.small ? 3.5 : 2.4, function (g) {
      g.moveTo(-12, 13); g.lineTo(-12, 29); g.moveTo(12, 13); g.lineTo(12, 29);
    });
    knob(ctx, d, c.accent, 0, 21, d.small ? 5.5 : 4.5);
    if (!d.small) {
      dot(ctx, c.polish, -1.5, 19.5, 1.5);
      [-16, -7.5, 7.5, 16].forEach(function (x) {
        dot(ctx, c.polish, x, 15.5, 1);
        dot(ctx, c.polish, x, 26.5, 1);
      });
    }
  }

  /* Registration order is the order FB.portraitShapes.ids('itemArt')
     reports. Ids are permanent once items name them. */
  var KINDS = {
    francisca:{ paint:paintFrancisca, label:function () { return FB.T('Francisca'); } },
    flangedMace:{ paint:paintFlangedMace, label:function () { return FB.T('Flanged mace'); } },
    compositeBow:{ paint:paintCompositeBow, label:function () { return FB.T('Composite bow'); } },
    quiver:{ paint:paintQuiver, label:function () { return FB.T('Quiver'); } },
    kiteShield:{ paint:paintKiteShield, label:function () { return FB.T('Kite shield'); } },
    hideShield:{ paint:paintHideShield, label:function () { return FB.T('Hide shield'); } },
    reliquary:{ paint:paintReliquary,
      label:function () { return FB.T('House-shaped reliquary'); } },
    prayerBeads:{ paint:paintPrayerBeads, label:function () { return FB.T('Prayer beads'); } },
    menorah:{ paint:paintMenorah, label:function () { return FB.T('Menorah'); } },
    torc:{ paint:paintTorc, label:function () { return FB.T('Torc'); } },
    lunula:{ paint:paintLunula, label:function () { return FB.T('Crescent pendant'); } },
    amuletCase:{ paint:paintAmuletCase, label:function () { return FB.T('Amulet case'); } }
  };
  Object.keys(KINDS).forEach(function (id) {
    FB.portraitShapes.register('itemArt', id, KINDS[id]);
  });
})();
