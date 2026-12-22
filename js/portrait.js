/* Fallowborn — deterministic Court Illustration character art (no assets). */
window.FB = window.FB || {};

(function () {
  'use strict';

  function hashOf(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0;
    return h >>> 0;
  }
  function byte(h, n) { // nth pseudo-byte of the hash, 0..255
    let x = (h ^ (n * 0x9E3779B9)) >>> 0;
    x = Math.imul(x ^ (x >>> 15), 0x85EBCA6B) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35) >>> 0;
    return (x ^ (x >>> 16)) & 255;
  }

  /* Item art resolves only saved visual fields and never consumes gameplay RNG. */
  function pickArt(item, keys, fallback, salt) {
    const art = item && item.art || {};
    let list = null;
    for (let i = 0; i < keys.length; i++) {
      if (art[keys[i]]) { list = art[keys[i]]; break; }
    }
    if (!Array.isArray(list)) list = list ? [list] : [fallback];
    return list[byte(item ? item.visualSeed : 0, salt || 0) % list.length];
  }

  function itemFromLoadout(state, loadout, slot) {
    const value = loadout && loadout[slot];
    if (!value) return null;
    if (typeof value === 'object' && value.defId && FB.resolveItemSnapshot) {
      return FB.resolveItemSnapshot(value);
    }
    return state && FB.resolveItemReadOnly
      ? FB.resolveItemReadOnly(state, value)
      : null;
  }

  /* Every item picture goes through this saved-seed renderer. Its local
     design space is roughly -50..50 and it never consumes gameplay RNG. */
  function drawItemArt(ctx, item, x, y, scale, angle, mirror) {
    if (!ctx || !item) return;
    const kind = item.art && item.art.kind || 'generic';
    const metal = pickArt(item, ['metals'], '#afb5b3', 1);
    const base = pickArt(item,
      ['cloths', 'leathers', 'stones', 'woods', 'covers', 'grips', 'cords', 'wraps'],
      '#5b402b', 2);
    const accent = pickArt(item,
      ['gems', 'threads', 'trims', 'pages'], '#c5a454', 3);
    const polish = item.quality === 'masterwork' ? '#f5e4a4' :
      (item.quality === 'well' ? '#ddd8bd' : '#928878');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.scale((mirror ? -1 : 1) * scale, scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#241d18';
    ctx.lineWidth = 2.2;

    if (kind === 'sword' || kind === 'seax') {
      const short = kind === 'seax';
      const top = short ? -31 : -45;
      const curved = !!(item.art && item.art.curve);
      ctx.fillStyle = metal;
      ctx.beginPath();
      if (curved) {
        /* a narrow single-edged blade that bends toward its point */
        ctx.moveTo(15, top);
        ctx.quadraticCurveTo(13, -13, 5, 17);
        ctx.lineTo(-4, 17);
        ctx.quadraticCurveTo(-3, -22, 15, top);
      } else {
        ctx.moveTo(0, top);
        ctx.lineTo(short ? 6 : 7, 14);
        ctx.lineTo(0, 19);
        ctx.lineTo(short ? -3 : -7, 14);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 1;
      ctx.beginPath();
      if (curved) { ctx.moveTo(11, top + 8); ctx.quadraticCurveTo(3, -18, 1, 12); }
      else { ctx.moveTo(0, top + 5); ctx.lineTo(1, 12); }
      ctx.stroke();
      const rondel = !!(item.art && item.art.rondel);
      ctx.strokeStyle = '#241d18'; ctx.lineWidth = 3;
      if (!rondel) { ctx.beginPath(); ctx.moveTo(-11, 18); ctx.lineTo(11, 18); ctx.stroke(); }
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, 37); ctx.stroke();
      ctx.fillStyle = accent;
      if (rondel) {
        /* a flat disc above and below the grip in place of guard and pommel */
        ctx.strokeStyle = '#241d18'; ctx.lineWidth = 1.5;
        [18, 39].forEach(function (y) {
          ctx.beginPath(); ctx.ellipse(0, y, 12, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      } else {
        ctx.beginPath(); ctx.arc(0, 40, item.art && item.art.gems ? 4 : 3, 0, Math.PI * 2); ctx.fill();
      }
      if (item.art && (item.art.runes || item.art.pattern)) {
        ctx.strokeStyle = accent; ctx.lineWidth = 1.2;
        for (let r = -20; r < 9; r += 8) {
          ctx.beginPath(); ctx.moveTo(-2, r); ctx.lineTo(3, r + 4); ctx.stroke();
        }
      }
    } else if (kind === 'spear') {
      ctx.strokeStyle = base; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 49); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#292521'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -55); ctx.lineTo(8, -35); ctx.lineTo(0, -30);
      ctx.lineTo(-8, -35); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -51); ctx.lineTo(1, -36); ctx.stroke();
      if (item.art && item.art.wings) {
        ctx.strokeStyle = '#292521'; ctx.lineWidth = 1.5;
        for (let w = -1; w <= 1; w += 2) {
          ctx.beginPath();
          ctx.moveTo(w * 2, -29); ctx.lineTo(w * 15, -27); ctx.lineTo(w * 2, -20);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
    } else if (kind === 'shield') {
      ctx.fillStyle = base; ctx.strokeStyle = metal; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-27, 0); ctx.lineTo(27, 0);
      ctx.moveTo(0, -27); ctx.lineTo(0, 27); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#2b2925'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'book' && item.art && item.art.chart) {
      /* an open skin with its neck to one side, bearing lines and two coasts */
      ctx.fillStyle = base;
      ctx.beginPath(); ctx.moveTo(-40, -28); ctx.lineTo(30, -30);
      ctx.quadraticCurveTo(50, 0, 30, 30); ctx.lineTo(-40, 28);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 0.9;
      for (let line = 0; line < 8; line++) {
        const turn = line * Math.PI / 8, dx = Math.cos(turn) * 25, dy = Math.sin(turn) * 25;
        ctx.beginPath(); ctx.moveTo(-dx, -dy); ctx.lineTo(dx, dy); ctx.stroke();
      }
      ctx.strokeStyle = metal; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-36, -15); ctx.lineTo(-23, -19); ctx.lineTo(-14, -8);
      ctx.lineTo(-2, -17); ctx.lineTo(13, -11); ctx.lineTo(29, -20);
      ctx.moveTo(-36, 17); ctx.lineTo(-19, 10); ctx.lineTo(-7, 20);
      ctx.lineTo(7, 12); ctx.lineTo(18, 21); ctx.lineTo(31, 14);
      ctx.stroke();
    } else if (kind === 'book') {
      ctx.fillStyle = base;
      ctx.fillRect(-26, -32, 52, 64); ctx.strokeRect(-26, -32, 52, 64);
      ctx.fillStyle = accent; ctx.fillRect(-20, -27, 40, 54);
      ctx.fillStyle = base; ctx.fillRect(-17, -26, 3, 52);
      ctx.strokeStyle = polish; ctx.lineWidth = 1.5;
      ctx.strokeRect(-20, -27, 40, 54);
    } else if (kind === 'mail' || kind === 'lamellar' || kind === 'plate' || kind === 'coif') {
      ctx.fillStyle = metal;
      ctx.beginPath();
      if (kind === 'coif') {
        ctx.arc(0, -12, 23, Math.PI, 0);
        ctx.lineTo(30, 30); ctx.lineTo(-30, 30);
      } else {
        ctx.moveTo(-30, -25); ctx.lineTo(-17, -36); ctx.lineTo(0, -28);
        ctx.lineTo(17, -36); ctx.lineTo(30, -25); ctx.lineTo(23, 34);
        ctx.lineTo(-23, 34);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip(); ctx.strokeStyle = '#505d65'; ctx.lineWidth = 1;
      if (kind === 'plate') {
        ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(0, 13); ctx.stroke();
        for (let y = 15; y < 36; y += 6) {
          ctx.beginPath(); ctx.moveTo(-27, y); ctx.quadraticCurveTo(0, y + 7, 27, y); ctx.stroke();
        }
      } else {
        for (let y = -36; y < 36; y += (kind === 'lamellar' ? 10 : 5)) {
          for (let x = -30; x < 30; x += (kind === 'lamellar' ? 7 : 5)) {
            if (kind === 'lamellar') ctx.strokeRect(x, y, 6, 9);
            else { ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.stroke(); }
          }
        }
      }
      ctx.restore();
      if (kind === 'coif') {
        ctx.fillStyle = '#302b28'; ctx.beginPath(); ctx.ellipse(0, -8, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'jack') {
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(-31, -25); ctx.lineTo(-18, -38); ctx.lineTo(-8, -31);
      ctx.lineTo(8, -31); ctx.lineTo(18, -38); ctx.lineTo(31, -25);
      ctx.lineTo(23, 35); ctx.lineTo(-23, 35); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = accent;
      if (item.art && item.art.bands) {
        /* two woven stripes from the shoulders, each ending beside a roundel */
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-10, -29); ctx.lineTo(-10, 34);
        ctx.moveTo(10, -29); ctx.lineTo(10, 34); ctx.stroke();
        ctx.fillStyle = accent;
        [-17, 17].forEach(function (side) {
          ctx.beginPath(); ctx.arc(side, 23, 5, 0, Math.PI * 2); ctx.fill();
        });
      } else if (item.art && item.art.lapped) {
        /* a coat crossed over the front, bordered at the opening and hem */
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-8, -30); ctx.lineTo(12, -4); ctx.lineTo(12, 33);
        ctx.moveTo(-21, 31); ctx.lineTo(21, 31); ctx.stroke();
      } else {
        ctx.lineWidth = 1.4;
        if (item.art && item.art.studs) {
          /* rows of rivet heads that hold plates inside the cloth */
          ctx.fillStyle = metal;
          for (let y = -20; y <= 28; y += 8) {
            for (let x = -17; x <= 17; x += 8.5) {
              if (!x) continue;
              ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
            }
          }
        } else {
          for (let q = -14; q <= 28; q += 10) {
            ctx.beginPath(); ctx.moveTo(-21, q); ctx.lineTo(21, q); ctx.stroke();
          }
        }
        ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 34); ctx.stroke();
      }
    } else if (kind === 'bascinet') {
      ctx.fillStyle = metal;
      ctx.beginPath();ctx.moveTo(0,-38);ctx.quadraticCurveTo(30,-24,26,10);
      ctx.lineTo(18,32);ctx.lineTo(-18,32);ctx.lineTo(-26,10);
      ctx.quadraticCurveTo(-30,-24,0,-38);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#263139';ctx.fillRect(-19,-2,38,3);
      ctx.strokeStyle=polish;ctx.lineWidth=1.4;
      ctx.beginPath();ctx.moveTo(0,3);ctx.lineTo(5,18);ctx.lineTo(0,29);ctx.stroke();
      ctx.fillStyle='#465158';
      for(let y=9;y<25;y+=6)for(let x=-15;x<16;x+=6){
        ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fill();
      }
    } else if (kind === 'ridgeHelm') {
      ctx.fillStyle = metal;
      ctx.beginPath();ctx.arc(0,0,25,Math.PI,0);ctx.lineTo(23,10);
      ctx.lineTo(-23,10);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle = polish;ctx.lineWidth = 4;
      ctx.beginPath();ctx.moveTo(0,-25);ctx.lineTo(0,8);ctx.stroke();
      ctx.fillStyle = metal;ctx.strokeStyle = '#30271f';ctx.lineWidth = 1.5;
      [-1,1].forEach(function (side) {
        ctx.beginPath();ctx.moveTo(side*24,9);ctx.lineTo(side*26,28);
        ctx.lineTo(side*14,30);ctx.lineTo(side*13,12);ctx.closePath();ctx.fill();ctx.stroke();
      });
      if (item.art && item.art.mask) {
        /* a face plate with two eye holes, a nose and a moustache */
        ctx.beginPath();ctx.moveTo(-18,9);ctx.lineTo(18,9);ctx.lineTo(13,30);
        ctx.lineTo(-13,30);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle = '#1d1815';
        [-8,8].forEach(function (side) {
          ctx.beginPath();ctx.ellipse(side,15,5,3,0,0,Math.PI*2);ctx.fill();
        });
        ctx.strokeStyle = accent;ctx.lineWidth = 2.5;
        ctx.beginPath();ctx.moveTo(-15,9);ctx.lineTo(0,12);ctx.lineTo(15,9);
        ctx.moveTo(0,12);ctx.lineTo(0,23);
        ctx.moveTo(-9,26);ctx.lineTo(0,23);ctx.lineTo(9,26);ctx.stroke();
      }
    } else if (kind === 'helm' && item.art && item.art.great) {
      /* a closed, flat-topped helmet with two eye slits and breathing holes */
      ctx.fillStyle = metal;
      ctx.beginPath(); ctx.moveTo(-21, -27); ctx.lineTo(21, -27); ctx.lineTo(25, -6);
      ctx.lineTo(21, 28); ctx.lineTo(-21, 28); ctx.lineTo(-25, -6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#17130f';
      ctx.fillRect(-19, -8, 16, 5); ctx.fillRect(3, -8, 16, 5);
      for (let hole = 0; hole < 3; hole++) {
        ctx.fillRect(-15, 6 + hole * 6, 3, 3); ctx.fillRect(12, 6 + hole * 6, 3, 3);
      }
      ctx.strokeStyle = polish; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 27);
      ctx.moveTo(-23, -13); ctx.lineTo(23, -13); ctx.stroke();
    } else if (kind === 'helm') {
      ctx.fillStyle = metal;
      ctx.beginPath(); ctx.arc(0, 0, 25, Math.PI, 0); ctx.lineTo(23, 12);
      ctx.lineTo(-23, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(-4, -1, 8, 29);
      ctx.strokeStyle = polish; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, 20, Math.PI, 0); ctx.stroke();
    } else if (kind === 'crown' && item.art && item.art.hung) {
      /* a hoop hung on chains, with drops below, made to hang and not be worn */
      ctx.strokeStyle = metal; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-26, -8); ctx.lineTo(0, -38); ctx.lineTo(26, -8);
      ctx.moveTo(0, -38); ctx.lineTo(0, -8); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, -39, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillRect(-28, -8, 56, 19); ctx.strokeRect(-28, -8, 56, 19);
      ctx.fillStyle = accent;
      for (let g = -18; g <= 18; g += 18) {
        ctx.beginPath(); ctx.arc(g, 2, 4, 0, Math.PI * 2); ctx.fill();
      }
      for (let d = -22; d <= 22; d += 11) {
        ctx.strokeStyle = metal; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(d, 11); ctx.lineTo(d, 23); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.ellipse(d, 28, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'crown') {
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.moveTo(-28, 12); ctx.lineTo(-28, -8); ctx.lineTo(-16, 2);
      ctx.lineTo(-8, -17); ctx.lineTo(0, 0); ctx.lineTo(9, -19);
      ctx.lineTo(17, 2); ctx.lineTo(28, -10); ctx.lineTo(28, 12);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      for (let g = -16; g <= 16; g += 16) {
        ctx.beginPath(); ctx.arc(g, 7, 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'ring' && item.art && item.art.arm) {
      /* a broad open band with punched marks and no stone */
      ctx.strokeStyle = '#30271f'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(0, 0, 29, Math.PI * 0.68, Math.PI * 0.32); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(0, 0, 29, Math.PI * 0.68, Math.PI * 0.32); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 1.5;
      for (let m = 0.8; m < 2.25; m += 0.2) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(Math.PI * m) * 26, Math.sin(Math.PI * m) * 26);
        ctx.lineTo(Math.cos(Math.PI * (m + 0.05)) * 32, Math.sin(Math.PI * (m + 0.05)) * 32);
        ctx.stroke();
      }
    } else if (kind === 'ring') {
      ctx.strokeStyle = metal; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(0, 4, 20, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = accent; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-7, -14); ctx.lineTo(0, -23);
      ctx.lineTo(8, -14); ctx.lineTo(5, -6); ctx.lineTo(-5, -6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'pendant' && item.art && item.art.temples) {
      /* a pair of rounded pendants on short chains */
      [-1, 1].forEach(function (side) {
        ctx.strokeStyle = base; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(side * 18, -34); ctx.lineTo(side * 18, -4); ctx.stroke();
        ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(side * 18, 10, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(side * 18, 10, 6, 0, Math.PI * 2); ctx.fill();
      });
    } else if (kind === 'pendant' && item.art && item.art.tablet) {
      /* a long rounded tablet on a cord, with columns of writing */
      ctx.strokeStyle = base; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-20, -44); ctx.lineTo(0, -28); ctx.lineTo(20, -44); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, -17, 13, Math.PI, 0); ctx.arc(0, 29, 13, 0, Math.PI);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#30271f';
      ctx.beginPath(); ctx.arc(0, -21, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      ctx.beginPath();
      [-5, 5].forEach(function (column) {
        for (let mark = -10; mark < 32; mark += 8) {
          ctx.moveTo(column, mark); ctx.lineTo(column, mark + 4);
        }
      });
      ctx.stroke();
    } else if (kind === 'relic' && item.art && item.art.wreath) {
      /* a plaited ring of stems with short thorns, inside a gold rim */
      ctx.strokeStyle = metal; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = base; ctx.lineWidth = 4;
      for (let strand = 0; strand < 3; strand++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 27, 22, strand * Math.PI / 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let thorn = 0; thorn < 10; thorn++) {
        const turn = thorn * Math.PI / 5;
        ctx.moveTo(Math.cos(turn) * 24, Math.sin(turn) * 24);
        ctx.lineTo(Math.cos(turn + 0.18) * 33, Math.sin(turn + 0.18) * 33);
      }
      ctx.stroke();
    } else if (kind === 'pendant' || kind === 'relic') {
      ctx.strokeStyle = base; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -9, 25, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
      if (item.art && item.art.hammer) {
        /* a short haft above a broad head */
        ctx.beginPath();
        ctx.moveTo(-4, 14); ctx.lineTo(4, 14); ctx.lineTo(4, 26); ctx.lineTo(16, 27);
        ctx.lineTo(11, 40); ctx.lineTo(0, 43); ctx.lineTo(-11, 40); ctx.lineTo(-16, 27);
        ctx.lineTo(-4, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (item.art && item.art.cross) {
        ctx.beginPath();
        ctx.moveTo(-5, 11); ctx.lineTo(5, 11); ctx.lineTo(5, 20); ctx.lineTo(15, 20);
        ctx.lineTo(15, 30); ctx.lineTo(5, 30); ctx.lineTo(5, 44); ctx.lineTo(-5, 44);
        ctx.lineTo(-5, 30); ctx.lineTo(-15, 30); ctx.lineTo(-15, 20); ctx.lineTo(-5, 20);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent;
        [[0, 25], [0, 15], [0, 39], [-11, 25], [11, 25]].forEach(function (spot) {
          ctx.beginPath(); ctx.arc(spot[0], spot[1], 3, 0, Math.PI * 2); ctx.fill();
        });
      } else if (item.art && item.art.globes) {
        /* two hollow round buttons, each with a banded middle */
        [-12, 12].forEach(function (side) {
          ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
          ctx.fillRect(side - 2, 10, 4, 8);
          ctx.beginPath(); ctx.arc(side, 27, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = accent; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.ellipse(side, 27, 11, 4, 0, 0, Math.PI * 2); ctx.stroke();
        });
      } else if (item.art && item.art.drop) {
        /* a pear-shaped jewel framing an enamelled figure */
        ctx.beginPath(); ctx.moveTo(-6, 42);
        ctx.bezierCurveTo(-24, 28, -17, 6, 0, 6);
        ctx.bezierCurveTo(17, 6, 24, 28, 6, 42);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.ellipse(0, 23, 10, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = polish;
        ctx.beginPath(); ctx.arc(0, 18, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-4, 23, 8, 9);
      } else if (item.art && item.art.cabochon) {
        /* a domed stone in a metal collar under a hanging loop */
        ctx.beginPath(); ctx.arc(0, 11, 4, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 29, 13, 16, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.ellipse(0, 29, 8, 11, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = polish;
        ctx.beginPath(); ctx.arc(-3, 24, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 16, kind === 'relic' ? 12 : 9, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 24);
        ctx.moveTo(-6, 15); ctx.lineTo(6, 15); ctx.stroke();
      }
    } else if (kind === 'brooch' && item.art && item.art.oval) {
      /* a matched pair of domed ovals with a string of beads between them */
      for (let s = -1; s <= 1; s += 2) {
        ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(s * 24, -13, 15, 23, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = polish; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(s * 24, -13, 8, 14, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-23, 9); ctx.quadraticCurveTo(0, 52, 23, 9); ctx.stroke();
      for (let n = 1; n <= 7; n++) {
        const t = n / 8;
        ctx.fillStyle = n % 2 ? accent : metal;
        ctx.beginPath(); ctx.arc(-23 + 46 * t, 9 + 86 * t * (1 - t), 4, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    } else if (kind === 'brooch' && item.art && item.art.disc) {
      /* a broad round plate divided into worked fields */
      ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(18, 18);
      ctx.moveTo(18, -18); ctx.lineTo(-18, 18); ctx.stroke();
      ctx.fillStyle = accent;
      [[0, -15], [15, 0], [0, 15], [-15, 0], [0, 0]].forEach(function (boss) {
        ctx.beginPath(); ctx.arc(boss[0], boss[1], 4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = polish; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 29, Math.PI, Math.PI * 1.6); ctx.stroke();
    } else if (kind === 'brooch') {
      if (item.art && item.art.bird) {
        /* a bird of prey: head to one side, raised wings and a fanned tail */
        ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-8, -26); ctx.quadraticCurveTo(-4, -44, 12, -40);
        ctx.lineTo(23, -32); ctx.lineTo(14, -31); ctx.lineTo(9, -24);
        ctx.lineTo(34, -30); ctx.quadraticCurveTo(38, 2, 13, 16);
        ctx.lineTo(20, 42); ctx.lineTo(-20, 42); ctx.lineTo(-13, 16);
        ctx.quadraticCurveTo(-38, 2, -34, -30); ctx.lineTo(-9, -18);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent;
        [[-24, -11], [24, -11], [-7, 31], [7, 31], [2, -34]].forEach(function (cell) {
          ctx.beginPath(); ctx.arc(cell[0], cell[1], 4, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        });
        ctx.beginPath(); ctx.arc(0, -1, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = polish; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 6);
        ctx.moveTo(-7, -1); ctx.lineTo(7, -1); ctx.stroke();
      } else if (item.art && item.art.gems) {
        /* a closed ring, two broad joined ends and a long pin */
        ctx.strokeStyle = metal; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, -4, 24, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(24, 30);
        ctx.quadraticCurveTo(0, 40, -24, 30); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 35); ctx.stroke();
        ctx.fillStyle = accent;
        for (let s = -1; s <= 1; s += 2) {
          ctx.beginPath(); ctx.arc(s * 10, 25, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(0, -28, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = polish; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-14, -40); ctx.lineTo(9, 46); ctx.stroke();
      } else {
        /* without set stones: a crossbar with three knobs, a bow and a foot */
        ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.5;
        ctx.fillRect(-27, -15, 54, 8); ctx.strokeRect(-27, -15, 54, 8);
        [[-27, -11], [27, -11], [0, -21]].forEach(function (knob) {
          ctx.beginPath(); ctx.arc(knob[0], knob[1], 6, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(-6, -15); ctx.quadraticCurveTo(-12, 0, -4, 9);
        ctx.lineTo(-7, 29); ctx.lineTo(7, 29); ctx.lineTo(4, 9);
        ctx.quadraticCurveTo(12, 0, 6, -15);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = polish; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 25); ctx.stroke();
      }
    } else if (kind === 'whip') {
      ctx.strokeStyle = base; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.bezierCurveTo(-24, -48, 28, -50, 26, -18);
      ctx.bezierCurveTo(25, 4, 6, 8, 12, 30);
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(-24, 42); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-19, -5); ctx.lineTo(-10, -3);
      ctx.moveTo(-23, 15); ctx.lineTo(-14, 17);
      ctx.moveTo(-28, 38); ctx.lineTo(-19, 40);
      ctx.stroke();
    } else if (kind === 'vessel') {
      ctx.fillStyle = metal; ctx.strokeStyle = '#30271f'; ctx.lineWidth = 1.8;
      if (item.art && item.art.stem) {
        /* a cup raised on a knopped foot */
        ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(5, 4); ctx.lineTo(5, 24);
        ctx.lineTo(22, 39); ctx.lineTo(-22, 39); ctx.lineTo(-5, 24);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 13, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-22, -34); ctx.lineTo(22, -34);
        ctx.quadraticCurveTo(21, 3, 0, 6);
        ctx.quadraticCurveTo(-21, 3, -22, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-20, -26); ctx.lineTo(20, -26); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -11, 7, 0, Math.PI * 2); ctx.stroke();
      } else if (item.art && item.art.lid) {
        /* a round box under a domed lid with a knob */
        ctx.beginPath(); ctx.moveTo(-26, -7); ctx.lineTo(-26, 30);
        ctx.quadraticCurveTo(0, 44, 26, 30); ctx.lineTo(26, -7);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-28, -7);
        ctx.bezierCurveTo(-26, -39, 26, -39, 28, -7);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -35, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-25, -1); ctx.lineTo(25, -1);
        ctx.moveTo(-24, 28); ctx.quadraticCurveTo(0, 39, 24, 28); ctx.stroke();
        for (let c = -15; c <= 15; c += 15) {
          ctx.beginPath(); ctx.arc(c, 15, 6, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (item.art && item.art.face) {
        /* a round plate or bowl seen face on */
        ctx.beginPath(); ctx.arc(0, 0, 37, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 31, 0, Math.PI * 2); ctx.stroke();
        const stones = item.art.gems;
        if (stones && stones.length) {
          /* rings of set discs around a carved middle */
          for (let d = 0; d < 12; d++) {
            const turn = d * Math.PI / 6;
            ctx.fillStyle = stones[d % stones.length];
            ctx.beginPath();
            ctx.arc(Math.cos(turn) * 23, Math.sin(turn) * 23, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = accent;
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = polish;
          ctx.beginPath(); ctx.arc(0, -6, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(-6, -2, 12, 9);
        } else {
          /* two figures in relief above a ground line */
          ctx.fillStyle = accent;
          [-10, 10].forEach(function (side) {
            ctx.beginPath(); ctx.arc(side, -13, 5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.moveTo(side, -8); ctx.lineTo(side + 8, 14);
            ctx.lineTo(side - 8, 14); ctx.closePath(); ctx.fill();
          });
          ctx.beginPath(); ctx.moveTo(-25, 18); ctx.lineTo(25, 18); ctx.stroke();
        }
      } else {
        /* a shallow dish seen from a little above */
        ctx.fillRect(-16, 17, 32, 10); ctx.strokeRect(-16, 17, 32, 10);
        ctx.beginPath(); ctx.moveTo(-40, -6);
        ctx.quadraticCurveTo(-32, 22, 0, 22);
        ctx.quadraticCurveTo(32, 22, 40, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -6, 40, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, -6, 31, 12, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-15, -6); ctx.quadraticCurveTo(-7, -14, 0, -6);
        ctx.quadraticCurveTo(7, 2, 15, -6); ctx.stroke();
      }
      ctx.strokeStyle = polish; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-16, -17); ctx.quadraticCurveTo(-15, -8, -9, -3); ctx.stroke();
    } else if (kind === 'belt') {
      ctx.fillStyle = base; ctx.strokeStyle = '#2d211a'; ctx.lineWidth = 2;
      ctx.fillRect(-43, -8, 86, 16); ctx.strokeRect(-43, -8, 86, 16);
      ctx.strokeStyle = metal; ctx.lineWidth = 4; ctx.strokeRect(-10, -11, 20, 22);
      if (item.art && item.art.gems) {
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(-28, 0, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(28, 0, 3, 0, Math.PI * 2); ctx.fill();
      }
      if (item.art && item.art.pouch) {
        /* a flat bag hung from two straps, its flap covered by a plate */
        ctx.strokeStyle = '#2d211a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(15, 8); ctx.lineTo(13, 16);
        ctx.moveTo(33, 8); ctx.lineTo(35, 16); ctx.stroke();
        ctx.fillStyle = base; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(8, 15); ctx.lineTo(40, 15); ctx.lineTo(40, 33);
        ctx.quadraticCurveTo(24, 50, 8, 33); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = metal; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(12, 18); ctx.lineTo(36, 18); ctx.lineTo(36, 31);
        ctx.quadraticCurveTo(24, 43, 12, 31); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(24, 27, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'boots' || kind === 'mail_boots' || kind === 'plate_boots') {
      ctx.fillStyle = kind === 'boots' ? base : metal;
      for (let b = -1; b <= 1; b += 2) {
        ctx.beginPath();
        ctx.moveTo(b * 14, -31); ctx.lineTo(b * 35, -31);
        ctx.quadraticCurveTo(b * 36, -3, b * 33, 17);
        ctx.quadraticCurveTo(b * 34, 21, b * 40, 25);
        ctx.quadraticCurveTo(b * 39, 32, b * 31, 34);
        ctx.lineTo(b * 14, 33);
        ctx.quadraticCurveTo(b * 11, 29, b * 14, 22);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if(kind !== 'boots'){
          ctx.save();ctx.clip();ctx.strokeStyle='#53616a';ctx.lineWidth=.8;
          for(let y=-28;y<34;y+=5){
            if(kind==='plate_boots'){
              ctx.beginPath();ctx.moveTo(b*10,y);ctx.lineTo(b*42,y+3);ctx.stroke();
            }else for(let x=13;x<41;x+=5){
              ctx.beginPath();ctx.arc(b*x,y,1.8,0,Math.PI*2);ctx.stroke();
            }
          }
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(205,163,119,0.42)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(b * 16, -25); ctx.lineTo(b * 33, -25);
        ctx.moveTo(b * 15, 18); ctx.quadraticCurveTo(b * 24, 14, b * 33, 18);
        ctx.stroke();
        ctx.strokeStyle = '#241d18';
        ctx.lineWidth = 2.2;
        if (item.art && item.art.spurs) {
          /* a strap over the shoe and one point behind the heel */
          ctx.strokeStyle = metal; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(b * 31, 22); ctx.lineTo(b * 14, 27); ctx.stroke();
          ctx.fillStyle = metal;
          ctx.beginPath(); ctx.moveTo(b * 14, 23); ctx.lineTo(b * 3, 27); ctx.lineTo(b * 14, 31);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = base; ctx.strokeStyle = '#241d18'; ctx.lineWidth = 2.2;
        }
      }
    } else if (kind === 'chest') {
      ctx.fillStyle = base; ctx.fillRect(-30, -24, 60, 48); ctx.strokeRect(-30, -24, 60, 48);
      ctx.strokeStyle = metal; ctx.lineWidth = 4; ctx.strokeRect(-25, -19, 50, 38);
      ctx.fillStyle = metal; ctx.fillRect(-5, -3, 10, 13);
      if (item.art && item.art.mark) {
        ctx.strokeStyle = accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 12);
        ctx.moveTo(-9, -4); ctx.lineTo(9, -4); ctx.stroke();
      }
      if (item.art && item.art.dial) {
        /* a clock case: a bell above, a dial with one hand and two weights */
        ctx.strokeStyle = '#241d18'; ctx.lineWidth = 1.5;
        ctx.fillStyle = metal;
        ctx.beginPath(); ctx.arc(0, -25, 12, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillRect(-18, 35, 8, 11); ctx.strokeRect(-18, 35, 8, 11);
        ctx.fillRect(10, 40, 8, 11); ctx.strokeRect(10, 40, 8, 11);
        ctx.beginPath(); ctx.moveTo(-14, 24); ctx.lineTo(-14, 35);
        ctx.moveTo(14, 24); ctx.lineTo(14, 40); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(7, -9); ctx.stroke();
      }
    } else if (kind === 'spectacles') {
      /* two rimmed lenses on short handles joined by a rivet */
      ctx.strokeStyle = metal; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-20, 8); ctx.lineTo(0, -24); ctx.lineTo(20, 8); ctx.stroke();
      ctx.fillStyle = base;
      [-21, 21].forEach(function (x) {
        ctx.beginPath(); ctx.arc(x, 18, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, -24, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = polish; ctx.lineWidth = 1.5;
      [-21, 21].forEach(function (x) {
        ctx.beginPath(); ctx.arc(x, 18, 10, Math.PI * 1.05, Math.PI * 1.5); ctx.stroke();
      });
    } else if (kind === 'handgun') {
      /* a short banded barrel fixed to a long wooden pole */
      ctx.strokeStyle = base; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, 50); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#292521'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-8, -48); ctx.lineTo(8, -48); ctx.lineTo(10, 8);
      ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -43); ctx.lineTo(10, -43);
      ctx.moveTo(-10, -20); ctx.lineTo(10, -20);
      ctx.moveTo(-11, 3); ctx.lineTo(11, 3);
      ctx.stroke();
      ctx.fillStyle = '#241d18';
      ctx.beginPath(); ctx.arc(4, -5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = polish; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-4, -39); ctx.lineTo(-5, -24); ctx.stroke();
    } else if (kind === 'picks') {
      ctx.strokeStyle = metal; ctx.lineWidth = 3;
      for (let p = -9; p <= 9; p += 9) {
        ctx.beginPath(); ctx.moveTo(p, 35); ctx.lineTo(p, -30); ctx.lineTo(p + 10, -36); ctx.stroke();
      }
      ctx.strokeStyle = base; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(-16, 25); ctx.lineTo(17, 25); ctx.stroke();
    } else if (kind === 'axe') {
      ctx.strokeStyle = base; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, 47); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#292521'; ctx.lineWidth = 1.5;
      if (item.art && item.art.mace) {
        /* a knobbed head in place of the blade */
        ctx.beginPath();
        ctx.moveTo(0, -46); ctx.lineTo(7, -37); ctx.lineTo(17, -31); ctx.lineTo(10, -23);
        ctx.lineTo(8, -13); ctx.lineTo(-8, -13); ctx.lineTo(-10, -23); ctx.lineTo(-17, -31);
        ctx.lineTo(-7, -37); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = polish; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-3, -39); ctx.lineTo(-3, -17); ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -40); ctx.quadraticCurveTo(26, -36, 27, -14);
        ctx.quadraticCurveTo(26, -2, 0, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = polish; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(4, -32); ctx.quadraticCurveTo(20, -29, 22, -15); ctx.stroke();
        ctx.strokeStyle = '#241d18'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-5, -40); ctx.lineTo(5, -40); ctx.stroke();
      }
    } else if (kind === 'horn') {
      /* a curved tusk, wide at the mouth, with two carrying bands */
      ctx.fillStyle = base; ctx.strokeStyle = '#3a3024'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-40, -26); ctx.quadraticCurveTo(-22, 20, 40, 30);
      ctx.lineTo(38, 36); ctx.quadraticCurveTo(-34, 40, -48, -16);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-34, -13); ctx.lineTo(-45, -2);
      ctx.moveTo(8, 21); ctx.lineTo(3, 35); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-38, -12); ctx.quadraticCurveTo(-22, 24, 32, 32); ctx.stroke();
    } else if (kind === 'ewer' && item.art && item.art.beast) {
      /* a standing lion, filled at the head and emptied at the mouth */
      ctx.fillStyle = base; ctx.strokeStyle = '#3a2f1c'; ctx.lineWidth = 2;
      [-24, -12, 12, 24].forEach(function (leg) {
        ctx.fillRect(leg - 4, 12, 8, 26); ctx.strokeRect(leg - 4, 12, 8, 26);
      });
      ctx.beginPath(); ctx.ellipse(2, 8, 30, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-24, -13, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-36, -8); ctx.lineTo(-48, -3); ctx.lineTo(-36, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(30, 4); ctx.bezierCurveTo(50, -8, 38, -36, 14, -22);
      ctx.lineTo(-12, -20); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(-24, -13, 11, 0.5, 5.2); ctx.stroke();
      ctx.fillStyle = '#241d18';
      ctx.beginPath(); ctx.arc(-29, -17, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'ewer') {
      /* a pear-shaped pouring vessel with a spout, handle and foot */
      ctx.fillStyle = base; ctx.strokeStyle = '#33474a'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -28); ctx.lineTo(-19, -42); ctx.lineTo(8, -34); ctx.lineTo(7, -18);
      ctx.bezierCurveTo(32, -2, 31, 30, 11, 38);
      ctx.lineTo(-11, 38);
      ctx.bezierCurveTo(-31, 30, -32, -2, -7, -18);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(7, -31); ctx.bezierCurveTo(34, -34, 36, -8, 22, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-13, 43); ctx.lineTo(13, 43);
      ctx.moveTo(-7, -19); ctx.lineTo(7, -19); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-14, -1); ctx.quadraticCurveTo(-23, 13, -13, 27);
      ctx.moveTo(-5, 4); ctx.quadraticCurveTo(10, 10, 6, 26); ctx.stroke();
    } else if (kind === 'crossbow') {
      /* a bow laid across a stock, with a drawn string, bolt and stirrup */
      ctx.strokeStyle = base; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 46); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-36, -12); ctx.quadraticCurveTo(0, -44, 36, -12); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -36, 8, Math.PI * 0.85, Math.PI * 0.15); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-36, -12); ctx.lineTo(0, 8); ctx.lineTo(36, -12); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, 6); ctx.stroke();
      ctx.strokeStyle = '#241d18'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(8, 32); ctx.stroke();
    } else if (kind === 'bow') {
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-14, -44); ctx.quadraticCurveTo(16, 0, -14, 44); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-14, -44); ctx.lineTo(-14, 44); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(4, 0); ctx.stroke();
      ctx.fillStyle = metal;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(2, -4); ctx.lineTo(2, 4);
      ctx.closePath(); ctx.fill();
    } else if (kind === 'sickle') {
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(12, 43); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(1, -11, 25, Math.PI * 0.12, Math.PI * 1.18); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(1, -11, 20, Math.PI * 0.18, Math.PI * 1.1); ctx.stroke();
    } else if (kind === 'spade') {
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -39); ctx.lineTo(9, -39); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#292521'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-14, 25); ctx.lineTo(14, 25);
      ctx.lineTo(10, 48); ctx.quadraticCurveTo(0, 54, -10, 48);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'crook') {
      ctx.strokeStyle = base; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(2, 48); ctx.lineTo(2, -31);
      ctx.bezierCurveTo(2, -53, 31, -54, 31, -34);
      ctx.bezierCurveTo(31, -22, 18, -19, 12, -27); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(0, 43); ctx.lineTo(0, -28); ctx.stroke();
    } else if (kind === 'billhook') {
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(0, 49); ctx.stroke();
      ctx.fillStyle = metal; ctx.strokeStyle = '#292521'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-3, -27); ctx.lineTo(3, -47);
      ctx.quadraticCurveTo(29, -37, 24, -10);
      ctx.quadraticCurveTo(18, -23, 5, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = polish; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(6, -39); ctx.quadraticCurveTo(20, -32, 19, -18); ctx.stroke();
    } else if (kind === 'hook') {
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 49); ctx.lineTo(0, -34); ctx.stroke();
      ctx.strokeStyle = metal; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -35); ctx.lineTo(0, -47);
      ctx.bezierCurveTo(24, -49, 29, -27, 14, -19); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(-13, -29); ctx.stroke();
    } else if (kind === 'quern') {
      ctx.fillStyle = base; ctx.strokeStyle = '#2f2b26'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 14, 33, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -2, 29, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#302c27';
      ctx.beginPath(); ctx.ellipse(0, -3, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pickArt(item, ['woods'], '#68462a', 4); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(19, -9); ctx.lineTo(23, -37); ctx.stroke();
    } else if (kind === 'peel') {
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(0, 18); ctx.stroke();
      ctx.fillStyle = base; ctx.strokeStyle = '#2d211a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-20, 15); ctx.quadraticCurveTo(0, 7, 20, 15);
      ctx.lineTo(17, 43); ctx.quadraticCurveTo(0, 51, -17, 43);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(45,33,26,0.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-12, 24); ctx.lineTo(12, 24);
      ctx.moveTo(-10, 34); ctx.lineTo(10, 34); ctx.stroke();
    } else if (kind === 'tally') {
      ctx.strokeStyle = base; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(-24, 34); ctx.lineTo(24, -34); ctx.stroke();
      ctx.strokeStyle = '#33261b'; ctx.lineWidth = 2;
      for (let t = -14; t <= 14; t += 9) {
        ctx.beginPath(); ctx.moveTo(t - 7, -t - 1); ctx.lineTo(t + 3, -t + 6); ctx.stroke();
      }
      ctx.strokeStyle = polish; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-21, 31); ctx.lineTo(21, -31); ctx.stroke();
    } else if (kind === 'basket') {
      ctx.fillStyle = base; ctx.strokeStyle = '#34251a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-31, -5); ctx.quadraticCurveTo(-27, 35, 0, 42);
      ctx.quadraticCurveTo(27, 35, 31, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#c29a5c'; ctx.lineWidth = 2;
      for (let w = -20; w <= 20; w += 10) {
        ctx.beginPath(); ctx.moveTo(w, 0); ctx.quadraticCurveTo(w * 0.7, 24, w * 0.35, 37); ctx.stroke();
      }
      for (let y = 5; y <= 31; y += 8) {
        ctx.beginPath(); ctx.moveTo(-27 + y * 0.15, y); ctx.lineTo(27 - y * 0.15, y); ctx.stroke();
      }
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, -3, 27, Math.PI, 0); ctx.stroke();
    } else if (kind === 'staff') {
      ctx.strokeStyle = base; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, 48); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -40, 6, 0, Math.PI * 2); ctx.stroke();
    } else if (registeredShape('itemArt', kind)) {
      paintShape('itemArt', kind, ctx, { layer:'art', item:item,
        colors:{ metal:metal, base:base, accent:accent, polish:polish } });
    } else {
      ctx.fillStyle = base; ctx.strokeStyle = metal; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent; ctx.font = 'bold 28px serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✦', 0, 1);
    }
    ctx.restore();
  }

  /* PORTRAIT V2 START
     Court Illustration v2 shipping engine. The original development reference
     uses hidden mesh geometry; this renderer
     intentionally resolves only the named anchors the illustration reads. */
  var TAU = Math.PI * 2;
  /* Portrait backing stores render at device resolution so HiDPI screens
     never upscale them; layout keeps using CSS-pixel sizes (faceTag and
     sizeFaceCanvas pin them inline, the paperdoll via its CSS rule). The
     ratio is capped at 2 (memory grows with its square; past 2x nothing is
     distinguishable at these sizes), floored at 1 (zoomed-out windows must
     not drop below the tuned 96x108 cell), and read once at boot: canvases
     and the atlas must share one scale, so a mid-monitor-move keeps the
     boot resolution until reload. */
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  if (!(DPR >= 1)) DPR = 1;
  var CELL_W = Math.round(96 * DPR), CELL_H = Math.round(108 * DPR), ATLAS_SLOTS = 64;
  // Resampling a source rectangle can read beyond its edges. Keep neighboring
  // portraits out of that filter footprint, including when an LRU cell changes.
  var ATLAS_GUTTER = Math.round(2 * DPR);
  var ATLAS_STRIDE_W = CELL_W + ATLAS_GUTTER * 2;
  var ATLAS_STRIDE_H = CELL_H + ATLAS_GUTTER * 2;
  var ATLAS_W = ATLAS_STRIDE_W * 8, ATLAS_H = ATLAS_STRIDE_H * 8;
  /* Icon tier: list rows, pickers and the top bar ask for 30x34 through
     50x57 faces. Shrinking the 96x108 master two or three times greys the
     lash line, iris and mouth into the skin, so those targets get their
     own smaller cells painted in the icon style (head crop, heavier ink,
     simplified high-contrast eyes). It is allocated on first use and freed
     with the rest of the derived portraits. */
  var ICON_W = Math.round(50 * DPR), ICON_H = Math.round(57 * DPR);
  var ICON_STRIDE_W = ICON_W + ATLAS_GUTTER * 2;
  var ICON_STRIDE_H = ICON_H + ATLAS_GUTTER * 2;
  var ICON_ATLAS_W = ICON_STRIDE_W * 8, ICON_ATLAS_H = ICON_STRIDE_H * 8;
  var ICON_ZOOM = 1.16, ICON_BOLD = 2.5;
  var FIGURE_W = Math.round(192 * DPR), FIGURE_H = Math.round(360 * DPR);
  /* Worn slots integrate into the drawing; hand objects show as inset
     panels beside the body inside the figure card, because a weapon
     glued to a hand never posed convincingly. */
  var VISIBLE_SLOTS = ['head','neck','cloak','body','waist','gloves','feet','leftHand','rightHand',
    'ring'];
  var BUST_SLOTS = ['head','cloak','body'];
  var ORDINARY_HAIR_STYLES = ['crop','sidePart','curly','longLoose','braids','bun',
    'bowl','sweptBack','shoulderWaves','tiedBack','crownBraid'];
  var NEW_HAIR_STYLES = ['bowl','sweptBack','shoulderWaves','tiedBack','crownBraid'];
  var APPEARANCE_BEARD_KINDS = ['none','stubble','short','full','long'];
  var APPEARANCE_BEARD_CUTS = ['natural','square','spade','forked','goatee',
    'sideburn','moustache','chinstrap','beardNatural','beardSquare',
    'beardSpade','beardForked','beardGoatee','sideburns','moustachePencil',
    'moustacheChevron','moustacheHandlebar','moustacheWalrus',
    'moustacheHorseshoe'];
  var APPEARANCE_BEARD_RENDER = {
    natural:'full',square:'square',spade:'spade',forked:'forked',goatee:'goatee',
    sideburn:'chops',moustache:'stache',chinstrap:'chinstrap',
    beardNatural:'bareFull',beardSquare:'bareSquare',beardSpade:'bareSpade',
    beardForked:'bareForked',beardGoatee:'bareGoatee',sideburns:'bareChops',
    moustachePencil:'stachePencil',moustacheChevron:'stacheChevron',
    moustacheHandlebar:'stacheHandlebar',moustacheWalrus:'stacheWalrus',
    moustacheHorseshoe:'stacheHorseshoe'
  };
  FB.PORTRAIT_HAIR_STYLES = ORDINARY_HAIR_STYLES.slice();
  FB.PORTRAIT_BEARD_KINDS = APPEARANCE_BEARD_KINDS.slice();
  FB.PORTRAIT_BEARD_CUTS = APPEARANCE_BEARD_CUTS.slice();
  /* Skin, fairness and complexion come from culture appearance profiles
     (data/cultures.js); a profile missing every value paints this face. */
  var NEUTRAL_APPEARANCE = {tone:1,fair:0,red:.02};
  var TONE_RGB = [[241,205,175],[219,172,128],[184,132,92],
    [136,92,62],[94,63,47]];
  var HAIR_RGB = {
    black:[42,34,30],darkBrown:[66,48,34],brown:[98,70,44],
    chestnut:[124,86,50],auburn:[138,74,40],blond:[196,158,102],
    ash:[148,138,120]
  };
  var EYE_RGB = {
    brown:[96,64,40],dark:[58,42,32],hazel:[116,86,48],
    green:[96,110,72],blue:[92,124,148],gray:[116,128,132]
  };
  /* Reference palette constants and the headwear tables the descriptor
     and painter share. Variants and covers mirror the reference
     HEADDRESS_TYPES table for every kind the game generates. */
  var INK=[48,35,31],GOLD=[207,165,74],GOLD_L=[246,216,132];
  var STEEL=[126,142,151],STEEL_L=[206,215,216],LINEN=[226,218,199];
  var HEADWEAR_VARIANTS = {
    diadem:['pearled','gemmed'],ridgeHelm:['iron','gilded'],
    circlet:['plain','gemmed'],crown:['points','fleurons'],
    imperial:['arched','mitred'],helm:['nasal','banded'],coif:['linen'],
    veil:['fall','pinned'],wimple:['plain','banded'],
    turban:['wrapped','tailed'],cap:['felt','brimmed'],
    kerchief:['knotted','chin'],fillet:['band','barbette'],
    strawHat:['field','pilgrim'],chaperon:['liripipe','rolled'],
    furHat:['round','tall'],mitre:['plain','orphrey'],
    garland:['flowers','laurel'],crespine:['plain','filleted']
  };
  var HEADWEAR_COVERS = {ridgeHelm:1,helm:1,coif:1,veil:1,wimple:1,turban:1,
    kerchief:1,chaperon:1,furHat:1};
  /* How much rises above the skull, in head units: the bust framing
     reserves exactly this much headroom, so a bare head fills the card
     while a mitre still gets its height. */
  var HEADWEAR_RISE = {crown:12,imperial:19,turban:14,mitre:22,strawHat:14,
    furHat:16,cap:11,helm:9,chaperon:9,veil:8,wimple:8,crespine:7,
    garland:7,kerchief:6,coif:6,fillet:6,circlet:6,diadem:8,ridgeHelm:10,none:6};
  /* The garment library: every body garment the standing figure can paint,
     named by wardrobe data (data/wardrobes.js). length places the hem
     (floor, knee, or short above the hip); detail names the one feature
     that tells the garment apart (topDetail); folds draws drape lines,
     hemLine the hem seam, cord a knotted cord when no belt is worn, cuffs
     banded court trim at the wrists, quilted quilting down the sleeves.
     Worn body items swap in the jack (gambeson) and the armor shapes. */
  var GARMENTS = {
    tunic:{length:'knee',detail:'slit',folds:1,hemLine:1},
    robe:{length:'floor',detail:'slit',folds:1,hemLine:1},
    cote:{length:'knee',detail:'slit',placket:1,folds:1,hemLine:1},
    court:{length:'floor',detail:'banded',cuffs:1,folds:1,hemLine:1},
    royal:{length:'floor',detail:'banded',ermine:1,cuffs:1,folds:1,hemLine:1},
    habit:{length:'floor',detail:'scapular',cord:1},
    cassock:{length:'floor',detail:'buttons',cord:1,folds:1,hemLine:1},
    gambeson:{length:'knee',detail:'quilted',quilted:1,hemLine:1},
    doublet:{length:'short',detail:'buttoned',folds:1,hemLine:1},
    lateTunic:{length:'knee',detail:'clavi',folds:1,hemLine:1},
    lateMantle:{length:'floor',detail:'clavi',mantle:1,folds:1,hemLine:1},
    lateVestment:{length:'floor',detail:'clavi',folds:1,hemLine:1},
    lateCivil:{length:'floor',detail:'clavi',folds:1,hemLine:1,cuffs:1},
    lateMilitary:{length:'knee',detail:'clavi',mantle:1,folds:1,hemLine:1},
    mail:{length:'knee',detail:'armor',hemLine:1},
    lamellar:{length:'knee',detail:'armor',hemLine:1},
    plate:{length:'knee',detail:'armor',hemLine:1}
  };
  var PLAIN_GARMENT = GARMENTS.tunic;
  /* Worn armor replaces a garment through its item, never by wardrobe. */
  var ITEM_GARMENTS = {mail:1,lamellar:1,plate:1};
  function garmentShape(kind) {
    return Object.prototype.hasOwnProperty.call(GARMENTS, kind)
      ? GARMENTS[kind] : registeredGarmentShape(kind);
  }

  /* Shape registry (FB.portraitShapes). Scripts loaded after this painter
     (js/portrait_styles.js, js/portrait_garments.js and
     js/portrait_item_art.js) register the hair styles, beard cuts, garments,
     headwear and item art kinds the built-in tables lack. The painter
     consults a table only for an id it does not draw itself, so an empty
     registry paints every portrait exactly as the built-in tables do. A
     registered hair style or beard cut is also an appearance choice: saved
     appearance normalization, the barber lists and the wardrobe validator
     accept it with no further code. */
  var SHAPE_TABLES = ['hair','beard','garment','headwear','itemArt'];
  var SHAPES = {hair:{},beard:{},garment:{},headwear:{},itemArt:{}};
  var SHAPE_ORDER = {hair:[],beard:[],garment:[],headwear:[],itemArt:[]};
  var SHAPE_ID = /^[A-Za-z][A-Za-z0-9_]*$/;
  var SHAPE_BEARD_FAMILIES = ['moustache','beard','beardMoustache','goatee','sideburns'];
  var SHAPE_BEARD_KINDS = ['short','full','long'];
  var SHAPE_GARMENT_LENGTHS = ['floor','knee','short'];
  function shapeOwn(table, key) {
    return Object.prototype.hasOwnProperty.call(table, key);
  }
  function registeredShape(table, id) {
    var entries = SHAPES[table];
    return entries && typeof id === 'string' && shapeOwn(entries, id) ? entries[id] : null;
  }
  /* Ids the painter draws without the registry, including generated-only
     hair (receding, bald, tonsure) and the beard render names. Item art
     kinds are open strings: drawItemArt's own kinds win over a registered
     kind of the same name, and only the generic emblem is reserved. */
  function builtinShape(table, id) {
    if (table === 'hair') {
      return ORDINARY_HAIR_STYLES.indexOf(id) >= 0 || id === 'receding' ||
        id === 'bald' || id === 'tonsure';
    }
    if (table === 'beard') return APPEARANCE_BEARD_CUTS.indexOf(id) >= 0 || shapeOwn(BEARD, id);
    if (table === 'garment') return shapeOwn(GARMENTS, id);
    if (table === 'headwear') return id === 'none' || shapeOwn(HEADWEAR_VARIANTS, id);
    return id === 'generic';
  }
  /* Ids data may name: selectable hair styles, beard render cuts (the ids
     generation and faith attire use), wardrobe garments and headwear kinds,
     built-in or registered, and registered item art kinds. */
  function knownShape(table, id) {
    if (typeof id !== 'string') return false;
    if (registeredShape(table, id)) return true;
    if (table === 'hair') return ORDINARY_HAIR_STYLES.indexOf(id) >= 0;
    if (table === 'beard') return shapeOwn(BEARD, id);
    if (table === 'garment') return shapeOwn(GARMENTS, id) && !ITEM_GARMENTS[id];
    if (table === 'headwear') return id === 'none' || shapeOwn(HEADWEAR_VARIANTS, id);
    return false;
  }
  function shapeFault(table, id, entry) {
    if (SHAPE_TABLES.indexOf(table) < 0) return 'names an unknown shape table.';
    if (typeof id !== 'string' || !SHAPE_ID.test(id) || id in Object.prototype) {
      return 'needs a letter followed by letters, digits or underscores.';
    }
    if (builtinShape(table, id)) return 'is already drawn by the painter.';
    if (registeredShape(table, id)) return 'is already registered.';
    if (!plainObjectV2(entry)) return 'needs an entry object.';
    if (typeof entry.paint !== 'function') return 'needs a paint function.';
    if (typeof entry.label !== 'function') {
      return 'needs a label function returning routed display text.';
    }
    if (entry.rise !== undefined && !(isFinite(entry.rise) && entry.rise >= 0)) {
      return 'has an invalid rise.';
    }
    if (table === 'beard') {
      if (entry.family !== undefined && SHAPE_BEARD_FAMILIES.indexOf(entry.family) < 0) {
        return 'has an unknown barber family.';
      }
      if (entry.kind !== undefined && SHAPE_BEARD_KINDS.indexOf(entry.kind) < 0) {
        return 'has an unknown barber beard length.';
      }
    }
    if (table === 'headwear' && entry.variants !== undefined &&
        (!Array.isArray(entry.variants) || !entry.variants.length ||
          !entry.variants.every(function (v) { return typeof v === 'string' && v; }))) {
      return 'has invalid variants.';
    }
    if (table === 'garment' && entry.shape !== undefined &&
        (!plainObjectV2(entry.shape) || (entry.shape.length !== undefined &&
          SHAPE_GARMENT_LENGTHS.indexOf(entry.shape.length) < 0))) {
      return 'has an invalid shape.';
    }
    return '';
  }
  function registeredGarmentShape(kind) {
    var record = registeredShape('garment', kind);
    return record ? record.shape : PLAIN_GARMENT;
  }
  function registeredRise(table, id) {
    var record = registeredShape(table, id);
    return record && record.rise !== undefined ? record.rise : 0;
  }
  function registeredVariants(kind) {
    var record = registeredShape('headwear', kind);
    return record && record.variants ? record.variants : null;
  }
  function registeredCovers(kind) {
    var record = registeredShape('headwear', kind);
    return !!(record && record.coversHair);
  }
  /* A saved appearance cut names its render cut; a registered beard cut is
     both. */
  function beardRenderOf(cut) {
    return APPEARANCE_BEARD_RENDER[cut] || (registeredShape('beard', cut) ? cut : 'full');
  }
  /* Helpers a registered painter may use; the same ones the built-in shapes
     draw with. */
  var SHAPE_KIT = {
    ink:function () { return ink.apply(null, arguments); },
    fillStroke:function () { return fillStroke.apply(null, arguments); },
    fillStrokeA:function () { return fillStrokeA.apply(null, arguments); },
    softEllipse:function () { return softE.apply(null, arguments); },
    fillEllipse:function () { return fEll.apply(null, arguments); },
    headPath:function () { return headPath.apply(null, arguments); },
    headwearKnobs:function () { return hwKnobs.apply(null, arguments); },
    band:function () { return band.apply(null, arguments); },
    hairLit:function () { return hairLit.apply(null, arguments); },
    stream:function () { return streamV2.apply(null, arguments); },
    saltedByte:function () { return saltedByte.apply(null, arguments); },
    saltedUnit:function () { return saltedUnit.apply(null, arguments); },
    mix:function () { return mixV2.apply(null, arguments); },
    clamp:function () { return clampV2.apply(null, arguments); },
    rgbMix:function () { return rgbMixV2.apply(null, arguments); },
    shade:function () { return shadeV2.apply(null, arguments); },
    css:function () { return cssV2.apply(null, arguments); },
    /* Kit hooks every figure painter calls (Figures and garments). */
    formShade:function (ctx, part, path) { return KIT_HOOKS.formShade(ctx, part, path); },
    variation:function (part) { return KIT_HOOKS.variation(part); },
    finish:function (part) { return KIT_HOOKS.finish(part); }
  };
  /* Paints a registered id. part names the layer and what the layer draws
     on: face, scaffold, body, cloth, spec, item, colors and quality. */
  function paintShape(table, id, ctx, part) {
    var record = registeredShape(table, id);
    if (!record) return false;
    part.id = id;
    part.kit = SHAPE_KIT;
    ctx.save();
    try { record.paint(ctx, part); } finally { ctx.restore(); }
    return true;
  }
  FB.portraitShapes = {
    tables:SHAPE_TABLES.slice(),
    register:function (table, id, entry) {
      var fault = shapeFault(table, id, entry);
      if (fault) throw new Error('Portrait shape ' + table + '.' + id + ' ' + fault);
      var record = {id:id, table:table, paint:entry.paint, label:entry.label};
      if (entry.rise !== undefined) record.rise = Number(entry.rise);
      if (table === 'hair') FB.PORTRAIT_HAIR_STYLES.push(id);
      if (table === 'beard') {
        record.family = entry.family || 'beard';
        record.kind = entry.kind || 'full';
        FB.PORTRAIT_BEARD_CUTS.push(id);
      }
      if (table === 'headwear') {
        record.variants = Array.isArray(entry.variants) ? entry.variants.slice() : null;
        record.coversHair = !!entry.coversHair;
      }
      if (table === 'garment') {
        record.shape = Object.assign({}, PLAIN_GARMENT, entry.shape || {});
      }
      SHAPES[table][id] = record;
      SHAPE_ORDER[table].push(id);
      return record;
    },
    unregister:function (table, id) {
      if (!registeredShape(table, id)) return false;
      delete SHAPES[table][id];
      SHAPE_ORDER[table].splice(SHAPE_ORDER[table].indexOf(id), 1);
      var list = table === 'hair' ? FB.PORTRAIT_HAIR_STYLES
        : table === 'beard' ? FB.PORTRAIT_BEARD_CUTS : null;
      if (list && list.indexOf(id) >= 0) list.splice(list.indexOf(id), 1);
      return true;
    },
    get:function (table, id) { return registeredShape(table, id); },
    ids:function (table) { return SHAPE_ORDER[table] ? SHAPE_ORDER[table].slice() : []; },
    known:function (table, id) { return knownShape(table, id); },
    label:function (table, id) {
      var record = registeredShape(table, id);
      return record ? String(record.label()) : '';
    },
    kit:SHAPE_KIT
  };

  function clampV2(value, low, high) {
    return value < low ? low : (value > high ? high : value);
  }
  function mixV2(a, b, t) { return a + (b - a) * t; }
  function smoothV2(a, b, value) {
    var t = clampV2((value - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function rgbMixV2(a, b, t) {
    return [Math.round(mixV2(a[0], b[0], t)),
      Math.round(mixV2(a[1], b[1], t)),
      Math.round(mixV2(a[2], b[2], t))];
  }
  function shadeV2(color, amount) {
    return rgbMixV2(color, amount >= 0 ? [255,255,255] : [0,0,0],
      Math.abs(amount));
  }
  function cssV2(color, alpha) {
    if (typeof color === 'string') return color;
    return alpha === undefined
      ? 'rgb(' + color[0] + ',' + color[1] + ',' + color[2] + ')'
      : 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',' + alpha + ')';
  }
  function saltedByte(seed, salt, index) {
    return byte(hashOf(String(seed) + '|' + salt), index || 0);
  }
  function saltedUnit(seed, salt, index) {
    return saltedByte(seed, salt, index) / 255;
  }
  function keyToken(value) {
    return encodeURIComponent(value === undefined || value === null ? '' : String(value));
  }
  function hasTrait(c, id) {
    return !!(c.traits && c.traits.indexOf(id) >= 0);
  }
  function plainObjectV2(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function cultureAppearance(state, id) {
    var found = FB.cultureValue ? FB.cultureValue(state, id, 'appearance').value : null;
    var variants = FB.cultureValue ? FB.cultureValue(state, id, 'appearanceEras').value : null;
    var era = FB.campaignEra ? FB.campaignEra(state) : null;
    if (plainObjectV2(variants) && plainObjectV2(variants[era])) {
      found = Object.assign({}, found, variants[era]);
    }
    return plainObjectV2(found) ? found : null;
  }
  /* A culture's face profile is its appearance data, inherited through its
     parent cultures. A culture without one borrows the campaign era's
     default culture, so a mod culture still looks like its period. */
  function cultureProfile(state, id) {
    var source = id, look = cultureAppearance(state, id);
    if (!look && FB.eraDefaultCulture) {
      source = FB.eraDefaultCulture(state);
      look = source === id ? null : cultureAppearance(state, source);
    }
    look = look || {};
    return {
      tone:isFinite(look.tone) ? Number(look.tone) : NEUTRAL_APPEARANCE.tone,
      fair:isFinite(look.fair) ? Number(look.fair) : NEUTRAL_APPEARANCE.fair,
      red:isFinite(look.red) ? Number(look.red) : NEUTRAL_APPEARANCE.red,
      hair:plainObjectV2(look.hair) ? look.hair : null,
      tends:Array.isArray(look.tends) ? look.tends : [],
      source:source
    };
  }
  /* Faith attire (religion properties.attire) is inherited down the faith
     tree: tonsure, pendant, covers, garment swaps, beard and tends. */
  function faithAttire(religion) {
    return religion && plainObjectV2(religion.attire) ? religion.attire : {};
  }
  /* The wardrobe dressing a subject: their government form's costume, then
     its era's, then the first wardrobe declared. A subject's own era (a
     stateless preview such as a Quick Start card) outranks the campaign era,
     which without a state falls back to whichever bookmark is active. */
  function wardrobeIdOf(state, formId, subjectEra) {
    var tables = FBDATA.wardrobes || {}, own = Object.prototype.hasOwnProperty;
    var eras = FBDATA.eras || {}, forms = FBDATA.governmentForms || {};
    var eraId = typeof subjectEra === 'string' && own.call(eras, subjectEra) ? subjectEra
      : FB.campaignEra ? FB.campaignEra(state) : null;
    var era = eraId && own.call(eras, eraId) ? eras[eraId] : null;
    var form = typeof formId === 'string' && own.call(forms, formId) ? forms[formId] : null;
    if (form && typeof form.costume === 'string' && own.call(tables, form.costume)) {
      return form.costume;
    }
    if (era && typeof era.costume === 'string' && own.call(tables, era.costume)) {
      return era.costume;
    }
    return Object.keys(tables)[0] || '';
  }
  function stationHolds(name, spec) {
    var query = FB.station && Object.prototype.hasOwnProperty.call(FB.station, name)
      ? FB.station[name] : null;
    return typeof query === 'function' && !!query(spec, null);
  }
  /* One wardrobe rule against a character (data/wardrobes.js lists the
     conditions). Every condition is a pure read of the descriptor. */
  function dressRuleHolds(rule, spec, dress) {
    if (!plainObjectV2(rule)) return false;
    if (rule.child !== undefined && !!rule.child !== spec.child) return false;
    if (rule.female !== undefined && !!rule.female !== spec.female) return false;
    if (rule.minAge !== undefined && !(spec.age >= rule.minAge)) return false;
    if (rule.government !== undefined && rule.government !== spec.formId) return false;
    if (rule.station !== undefined && !stationHolds(rule.station, spec)) return false;
    if (rule.notStation !== undefined && stationHolds(rule.notStation, spec)) return false;
    if (rule.role !== undefined && FB.professionRole(spec.profession) !== rule.role) return false;
    if (rule.roles !== undefined && !FB.professionHasRole(spec.profession, rule.roles)) return false;
    if (rule.notRoles !== undefined && FB.professionHasRole(spec.profession, rule.notRoles)) return false;
    if (rule.faith !== undefined && !dress.attire[rule.faith]) return false;
    if (rule.tends !== undefined && dress.tends.indexOf(rule.tends) < 0) return false;
    if (plainObjectV2(rule.roll)) {
      var rolled = saltedByte(spec.identity, String(rule.roll.salt), rule.roll.index || 0);
      if (rule.roll.above !== undefined && !(rolled > rule.roll.above)) return false;
      if (rule.roll.below !== undefined && !(rolled < rule.roll.below)) return false;
    }
    if (Array.isArray(rule.any) && !rule.any.some(function (part) {
      return dressRuleHolds(part, spec, dress);
    })) return false;
    return true;
  }
  function firstDressRule(rules, spec, dress) {
    if (!Array.isArray(rules)) return null;
    for (var i = 0; i < rules.length; i++) {
      if (dressRuleHolds(rules[i], spec, dress)) return rules[i];
    }
    return null;
  }
  function dressColor(rules, spec, dress, fallback) {
    var rule = firstDressRule(rules, spec, dress);
    return rule && validColorV2(rule.color) ? rule.color.slice() : fallback.slice();
  }
  function validColorV2(color) {
    return Array.isArray(color) && color.length === 3 && color.every(function (part) {
      return Number.isInteger(part) && part >= 0 && part <= 255;
    });
  }
  /* The full reference skin ramp, kept as RGB arrays because the painter
     stamps them at many alphas. */
  function skinColors(profile, health) {
    var tone = clampV2(profile.tone, 0, 4);
    var low = Math.min(3, Math.floor(tone));
    var base = rgbMixV2(TONE_RGB[low], TONE_RGB[low + 1], tone - low);
    if (health === 'sick') base = rgbMixV2(base, [186,190,164], .34);
    else if (health === 'dying') base = rgbMixV2(base, [178,182,168], .52);
    return {
      base:base,lit:shadeV2(base,.07),
      shadow:shadeV2(base,-.09),deep:shadeV2(base,-.19),
      line:shadeV2(base,-.33),
      blush:health === 'hale' ? rgbMixV2(base,[198,96,92],.34)
        : rgbMixV2(base,[150,130,110],.2),
      lip:rgbMixV2(shadeV2(base,-.05),[168,78,78],
        health === 'hale' ? .5 : .22),
      lipLine:rgbMixV2(shadeV2(base,-.26),[110,46,46],.5)
    };
  }
  /* Garment, cloth and trim come from the wardrobe's first matching rules;
     the faith may then swap the garment (attire.garments). A declared body
     kind (FBDATA.figureKinds) draws its fallback garment and is kept as
     cloth.figureKind. */
  var NEUTRAL_CLOTH = [122,102,72];
  var NEUTRAL_TRIM = [146,126,92], NEUTRAL_FUR = [122,104,84];
  function clothColors(spec, dress, variation) {
    var pick = firstDressRule(dress.wardrobe.garments, spec, dress) || {};
    var kind = typeof pick.garment === 'string' &&
      knownShape('garment', pick.garment) ? pick.garment : 'tunic';
    if (figureLayerKind(pick.garment, 'body')) kind = pick.garment;
    var swaps = dress.attire.garments;
    if (plainObjectV2(swaps) && Object.prototype.hasOwnProperty.call(swaps, kind) &&
        knownShape('garment', swaps[kind])) kind = swaps[kind];
    else if (plainObjectV2(swaps) && Object.prototype.hasOwnProperty.call(swaps, kind) &&
        figureLayerKind(swaps[kind], 'body')) kind = swaps[kind];
    var figureKind = knownShape('garment', kind) ? '' : kind;
    if (figureKind) kind = figureKindRecord(figureKind).fallback;
    var color = validColorV2(pick.color) ? pick.color : NEUTRAL_CLOTH;
    var shift = clampV2(variation, -1, 1) * 12;
    var base = [clampV2(Math.round(color[0] + shift),0,255),
      clampV2(Math.round(color[1] - shift*.25),0,255),
      clampV2(Math.round(color[2] - shift*.4),0,255)];
    var trim = dressColor(dress.wardrobe.trim, spec, dress, NEUTRAL_TRIM);
    var fur = dressColor(dress.wardrobe.fur, spec, dress, NEUTRAL_FUR);
    var cloth = {kind:kind,base:cssV2(base),dark:cssV2(shadeV2(base,-.12)),
      deep:cssV2(shadeV2(base,-.22)),light:cssV2(shadeV2(base,.11)),
      trim:cssV2(trim),fur:cssV2(fur),raw:base,trimRaw:trim,furRaw:fur};
    if (figureKind) cloth.figureKind = figureKind;
    return cloth;
  }
  function normalizedArt(item, state, period) {
    var source = item && item.art || {};
    var eras = item && item.def && item.def.artEras, era = FB.campaignEra ? FB.campaignEra(state) : null;
    if (plainObjectV2(eras) && plainObjectV2(eras[era])) source = Object.assign({}, source, eras[era]);
    source = periodItemArt(item, state, source, period || null);
    var out = {kind:source.kind || 'generic'};
    var keys = ['metals','gems','cloths','leathers','stones','woods','covers','grips',
      'cords','wraps','threads','trims','pages'];
    var i;
    for (i = 0; i < keys.length; i++) {
      if (Array.isArray(source[keys[i]])) out[keys[i]] = source[keys[i]].slice();
    }
    ['runes','pattern','seal','mark','glow','wings','spurs','stem','bird','mace','curve','arm',
      'hammer','cross','globes','drop','oval','disc','lid','pouch','face','mask','hung',
      'bands','lapped','cabochon','great','beast','temples','tablet','wreath','chart','dial',
      'rondel','studs'].forEach(function (key) {
      if (source[key] !== undefined) out[key] = source[key];
    });
    return out;
  }
  function normalizedItem(state, loadout, slot, period) {
    var item = itemFromLoadout(state, loadout, slot);
    if (!item) return null;
    var art = normalizedArt(item, state, period);
    var result = {
      ref:item.ref || item.defId || slot,defId:item.defId || item.ref || slot,
      slot:slot,grip:item.grip === 2 ? 2 : 1,
      quality:item.quality || (item.unique ? 'unique' : 'plain'),
      visualSeed:item.visualSeed === undefined
        ? hashOf(item.ref || item.defId || slot) : item.visualSeed >>> 0,
      motif:item.motif || '',art:art,
      rarity:item.def && typeof item.def.rarity === 'string' ? item.def.rarity : '',
      origin:item.origin || null
    };
    result.key = [slot,result.ref,result.defId,art.kind,result.quality,
      result.visualSeed,result.motif,result.grip,JSON.stringify(art)].map(keyToken).join(':');
    /* a kind with a variation table adds its table and maker culture */
    var variationToken = FB.itemVariation ? FB.itemVariation.key(art.kind,result.origin) : '';
    if (variationToken) result.key += ':' + keyToken(variationToken);
    return result;
  }
  function visibleAilments(c) {
    var all = FB.ailmentsOf ? FB.ailmentsOf(c) : [];
    var marks = [], sickness = false, i, entry, def;
    for (i = 0; i < all.length; i++) {
      entry = all[i] || {}; def = entry.def || {};
      if (def.kind === 'sickness') sickness = true;
      if (def.mark) marks.push({id:entry.id || '',mark:def.mark,severity:def.sev || 1});
    }
    marks.sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); });
    return {sickness:sickness,marks:marks};
  }
  function generatedHair(spec, profile, identity, naturalColor) {
    var family, fair = saltedUnit(identity,'identity-hair',1);
    var red = saltedUnit(identity,'identity-hair',2);
    var roll = saltedUnit(identity,'identity-hair',3);
    if (red < profile.red) family = HAIR_RGB.auburn;
    else if (fair < profile.fair) family = roll < .6 ? HAIR_RGB.blond
      : (roll < .8 ? HAIR_RGB.ash : HAIR_RGB.chestnut);
    else family = spec.pigment > 1.6
      ? (roll < .67 ? HAIR_RGB.black : HAIR_RGB.darkBrown)
      : (roll < .25 ? HAIR_RGB.black : roll < .55 ? HAIR_RGB.darkBrown
        : roll < .82 ? HAIR_RGB.brown : HAIR_RGB.chestnut);
    /* ash on a child reads as an old woman's gray, not as fair hair */
    if (spec.child && family === HAIR_RGB.ash) {
      family = roll < .5 ? HAIR_RGB.blond : HAIR_RGB.chestnut;
    }
    if (naturalColor && HAIR_RGB[naturalColor]) family = HAIR_RGB[naturalColor];
    var gray = smoothV2(44,74,spec.age +
      (saltedUnit(identity,'identity-gray',0)*2-1)*9);
    var hair = rgbMixV2(family,[216,212,202],gray);
    if (gray > .9) hair = [229,226,218];
    return {base:hair,dark:shadeV2(hair,-.14),
      deep:shadeV2(hair,-.22),light:shadeV2(hair,.13),gray:gray};
  }
  function generatedHairStyle(spec, identity, profile, dress) {
    var male = ['crop','sidePart','curly','longLoose','receding'];
    var female = ['longLoose','braids','bun','sidePart','curly'];
    var style, tendency = profile.hair;
    if (!spec.female && FB.professionHasRole(spec.profession, 'cloister') &&
        dress.attire.tonsure) {
      style = 'tonsure';
    } else {
      style = (spec.female ? female : male)[saltedByte(identity,'wardrobe-hair',0)%5];
    }
    /* New cuts use their own salt and only replace a bounded minority of
       ordinary adult results. Existing wardrobe identities therefore mostly
       keep their old silhouette, while the contextual rules below remain the
       final authority. */
    if (spec.adult && style !== 'tonsure' && style !== 'receding' &&
        style !== 'bald' &&
        saltedByte(identity,'wardrobe-hair-new',0) > 207) {
      style = NEW_HAIR_STYLES[
        saltedByte(identity,'wardrobe-hair-new',1)%NEW_HAIR_STYLES.length];
    }
    if (!spec.female && spec.age > 42 &&
        saltedUnit(identity,'wardrobe-recede',0) > .62) style = 'receding';
    if (!spec.female && spec.age > 52 &&
        saltedUnit(identity,'wardrobe-recede',0) > .87) style = 'bald';
    /* A culture's hair tendency (appearance.hair) claims the identities
       whose hair byte clears its threshold. */
    if (tendency && knownShape('hair', tendency.style) &&
        (tendency.sex === undefined || (tendency.sex === 'f') === spec.female) &&
        saltedByte(identity,'wardrobe-hair',1) > (Number(tendency.above) || 0)) {
      style = tendency.style;
    }
    if (spec.child) style = spec.female ? 'braids' : 'crop';
    return style;
  }
  function hasAppearanceValue(list, value) {
    return typeof value === 'string' && list.indexOf(value) >= 0;
  }
  function normalizedAppearance(spec, appearance) {
    var out = {};
    if (!appearance || typeof appearance !== 'object') return out;
    if (knownShape('hair', appearance.hairStyle)) {
      out.hairStyle = appearance.hairStyle;
    }
    if (spec.adult && !spec.female &&
        hasAppearanceValue(APPEARANCE_BEARD_KINDS,appearance.beardKind) &&
        (hasAppearanceValue(APPEARANCE_BEARD_CUTS,appearance.beardCut) ||
          !!registeredShape('beard', appearance.beardCut))) {
      out.beardKind = appearance.beardKind;
      out.beardCut = appearance.beardCut;
      /* These pairs paint identically. Canonicalizing them keeps cache keys,
         saved overrides, and the picker selection honest about the result. */
      if (out.beardKind === 'none') {
        out.beardCut = 'natural';
      } else if (out.beardKind === 'stubble' &&
          out.beardCut.indexOf('moustache') === 0) {
        out.beardKind = 'none';
        out.beardCut = 'natural';
      } else if ((out.beardCut === 'sideburn' || out.beardCut === 'sideburns' ||
          out.beardCut === 'chinstrap' ||
          out.beardCut.indexOf('moustache') === 0) &&
          (out.beardKind === 'full' || out.beardKind === 'long')) {
        out.beardKind = 'short';
      }
    }
    return out;
  }
  /* Headwear is the wardrobe's first matching rule. A faithCover rule wears
     what the character's faith expects of that sex (attire.covers) and is
     skipped when the faith expects nothing. */
  function generatedHeadwear(spec, dress) {
    var rules = dress.wardrobe.headwear;
    if (!Array.isArray(rules)) return 'none';
    for (var i = 0; i < rules.length; i++) {
      var rule = rules[i];
      if (!dressRuleHolds(rule, spec, dress)) continue;
      if (rule.faithCover) {
        var covers = dress.attire.covers;
        var cover = plainObjectV2(covers) ? covers[spec.female ? 'f' : 'm'] : null;
        if (typeof cover === 'string' &&
            (Object.prototype.hasOwnProperty.call(HEADWEAR_VARIANTS, cover) ||
              !!registeredShape('headwear', cover))) return cover;
        continue;
      }
      if (typeof rule.headwear === 'string') return rule.headwear;
    }
    return 'none';
  }
  function portraitDescriptor(state, c, year, opts) {
    opts = opts || {};
    year = year === undefined ? (state && state.date ? state.date.year : 0) : year;
    var frame = opts.frame === 'figure' || opts.figure ? 'figure' : 'bust';
    var age = Math.max(0,year - (isFinite(c.born) ? c.born : year));
    var child = age < 13, female = c.sex === 'f';
    var isPlayer = !!(state && state.player && c.id === state.player.charId);
    var tier = opts.tier !== undefined ? opts.tier : (isPlayer
      ? state.player.tier : (FB.stationOf ? FB.stationOf(c) : c.station || 0));
    tier = clampV2(Math.round(Number(tier) || 0),0,7);
    var profession = opts.profession !== undefined && opts.profession !== null ? opts.profession
      : (c.career && c.career.profession) ||
        (isPlayer && state.player.profession) || c.role || 'none';
    if (child) profession = 'none';
    profession = profession || 'none';
    var culture = c.culture || (FB.eraDefaultCulture ? FB.eraDefaultCulture(state) : '');
    var profile = cultureProfile(state,culture);
    var religion = FB.religionOf ? FB.religionOf(c.religion, state) : null;
    var faith = religion && religion.group || '';
    var ladderContext = FB.station.context(isPlayer ? state.player : c, state);
    var wardrobeId = wardrobeIdOf(state, ladderContext.formId, c.era);
    var attire = faithAttire(religion);
    var dress = {
      wardrobe:plainObjectV2(FBDATA.wardrobes && FBDATA.wardrobes[wardrobeId])
        ? FBDATA.wardrobes[wardrobeId] : {},
      attire:attire,
      tends:profile.tends.concat(Array.isArray(attire.tends) ? attire.tends : [])
    };
    var ailments = visibleAilments(c);
    var legacyIll = opts.ill !== undefined ? !!opts.ill
      : !!(isPlayer && state.player.flags && state.player.flags.ill);
    var hp = c.health === undefined ? 8 : Number(c.health);
    var health = hp <= 2 ? 'dying'
      : (hp <= 4 || ailments.sickness || legacyIll ? 'sick' : 'hale');
    var expressionClass = hasTrait(c,'cruel') || hasTrait(c,'wrathful')
      ? 'guarded' : (hasTrait(c,'kind') || hasTrait(c,'generous') ? 'warm' : 'neutral');
    var authored = c.portraitProfile && FBDATA.portraitProfiles &&
      Object.prototype.hasOwnProperty.call(FBDATA.portraitProfiles,c.portraitProfile)
      ? FBDATA.portraitProfiles[c.portraitProfile] : null;
    var portraitName = c.portraitName === undefined ? (c.name || '') : c.portraitName;
    var identity = hashOf(authored ? authored.identity : (c.id || '') + '|' + portraitName);
    /* Period appearance context read by the period hooks at the end of this
       file. A hook may push visual key tokens into keys. */
    var period = {state:state, c:c, year:year, opts:opts, frame:frame, culture:culture,
      profile:profile, religion:religion, attire:attire, ladderContext:ladderContext,
      authored:authored, identity:identity, wardrobeId:wardrobeId, dress:dress,
      spec:null, keys:[]};
    periodWardrobe(period);
    wardrobeId = period.wardrobeId;
    var source = opts.loadout !== undefined ? opts.loadout
      : (state && FB.loadoutReadOnly ? FB.loadoutReadOnly(state,c.id) : {});
    var loadout = {}, slots = frame === 'figure' ? VISIBLE_SLOTS : BUST_SLOTS;
    var equipmentKeys = [], i, item;
    /* an infant's figure wears no gear */
    if (!opts.suppressEquipment && !(frame === 'figure' && FB.figureChildren.isInfantAge(age))) {
      for (i = 0; i < slots.length; i++) {
        item = normalizedItem(state,source,slots[i],period);
        if (item) { loadout[slots[i]] = item; equipmentKeys.push(item.key); }
      }
    }
    var pigment = clampV2(profile.tone +
      (saltedUnit(identity,'identity-skin',0)-.5)*.9,0,4);
    if (authored && typeof authored.pigment === 'number') pigment = clampV2(authored.pigment,0,4);
    var eyeRoll = saltedUnit(identity,'identity-eye',0);
    var eyeKey = pigment < 1.4
      ? (eyeRoll < .3 ? 'blue' : eyeRoll < .45 ? 'green'
        : eyeRoll < .57 ? 'gray' : eyeRoll < .7 ? 'hazel' : 'brown')
      : pigment < 2.4
        ? (eyeRoll < .12 ? 'green' : eyeRoll < .3 ? 'hazel'
          : eyeRoll < .75 ? 'brown' : 'dark')
        : (eyeRoll < .1 ? 'hazel' : eyeRoll < .55 ? 'brown' : 'dark');
    var neutralExpression = saltedUnit(identity,'identity-expression',0)*.36-.18;
    var spec = {
      formId:ladderContext.formId, era:ladderContext.era,
      identity:identity,age:age,child:child,adult:age>=16,
      infant:FB.figureChildren.isInfantAge(age),
      maturity:smoothV2(3,19,age),elder:smoothV2(48,78,age),
      female:female,sex:c.sex||'m',culture:culture,faith:faith,tier:tier,
      wardrobe:wardrobeId,
      profession:profession,health:health,expressionClass:expressionClass,
      expression:expressionClass === 'guarded' ? -.52
        : expressionClass === 'warm' ? .45 : neutralExpression,
      scarred:hasTrait(c,'scarred'),oneEyed:hasTrait(c,'one_eyed'),marks:ailments.marks,
      faceWidth:.86+saltedUnit(identity,'identity-face',0)*.28,
      jaw:.7+saltedUnit(identity,'identity-face',1)*.6,
      chin:.75+saltedUnit(identity,'identity-face',2)*.55,
      cheek:saltedUnit(identity,'identity-face',3),
      eyeSize:.8+saltedUnit(identity,'identity-eyes',0)*.45,
      eyeSpacing:.85+saltedUnit(identity,'identity-eyes',1)*.3,
      browWeight:.5+saltedUnit(identity,'identity-eyes',2),
      noseW:.7+saltedUnit(identity,'identity-nose',0)*.7,
      noseLen:.8+saltedUnit(identity,'identity-nose',1)*.45,
      mouthW:.8+saltedUnit(identity,'identity-mouth',0)*.4,
      lipFull:.6+saltedUnit(identity,'identity-mouth',1)*.8,
      earSize:.85+saltedUnit(identity,'identity-ear',0)*.35,
      yaw:(saltedUnit(identity,'identity-pose',0)*2-1)*.1,
      asymmetry:saltedUnit(identity,'identity-asymmetry',0)*.04,
      build:clampV2(saltedUnit(identity,'identity-build',0)*1.12-.06,0,1),
      stature:clampV2(saltedUnit(identity,'identity-build',1)*1.12-.06,0,1),
      lightSide:saltedByte(identity,'identity-light',0)<128?-1:1,
      woundSide:saltedByte(identity,'decal-side',0)<128?-1:1,
      pigment:pigment,eye:EYE_RGB[eyeKey],eyeKey:eyeKey,
      eyeShape:saltedByte(identity,'identity-eye-shape',0)%4,
      browKind:saltedByte(identity,'identity-brow-kind',0)%3,
      noseKind:saltedByte(identity,'identity-nose-kind',0)%4,
      freckles:0,
      hwFit:.38+saltedUnit(identity,'wardrobe-hw-fit',0)*.24,
      hwVolume:.25+saltedUnit(identity,'wardrobe-hw-vol',0)*.5,
      hwDrape:.25+saltedUnit(identity,'wardrobe-hw-drape',0)*.5,
      hwTrim:0,
      bgHue:hashOf(c.dyn||portraitName||'fallow')%360,
      cultureHue:hashOf(culture)%360,skin:skinColors({tone:pigment},health)
    };
    spec.cloth = clothColors(spec,dress,saltedUnit(identity,'wardrobe-cloth',0)*2-1);
    dressFigureLayers(spec,dress,period);
    if (authored) {
      ['faceWidth','jaw','chin','cheek','eyeSize','eyeSpacing','browWeight',
        'noseW','noseLen','mouthW','lipFull','yaw','bgHue'].forEach(function (key) {
        if (typeof authored[key] === 'number' && isFinite(authored[key])) spec[key] = authored[key];
      });
      if (EYE_RGB[authored.eyeColor]) {
        spec.eyeKey = authored.eyeColor;
        spec.eye = EYE_RGB[authored.eyeColor];
      }
    }
    spec.hair = generatedHair(spec,profile,identity,authored && authored.hairColor);
    spec.background={top:'hsl('+spec.bgHue+',24%,29%)',
      bottom:'hsl('+((spec.bgHue+22)%360)+',27%,12%)'};
    spec.cloth.culture='hsl('+spec.cultureHue+',28%,54%)';
    spec.hairStyle = generatedHairStyle(spec,identity,profile,dress);
    spec.beardAmount = !female && spec.adult
      ? clampV2(saltedUnit(identity,'identity-beard',0)*1.25-.12,0,1) : 0;
    /* Faith beard customs (attire.beard): a floor on the beard and the
       cuts it allows, rerolled deterministically when one is not. */
    var beardCustom = plainObjectV2(attire.beard) ? attire.beard : null;
    if (beardCustom && isFinite(beardCustom.min) && !female && spec.adult) {
      spec.beardAmount = Math.max(Number(beardCustom.min),spec.beardAmount);
    }
    spec.beardKind = spec.beardAmount < .06 ? 'none'
      : spec.beardAmount < .2 ? 'stubble' : spec.beardAmount < .45 ? 'short'
        : spec.beardAmount < .75 ? 'full' : 'long';
    /* chinstrap is out of the generated roster: at portrait zoom every
       rendering of it read as a strap, not a beard */
    spec.beardCut = ['full','square','spade','forked','goatee','square','chops','stache'][
      saltedByte(identity,'identity-beard-cut',0)%8];
    var allowedCuts = beardCustom && Array.isArray(beardCustom.cuts) &&
      beardCustom.cuts.length ? beardCustom.cuts : null;
    if (allowedCuts && !female && spec.adult &&
        allowedCuts.indexOf(spec.beardCut) < 0) {
      spec.beardCut = allowedCuts[
        saltedByte(identity,'identity-beard-cut',1)%allowedCuts.length];
    }
    period.spec = spec;
    periodLook(period);
    var appearanceSource =Object.prototype.hasOwnProperty.call(opts,'appearance')
      ? opts.appearance : c.appearance;
    if (authored && authored.appearance) {
      var baselineAppearance = normalizedAppearance(spec,authored.appearance);
      if (baselineAppearance.hairStyle) spec.hairStyle = baselineAppearance.hairStyle;
      if (baselineAppearance.beardKind) {
        spec.beardKind = baselineAppearance.beardKind;
        spec.beardCut = beardRenderOf(baselineAppearance.beardCut);
      }
    }
    var appearance = normalizedAppearance(spec,appearanceSource);
    if (appearance.hairStyle) spec.hairStyle = appearance.hairStyle;
    if (appearance.beardKind) {
      spec.beardKind = appearance.beardKind;
      spec.beardCut = beardRenderOf(appearance.beardCut);
    }
    spec.freckles = spec.pigment < 1.2
      ? Math.max(0,saltedUnit(identity,'incidental-freckle',0)*1.4-.7)*
        (spec.child ? 1.6 : 1) : 0;
    spec.hwTrim = clampV2(.2+saltedUnit(identity,'wardrobe-hw-trim',0)*.6+
      (FB.station.rulesRealm(spec, null) ? .2 : 0),0,1);
    spec.headwear = generatedHeadwear(spec,dress);
    spec.neckChain = Array.isArray(dress.wardrobe.chain) &&
      dress.wardrobe.chain.some(function (rule) { return dressRuleHolds(rule,spec,dress); });
    spec.pendant = typeof attire.pendant === 'string' ? attire.pendant : '';
    if (authored && authored.bareheadedSerf && FB.station.isSerf(spec, null) &&
        (FB.professionHasRole(profession, 'labor') || profession === 'none')) {
      spec.headwear = 'none';
    }
    if (opts.suppressHeadwear) spec.headwear = 'none';
    var hwVariants = HEADWEAR_VARIANTS[spec.headwear] || registeredVariants(spec.headwear);
    spec.headwearVariant = hwVariants
      ? hwVariants[saltedByte(identity,'wardrobe-hw-variant',0)%hwVariants.length] : '';
    spec.coversHair = !!HEADWEAR_COVERS[spec.headwear] || registeredCovers(spec.headwear);
    spec.earring = female && spec.adult && saltedByte(identity,'incidental-jewel',0)>96;
    /* ===== Figures and garments: pose selection =====
       The pose the standing figure takes (js/portrait_poses.js); empty is
       the default pose. A selected pose joins the visual key. */
    period.loadout = loadout;
    var figurePose = frame === 'figure' ? figurePoseOf(period) : '';
    if (figurePose) {
      spec.pose = figurePose; period.keys.push('pose=' + figurePose);
      var poseTool = figurePoseToolOf(period, figurePose);
      if (poseTool) { spec.poseTool = poseTool; period.keys.push('poseTool=' + keyToken(poseTool)); }
    }
    /* ===== end pose selection ===== */
    var markKey = ailments.marks.map(function (mark) {
      return keyToken(mark.id)+':'+keyToken(mark.mark)+':'+mark.severity;
    }).join(',');
    var parts = ['portrait-v2',frame,keyToken(c.id),keyToken(portraitName),
      keyToken(c.dyn||''),keyToken(c.sex||''),age,keyToken(culture),
      keyToken(profile.source),keyToken(faith),keyToken(religion && religion.id || ''),
      tier,keyToken(profession),keyToken(wardrobeId),keyToken(ladderContext.formId),
      keyToken(ladderContext.era),health,expressionClass,spec.scarred?1:0,
      spec.oneEyed?1:0,ailments.sickness||legacyIll?1:0,markKey,
      keyToken(spec.hairStyle),keyToken(spec.beardKind),keyToken(spec.beardCut),
      spec.pigment,spec.hair.base.join(','),keyToken(spec.cloth.kind),
      keyToken(spec.pendant),spec.cloth.raw.join(','),spec.cloth.trimRaw.join(','),spec.cloth.furRaw.join(','),
      keyToken(spec.headwear),keyToken(spec.headwearVariant || ''),spec.neckChain?1:0,
      equipmentKeys.join(','),opts.transparent?'transparent':'opaque',
      opts.suppressEquipment?'no-equipment':'equipment',
      opts.suppressHeadwear?'no-headwear':'headwear'];
    if (authored) parts.push(keyToken(c.portraitProfile),JSON.stringify(authored));
    if (period.keys.length) parts.push('period:' + period.keys.map(keyToken).join(','));
    return {key:parts.join('|'),frame:frame,spec:spec,loadout:loadout,
      transparent:!!opts.transparent,suppressEquipment:!!opts.suppressEquipment};
  }

  /* Checks wardrobes, the costumes eras and government forms name, culture
     appearance profiles and faith attire against the shapes this painter
     knows. Returns readable faults; an empty list means valid. */
  FB.validateWardrobeData = function () {
    var errors = [], own = Object.prototype.hasOwnProperty;
    var wardrobes = FBDATA.wardrobes, beardRenders = {};
    for (var cutId in APPEARANCE_BEARD_RENDER) {
      if (own.call(APPEARANCE_BEARD_RENDER, cutId)) beardRenders[APPEARANCE_BEARD_RENDER[cutId]] = 1;
    }
    function knownHeadwear(kind) {
      return knownShape('headwear', kind);
    }
    function knownGarment(kind) {
      return knownShape('garment', kind) || figureLayerKind(kind, 'body');
    }
    function stationName(name) {
      return typeof name === 'string' && !!FB.station && own.call(FB.station, name) &&
        typeof FB.station[name] === 'function';
    }
    function ruleValid(rule) {
      if (!plainObjectV2(rule)) return false;
      if (rule.station !== undefined && !stationName(rule.station)) return false;
      if (rule.notStation !== undefined && !stationName(rule.notStation)) return false;
      if (rule.minAge !== undefined && !isFinite(rule.minAge)) return false;
      if (rule.government !== undefined &&
          !own.call(FBDATA.governmentForms || {}, rule.government)) return false;
      if (rule.roles !== undefined && !Array.isArray(rule.roles)) return false;
      if (rule.notRoles !== undefined && !Array.isArray(rule.notRoles)) return false;
      if (rule.roll !== undefined && (!plainObjectV2(rule.roll) ||
          typeof rule.roll.salt !== 'string' ||
          (rule.roll.above === undefined && rule.roll.below === undefined))) return false;
      if (rule.any !== undefined && (!Array.isArray(rule.any) ||
          !rule.any.every(ruleValid))) return false;
      return true;
    }
    function invalidRule(id) {
      errors.push(FB.T('Wardrobe {id} has an invalid rule.', { id:id }));
    }
    function checkRules(id, list, kind) {
      if (list === undefined) return;
      if (!Array.isArray(list)) { invalidRule(id); return; }
      list.forEach(function (rule) {
        if (!ruleValid(rule)) invalidRule(id);
        else if (kind === 'garment' && !knownGarment(rule.garment)) {
          errors.push(FB.T('Wardrobe {id} names unknown garment {garment}.',
            { id:id, garment:String(rule.garment) }));
        } else if (FIGURE_WARDROBE_LAYERS.indexOf(kind) >= 0 && !figureLayerKind(rule.kind, kind)) {
          errors.push(FB.T('Wardrobe {id} names unknown {layer} kind {kind}.',
            { id:id, layer:kind, kind:String(rule.kind) }));
        } else if (FIGURE_WARDROBE_LAYERS.indexOf(kind) >= 0 && rule.color !== undefined &&
            !validColorV2(rule.color)) {
          invalidRule(id);
        } else if (kind === 'headwear' && !rule.faithCover && !knownHeadwear(rule.headwear)) {
          errors.push(FB.T('Wardrobe {id} names unknown headwear {headwear}.',
            { id:id, headwear:String(rule.headwear) }));
        } else if ((kind === 'garment' || kind === 'color') && !validColorV2(rule.color)) {
          invalidRule(id);
        }
      });
    }
    if (!plainObjectV2(wardrobes) || !Object.keys(wardrobes).length) {
      return [FB.T('Wardrobes are missing.')];
    }
    Object.keys(wardrobes).forEach(function (id) {
      var wardrobe = wardrobes[id];
      if (!plainObjectV2(wardrobe)) { invalidRule(id); return; }
      checkRules(id, wardrobe.garments, 'garment');
      checkRules(id, wardrobe.trim, 'color');
      checkRules(id, wardrobe.fur, 'color');
      checkRules(id, wardrobe.headwear, 'headwear');
      checkRules(id, wardrobe.chain, 'chain');
      FIGURE_WARDROBE_LAYERS.forEach(function (layer) { checkRules(id, wardrobe[layer], layer); });
    });
    function unknownCostume(owner) {
      var costume = owner && owner.costume;
      return costume !== undefined && costume !== null &&
        !(typeof costume === 'string' && own.call(wardrobes, costume));
    }
    Object.keys(FBDATA.eras || {}).forEach(function (id) {
      if (unknownCostume(FBDATA.eras[id])) {
        errors.push(FB.T('Era {id} has unknown costume {costume}.',
          { id:id, costume:String(FBDATA.eras[id].costume) }));
      }
    });
    Object.keys(FBDATA.governmentForms || {}).forEach(function (id) {
      if (unknownCostume(FBDATA.governmentForms[id])) {
        errors.push(FB.T('Government form {id} has unknown costume {costume}.',
          { id:id, costume:String(FBDATA.governmentForms[id].costume) }));
      }
    });
    function checkAppearance(id, look) {
      if (look === undefined) return;
      var valid = plainObjectV2(look) &&
        ['tone','fair','red'].every(function (key) {
          return look[key] === undefined || isFinite(look[key]);
        }) &&
        (look.hair === undefined || (plainObjectV2(look.hair) &&
          knownShape('hair', look.hair.style))) &&
        (look.tends === undefined ||
          (Array.isArray(look.tends) && look.tends.every(knownHeadwear)));
      if (!valid) errors.push(FB.T('Culture {id} has an invalid appearance profile.', { id:id }));
    }
    Object.keys(FBDATA.cultures || {}).forEach(function (id) {
      var culture = FBDATA.cultures[id];
      checkAppearance(id, culture && culture.appearance);
      var variants = culture && culture.appearanceEras;
      if (variants === undefined) return;
      if (!plainObjectV2(variants)) {
        errors.push(FB.T('Culture {id} has invalid period appearance profiles.', { id:id }));
        return;
      }
      Object.keys(variants).forEach(function (era) {
        if (!own.call(FBDATA.eras, era)) {
          errors.push(FB.T('Culture {id} names unknown appearance era {era}.', { id:id, era:era }));
        }
        checkAppearance(id, variants[era]);
      });
    });
    Object.keys(FBDATA.religions || {}).forEach(function (id) {
      var def = FBDATA.religions[id];
      var attire = def && plainObjectV2(def.properties) ? def.properties.attire : undefined;
      if (attire === undefined) return;
      var valid = plainObjectV2(attire);
      var covers = valid ? attire.covers : null, swaps = valid ? attire.garments : null;
      var beard = valid ? attire.beard : null;
      valid = valid &&
        (covers === undefined || (plainObjectV2(covers) &&
          Object.keys(covers).every(function (sex) { return knownHeadwear(covers[sex]); }))) &&
        (swaps === undefined || (plainObjectV2(swaps) &&
          Object.keys(swaps).every(function (from) { return knownGarment(swaps[from]); }))) &&
        (beard === undefined || (plainObjectV2(beard) &&
          (beard.min === undefined || isFinite(beard.min)) &&
          (beard.cuts === undefined || (Array.isArray(beard.cuts) &&
            beard.cuts.every(function (cut) {
              return own.call(beardRenders, cut) || !!registeredShape('beard', cut);
            }))))) &&
        (attire.tends === undefined ||
          (Array.isArray(attire.tends) && attire.tends.every(knownHeadwear)));
      if (!valid) errors.push(FB.T('Faith {id} has invalid attire.', { id:id }));
    });
    return errors;
  };

  FB.characterLook = function (c, year, state, opts) {
    return portraitDescriptor(state,c,year,opts || {}).spec;
  };
  FB.characterVisualKey = function (state, c, opts) {
    if (!c) return '';
    opts = opts || {};
    var year = opts.year !== undefined ? opts.year
      : (state && state.date ? state.date.year : 0);
    return portraitDescriptor(state,c,year,opts).key;
  };

  /* Direct analytic landmark scaffold. It projects named points and local
     tangents only; no vertex, face, cull, contour, or painter-order data is
     constructed or retained. */
  function projectPoint(point, pose) {
    var cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw);
    var cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
    var ct = Math.cos(pose.tilt), st = Math.sin(pose.tilt);
    var x1 = point[0]*cy + point[2]*sy;
    var z1 = -point[0]*sy + point[2]*cy;
    var y2 = point[1]*cp - z1*sp;
    var z2 = point[1]*sp + z1*cp;
    var x3 = x1*ct - y2*st;
    var y3 = x1*st + y2*ct;
    var k = pose.scale*pose.persp/(pose.persp-z2);
    return [pose.cx+x3*k,pose.cy+y3*k,z2];
  }
  function projectedLandmark(point, pose) {
    var p = projectPoint(point,pose);
    var q = projectPoint([point[0]+1,point[1],point[2]],pose);
    var r = projectPoint([point[0],point[1],point[2]+1],pose);
    var dx = q[0]-p[0], dy = q[1]-p[1];
    var length = Math.sqrt(dx*dx+dy*dy)||1;
    var nx=r[0]-p[0],ny=r[1]-p[1],nz=r[2]-p[2];
    var normalLength=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
    return {x:p[0],y:p[1],depth:p[2],tangent:[dx/length,dy/length],
      normal:[nx/normalLength,ny/normalLength,nz/normalLength],
      angle:Math.atan2(dy,dx),visibility:clampV2(.5+nz/normalLength*.5,0,1),
      foreshortening:clampV2(length/pose.scale,0,1.2)};
  }
  function headParameters(spec) {
    var mt = spec.maturity;
    var p = {
      W:29*spec.faceWidth*(.9+.1*mt),D:33*(.92+.08*mt),
      HT:38*(.88+.12*mt),FL:40*(.82+.25*spec.chin)*(.86+.14*mt),
      gonR:.68+.13*spec.jaw,chinW:9.5+5*spec.jaw,
      browZ:.70+.04*spec.browWeight,noseLen:9.5*spec.noseLen,
      noseW:5.5*spec.noseW,earS:spec.earSize,
      neckR:(spec.female?14.5:17.5)*(.8+.2*mt),
      shW:(spec.female?50:58)*(.62+.38*mt)
    };
    p.cheekW = p.W*(.9+.1*spec.cheek);
    return p;
  }
  /* The standing body's 3D anchors in model units. Only the sole places
     the figure (buildScaffold stands it on the ground line), so it keeps
     its height; the other anchors follow the body frame: shoulder joints
     down a sloped shoulder, narrower and lower on a woman, her waist
     higher, and the ankle where the frame's is. */
  function bodyParameters(spec, p) {
    var k=.70+.30*spec.maturity, hh=p.HT+p.FL, crown=-p.HT*1.07;
    var fem=!!spec.female;
    function at(heads){return crown+(1+(heads-1)*k)*hh;}
    return {headHeight:hh,shoulderY:at(fem?1.4:1.36),chestY:at(2),
      waistY:at(fem?2.72:2.82),hipY:at(3.75),kneeY:at(5.5),ankleY:at(7.24),
      soleY:at(7.5),
      shoulder:p.shW*(fem?.9:1),armR:p.shW*(fem ? .16 : .19),
      stance:p.shW*(fem?.3:.32),depth:p.D*(fem ? .52 : .58)};
  }
  function faceFrame(anchors, p, spec) {
    var eyeY=(anchors.eyeL[1]+anchors.eyeR[1])*.5;
    var cx=(anchors.eyeL[0]+anchors.eyeR[0])*.5;
    var rawH=Math.max(12,anchors.chin[1]-anchors.crown[1]);
    var minHalf=rawH*.27;
    var left=Math.min(anchors.earL[0]+1,cx-minHalf);
    var right=Math.max(anchors.earR[0]-1,cx+minHalf);
    var widthT=clampV2((spec.faceWidth-.86)/.28,0,1);
    var gain=.92+widthT*.16;
    left=cx-(cx-left)*gain; right=cx+(right-cx)*gain;
    /* The head unit. The reference clamps at 1.2 because its bust camera
       lands rawH near 90; the game bust fills the card, rawH near 250,
       so the honest ratio must flow through or every u-stated feature
       paints at a fraction of its size. */
    var faceW=right-left,u=clampV2(rawH/90,.4,3.2);
    var upper=clampV2(eyeY-(anchors.crown[1]-3*u),
      faceW*(spec.child ? .56 : .58),faceW*(spec.child ? .68 : .72));
    var top=eyeY-upper,chinT=clampV2((spec.chin-.75)/.55,0,1);
    var rawChin=anchors.chin[1]+2*u+(chinT-.5)*6*u;
    if(spec.child)rawChin=eyeY+(rawChin-eyeY)*(.82+spec.maturity*.18);
    /* the adult cap was .84 of the face width, which drew long horse
       faces with pointed chins once the jaw was narrow */
    var lowerMin=faceW*(spec.child ? .56 : .62);
    var lowerMax=faceW*(spec.child ? .72 : .78);
    var chinY=clampV2(rawChin,eyeY+lowerMin,eyeY+lowerMax);
    var jawT=clampV2((spec.jaw-.7)/.6+spec.elder*.12-(spec.female ? .06 : 0),0,1);
    var jawY=clampV2(eyeY+(chinY-eyeY)*(.62+chinT*.08),
      eyeY+(chinY-eyeY)*.58,chinY-7*u);
    /* a jaw narrower than .62 of the cheeks tapered every lean face into a
       long V; the floor keeps the lower face broad enough to read as a jaw */
    var jawRatio=.62+jawT*.26;
    var chinX=clampV2(anchors.chin[0],cx-faceW*.07,cx+faceW*.07);
    var chinSpan=clampV2(faceW*(.17+jawT*.075),8.5*u,15.5*u);
    var chinBottom=clampV2(chinY+(2+chinT*3)*u,
      eyeY+lowerMin+2*u,eyeY+lowerMax+4*u);
    var neckGrow=.62+.38*spec.maturity,neckBuild=.8+spec.build*.4;
    var neckBaseW=faceW*(spec.female ? .235 : .265)*neckGrow*neckBuild*
      (1-spec.elder*.08);
    var neckTopW=clampV2(Math.min(neckBaseW*.86,faceW*.5*jawRatio*.84),
      neckBaseW*.66,neckBaseW);
    var neckVisible=clampV2((chinBottom-top)*(.115+.062*spec.maturity)*
      (spec.female?1.06:1)*(1.06-spec.build*.12),5.5*u,26);
    var collarY=chinBottom+neckVisible;
    return {A:anchors,P:p,u:u,cx:cx,
      crownX:clampV2(anchors.crown[0],cx-faceW*.04,cx+faceW*.04),top:top,
      left:left,right:right,halfL:cx-left,halfR:right-cx,eyeY:eyeY,
      upperFace:upper,lowerFace:chinY-eyeY,
      hairY:clampV2(anchors.hairline[1],top+upper*.47,eyeY-9*u),
      mouthX:anchors.mouth[0],mouthY:anchors.mouth[1],chinX:chinX,
      chinY:chinY,chinBottom:chinBottom,chinSpan:chinSpan,jawT:jawT,
      chinT:chinT,cheekT:spec.cheek,jawY:jawY,
      jawL:chinX-(cx-left)*jawRatio,jawR:chinX+(right-cx)*jawRatio,
      cheekL:left-spec.cheek*2.5*u,cheekR:right+spec.cheek*2.5*u,
      throatX:clampV2(anchors.throat[0],chinX-faceW*.055,chinX+faceW*.055),
      throatY:collarY+14*u,
      neckTop:chinBottom-4*u,neckBottom:collarY+5*u,
      neckTopW:neckTopW,neckBaseW:neckBaseW,collarY:collarY,
      torsoY:collarY+14,shoulderHalf:(spec.child?31:36)+p.shW*.5};
  }
  /* Where childhood ends for the standing figure, in whole years of age:
     the figure grows from growthFloor to adultAge, and a character
     younger than infantAge is an infant (a bundle, not a standing
     figure). The equipment sheet reads the same bound. */
  var CHILD_FIGURE = {growthFloor:2, adultAge:16};
  FB.figureChildren = {
    infantAge:2,
    adultAge:CHILD_FIGURE.adultAge,
    isInfantAge:function (age) { return age < FB.figureChildren.infantAge; },
    ageOf:function (state, c) {
      var year = state && state.date ? state.date.year : 0;
      return Math.max(0,year - (c && isFinite(c.born) ? c.born : year));
    },
    infantOf:function (state, c) {
      return !!c && FB.figureChildren.isInfantAge(FB.figureChildren.ageOf(state,c));
    }
  };
  function fullBodyFrame(f, spec, ground) {
    var headH=f.chinBottom-f.top,fem=!!spec.female;
    function sexed(woman, man){return fem?woman:man;}
    /* Child factors, by maturity: height is the figure's height in heads,
       limb its leg length, girth its body and limb widths, round how much
       fuller the waist is, hand and foot their sizes. kid is how far a
       character is from grown (1 under the growth floor, 0 from the adult
       age), so a larger head ratio, shorter limbs, a rounder torso and
       smaller hands and feet fade out together and an adult's factors are
       all 1. An infant is a bundle, drawn short (js/portrait_anatomy.js). */
    var kid=1-smoothV2(CHILD_FIGURE.growthFloor,CHILD_FIGURE.adultAge,
      isFinite(spec.age)?spec.age:CHILD_FIGURE.adultAge);
    var youth=.70+.30*spec.maturity;
    var childHeight=youth*(1-.13*kid)*(spec.infant?.75:1);
    var childLimb=1-.14*kid,childGirth=1-.12*kid,childRound=1+.2*kid;
    var childHand=youth*(1-.08*kid),childFoot=1-.16*kid;
    /* 6.2 heads, the reference's own figure height: its knee between
       canon 7.5 (whose head is too small to carry a face) and the squat
       floor near 5.7. The port first sat at 5.7 and read stocky beside
       the reference - every width below is stated in head units, so
       height in heads IS the build. */
    var k=childHeight*(6.2-1)/6.5;
    var limit=(((ground-headH*.52)/headH)-1)/6.5;
    if(limit>0&&limit<k)k=limit;
    function at(heads){return f.top+(1+(heads-1)*k)*headH;}
    var bw=(.86+spec.build*.3)*childGirth,tw=(.92+spec.build*.17)*childGirth;
    var ankle=(.92+spec.build*.16)*childGirth;
    var leg=(.94+spec.stature*.12)*childLimb,kind=spec.cloth.kind;
    var length=garmentShape(kind).length,floor=length==='floor';
    var hipHeads=7.5-3.75*childLimb;
    var hipY=at(hipHeads),kneeY=at(hipHeads+(5.5-3.75)*leg);
    /* The neck. The garment meets the sides of the painted neck a little
       below the chin, so the shoulders rise into it instead of leaving it
       standing on a shelf, and its front opening dips toward the
       collarbone; neither falls below the painted neck. */
    var u=f.u,neckDepth=Math.max(1,f.neckBottom-f.neckTop);
    var neckY=Math.min(f.chinBottom+headH*sexed(.13,.115),f.neckBottom-3*u);
    var neckHalf=mixV2(f.neckTopW,f.neckBaseW,
      clampV2((neckY-f.neckTop)/neckDepth,0,1))*.94;
    var necklineY=Math.max(neckY,Math.min(f.chinBottom+headH*sexed(.2,.175),
      f.neckBottom-2*u));
    /* The shoulder joint sits down the trapezius slope from the neck; a
       woman's shoulders are narrower and slope more. */
    var jointX=headH*sexed(.555,.625)*(.97+spec.build*.06)*childGirth;
    var jointY=neckY+sexed(.40,.31)*Math.max(0,jointX-neckHalf);
    var stance=headH*sexed(.30,.33)*childGirth;
    var hipHalf=headH*sexed(.66,.56)*tw;
    /* the rest wrist hangs at the hip, so a knee-length hem ends below
       the fingertips, just above the knee */
    var hemY=floor?at(7.15):length==='short'?at(3.15+(hipHeads-3.75)):kneeY-headH*.24;
    return {cx:f.throatX,headH:headH,chinY:f.chinBottom,floorLength:floor,kind:kind,
      fem:spec.female,
      neckY:neckY,neckHalf:neckHalf,necklineY:necklineY,shoulderY:neckY+4,
      shoulderJointX:jointX,shoulderJointY:jointY,
      chestY:at(2),bustY:at(sexed(2.12,2)),waistY:at(sexed(2.72,2.82)),hipY:hipY,
      crotchY:hipY+headH*sexed(.1,.12)*k/.8,
      kneeY:kneeY,ankleY:at(7.24),soleY:at(7.5),
      shoulderHalf:headH*sexed(.63,.74)*(.97+spec.build*.06)*childGirth,
      chestHalf:headH*sexed(.54,.62)*tw,
      bustHalf:fem?headH*.60*tw:0,
      waistHalf:headH*sexed(.40*(.9+spec.build*.24),.52*(.88+spec.build*.26))*childGirth*childRound,
      hipHalf:hipHalf,
      armR:headH*sexed(.20,.225)*bw,
      wristR:headH*sexed(.12,.135)*(.92+spec.build*.16)*(.5+youth*.5),
      legTop:Math.max(headH*.1,hipHalf*.98-stance),
      legKnee:headH*sexed(.15,.16)*bw,
      legCalf:headH*sexed(.195,.215)*bw,
      legAnkle:headH*sexed(.097,.105)*ankle,
      kneeX:stance*.78,ankleX:stance*.86,
      handLen:headH*sexed(.60,.64)*childHand,
      handW:headH*sexed(.135,.15)*childHand,
      shoeW:headH*sexed(.15,.17)*childFoot,shoeH:headH*sexed(.24,.27)*childFoot,
      shoeLen:headH*sexed(.29,.34)*childFoot,
      stance:stance,
      hemY:hemY};
  }
  function shiftScaffold(scaffold, dy) {
    var key;
    for(key in scaffold.anchors)scaffold.anchors[key][1]+=dy;
    for(key in scaffold.landmarks)scaffold.landmarks[key].y+=dy;
    ['top','eyeY','hairY','mouthY','chinY','chinBottom','jawY','collarY',
      'neckTop','neckBottom','torsoY','throatY'].forEach(function(name){
      scaffold.face[name]+=dy;
    });
  }
  function buildScaffold(descriptor, scaleMul) {
    var spec=descriptor.spec,p=headParameters(spec);
    var figure=descriptor.frame==='figure';
    var bodyP=figure?bodyParameters(spec,p):null;
    var pose=figure
      /* centred, standing slightly high: the hand-slot insets flank the
         head in the card's top corners */
      /* base .90 at 6.2 heads against the .975 ground; the fit pass in
         analyticScaffold retunes per figure, capped where the
         body-height veto would start squashing widths */
      ? {yaw:0,pitch:.02,tilt:0,
        cx:128,cy:114,scale:.9*(scaleMul||1),persp:1400}
      /* frontal and level: any per-character turn or lean left a row of
         portraits facing different ways, and the turned ones read as
         wider, heavier faces; the key light alone gives the side its
         modelling. spec.yaw stays in the descriptor for authored data. */
      : {yaw:0,pitch:.03,tilt:0,
        cx:128,cy:156,scale:3.1*(scaleMul||1),persp:340};
    if(figure)pose.cy=480*.975-bodyP.soleY*pose.scale;
    var asym=spec.asymmetry*6,faceZ=p.D*.62,nTipY=p.FL*.4;
    var eyeSpan=p.cheekW*.52*spec.eyeSpacing;
    var raw={
      eyeL:[-eyeSpan,0,p.D*.56],eyeR:[eyeSpan,0,p.D*.56],
      eyeLout:[-eyeSpan-7,0,p.D*.48],eyeRout:[eyeSpan+7,0,p.D*.48],
      mouthL:[asym*.4-(6.5+3.5*spec.mouthW),p.FL*.64,p.D*.5],
      mouthR:[asym*.4+(6.5+3.5*spec.mouthW),p.FL*.64,p.D*.5],
      browL:[-eyeSpan*1.02,-8.5,p.D*p.browZ*.98],
      browR:[eyeSpan*1.02,-8.5,p.D*p.browZ*.98],
      noseTip:[asym*.5,nTipY,faceZ+p.noseLen],
      noseBase:[asym*.5,nTipY+4,faceZ+2.5],
      mouth:[asym*.4,p.FL*.64,p.D*.56],chin:[asym,p.FL,p.D*.54],
      earL:[-p.cheekW*1.02,4,-p.D*.22],earR:[p.cheekW*1.02,4,-p.D*.22],
      throat:[0,p.FL*1.28,-p.D*.15+p.neckR*.95],
      crown:[0,-p.HT,0],hairline:[0,-p.HT*.5,p.D*.68]
    };
    if(figure){
      raw.shoulderL=[-bodyP.shoulder,bodyP.shoulderY,0];
      raw.shoulderR=[bodyP.shoulder,bodyP.shoulderY,0];
      raw.chest=[0,bodyP.chestY,bodyP.depth];
      raw.waist=[0,bodyP.waistY,bodyP.depth*.86];
      raw.hip=[0,bodyP.hipY,bodyP.depth*.9];
      raw.handL=[-(bodyP.shoulder+bodyP.armR*.4),bodyP.hipY+bodyP.headHeight*.2,0];
      raw.handR=[bodyP.shoulder+bodyP.armR*.4,bodyP.hipY+bodyP.headHeight*.2,0];
      raw.kneeL=[-bodyP.stance,bodyP.kneeY,0];raw.kneeR=[bodyP.stance,bodyP.kneeY,0];
      raw.ankleL=[-bodyP.stance*.95,bodyP.ankleY,0];
      raw.ankleR=[bodyP.stance*.95,bodyP.ankleY,0];
      raw.footL=[-bodyP.stance,bodyP.soleY,bodyP.depth*.2];
      raw.footR=[bodyP.stance,bodyP.soleY,bodyP.depth*.2];
      raw.sole=[0,bodyP.soleY,0];
    }
    var anchors={},landmarks={},key;
    for(key in raw)anchors[key]=projectPoint(raw[key],pose);
    ['eyeL','eyeR','browL','browR','noseBase','noseTip','mouth','chin'].forEach(
      function(name){landmarks[name]=projectedLandmark(raw[name],pose);});
    var scaffold={params:p,colors:{skin:spec.skin,hair:spec.hair,
      cloth:spec.cloth,linen:'#e2dbc8',metal:'#8e999e'},
      anchors:anchors,landmarks:landmarks,body:null};
    scaffold.face=faceFrame(anchors,p,spec);
    if(figure){
      /* the sole plants low at .975: the bottom corners carry the
         hand-slot insets as overlays, so the figure claims the frame */
      scaffold.body=fullBodyFrame(scaffold.face,spec,480*.975);
      shiftScaffold(scaffold,480*.975-scaffold.body.soleY);
      scaffold.body=fullBodyFrame(scaffold.face,spec,480*.975);
    }
    return scaffold;
  }
  function analyticScaffold(descriptor) {
    var scaffold=buildScaffold(descriptor,1);
    if(descriptor.frame==='figure'){
      /* Fit the standing figure to the card the way the bust fits its
         frame: measure, refit once, and let the replant ground it. The
         cap keeps the head under the size where the body-height veto
         starts squashing widths. */
      var fb=scaffold.body;
      var figTop=scaffold.face.top-10*scaffold.face.u;
      /* the span target leaves a staged margin above the head - the
         reference sits its figure inside an arch at ~84% of the card;
         claiming the whole frame is what made the port read oversized
         beside it. ~92% keeps gear readable on the equipment sheet. */
      var fitF=(468-26)/Math.max(120,fb.soleY-figTop);
      /* children are never fit-zoomed: their widths are stated at
         adult ratios per head, so growing the head barrels the body -
         and standing small IS the child cue */
      fitF=Math.min(fitF,75/Math.max(40,fb.headH),
        descriptor.spec.child?1:1.15);
      fitF=Math.max(fitF,.86);
      if(fitF<.99||fitF>1.01)scaffold=buildScaffold(descriptor,fitF);
      return scaffold;
    }
    if(descriptor.frame!=='figure'){
      /* Composition-aware bust framing. The first pass measures the
         head; the refit scales it so headwear top to chin exactly fills
         the frame, and a shift pins the visual top just under the card
         edge. Headroom is reserved per headwear kind, so a bare head
         fills the card while a mitre keeps its height. Projection is
         linear around cy, so the refit lands exactly. */
      var spec=descriptor.spec;
      var head=descriptor.loadout.head;
      var kind=head
        ? (head.art.kind==='crown'?'crown'
          : (head.art.kind==='ridgeHelm'?'ridgeHelm'
            : (head.art.kind==='helm'||head.art.kind==='coif'||head.art.kind==='bascinet')?'helm':'none'))
        : spec.headwear;
      var riseU=HEADWEAR_RISE[kind]||registeredRise('headwear',kind)||6;
      if(!head&&!spec.coversHair){
        if(spec.hairStyle==='bun')riseU=Math.max(riseU,18);
        else if(spec.hairStyle==='curly')riseU=Math.max(riseU,12);
        else riseU=Math.max(riseU,registeredRise('hair',spec.hairStyle));
      }
      var f=scaffold.face;
      var visTop=f.top-riseU*f.u;
      /* a beard hangs below the chin the way a mitre rises above the
         crown: reserve for it, or a long beard clips into a slab */
      var beardDrop=spec.beardKind==='long'?.2
        :spec.beardKind==='full'?.11:0;
      var visBottom=f.chinBottom+beardDrop*(f.chinBottom-f.top);
      var fit=(256-12)/Math.max(60,visBottom-visTop);
      var maxHalf=Math.max(f.cx-f.left,f.right-f.cx)+7*f.u;
      /* a child's head stays smaller in frame: zoomed to the adult cap
         its round proportions read as a deformed balloon */
      fit=Math.min(fit,122/maxHalf,spec.child?1.02:1.18);
      scaffold=buildScaffold(descriptor,fit);
      f=scaffold.face;
      var u=f.u;
      shiftScaffold(scaffold,12-(f.top-riseU*u));
      if(f.collarY>272){
        f.collarY=Math.max(f.chinBottom+2*u,272);
        f.neckBottom=f.collarY+5*u;
        f.throatY=f.collarY+14*u;
        f.torsoY=f.collarY+14;
      }
    }
    return scaffold;
  }

  /* The reference head silhouette: cranium, cheek, a jaw corner that
     firms with jawT, and the chin lobe. */
  function headPath(ctx, f) {
    var u=f.u;
    ctx.beginPath();
    ctx.moveTo(f.crownX,f.top);
    ctx.bezierCurveTo(f.crownX+f.halfR*.72,f.top-1*u,
      f.right+1*u,f.eyeY-f.upperFace*.55,f.right,f.eyeY-5*u);
    ctx.bezierCurveTo(f.cheekR+1*u,f.eyeY+f.lowerFace*.25,
      f.jawR+(1.5-f.jawT*1.5)*u,f.jawY-3*u,f.jawR,f.jawY+2*u);
    ctx.bezierCurveTo(f.jawR-(1+f.jawT*2)*u,f.chinY-5*u,
      f.chinX+f.chinSpan,f.chinBottom,f.chinX,f.chinBottom);
    ctx.bezierCurveTo(f.chinX-f.chinSpan,f.chinBottom,
      f.jawL+(1+f.jawT*2)*u,f.chinY-5*u,f.jawL,f.jawY+2*u);
    ctx.bezierCurveTo(f.jawL-(1.5-f.jawT*1.5)*u,f.jawY-3*u,
      f.cheekL-1*u,f.eyeY+f.lowerFace*.25,f.left,f.eyeY-5*u);
    ctx.bezierCurveTo(f.left-1*u,f.eyeY-f.upperFace*.55,
      f.crownX-f.halfL*.72,f.top-1*u,f.crownX,f.top);
    ctx.closePath();
  }
  /* The hair cap in head units; the fringe construction is per style. */
  function capPath(ctx, f, style) {
    var u=f.u;
    var temple=f.eyeY-9*u;
    var fringe=hairEdgeY(f,style);
    var part=style==='sidePart'?f.cx+f.halfR*.28:f.cx;
    ctx.beginPath();
    ctx.moveTo(f.left-1*u,temple);
    ctx.bezierCurveTo(f.left-3*u,f.top+18*u,
      f.crownX-f.halfL*.55,f.top-5*u,f.crownX,f.top-5*u);
    ctx.bezierCurveTo(f.crownX+f.halfR*.55,f.top-5*u,
      f.right+3*u,f.top+18*u,f.right+1*u,temple);
    if(style==='bowl'){
      ctx.quadraticCurveTo(f.right-5*u,fringe+1*u,f.cx+8*u,fringe);
      ctx.quadraticCurveTo(f.cx,fringe+2*u,f.cx-8*u,fringe);
      ctx.quadraticCurveTo(f.left+5*u,fringe+1*u,f.left-1*u,temple);
    }else if(style==='sweptBack'||style==='tiedBack'){
      ctx.quadraticCurveTo(f.right-3*u,f.hairY-1*u,f.cx+10*u,f.hairY-7*u);
      ctx.quadraticCurveTo(f.cx-1*u,f.hairY-10*u,f.left+3*u,f.hairY-2*u);
      ctx.quadraticCurveTo(f.left+1*u,f.hairY-1*u,f.left-1*u,temple);
    }else if(style==='sidePart'){
      ctx.quadraticCurveTo(f.right-5*u,fringe+1*u,part+3*u,fringe-5*u);
      ctx.quadraticCurveTo(f.cx-4*u,fringe+8*u,f.left+1*u,temple);
    }else if(style==='braids'){
      ctx.quadraticCurveTo(f.right-7*u,f.hairY+2*u,f.cx+2*u,f.hairY-4*u);
      ctx.quadraticCurveTo(f.cx-2*u,f.hairY-4*u,f.left+7*u,f.hairY+2*u);
      ctx.quadraticCurveTo(f.left+2*u,f.hairY+1*u,f.left-1*u,temple);
    }else{
      ctx.quadraticCurveTo(f.right-8*u,fringe+4*u,f.cx+11*u,fringe-1*u);
      ctx.quadraticCurveTo(f.cx,fringe+7*u,f.cx-13*u,fringe-1*u);
      ctx.quadraticCurveTo(f.left+7*u,fringe+4*u,f.left-1*u,temple);
    }
    ctx.closePath();
  }
  function traceShoulders(ctx, f, bottom) {
    ctx.beginPath();
    ctx.moveTo(f.throatX-f.neckTopW,f.neckTop);
    ctx.lineTo(f.throatX-f.neckBaseW,f.collarY);
    ctx.bezierCurveTo(f.throatX-f.shoulderHalf,f.collarY+3,
      f.throatX-f.shoulderHalf-18,bottom-16,f.throatX-f.shoulderHalf-22,bottom);
    ctx.lineTo(f.throatX+f.shoulderHalf+22,bottom);
    ctx.bezierCurveTo(f.throatX+f.shoulderHalf+18,bottom-16,
      f.throatX+f.shoulderHalf,f.collarY+3,f.throatX+f.neckBaseW,f.collarY);
    ctx.lineTo(f.throatX+f.neckTopW,f.neckTop);
    ctx.closePath();
  }
  function fillStroke(ctx, fill, stroke, width) {
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function strokeWidth(width, quality) {
    return Math.max(width,quality&&quality.strokeFloor||0);
  }
  /* Deterministic per-identity detail stream (mulberry32). Texture
     strokes need many rolls; this never touches the gameplay RNG. */
  function streamV2(seed, salt) {
    var s=hashOf(String(seed)+'|'+salt)>>>0;
    return function () {
      s=(s+0x6D2B79F5)|0;
      var t=Math.imul(s^(s>>>15),1|s);
      t=(t+Math.imul(t^(t>>>7),61|t))^t;
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  /* A sheen lift measured against how dark the hair already is, so black
     hair still gets a usable light and blond barely moves. */
  function hairLit(spec, k) {
    var h=spec.hair.base;
    var lum=(h[0]*.3+h[1]*.59+h[2]*.11)/255;
    return shadeV2(h,clampV2(k*(1.15-lum)*1.05,0,.55));
  }
  function ink(ctx, width, color, alpha, q) {
    /* A small head cannot afford whisper-weight ink: strokes thicken
       and darken with bold so features stay readable as the apparent
       size drops. */
    if(alpha===undefined)alpha=.9;
    if(q&&q.bold>1){
      width*=1+(q.bold-1)*.7;
      alpha=Math.min(1,alpha*(1+(q.bold-1)*.3));
    }
    ctx.strokeStyle=cssV2(color,alpha);
    ctx.lineWidth=strokeWidth(width,q);
    ctx.lineCap='round';ctx.lineJoin='round';
  }
  /* A stroke that fades along its own length; aMid lets it carry its
     weight in the middle and die at both ends. */
  function fade(ctx, w, color, x0, y0, x1, y1, a0, a1, aMid, q) {
    ink(ctx,w,color,1,q);
    var boost=q&&q.bold>1?1+(q.bold-1)*.3:1;
    var g=ctx.createLinearGradient(x0,y0,x1,y1);
    g.addColorStop(0,cssV2(color,Math.min(1,a0*boost)));
    if(aMid!==undefined)g.addColorStop(.55,cssV2(color,Math.min(1,aMid*boost)));
    g.addColorStop(1,cssV2(color,Math.min(1,a1*boost)));
    ctx.strokeStyle=g;
  }
  function fillStrokeA(ctx, fill, stroke, width, alpha, q) {
    ctx.fillStyle=cssV2(fill);
    ctx.fill();
    ink(ctx,width||1.6,stroke||INK,alpha,q);
    ctx.stroke();
  }
  /* A gradient blob with no edge: the one mark that reads as form
     rather than as a shape pasted on the skin. */
  function softE(ctx, cx, cy, rx, ry, color, alpha, rot) {
    if(rx<=0||ry<=0||alpha<=0)return;
    ctx.save();ctx.translate(cx,cy);
    if(rot)ctx.rotate(rot);
    ctx.scale(rx,ry);
    var g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,cssV2(color,alpha));
    g.addColorStop(.62,cssV2(color,alpha*.55));
    g.addColorStop(1,cssV2(color,0));
    ctx.fillStyle=g;
    ctx.beginPath();ctx.arc(0,0,1,0,TAU);ctx.fill();
    ctx.restore();
  }
  function fEll(ctx, cx, cy, rx, ry, color, alpha, rot) {
    if(rx<=0||ry<=0)return;
    ctx.fillStyle=cssV2(color,alpha===undefined?1:alpha);
    ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,rot||0,0,TAU);ctx.fill();
  }
  function gemDot(ctx, x, y, r, color, q) {
    fEll(ctx,x,y,r,r,color);
    ink(ctx,Math.max(.7,r*.3),[60,44,18],.9,q);
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();
    fEll(ctx,x-r*.35,y-r*.38,Math.max(.5,r*.32),Math.max(.5,r*.32),
      [255,248,230],.95);
  }
  /* one axis of a quadratic bezier at t */
  function qPt(a, c, b, t) {
    var mt=1-t;
    return mt*mt*a+2*mt*t*c+t*t*b;
  }
  /* An edge drawn through sampled points, smoothed so a dozen samples do
     not read as a polygon. */
  function edgeThrough(ctx, ps, start) {
    var i,n=ps.length;
    if(start)ctx.moveTo(ps[0][0],ps[0][1]);
    else ctx.lineTo(ps[0][0],ps[0][1]);
    for(i=1;i<n-1;i++){
      ctx.quadraticCurveTo(ps[i][0],ps[i][1],
        (ps[i][0]+ps[i+1][0])*.5,(ps[i][1]+ps[i+1][1])*.5);
    }
    ctx.lineTo(ps[n-1][0],ps[n-1][1]);
  }
  /* A ribbon of varying thickness around a sampled centreline, for the
     feature masses that taper: brows, lips, lashes. */
  function ribbonPath(ctx, pts, half) {
    var top=[],bot=[],i;
    for(i=0;i<pts.length;i++){
      top.push([pts[i][0],pts[i][1]-half[i]]);
      bot.push([pts[i][0],pts[i][1]+half[i]]);
    }
    bot.reverse();
    ctx.beginPath();
    edgeThrough(ctx,top,true);
    edgeThrough(ctx,bot,false);
    ctx.closePath();
  }
  /* the same construction across x, for masses that hang: braids, locks,
     cloth tails */
  function fallPath(ctx, pts, half) {
    var l=[],r=[],i;
    for(i=0;i<pts.length;i++){
      l.push([pts[i][0]-half[i],pts[i][1]]);
      r.push([pts[i][0]+half[i],pts[i][1]]);
    }
    r.reverse();
    ctx.beginPath();
    edgeThrough(ctx,l,true);
    edgeThrough(ctx,r,false);
    ctx.closePath();
  }
  /* soft blobs stamped along a cubic with radius and alpha both ramped */
  function softRun(ctx, ps, r0, r1, a0, a1, color, steps) {
    var i,t,mt,x,y,r;
    for(i=0;i<=steps;i++){
      t=i/steps;mt=1-t;
      x=mt*mt*mt*ps[0][0]+3*mt*mt*t*ps[1][0]+3*mt*t*t*ps[2][0]+t*t*t*ps[3][0];
      y=mt*mt*mt*ps[0][1]+3*mt*mt*t*ps[1][1]+3*mt*t*t*ps[2][1]+t*t*t*ps[3][1];
      r=mixV2(r0,r1,t);
      softE(ctx,x,y,r,r*1.1,color,mixV2(a0,a1,t));
    }
  }
  /* The backdrop is only a gradient and a soft light behind the head.
     No arch, panel, or ruled lines: every drawn boundary inside the
     card read as a frame and took space from the face. */
  function paintCourtBackdrop(ctx, descriptor, width, height) {
    if(descriptor.transparent)return;
    var spec=descriptor.spec,figure=descriptor.frame==='figure';
    var gradient=ctx.createLinearGradient(0,0,0,height);
    /* the figure card stages darker (the reference's 22%/9% lightness
       against the bust's 29%/12%): most wardrobes are dark cloth, and
       on a midtone ground they read washed instead of rich */
    gradient.addColorStop(0,figure?'hsl('+spec.bgHue+',24%,22%)':spec.background.top);
    gradient.addColorStop(1,figure
      ?'hsl('+((spec.bgHue+22)%360)+',27%,9%)':spec.background.bottom);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
    /* the halo hangs behind the head: mid-card on a bust, near the top
       on a standing figure - on the torso it reads as fog, not light */
    var glow=ctx.createRadialGradient(width/2,height*(figure?.17:.42),20,
      width/2,height*(figure?.19:.46),width*.72);
    glow.addColorStop(0,'rgba(238,220,174,'+(figure?.14:.10)+')');
    glow.addColorStop(1,'rgba(238,220,174,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    /* a soft vignette closes the corners and pushes the sitter forward */
    var shade=ctx.createRadialGradient(width/2,height*.48,width*.42,
      width/2,height*.5,width*.95);
    shade.addColorStop(0,'rgba(10,8,6,0)');
    shade.addColorStop(1,'rgba(10,8,6,'+(figure?.3:.38)+')');
    ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);
  }
  /* A braid is a rope: a tapering mass with crossings laid inside it,
     bound off with a tie and an escaping tuft. Its centreline TRACKS the
     face silhouette - temple, cheek, jaw corner - then drops straight
     beside the neck, so it can neither stripe the cheek nor leave
     daylight where the face narrows. */
  function paintBraid(ctx, f, top, bottom, side, spec, u, q) {
    var len=Math.max(14*u,bottom-top);
    var wide=4.4*u;
    var pitch=wide*1.75;
    var steps=Math.max(3,Math.round(len/pitch));
    var N=steps*4+1,pts=[],half=[],i,t,yy,edge;
    for(i=0;i<N;i++){
      t=i/(N-1);
      yy=top+len*t;
      edge=faceEdgeAt(f,Math.min(yy,f.jawY+2*u),side);
      pts.push([edge+side*(1.6+Math.sin(t*2.6)*1.2)*u,yy]);
      half.push(wide*(.8+Math.sin(t*Math.PI)*.26)*(1-t*.38)*
        (1+Math.sin(t*steps*TAU-Math.PI*.5)*.2));
    }
    var x=pts[Math.floor(N/2)][0];
    fallPath(ctx,pts,half);
    ctx.fillStyle=cssV2(spec.hair.base);
    ctx.fill();
    ctx.save();
    ctx.clip();
    var g=ctx.createLinearGradient(x-spec.lightSide*wide*1.4,0,
      x+spec.lightSide*wide*1.4,0);
    g.addColorStop(0,cssV2(spec.hair.deep,.6));
    g.addColorStop(.6,cssV2(spec.hair.deep,0));
    g.addColorStop(1,cssV2(hairLit(spec,.22),.34));
    ctx.fillStyle=g;
    ctx.fillRect(x-wide*4,top-4*u,wide*8,len+14*u);
    for(i=0;i<steps;i++){
      t=(i+.5)/steps;
      var ci=clampV2(t*(N-1),0,N-1);
      var j=Math.floor(ci),fr=ci-j,j2=Math.min(j+1,N-1);
      var bx=mixV2(pts[j][0],pts[j2][0],fr);
      var by=mixV2(pts[j][1],pts[j2][1],fr);
      var h=wide*.9,alt=i&1?1:-1;
      fEll(ctx,bx,by,h*1.7,h*.95,
        alt>0?hairLit(spec,.2):rgbMixV2(spec.hair.base,spec.hair.deep,.55),
        .6,alt*side*.5);
      ink(ctx,.9*u,spec.hair.deep,.6,q);
      ctx.beginPath();
      ctx.moveTo(bx-h*2,by+h*.82-alt*h*.5);
      ctx.quadraticCurveTo(bx,by+h*1.02,bx+h*2,by+h*.82+alt*h*.5);
      ctx.stroke();
    }
    ctx.restore();
    fallPath(ctx,pts,half);
    ink(ctx,1.15*u,spec.hair.deep,.85,q);
    ctx.stroke();
    var tipX=pts[N-1][0],tipY=pts[N-1][1],th=half[N-1];
    for(i=-1;i<=1;i++){
      var drop=1-Math.abs(i)*.42;
      ink(ctx,(1.2-Math.abs(i)*.25)*u,spec.hair.base,.95,q);
      ctx.beginPath();
      ctx.moveTo(tipX+i*th*.38,tipY-th*.3);
      ctx.quadraticCurveTo(tipX+i*th*.8,tipY+th*.6*drop,
        tipX+i*th*1.15+side*th*.25,tipY+th*1.5*drop);
      ctx.stroke();
    }
    var tyY=tipY-th*.9;
    ink(ctx,3*u,spec.cloth.raw,1,q);
    ctx.beginPath();
    ctx.moveTo(tipX-th*1.25,tyY);ctx.lineTo(tipX+th*1.25,tyY);
    ctx.stroke();
    ink(ctx,.9*u,shadeV2(spec.cloth.raw,-.22),.8,q);
    ctx.beginPath();
    ctx.moveTo(tipX-th*1.15,tyY+1.3*u);ctx.lineTo(tipX+th*1.15,tyY+1.3*u);
    ctx.stroke();
  }
  function paintBackHair(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u,style=spec.hairStyle;
    if(paintShape('hair',style,ctx,{layer:'back',face:f,scaffold:scaffold,spec:spec,quality:q}))return;
    if(style==='bald'||style==='receding'||style==='tonsure')return;
    if(style==='shoulderWaves'){
      var waveH=f.chinBottom-f.top;
      var waveBottom=Math.min(f.chinBottom+waveH*.38,
        q.bottom ? q.bottom-3*u : f.chinBottom+waveH*.38);
      ctx.beginPath();
      ctx.moveTo(f.crownX,f.top-5*u);
      ctx.bezierCurveTo(f.left-waveH*.12,f.top+waveH*.08,
        f.left-waveH*.15,f.jawY,f.left-waveH*.18,waveBottom);
      ctx.quadraticCurveTo(f.left+waveH*.02,waveBottom-waveH*.1,
        f.cx,waveBottom+waveH*.03);
      ctx.quadraticCurveTo(f.right-waveH*.02,waveBottom-waveH*.1,
        f.right+waveH*.18,waveBottom);
      ctx.bezierCurveTo(f.right+waveH*.15,f.jawY,
        f.right+waveH*.12,f.top+waveH*.08,f.crownX,f.top-5*u);
      ctx.closePath();
      fillStrokeA(ctx,rgbMixV2(spec.hair.base,spec.hair.deep,.46),
        spec.hair.deep,1.7*u,.9,q);
      var waveSide;
      for(waveSide=-1;waveSide<=1;waveSide+=2){
        ink(ctx,1.1*u,waveSide===spec.lightSide?hairLit(spec,.3):spec.hair.deep,
          .48,q);
        var waveIndex;
        for(waveIndex=0;waveIndex<3;waveIndex++){
          var waveX=f.cx+waveSide*(f.halfR*.65+waveIndex*4*u);
          ctx.beginPath();
          ctx.moveTo(waveX,f.top+8*u);
          ctx.bezierCurveTo(waveX+waveSide*8*u,f.eyeY,
            waveX-waveSide*5*u,f.jawY,
            waveX+waveSide*8*u,waveBottom-4*u);
          ctx.stroke();
        }
      }
    }
    if(style==='tiedBack'){
      var tailH=f.chinBottom-f.top;
      var tailTop=f.neckTop-7*u;
      var tailBottom=Math.min(f.collarY+tailH*.48,
        q.bottom ? q.bottom-3*u : f.collarY+tailH*.48);
      ctx.beginPath();
      ctx.moveTo(f.throatX-7*u,tailTop);
      ctx.bezierCurveTo(f.throatX-13*u,tailTop+tailH*.18,
        f.throatX-10*u,tailBottom-tailH*.12,f.throatX-3*u,tailBottom);
      ctx.quadraticCurveTo(f.throatX,tailBottom+5*u,
        f.throatX+3*u,tailBottom);
      ctx.bezierCurveTo(f.throatX+11*u,tailBottom-tailH*.12,
        f.throatX+14*u,tailTop+tailH*.18,f.throatX+7*u,tailTop);
      ctx.closePath();
      fillStrokeA(ctx,rgbMixV2(spec.hair.base,spec.hair.deep,.4),
        spec.hair.deep,1.5*u,.9,q);
      ink(ctx,1*u,hairLit(spec,.28),.5,q);
      ctx.beginPath();
      ctx.moveTo(f.throatX+spec.lightSide*2*u,tailTop+5*u);
      ctx.bezierCurveTo(f.throatX+spec.lightSide*5*u,tailTop+tailH*.2,
        f.throatX-spec.lightSide*3*u,tailBottom-tailH*.1,
        f.throatX,tailBottom-3*u);
      ctx.stroke();
      ink(ctx,4*u,spec.cloth.raw,1,q);
      ctx.beginPath();ctx.moveTo(f.throatX-8*u,tailTop+2*u);
      ctx.lineTo(f.throatX+8*u,tailTop+2*u);ctx.stroke();
    }
    if(style==='longLoose'){
      /* the fall waves: out past the temple, in at the jaw, out again
         over the shoulder, ending in locks rather than a hem */
      var hH=f.chinBottom-f.top;
      var botY=f.chinBottom+hH*.56;
      var sideOf=function (s) {
        var hw=s<0?f.halfL:f.halfR;
        return [
          [f.cx+s*hH*.07,f.top-hH*.075],
          [f.cx+s*(hw+hH*.05),f.top+f.upperFace*.38],
          [f.cx+s*(hw+hH*.175),f.eyeY+hH*.04],
          [f.cx+s*(hw+hH*.105),f.jawY+hH*.04],
          [f.cx+s*(hw+hH*.235),f.chinBottom+hH*.2],
          [f.cx+s*(hw+hH*.175),botY]
        ];
      };
      var hem=[
        [f.cx+hH*.155,botY+hH*.075],
        [f.cx+hH*.06,botY-hH*.035],
        [f.cx,botY+hH*.07],
        [f.cx-hH*.06,botY-hH*.035],
        [f.cx-hH*.155,botY+hH*.075]
      ];
      var lefts=sideOf(-1);
      lefts.reverse();
      ctx.beginPath();
      edgeThrough(ctx,sideOf(1),true);
      edgeThrough(ctx,hem,false);
      edgeThrough(ctx,lefts,false);
      ctx.closePath();
      fillStrokeA(ctx,rgbMixV2(spec.hair.base,spec.hair.deep,.55),
        shadeV2(spec.hair.deep,-.08),1.8*u,.9,q);
      ctx.save();
      ctx.clip();
      /* locks: a dark crease with its own lit ridge beside it */
      var s,k;
      for(s=-1;s<=1;s+=2){
        var hw2=s<0?f.halfL:f.halfR;
        for(k=0;k<3;k++){
          var o=hH*(.035+k*.058);
          var x0=f.cx+s*(hH*.1+o*.4),y0=f.top+hH*.03;
          var x1=f.cx+s*(hw2*.86+o),y1=f.eyeY+hH*.16;
          var x2=f.cx+s*(hw2*.78+o*1.3),y2=botY-hH*.05;
          var d=hH*.022;
          fade(ctx,1.6*u,spec.hair.deep,x0,y0,x2,y2,0,.08,.6,q);
          ctx.beginPath();
          ctx.moveTo(x0,y0);
          ctx.bezierCurveTo(x1,y1,x1+s*hH*.025,y1+hH*.2,x2,y2);
          ctx.stroke();
          fade(ctx,1.6*u,hairLit(spec,.34),x0+s*d,y0,x2+s*d,y2,0,.06,.5,q);
          ctx.beginPath();
          ctx.moveTo(x0+s*d,y0);
          ctx.bezierCurveTo(x1+s*d,y1,x1+s*(d+hH*.025),y1+hH*.2,x2+s*d,y2);
          ctx.stroke();
        }
      }
      softE(ctx,f.cx+spec.lightSide*f.halfR*.55,f.top+hH*.04,
        f.halfR*.8,hH*.1,hairLit(spec,.28),.34);
      softE(ctx,f.cx-spec.lightSide*(f.halfR+hH*.1),f.eyeY+hH*.2,
        hH*.14,hH*.38,spec.hair.deep,.45);
      ctx.restore();
    }
    if(style==='braids'){
      /* The ropes hang from BEHIND the head: drawn in the back pass and
         overlapping the silhouette, the head itself crops them, so they
         can neither detach from the face nor lie on it. Their lower
         fall tucks behind the shoulders like gathered hair does. */
      var hHb=f.chinBottom-f.top;
      paintBraid(ctx,f,f.eyeY-12*u,Math.min(f.torsoY+hHb*.24,282),-1,spec,u,q);
      paintBraid(ctx,f,f.eyeY-12*u,Math.min(f.torsoY+hHb*.24,282),1,spec,u,q);
    }
    if(style==='bun'){
      fEll(ctx,f.crownX,f.top-7*u,12*u,10*u,spec.hair.deep);
      ink(ctx,1.5*u,shadeV2(spec.hair.deep,-.08),.8,q);
      ctx.beginPath();
      ctx.ellipse(f.crownX,f.top-7*u,12*u,10*u,0,0,TAU);
      ctx.stroke();
      ink(ctx,1*u,spec.hair.base,.8,q);
      ctx.beginPath();
      ctx.ellipse(f.crownX,f.top-7*u,9*u,7.2*u,.45,TAU*.04,TAU*.48);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(f.crownX,f.top-7*u,9.5*u,7*u,-.4,TAU*.52,TAU*.96);
      ctx.stroke();
      ink(ctx,.9*u,spec.hair.light,.6,q);
      ctx.beginPath();
      ctx.arc(f.crownX-spec.lightSide*3*u,f.top-9*u,3.2*u,Math.PI*.8,Math.PI*1.9);
      ctx.stroke();
    }
  }
  /* The bust's layers at the shoulders (docs/designs/characters.md,
     Figures and garments): the cloak's back; the body, which is the torso
     in the garment's cloth or a replacing body item's, shaded through
     kit.formShade, with the garment's shoulder band and the body kind's
     shoulders painter, then the variation, finish and motif decorations;
     the over kind; the cloak. The caller paints the neck last. A body item
     of an under, over or cloak kind whose painter is registered is worn
     at that layer in its own colors over the wardrobe garment; any other
     body item recolors the torso and hides the garment's shoulder band.
     Each layer's painter gets that layer's cloth: its item's art colors,
     its wardrobe color or the torso's. */
  function paintBustBody(ctx, f, spec, descriptor, q) {
    var bottom=294,u=f.u,lx=spec.lightSide;
    var base=spec.cloth.base,deep=spec.cloth.deep,raw=spec.cloth.raw;
    var loadout=descriptor.loadout,bodyItem=loadout.body||null,only=descriptor.previewLayer||'';
    var view=descriptor.previewView||null,cloakLayer=FIGURE_WARDROBE_LAYERS[2];
    var kinds=bustKinds(spec,descriptor,view),dressed=spec.layers||{};
    var worn=bodyItem?figureKindRecord(bodyItem.art.kind):null;
    var layered=!!worn&&FIGURE_WARDROBE_LAYERS.indexOf(worn.layer)>=0&&
      !!figureShape(worn.layer===cloakLayer?'cloak':'bodyKind',bodyItem.art.kind);
    var gear=bodyItem&&!layered?bodyItem:null;
    var shown=view&&view.kind?figureKindRecord(view.kind):null;
    var cloakItem=loadout.cloak&&figureLayerKind(loadout.cloak.art.kind,cloakLayer)&&
      !(shown&&shown.layer===cloakLayer)?loadout.cloak:null;
    if(cloakItem)kinds.cloak=cloakItem.art.kind;
    if(layered&&!kinds.body)kinds.body=spec.cloth.figureKind||spec.cloth.kind;
    if(gear){
      /* worn armor recolors the visible shoulder band; nothing is
         pasted over it */
      var bc=hexToRgbV2(pickArt(gear,['metals','cloths','leathers'],'#5b402b',2));
      if(bc){base=cssV2(bc);deep=cssV2(shadeV2(bc,-.22));raw=bc;}
    }
    function wornAt(layer) {
      if(layer===BUST_LAYERS[1])return gear;
      if(layer===cloakLayer&&cloakItem)return cloakItem;
      return layered&&worn.layer===layer&&kinds[layer]===bodyItem.art.kind?bodyItem:null;
    }
    function layerCloth(item, layer) {
      var rgb=item?hexToRgbV2(pickArt(item,['metals','cloths','leathers'],'#5b402b',2)):null;
      var thread=item?hexToRgbV2(pickArt(item,['threads','trims','gems'],'#c5a454',3)):null;
      if(!rgb)rgb=layer!==BUST_LAYERS[1]&&dressed[layer]?dressed[layer].raw:raw;
      return {base:rgb,dark:shadeV2(rgb,-.12),deep:shadeV2(rgb,-.22),light:shadeV2(rgb,.11),
        trim:thread||spec.cloth.trimRaw.slice(),fur:spec.cloth.furRaw.slice()};
    }
    function layerPart(name, layer) {
      var item=wornAt(layer);
      return {layer:name,view:descriptor.frame,kind:kinds[layer]||'',frame:bustFrame(f),face:f,
        pose:null,cloth:layerCloth(item,layer),item:figureItemPart(item),spec:spec,quality:q,
        kit:SHAPE_KIT};
    }
    /* one layer's registered painter and, where an item is worn at an
       over or cloak layer, the item's motif */
    function consultLayer(table, painter, name, layer) {
      var kind=kinds[layer],item=wornAt(layer);
      if(!kind||(only&&only!==name))return;
      if(!paintFigureShape(table,kind,painter,ctx,layerPart(name,layer)))return;
      if(layer!==BUST_LAYERS[1]&&item&&item.motif){
        paintFigureShape('motif',item.motif,'paint',ctx,layerPart(name,layer));
      }
    }
    var body=layerPart(BUST_LAYERS[1],BUST_LAYERS[1]);
    consultLayer('cloak','back',BUST_LAYERS[0],cloakLayer);
    traceShoulders(ctx,f,bottom);
    fillStroke(ctx,base,deep,2);
    /* Cloth takes the same key as the face: the far shoulder turns into
       shadow, the near one catches light along its top, the head and neck
       cast down onto the chest, and soft folds fall from the collar. A
       flat band read as a cut-out under a painted head. */
    if(raw&&!(q&&q.icon)){
      var dark=shadeV2(raw,-.45),lift=shadeV2(raw,.22);
      var span=f.shoulderHalf+22;
      ctx.save();
      traceShoulders(ctx,f,bottom);
      ctx.clip();
      var turn=ctx.createLinearGradient(f.throatX+lx*span*.2,0,f.throatX-lx*span,0);
      turn.addColorStop(0,cssV2(dark,0));
      turn.addColorStop(.55,cssV2(dark,.18));
      turn.addColorStop(1,cssV2(dark,.42));
      ctx.fillStyle=turn;
      ctx.fillRect(f.throatX-span,f.neckTop,span*2,bottom-f.neckTop);
      softE(ctx,f.throatX+lx*(f.neckBaseW+span)*.5,f.collarY+9*u,
        span*.42,7*u,lift,.3,lx*.18);
      softE(ctx,f.throatX-lx*2*u,f.collarY+5*u,f.neckBaseW*1.7,9*u,dark,.42);
      softE(ctx,f.throatX,bottom,span*.9,(bottom-f.collarY)*.5,dark,.22);
      if(q&&q.fine){
        var side,fx0,fy0,fx1,fy1;
        for(side=-1;side<=1;side+=2){
          fx0=f.throatX+side*f.neckBaseW*1.25;fy0=f.collarY+11*u;
          fx1=f.throatX+side*f.neckBaseW*2.3;fy1=bottom;
          fade(ctx,1.5*u,dark,fx0,fy0,fx1,fy1,0,.08,.3,q);
          ctx.beginPath();ctx.moveTo(fx0,fy0);
          ctx.quadraticCurveTo(fx0+side*4*u,mixV2(fy0,fy1,.5),fx1,fy1);ctx.stroke();
          if(side===lx){
            fade(ctx,1.1*u,lift,fx0+side*2.4*u,fy0+3*u,fx1+side*2.6*u,fy1,0,.05,.32,q);
            ctx.beginPath();ctx.moveTo(fx0+side*2.4*u,fy0+3*u);
            ctx.quadraticCurveTo(fx0+side*6.6*u,mixV2(fy0,fy1,.5),fx1+side*2.6*u,fy1);
            ctx.stroke();
          }
        }
      }
      body.kit.formShade(ctx,body,function () { traceShoulders(ctx,f,bottom); });
      ctx.restore();
    }
    ctx.strokeStyle=spec.cloth.light;ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(f.throatX-f.neckBaseW,f.collarY);
    ctx.quadraticCurveTo(f.throatX,f.collarY+18,f.throatX+f.neckBaseW,f.collarY);ctx.stroke();
    if(FB.station.isLanded(spec, null)){
      ctx.strokeStyle=spec.cloth.trim;ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(f.throatX-f.neckBaseW-2,f.collarY+3);
      ctx.quadraticCurveTo(f.throatX,f.collarY+22,f.throatX+f.neckBaseW+2,f.collarY+3);ctx.stroke();
    }else{
      ctx.strokeStyle=spec.cloth.culture;ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(f.throatX-f.neckBaseW-4,f.collarY+12);
      ctx.lineTo(f.throatX+f.neckBaseW+4,f.collarY+12);ctx.stroke();
    }
    if(!gear)paintShape('garment',spec.cloth.kind,ctx,{layer:'shoulders',face:f,spec:spec,quality:q});
    consultLayer('bodyKind','shoulders',BUST_LAYERS[1],BUST_LAYERS[1]);
    if(!only||only===BUST_LAYERS[1]){
      if(!(q&&q.icon)){
        ctx.save();
        traceShoulders(ctx,f,bottom);
        ctx.clip();
        paintDecoration(ctx,body,body.kit.variation(body));
        paintDecoration(ctx,body,body.kit.finish(body));
        ctx.restore();
      }
      if(gear&&gear.motif){
        paintFigureShape('motif',gear.motif,'paint',ctx,layerPart(BUST_LAYERS[1],BUST_LAYERS[1]));
      }
    }
    consultLayer('bodyKind','shoulders',BUST_LAYERS[2],BUST_LAYERS[2]);
    consultLayer('cloak','shoulders',BUST_LAYERS[3],cloakLayer);
  }
  function paintNeck(ctx, f, spec, q) {
    var u=f.u,top=f.neckTop,bot=f.neckBottom;
    function neckPath() {
      ctx.beginPath();
      ctx.moveTo(f.throatX-f.neckTopW,top);
      ctx.bezierCurveTo(f.throatX-f.neckTopW-1*u,top+5*u,
        f.throatX-f.neckBaseW,bot-7*u,f.throatX-f.neckBaseW,bot);
      ctx.lineTo(f.throatX+f.neckBaseW,bot);
      ctx.bezierCurveTo(f.throatX+f.neckBaseW,bot-7*u,
        f.throatX+f.neckTopW+1*u,top+5*u,f.throatX+f.neckTopW,top);
      ctx.closePath();
    }
    neckPath();
    fillStrokeA(ctx,shadeV2(spec.skin.base,-.03),spec.skin.line,1.5*u,.65,q);
    ctx.save();
    neckPath();
    ctx.clip();
    ctx.globalAlpha=.3;
    ctx.fillStyle=cssV2(spec.skin.shadow);
    if(spec.lightSide>0)ctx.fillRect(f.throatX-f.neckBaseW,top,f.neckBaseW,bot-top);
    else ctx.fillRect(f.throatX,top,f.neckBaseW,bot-top);
    ctx.globalAlpha=1;
    /* the chin casts onto the throat, which is what seats the head ON
       the neck instead of in front of it */
    softE(ctx,f.throatX,f.chinBottom+3*u,f.chinSpan*1.5,4.5*u,
      spec.skin.deep,.26);
    ctx.restore();
  }
  /* Three marks carry an ear at this size: the helix rolling over the
     top, the antihelix answering inside, and the lobe. */
  function paintEars(ctx, scaffold, spec, q) {
    var f=scaffold.face,a=scaffold.anchors,u=f.u,i;
    var ears=[a.earL,a.earR];
    for(i=0;i<2;i++){
      var ear=ears[i];
      var side=i===0?-1:1;
      var far=i===(spec.lightSide>0?0:1);
      var ex=ear[0],ey=ear[1]+2*u;
      var rw=5.4*u*spec.earSize,rh=9.6*u*spec.earSize;
      ctx.beginPath();
      ctx.moveTo(ex-side*rw*.5,ey-rh);
      ctx.bezierCurveTo(ex+side*rw*.9,ey-rh*1.05,
        ex+side*rw*1.25,ey-rh*.1,ex+side*rw*.62,ey+rh*.52);
      ctx.bezierCurveTo(ex+side*rw*.34,ey+rh*.95,
        ex-side*rw*.5,ey+rh*1.02,ex-side*rw*.62,ey+rh*.5);
      ctx.bezierCurveTo(ex-side*rw*.72,ey,
        ex-side*rw*.8,ey-rh*.6,ex-side*rw*.5,ey-rh);
      ctx.closePath();
      fillStrokeA(ctx,far?spec.skin.shadow:spec.skin.base,
        spec.skin.line,1.4*u,.72,q);
      ink(ctx,1.05*u,spec.skin.deep,.4,q);
      ctx.beginPath();
      ctx.moveTo(ex-side*rw*.18,ey-rh*.74);
      ctx.bezierCurveTo(ex+side*rw*.6,ey-rh*.74,
        ex+side*rw*.78,ey-rh*.1,ex+side*rw*.3,ey+rh*.4);
      ctx.stroke();
      ink(ctx,.85*u,spec.skin.deep,.3,q);
      ctx.beginPath();
      ctx.moveTo(ex-side*rw*.1,ey-rh*.3);
      ctx.quadraticCurveTo(ex+side*rw*.3,ey-rh*.05,
        ex+side*rw*.1,ey+rh*.3);
      ctx.stroke();
      softE(ctx,ex+side*rw*.1,ey-rh*.1,rw*.5,rh*.3,spec.skin.shadow,.3);
      softE(ctx,ex-side*rw*.32,ey+rh*.62,rw*.42,rh*.26,
        spec.skin.lit,far?.1:.26);
    }
  }
  /* The terminator where the head turns out of the key: it runs off the
     brow ridge, in over the cheekbone and out again at the jaw. */
  function shadowSidePath(ctx, f, spec) {
    var u=f.u,s=spec.lightSide>0?-1:1;
    var out=spec.lightSide>0?f.left-18*u:f.right+18*u;
    var push=10*u;
    ctx.beginPath();
    ctx.moveTo(f.cx-s*push+s*1*u,f.top-4*u);
    ctx.bezierCurveTo(f.cx-s*push+s*8*u,f.eyeY-12*u,
      f.cx-s*push+s*6*u,f.jawY,
      f.chinX-s*push*.55+s*1*u,f.chinY+7*u);
    ctx.lineTo(out,f.chinY+10*u);
    ctx.lineTo(out,f.top-12*u);
    ctx.closePath();
  }
  function paintHead(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u,lx=spec.lightSide;
    headPath(ctx,f);
    fillStrokeA(ctx,spec.skin.base,spec.skin.line,1.8*u,.72,q);
    ctx.save();
    headPath(ctx,f);
    ctx.clip();
    /* the terminator is a band, not a line: the tone crosses it as a
       ramp, and the ground bounces light back into the far silhouette */
    var push=10*u,start=f.cx+lx*push;
    var far=lx>0?f.left-6*u:f.right+6*u;
    var ramp=ctx.createLinearGradient(start,0,mixV2(start,far,.62),0);
    ramp.addColorStop(0,cssV2(spec.skin.shadow,0));
    ramp.addColorStop(.78,cssV2(spec.skin.shadow,.4));
    ramp.addColorStop(1,cssV2(spec.skin.shadow,.34));
    ctx.fillStyle=ramp;
    shadowSidePath(ctx,f,spec);
    ctx.fill();
    softE(ctx,far+lx*9*u,f.eyeY+f.lowerFace*.28,7*u,f.lowerFace*.42,
      spec.skin.lit,.1);
    softE(ctx,f.cx+lx*12*u,f.eyeY-16*u,20*u,12*u,spec.skin.lit,.38);
    softE(ctx,f.cx+lx*15*u,f.eyeY+18*u,9*u,7*u,spec.skin.blush,.22);
    ctx.restore();
  }
  /* The cheek is three planes, not one blush blob: the bone lit from
     above, the hollow beneath it, and the apple carrying the blush. */
  function paintFaceStructure(ctx, scaffold, spec, q) {
    var f=scaffold.face,a=scaffold.anchors,u=f.u;
    var lx=spec.lightSide,cheekY=f.eyeY+17*u;
    var shadeEye=lx>0?a.eyeL:a.eyeR;
    var gaunt=clampV2(.55-f.cheekT*.5+spec.elder*.45,0,1);
    var side,eye,litSide,blushA;
    ctx.save();
    headPath(ctx,f);
    ctx.clip();
    softE(ctx,shadeEye[0],f.eyeY+4*u,(13+f.cheekT*3)*u,8*u,
      spec.skin.deep,.2+f.cheekT*.1);
    for(side=-1;side<=1;side+=2){
      eye=side<0?a.eyeL:a.eyeR;
      litSide=(side<0)===(lx<0);
      softE(ctx,eye[0]+side*4*u,f.eyeY+10*u,(10+f.cheekT*4)*u,5*u,
        spec.skin.lit,(litSide?.3:.14)*(spec.child?.55:1),-side*.42);
      softE(ctx,eye[0]+side*7.5*u,f.eyeY+19*u,8.5*u,5.5*u,
        spec.skin.shadow,.08+gaunt*.18,side*.3);
      blushA=spec.health==='hale'
        ? .1+f.cheekT*.1+(spec.female?.07:0)+(spec.child?.15:0) : 0;
      if(blushA>0){
        softE(ctx,eye[0]+side*1.5*u,cheekY+1*u,(6+f.cheekT*3.5)*u,4.2*u,
          spec.skin.blush,Math.min(.4,blushA));
      }
    }
    softE(ctx,f.cx+lx*3*u,f.eyeY-13*u,14*u,6*u,
      spec.skin.lit,.18+spec.browWeight*.05);
    softE(ctx,f.chinX,f.chinY-2*u,f.chinSpan,4*u,
      f.jawT>.55?spec.skin.shadow:spec.skin.lit,.2);
    /* the temples turn back at the hairline; a child's face carries
       half the structure or the marks read as bruising */
    var soft=spec.child?.5:1;
    softE(ctx,f.left+7*u,f.eyeY-15*u,7*u,10*u,spec.skin.shadow,.1*soft);
    softE(ctx,f.right-7*u,f.eyeY-15*u,7*u,10*u,spec.skin.shadow,.1*soft);
    if(q.fine&&!spec.child){
      /* skin grain: a sparse scatter of pores over cheek and brow */
      var gr=streamV2(spec.identity,'grain'),gi,gx,gy;
      ctx.fillStyle=cssV2(spec.skin.deep,.07);
      for(gi=0;gi<16;gi++){
        gx=f.cx+(gr()-.5)*(f.right-f.left)*.72;
        gy=f.eyeY+(gr()*1.4-.5)*f.lowerFace*.55;
        if(gr()<.3)gy=f.eyeY-f.upperFace*(.2+gr()*.3);
        ctx.beginPath();
        ctx.arc(gx,gy,(.45+gr()*.4)*u,0,TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    /* nasolabial folds arrive with age, faintly from thirty on */
    if((spec.elder>.05||spec.age>=30)&&!spec.child&&q.fine){
      ink(ctx,.8*u,spec.skin.deep,.08+spec.elder*.2,q);
      for(side=-1;side<=1;side+=2){
        ctx.beginPath();
        ctx.moveTo(a.noseBase[0]+side*5.5*u,a.noseBase[1]-1*u);
        ctx.quadraticCurveTo(a.noseBase[0]+side*10*u,f.mouthY-4*u,
          f.mouthX+side*(f.right-f.left)*.14,f.mouthY+4*u);
        ctx.stroke();
      }
    }
    /* the cheekbone shows where it turns hardest, under the outer eye,
       and is gone long before the jaw */
    for(side=-1;side<=1;side+=2){
      eye=side<0?a.eyeL:a.eyeR;
      var jaw=side<0?f.jawL:f.jawR;
      var x0=eye[0]+side*7*u,y0=f.eyeY+7*u;
      var x1=jaw-side*3*u,y1=f.jawY-7*u;
      fade(ctx,.8*u,spec.skin.line,x0,y0,x1,y1,.04,.03,
        (.16+f.cheekT*.22)*(spec.child?.45:1),q);
      ctx.beginPath();
      ctx.moveTo(x0,y0);
      ctx.quadraticCurveTo(eye[0]+side*(12+f.cheekT*3)*u,cheekY,x1,y1);
      ctx.stroke();
    }
    if(f.jawT>.56){
      /* the crease dies at both ends and stays low on the chin: run
         jaw-corner to jaw-corner at even weight it read as a wire
         strung under the mouth */
      fade(ctx,1*u,spec.skin.deep,f.jawL,f.jawY,f.jawR,f.jawY,
        0,0,.18+f.jawT*.1,q);
      ctx.beginPath();
      ctx.moveTo(mixV2(f.jawL,f.chinX,.3),f.jawY+2*u);
      ctx.quadraticCurveTo(f.chinX,f.chinY+2*u,
        mixV2(f.jawR,f.chinX,.3),f.jawY+2*u);
      ctx.stroke();
    }
  }
  function beginIntent(ctx, it) {
    ctx.save();
    ctx.globalAlpha*=it.visibility===undefined?1:it.visibility;
    if(it.angle){
      ctx.translate(it.x,it.y);
      ctx.rotate(it.angle);
      ctx.translate(-it.x,-it.y);
    }
  }
  function dist2(a, b) {
    var dx=a[0]-b[0],dy=a[1]-b[1];
    return Math.sqrt(dx*dx+dy*dy);
  }
  /* Feature intents: placement from the projected anchors, sizes stated
     against the face, and the small-head stylisation (q.grow) applied
     once here so every feature agrees. */
  function featureIntents(scaffold, spec, q) {
    var f=scaffold.face,a=scaffold.anchors,lm=scaffold.landmarks,u=f.u;
    var faceW=f.right-f.left,lowerFace=f.chinBottom-f.eyeY;
    var open=spec.health==='dying'?.34
      :1-.14*spec.elder-.12*Math.max(0,spec.expression);
    var expression=spec.expression,grow=q.grow;
    /* Graying is capped: a white-haired elder still needs brows the
       viewer can find, and a child's brows are down, not grown. */
    var browColor=rgbMixV2(
      spec.child?shadeV2(spec.hair.deep,.1):spec.hair.deep,
      [200,196,186],Math.min(.5,spec.hair.gray*.6));
    var browW=spec.browWeight*(spec.child?.55:1);
    function eyeIntent(side, point, outer, frame) {
      var width=Math.max(2*u,dist2(point,outer)*1.06);
      return {side:side,x:point[0],y:point[1],w:width,h:width*.58*open,
        lash:spec.female&&!spec.child,angle:frame?frame.angle:0,
        visibility:frame?frame.visibility:1};
    }
    var eyes=[eyeIntent(-1,a.eyeL,a.eyeLout,lm.eyeL),
      eyeIntent(1,a.eyeR,a.eyeRout,lm.eyeR)];
    var eyeMid=clampV2((eyes[0].x+eyes[1].x)*.5,
      f.cx-faceW*.055,f.cx+faceW*.055);
    var spacingT=clampV2((spec.eyeSpacing-.85)/.3,0,1);
    var eyeHalfGap=faceW*(.17+spacingT*.045);
    var eyeTilt=clampV2((eyes[1].y-eyes[0].y)*.5,-2.2*u,2.2*u);
    var eyeY=clampV2((eyes[0].y+eyes[1].y)*.5,f.eyeY-1.5*u,f.eyeY+1.5*u);
    eyes[0].x=eyeMid-eyeHalfGap;eyes[1].x=eyeMid+eyeHalfGap;
    eyes[0].y=eyeY-eyeTilt;eyes[1].y=eyeY+eyeTilt;
    var i;
    for(i=0;i<2;i++){eyes[i].w*=grow;eyes[i].h*=grow;eyes[i].faceW=faceW;}
    var brows=[];
    for(i=0;i<2;i++){
      var eye=eyes[i],browFrame=i?lm.browR:lm.browL;
      brows.push({side:i?1:-1,x:eye.x,
        y:eye.y-clampV2(eye.h*1.55+browW*1.3*u,
          eye.h*1.3,faceW*.125)-Math.max(0,expression)*1.8*u,
        len:clampV2(eye.w*1.28,5.5*u,faceW*.145),
        weight:browW,
        innerDy:(expression<0?-expression*3.4:-expression*.9)*u,
        color:browColor,angle:browFrame?browFrame.angle:0,
        visibility:browFrame?browFrame.visibility:1});
    }
    var noseMinY=eyeY+lowerFace*.32,noseMaxY=eyeY+lowerFace*.50;
    var nose={
      x:clampV2(a.noseBase[0],eyeMid-faceW*.055,eyeMid+faceW*.055),
      y:clampV2(a.noseBase[1],noseMinY,noseMaxY),
      w:Math.max(2*u,(eyes[0].w+eyes[1].w)*.5*.72*spec.noseW)*
        (spec.child?.82:1),
      flare:spec.health==='dying'?1.15:1,
      bridgeY:eyeY+faceW*.016,minY:noseMinY,maxY:noseMaxY,faceW:faceW,
      angle:lm.noseBase?lm.noseBase.angle:0,
      visibility:1};
    nose.tip=[clampV2(a.noseTip[0],nose.x-faceW*.03,nose.x+faceW*.03),
      clampV2(a.noseTip[1],noseMinY,noseMaxY)];
    var mouthWidth=Math.max(3*u,dist2(a.mouthL,a.mouthR)*.56);
    var mouth={
      x:clampV2(a.mouth[0],f.chinX-faceW*.045,f.chinX+faceW*.045),
      y:clampV2(a.mouth[1],eyeY+lowerFace*.63,eyeY+lowerFace*.78),
      w:clampV2(mouthWidth*grow,faceW*.105,faceW*.175),
      cornerDy:(-expression*3+(spec.health==='dying'?2.4:0))*u,
      loH:Math.max(1.8*u,mouthWidth*.32*spec.lipFull*(1-spec.elder*.3)),
      painted:(spec.female||spec.lipFull>1.08)&&!spec.child,
      faceW:faceW,angle:lm.mouth?lm.mouth.angle:0,
      visibility:lm.mouth?lm.mouth.visibility:1};
    return {eyes:eyes,brows:brows,nose:nose,mouth:mouth,u:u};
  }
  /* Eyes carry the portrait; the four shapes are four constructions:
     round, almond, hooded, upturned. The iris is a third of the eye
     across, drawn inside the aperture clip so the lids crop it. */
  function illusEyes(ctx, spec, eyes, u, q) {
    var sizeT=clampV2((spec.eyeSize-.8)/.45,0,1);
    var shape=spec.eyeShape,i;
    for(i=0;i<eyes.length;i++){
      var e=eyes[i];
      beginIntent(ctx,e);
      var fw=e.faceW||61;
      var w=clampV2(e.w*(.76+sizeT*.4),fw*.072,fw*.131);
      if(shape===1)w*=1.14;
      if(shape===2)w*=.95;
      var h=clampV2(e.h*(.62+sizeT*.34),fw*.039,fw*.075);
      h*=shape===0?1.22:shape===1?.9:shape===2?.78:.88;
      if(shape===2)h=Math.max(h,3.2*u);
      var asym=spec.asymmetry*e.side*18*u;
      var ix=e.x-e.side*w,ox=e.x+e.side*w;
      var iy=e.y+e.side*asym+h*(shape===3?.3:.12);
      var oy=e.y-e.side*asym+
        (shape===3?-h*.55:shape===2?h*.34:-h*.08);
      var apexX=e.x+e.side*w*(shape===1||shape===3?.22:0);
      var topC=shape===2?h*.82:shape===0?h*1.18:
        shape===3?h*1.12:h*1.02;
      var botC=shape===0?h*.95:h*.62;
      var botX=e.x+e.side*w*(shape===3?.4:.05);
      /* on a coarse head the socket wash muddies the eye it frames */
      softE(ctx,e.x,e.y+.4*u,w*1.15,h*1.45,
        spec.skin.shadow,(shape===2?.22:.15)*(q.fine?1:.55));
      var aperture=function () {
        ctx.beginPath();
        ctx.moveTo(ix,iy);
        ctx.quadraticCurveTo(apexX,e.y-topC,ox,oy);
        ctx.quadraticCurveTo(botX,e.y+botC,ix,iy);
        ctx.closePath();
      };
      aperture();
      /* the white is not white: tinted toward the skin so it does not
         stare out of the face as a bright slit */
      ctx.fillStyle=cssV2(rgbMixV2([238,231,214],spec.skin.base,.2));
      ctx.fill();
      ctx.save();
      aperture();
      ctx.clip();
      /* it turns away at both corners, and the upper lid shades it */
      softE(ctx,apexX,e.y-h*.62,w*.85,h*.55,
        spec.skin.shadow,shape===2?.28:.22);
      softE(ctx,ix+e.side*w*.16,e.y,w*.34,h*.8,spec.skin.shadow,.16);
      softE(ctx,ox-e.side*w*.2,e.y,w*.3,h*.8,spec.skin.shadow,.12);
      var iris=clampV2(w*(.36+sizeT*.05),fw*.031,fw*.066);
      var icx=e.x+e.side*w*(shape===3?.06:0);
      var icy=e.y+(shape===2?h*.3:h*.12);
      fEll(ctx,icx,icy,iris,iris,shadeV2(spec.eye,-.34),.96);
      fEll(ctx,icx,icy,iris*.86,iris*.86,spec.eye,.98);
      fEll(ctx,icx-spec.lightSide*iris*.2,icy+iris*.2,
        iris*.58,iris*.5,shadeV2(spec.eye,.13),.75);
      fEll(ctx,icx,icy,iris*.38,iris*.38,[26,20,20]);
      /* the catchlight rides the wet surface, set against the key */
      /* the lid's cast shadow lies across the top of the iris */
      softE(ctx,icx,icy-iris*.95,iris*1.5,iris*.55,spec.skin.deep,.3);
      fEll(ctx,icx+spec.lightSide*iris*.46,icy-iris*.44,
        iris*.26+.2*u,iris*.24+.2*u,[252,247,231],.96);
      ctx.restore();
      if(shape===2){
        /* a hooded lid is a fold of skin drawn over the iris */
        ctx.beginPath();
        ctx.moveTo(ix-.4*u,iy-.8*u);
        ctx.quadraticCurveTo(apexX,e.y-h*1.5,ox+.6*u,oy-1*u);
        ctx.quadraticCurveTo(apexX+e.side*u,e.y-h*.44,ix,iy+.2*u);
        ctx.closePath();
        ctx.fillStyle=cssV2(shadeV2(spec.skin.base,-.045),.97);
        ctx.fill();
        ink(ctx,.8*u,spec.skin.deep,.5,q);
        ctx.beginPath();
        ctx.moveTo(ix,iy-.4*u);
        ctx.quadraticCurveTo(apexX+e.side*.5*u,e.y-h*.5,ox+.4*u,oy-.8*u);
        ctx.stroke();
      }
      /* the lash line is a mass: nothing at the tear duct, weight over
         the outer half, dying at the corner or running on as a wing */
      var wing=shape===1||shape===3?w*.22:0;
      var lashW=(e.lash?.95:.68)*u+w*.08;
      var LS=12,lp=[],lh=[],li,lt,hw;
      for(li=0;li<LS;li++){
        lt=li/(LS-1);
        hw=lashW*(.16+.84*Math.sin(Math.PI*Math.pow(lt,.78)));
        lp.push([qPt(ix,apexX,ox,lt),qPt(iy,e.y-topC,oy,lt)-hw*.32]);
        lh.push(hw);
      }
      if(wing){
        lp.push([ox+e.side*wing,oy-h*.3]);
        lh.push(lashW*.22);
      }
      ribbonPath(ctx,lp,lh);
      ctx.fillStyle=cssV2(e.lash?spec.hair.deep:spec.skin.line,.88);
      ctx.fill();
      /* the lower lid is a lit margin with its own shadow beneath */
      fade(ctx,.58*u,spec.skin.lit,ix,iy+.5*u,ox,oy+.6*u,.04,.06,.18,q);
      ctx.beginPath();
      ctx.moveTo(ix+e.side*w*.3,iy+.5*u);
      ctx.quadraticCurveTo(botX,e.y+botC+.8*u,ox-e.side*w*.2,oy+.6*u);
      ctx.stroke();
      if(q.fine){
        /* the under-shadow is one mark too many on a coarse head */
        ink(ctx,.65*u,spec.skin.deep,.42,q);
        ctx.beginPath();
        ctx.moveTo(ix+e.side*w*.36,iy+1.6*u);
        ctx.quadraticCurveTo(botX,e.y+botC+2.1*u,ox-e.side*w*.24,oy+1.5*u);
        ctx.stroke();
      }
      if(e.lash&&q.fine){
        ink(ctx,.62*u,spec.hair.deep,.7,q);
        for(li=0;li<3;li++){
          lt=.56+li*.17;
          var lx0=qPt(ix,apexX,ox,lt);
          var ly0=qPt(iy,e.y-topC,oy,lt)-lashW*.5;
          ctx.beginPath();
          ctx.moveTo(lx0,ly0);
          ctx.quadraticCurveTo(lx0+e.side*(.7+li*.2)*u,ly0-.9*u,
            lx0+e.side*(1.4+li*.35)*u,ly0-(1.5+li*.25)*u);
          ctx.stroke();
        }
      }
      /* the crease follows the lid rather than floating above it */
      if(shape!==2&&w>fw*.072&&q.fine){
        fade(ctx,.65*u,spec.skin.deep,ix,iy-2*u,ox,oy-1.8*u,.06,.1,.34,q);
        ctx.beginPath();
        ctx.moveTo(ix+e.side*w*.18,iy-1.9*u-lashW);
        ctx.quadraticCurveTo(apexX,e.y-topC-1.8*u-lashW,
          ox-e.side*w*.1,oy-1.6*u-lashW*.6);
        ctx.stroke();
      }
      ctx.fillStyle=cssV2(spec.skin.blush,.55);
      ctx.beginPath();
      ctx.arc(ix+e.side*.4*u,iy+.2*u,.72*u,0,TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  /* Brows are tapered ribbons; the three kinds are arched, swept, and
     the soldier's bar. The head sits inboard, the tail runs out. */
  function illusBrows(ctx, spec, brows, u, q) {
    var kind=spec.browKind,SAMPLES=13,i;
    for(i=0;i<brows.length;i++){
      var b=brows[i];
      beginIntent(ctx,b);
      var th=(.95+b.weight*1.5)*u;
      var hx=b.x-b.side*b.len*.82,hy=b.y+b.innerDy;
      var tx=b.x+b.side*b.len*(kind===2?1.08:1.18);
      var peakT=kind===1?.66:kind===0?.56:.44;
      var rise=(kind===2?1.15:clampV2(1.7+b.weight*1.1,1.7,2.9))*u;
      var drop=(kind===0?1.3:kind===1?.9:.45)*u;
      var taper=kind===2?.72:.8;
      var pts=[],half=[],s,t,y;
      for(s=0;s<SAMPLES;s++){
        t=s/(SAMPLES-1);
        if(t<=peakT){
          var tt=t/peakT;
          y=hy-rise*(kind===1?tt:smoothV2(0,1,tt));
        }else{
          y=hy-rise+drop*smoothV2(0,1,(t-peakT)/(1-peakT));
        }
        pts.push([mixV2(hx,tx,t),y]);
        half.push(th*(1-taper*Math.pow(t,1.25))*
          (kind===2?1.12:1)*clampV2(.66+t*5,0,1));
      }
      softE(ctx,mixV2(hx,tx,.5),hy+th+1.4*u,
        b.len*.8,th*1.2,spec.skin.shadow,.12+b.weight*.08);
      ribbonPath(ctx,pts,half);
      ctx.fillStyle=cssV2(b.color,.93);
      ctx.fill();
      /* the head is roughened by its own hairs */
      ink(ctx,.42*u,shadeV2(b.color,b.weight>.6?-.1:.1),.2+b.weight*.2,q);
      var hi;
      for(hi=0;hi<3;hi++){
        var hgi=Math.round((hi/2)*.18*(SAMPLES-1));
        var hpx=pts[hgi][0]-b.side*.4*u;
        var hpy=pts[hgi][1];
        ctx.beginPath();
        ctx.moveTo(hpx,hpy+half[hgi]*.7);
        ctx.quadraticCurveTo(hpx+b.side*.25*u,hpy,
          hpx+b.side*.8*u,hpy-half[hgi]*.8);
        ctx.stroke();
      }
      if(b.weight>.55&&q.fine){
        ink(ctx,.38*u,shadeV2(b.color,.2),.16,q);
        for(hi=0;hi<2;hi++){
          var g0=Math.round((.22+hi*.1)*(SAMPLES-1));
          var g1=Math.round((.66+hi*.14)*(SAMPLES-1));
          var gm=Math.round((g0+g1)*.5);
          var gy=hi?.42:-.42;
          ctx.beginPath();
          ctx.moveTo(pts[g0][0],pts[g0][1]+gy*half[g0]);
          ctx.quadraticCurveTo(pts[gm][0],pts[gm][1]+gy*half[gm],
            pts[g1][0],pts[g1][1]+gy*half[g1]*.6);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }
  /* A nose seen head-on has no outline: a plane turned away from the
     key, a lit ridge, a base that catches its own shadow, and one drawn
     edge that fades out before the brow. Four kinds: straight, aquiline,
     snub, broad. */
  function illusNose(ctx, spec, it, u, q) {
    beginIntent(ctx,it);
    var faceW=it.faceW||96;
    var wideT=clampV2((spec.noseW-.7)/.7,0,1);
    var kind=spec.noseKind;
    /* a child's nose is a suggestion, not a construction site; on a
       small head the marks push harder so the nose survives at all */
    var mk=spec.child?.6:1;
    var ab=clampV2(1+(q.bold-1)*.5,1,1.6);
    var lx=spec.lightSide,sx=-lx;
    var cx=it.x;
    var rootY=it.bridgeY+faceW*.04;
    var kindLen=kind===2?.84:kind===1?1.07:1;
    var baseY=clampV2(it.bridgeY+(it.tip[1]-it.bridgeY)*kindLen,
      it.minY,it.maxY);
    var len=Math.max(faceW*.19,baseY-rootY);
    var ala=clampV2(it.w*1.5,faceW*.068,faceW*.118);
    ala*=kind===3?1.15:kind===2?1.06:kind===1?.92:1;
    var bridgeHalf=ala*(kind===3?.54:kind===2?.40:.45);
    var ballY=baseY-ala*.20;
    var bh=bridgeHalf/ala;
    var pinch=kind===1?.96:kind===3?.84:kind===2?.7:.74;
    var bow=kind===1?.58:kind===3?.82:kind===2?.78:.7;
    var edge=[
      [cx+sx*ala*bh*.86,rootY],
      [cx+sx*ala*bh*pinch,rootY+len*.34],
      [cx+sx*ala*bow,baseY-len*.26],
      [cx+sx*ala*.86,baseY-ala*.32]
    ];
    softE(ctx,cx+sx*bridgeHalf*.5,rootY-2*u,
      bridgeHalf*1.4,3.4*u,spec.skin.shadow,.15);
    softRun(ctx,[
      [edge[0][0]-sx*.4*u,edge[0][1]+len*.08],
      [edge[1][0]-sx*1*u,edge[1][1]],
      [edge[2][0]-sx*1.4*u,edge[2][1]],
      [edge[3][0]-sx*1.5*u,edge[3][1]+ala*.12]
    ],bridgeHalf*.5,ala*.5,.05*mk,(.09+wideT*.02)*mk,spec.skin.shadow,9);
    softRun(ctx,[
      [cx+lx*bridgeHalf*.2,rootY+len*.2],
      [cx+lx*bridgeHalf*.28,mixV2(rootY,ballY,.45)],
      [cx+lx*bridgeHalf*.34,mixV2(rootY,ballY,.78)],
      [cx+lx*ala*.2,ballY-ala*.06]
    ],1.3*u,ala*.34,.07,.2,spec.skin.lit,7);
    softE(ctx,cx+sx*ala*.12,baseY+ala*.40,ala*1.0,ala*.30,
      spec.skin.shadow,.24*mk);
    softE(ctx,cx+sx*ala*.18,ballY+ala*.16,ala*.46,ala*.34,
      spec.skin.shadow,.14*mk);
    softE(ctx,cx+lx*ala*.17,ballY-ala*.10,ala*.48,ala*.40,
      spec.skin.lit,.30);
    var wingY=baseY+ala*.06;
    var nSep=ala*(kind===3?.55:.49);
    var nRx=ala*(kind===2?.24:.2);
    var nRy=ala*(kind===2?.2:.13);
    var s;
    for(s=-1;s<=1;s+=2){
      var dark=s===sx;
      var flare=(kind===3?1.1:kind===2?1.05:1)*it.flare;
      var ox=cx+s*ala*flare;
      var x0=cx+s*ala*.4,y0=baseY-ala*.44;
      var x1=cx+s*ala*.4,y1=wingY+ala*.24;
      softE(ctx,cx+s*ala*.66,baseY-ala*.18,ala*.34,ala*.3,
        spec.skin.lit,dark?.1:.26);
      fade(ctx,1*u,spec.skin.line,x0,y0,x1,y1,.08,.12,
        Math.min(.92,(dark?.72:.4)*ab),q);
      ctx.beginPath();
      ctx.moveTo(x0,y0);
      ctx.quadraticCurveTo(ox+s*ala*.05,baseY-ala*.26,ox,wingY+ala*.04);
      ctx.quadraticCurveTo(ox-s*ala*.18,y1,x1,y1);
      ctx.stroke();
      softE(ctx,cx+s*ala*.84,wingY+ala*.2,ala*.3,ala*.22,
        spec.skin.shadow,dark?.2:.11);
      fEll(ctx,cx+s*nSep,wingY,nRx,nRy,
        spec.skin.deep,Math.min(.9,(kind===2?.82:.76)*ab)*mk,
        s*(kind===2?.18:.5));
    }
    if(kind!==2){
      softE(ctx,cx,baseY+ala*(kind===1?.30:.20),
        ala*.18,ala*(kind===1?.26:.16),spec.skin.deep,
        (kind===1?.42:.22)*mk);
    }
    /* the one drawn edge is the mark that carries the nose: it fades in
       from the brow but arrives at real ink by the wing */
    fade(ctx,(1.05+wideT*.3)*u,spec.skin.line,
      edge[0][0],edge[0][1],edge[3][0],edge[3][1],.06,
      Math.min(.9,.72*ab)*mk,undefined,q);
    ctx.beginPath();
    ctx.moveTo(edge[0][0],edge[0][1]);
    ctx.bezierCurveTo(edge[1][0],edge[1][1],edge[2][0],edge[2][1],
      edge[3][0],edge[3][1]);
    ctx.stroke();
    ctx.restore();
  }
  /* The mouth: the upper lip rises in two peaks with the cupid's bow
     dipped between them, the lower lip one full lobe with its own light
     band, and the vermillion border is the one drawn edge. */
  function illusMouth(ctx, spec, it, u, q) {
    beginIntent(ctx,it);
    var widthT=clampV2((spec.mouthW-.8)/.4,0,1);
    var fullT=clampV2((spec.lipFull-.6)/.8,0,1);
    var w=clampV2(it.w*(.84+widthT*.26),it.faceW*.11,it.faceW*.17);
    var upper=w*(.115+fullT*.275);
    var lower=Math.max(w*.16,it.loH*(.55+fullT*.68));
    var cy=it.y+it.cornerDy;
    function lipOutline(innerBottom) {
      ctx.beginPath();
      ctx.moveTo(it.x-w,cy);
      ctx.quadraticCurveTo(it.x-w*.62,it.y-upper*.62,
        it.x-w*.3,it.y-upper);
      ctx.quadraticCurveTo(it.x-w*.12,it.y-upper*1.04,
        it.x,it.y-upper*.34);
      ctx.quadraticCurveTo(it.x+w*.12,it.y-upper*1.04,
        it.x+w*.3,it.y-upper);
      ctx.quadraticCurveTo(it.x+w*.62,it.y-upper*.62,it.x+w,cy);
      ctx.quadraticCurveTo(it.x,innerBottom,it.x-w,cy);
      ctx.closePath();
    }
    lipOutline(it.y+lower);
    ctx.fillStyle=cssV2(spec.skin.lip);
    ctx.fill();
    /* the upper lip sits in shadow; restate its band a tone down */
    lipOutline(it.y+(.55+fullT*.4)*u);
    ctx.fillStyle=cssV2(shadeV2(spec.skin.lip,-.07),.85);
    ctx.fill();
    if(it.painted){
      ctx.fillStyle=cssV2(shadeV2(spec.skin.lip,.03),.4);
      ctx.fill();
    }
    /* the vermillion border catches light out of the philtrum */
    ink(ctx,.65*u,spec.skin.lit,.3+fullT*.16,q);
    ctx.beginPath();
    ctx.moveTo(it.x-w*.84,cy-upper*.2);
    ctx.quadraticCurveTo(it.x-w*.5,it.y-upper*1.06,
      it.x-w*.3,it.y-upper-.5*u);
    ctx.quadraticCurveTo(it.x-w*.12,it.y-upper*1.1,
      it.x,it.y-upper*.34-.4*u);
    ctx.quadraticCurveTo(it.x+w*.12,it.y-upper*1.1,
      it.x+w*.3,it.y-upper-.5*u);
    ctx.quadraticCurveTo(it.x+w*.5,it.y-upper*1.06,
      it.x+w*.84,cy-upper*.2);
    ctx.stroke();
    /* the mouth line, weighted at the corners and dying at neither */
    fade(ctx,1.15*u,spec.skin.lipLine,it.x-w,cy,it.x+w,cy,.5,.5,.88,q);
    ctx.beginPath();
    ctx.moveTo(it.x-w,cy);
    ctx.quadraticCurveTo(it.x,it.y+(.55+fullT*.4)*u,it.x+w,cy);
    ctx.stroke();
    /* the corners are pits, so they go in rather than round off */
    softE(ctx,it.x-w*.94,cy+.3*u,1.5*u,1.1*u,spec.skin.deep,.42);
    softE(ctx,it.x+w*.94,cy+.3*u,1.5*u,1.1*u,spec.skin.deep,.42);
    softE(ctx,it.x,it.y+lower*.42,w*.5,Math.max(.8*u,lower*.34),
      spec.skin.lit,.22+fullT*.16);
    fade(ctx,.7*u,spec.skin.lit,it.x-w*.4,it.y,it.x+w*.4,it.y,
      .06,.06,.44,q);
    ctx.beginPath();
    ctx.moveTo(it.x-w*.4,it.y+lower*.42);
    ctx.quadraticCurveTo(it.x,it.y+lower*.72,it.x+w*.4,it.y+lower*.42);
    ctx.stroke();
    softE(ctx,it.x,it.y+lower*1.05,w*.46,lower*.38,spec.skin.shadow,.2);
    /* the philtrum: a trough with two ridges */
    softE(ctx,it.x,it.y-upper-1.6*u,w*.17,1.6*u,spec.skin.shadow,.16);
    if(q.fine){
      ink(ctx,.5*u,spec.skin.lit,.22,q);
      var s;
      for(s=-1;s<=1;s+=2){
        ctx.beginPath();
        ctx.moveTo(it.x+s*w*.15,it.y-upper*.95);
        ctx.quadraticCurveTo(it.x+s*w*.18,it.y-upper-1.4*u,
          it.x+s*w*.17,it.y-upper-2.6*u);
        ctx.stroke();
      }
    }
    softE(ctx,it.x,it.y+lower+2.2*u,w*.42,1.5*u,spec.skin.shadow,.18);
    ctx.restore();
  }
  function paintFeatures(ctx, scaffold, spec, q) {
    var it=featureIntents(scaffold,spec,q);
    if(q.icon){
      iconBrows(ctx,spec,it.brows,it.u,q);
      iconEyes(ctx,spec,it.eyes,it.u,q);
      illusNose(ctx,spec,it.nose,it.u,q);
      iconMouth(ctx,spec,it.mouth,it.u,q);
      return;
    }
    illusBrows(ctx,spec,it.brows,it.u,q);
    illusEyes(ctx,spec,it.eyes,it.u,q);
    illusNose(ctx,spec,it.nose,it.u,q);
    illusMouth(ctx,spec,it.mouth,it.u,q);
  }
  /* Icon features. At thirty pixels an eye is three pixels across: a
     cream white with a light iris on peach skin reads as nothing. The
     icon eye is a dark lid mass over an iris that fills the aperture,
     with only a sliver of white each side, so it reads as a look. */
  function iconEyes(ctx, spec, eyes, u, q) {
    var i;
    var lidInk=rgbMixV2(spec.hair.deep,[28,20,16],.55);
    var irisInk=rgbMixV2(shadeV2(spec.eye,-.38),[34,26,22],.35);
    for(i=0;i<eyes.length;i++){
      var e=eyes[i];
      beginIntent(ctx,e);
      var fw=e.faceW||61;
      var w=clampV2(e.w*1.02,fw*.105,fw*.15);
      var h=w*(spec.eyeShape===2?.46:.56);
      if(spec.health==='dying')h*=.6;
      var cy=e.y+h*.05;
      softE(ctx,e.x,cy-h*.2,w*1.45,h*1.9,spec.skin.deep,.24);
      ctx.beginPath();
      ctx.moveTo(e.x-w,cy+h*.1);
      ctx.quadraticCurveTo(e.x,cy-h*1.35,e.x+w,cy+h*.1);
      ctx.quadraticCurveTo(e.x,cy+h*.95,e.x-w,cy+h*.1);
      ctx.closePath();
      ctx.fillStyle=cssV2(rgbMixV2([236,228,212],spec.skin.base,.18));
      ctx.fill();
      ctx.save();ctx.clip();
      var ir=h*.92;
      fEll(ctx,e.x+e.side*w*.04,cy+h*.04,ir,ir,irisInk);
      fEll(ctx,e.x+e.side*w*.04-spec.lightSide*ir*.18,cy+h*.2,
        ir*.55,ir*.45,shadeV2(spec.eye,-.05),.8);
      fEll(ctx,e.x+e.side*w*.04,cy+h*.04,ir*.42,ir*.42,[18,14,14]);
      ctx.restore();
      /* the upper lid and lashes as one tapered dark band */
      /* the band rides the lid edge rather than sinking over the iris,
         which read as a glare */
      var LS=9,lp=[],lh=[],li,lt;
      for(li=0;li<LS;li++){
        lt=li/(LS-1);
        lp.push([mixV2(e.x-w*1.04,e.x+w*1.08,lt),
          qPt(cy+h*.02,cy-h*1.52,cy-h*.06,lt)]);
        lh.push(Math.max(.8*u,h*.26)*(.35+.65*Math.sin(Math.PI*Math.min(1,lt*1.15))));
      }
      ribbonPath(ctx,lp,lh);
      ctx.fillStyle=cssV2(lidInk,.95);
      ctx.fill();
      ctx.restore();
    }
  }
  function iconBrows(ctx, spec, brows, u, q) {
    var heavy=[],i;
    for(i=0;i<brows.length;i++){
      var b=brows[i];
      /* heavier and darker so they survive, but not so heavy that every
         icon scowls; the inner end is held level and the bar sits a
         little higher off the lid */
      heavy.push(Object.assign({},b,{
        weight:Math.max(spec.female?.5:.65,b.weight)+(spec.female?.1:.2),
        color:rgbMixV2(shadeV2(b.color,-.2),[40,30,24],.15),
        innerDy:Math.max(0,b.innerDy),y:b.y-1.2*u,
        len:b.len*1.05}));
    }
    illusBrows(ctx,spec,heavy,u,q);
  }
  function iconMouth(ctx, spec, it, u, q) {
    illusMouth(ctx,spec,it,u,q);
    beginIntent(ctx,it);
    var w=clampV2(it.w,it.faceW*.11,it.faceW*.16);
    var cy=it.y+it.cornerDy;
    ink(ctx,1.2*u,shadeV2(spec.skin.lipLine,-.18),.95,q);
    ctx.beginPath();
    ctx.moveTo(it.x-w*.9,cy);
    ctx.quadraticCurveTo(it.x,it.y+.9*u,it.x+w*.9,cy);
    ctx.stroke();
    softE(ctx,it.x,it.y+it.loH*1.25,w*.5,Math.max(1.2*u,it.loH*.45),
      spec.skin.deep,.32);
    ctx.restore();
  }
  /* The cut, which the descriptor picks and the amount only scales.
     reach: how far round the jaw; cheek: how high it rides; chinW: the
     mass at the chin; drop: hang below the chin; tip: the bottom edge;
     stache/droop: the moustache it carries. These silhouettes are
     intentionally broad caricatures: subtle barber differences vanish
     at the size of the retained portrait. */
  var BEARD = {
    full:      {reach:1,cheek:1,chinW:1.04,drop:.92,tip:'round',stache:1,droop:.2},
    square:    {reach:.94,cheek:.64,chinW:1.34,drop:.78,tip:'square',stache:1,droop:0},
    spade:     {reach:.78,cheek:.8,chinW:.78,drop:1.12,tip:'point',stache:1.05,droop:.3},
    forked:    {reach:.96,cheek:.92,chinW:1.02,drop:1.08,tip:'fork',forkGap:1.35,
      stache:1,droop:.35},
    goatee:    {reach:.2,cheek:0,chinW:.56,drop:1.18,tip:'point',stache:.95,droop:.25},
    chinstrap: {reach:.92,cheek:.62,chinW:.84,drop:.52,tip:'round',stache:0,droop:0},
    chops:     {reach:1,cheek:1,chinW:0,drop:0,tip:'chops',stache:.92,droop:.8},
    bareFull:  {reach:1,cheek:1,chinW:1.04,drop:.92,tip:'round',stache:0,droop:0},
    bareSquare:{reach:.94,cheek:.64,chinW:1.34,drop:.78,tip:'square',stache:0,droop:0},
    bareSpade: {reach:.78,cheek:.8,chinW:.78,drop:1.12,tip:'point',stache:0,droop:0},
    bareForked:{reach:.96,cheek:.92,chinW:1.02,drop:1.08,tip:'fork',forkGap:1.35,
      stache:0,droop:0},
    bareGoatee:{reach:.2,cheek:0,chinW:.56,drop:1.18,tip:'point',stache:0,droop:0},
    bareChops: {reach:1,cheek:1,chinW:0,drop:0,tip:'chops',stache:0,droop:0},
    stache:    {reach:0,cheek:0,chinW:0,drop:0,tip:'none',stache:1.16,
      stacheThick:1,droop:.32,curl:.35},
    stachePencil:{reach:0,cheek:0,chinW:0,drop:0,tip:'none',stache:.88,
      stacheThick:.42,droop:.03,curl:0},
    stacheChevron:{reach:0,cheek:0,chinW:0,drop:0,tip:'none',stache:1.18,
      stacheThick:1.28,droop:.28,curl:0},
    stacheHandlebar:{reach:0,cheek:0,chinW:0,drop:0,tip:'none',stache:1.42,
      stacheThick:.78,droop:-.18,curl:1},
    stacheWalrus:{reach:0,cheek:0,chinW:0,drop:0,tip:'none',stache:1.35,
      stacheThick:1.48,droop:.92,curl:.12},
    stacheHorseshoe:{reach:0,cheek:0,chinW:0,drop:0,tip:'none',stache:1.12,
      stacheThick:1.08,droop:.62,curl:0,tails:1}
  };
  function cutOf(spec) {
    return BEARD[spec.beardCut]||BEARD.full;
  }
  /* The face silhouette edge at a height, so attachments sit on the
     head instead of beside it. The cheek span is not a chord: headPath
     bulges outward between eye and jaw, and anything placed against
     the straight interpolation lands ON the face. */
  function faceEdgeAt(f, y, s) {
    var wide=s<0?f.left:f.right;
    var jaw=s<0?f.jawL:f.jawR;
    if(y<=f.eyeY)return wide;
    if(y<=f.jawY){
      var t=clampV2((y-f.eyeY)/Math.max(1,f.jawY-f.eyeY),0,1);
      var bulge=((s<0?f.left-f.cheekL:f.cheekR-f.right)+3*f.u)*.4;
      return mixV2(wide,jaw,t)+s*Math.sin(t*Math.PI)*bulge;
    }
    return mixV2(jaw,f.chinX+s*f.chinSpan,
      clampV2((y-f.jawY)/Math.max(1,f.chinBottom-f.jawY),0,1));
  }
  /* Sideburns grow from the temple under the hair, run down in front of
     the ear on the face's own edge and flare over the jaw corner, with
     the chin left bare. The outer side overshoots the silhouette; the
     painter clips it to the head so it follows the face outline instead
     of floating on the cheek as a separate slab. */
  function chopsTop(f) {
    return f.eyeY-(f.eyeY-f.top)*.22;
  }
  function addChops(ctx, f) {
    var fw=f.right-f.left,side,jx,top=chopsTop(f);
    var mid=mixV2(f.eyeY,f.jawY,.6);
    for(side=-1;side<=1;side+=2){
      jx=side<0?f.jawL:f.jawR;
      ctx.moveTo(faceEdgeAt(f,top,side)+side*fw*.04,top);
      ctx.lineTo(faceEdgeAt(f,mid,side)+side*fw*.05,mid);
      ctx.lineTo(jx+side*fw*.05,f.jawY+fw*.02);
      /* the flare rounds off over the jaw corner, short of the mouth */
      ctx.quadraticCurveTo(mixV2(jx,f.chinX,.2),f.jawY+fw*.05,
        mixV2(jx,f.chinX,.32),mixV2(f.jawY,f.chinY,.25));
      ctx.quadraticCurveTo(faceEdgeAt(f,mid,side)-side*fw*.14,
        mixV2(mid,f.jawY,.45),faceEdgeAt(f,mid,side)-side*fw*.085,mid);
      ctx.quadraticCurveTo(faceEdgeAt(f,f.eyeY,side)-side*fw*.045,
        mixV2(top,mid,.4),faceEdgeAt(f,top,side)-side*fw*.03,top);
      ctx.closePath();
    }
  }
  function addBeard(ctx, f, len, c) {
    var fw=f.right-f.left;
    var hH=f.chinBottom-f.top;
    var top=f.mouthY-hH*.085+(1-c.cheek)*hH*.155;
    var lx=mixV2(f.chinX,faceEdgeAt(f,top,-1)-fw*.012,c.reach);
    var rx=mixV2(f.chinX,faceEdgeAt(f,top,1)+fw*.012,c.reach);
    var jlx=mixV2(f.chinX,f.jawL-fw*.025,c.reach);
    var jrx=mixV2(f.chinX,f.jawR+fw*.025,c.reach);
    var w=fw*.215*c.chinW;
    var jw=fw*.25*c.chinW;
    var d=len*c.drop;
    var bw=w*mixV2(1,.78,clampV2(d/(hH*.3),0,1));
    var mw=mixV2(w,bw,.5);
    var lip=mixV2(w*.85,fw*.215,c.reach);
    ctx.moveTo(lx,top);
    ctx.bezierCurveTo(mixV2(lx,jlx,.5)-fw*.012,mixV2(top,f.jawY,.45),
      jlx-fw*.006,f.jawY-hH*.03,jlx,f.jawY+hH*.035);
    ctx.bezierCurveTo(jlx+fw*.012,mixV2(f.jawY,f.chinY,.75),
      f.chinX-jw,f.chinY+d*.22,f.chinX-mw,f.chinY+d*.7);
    if(c.tip==='fork'){
      var forkGap=fw*.05*(c.forkGap||1);
      ctx.quadraticCurveTo(f.chinX-bw*.74,f.chinY+d*1.08,
        f.chinX-forkGap,f.chinY+d*1.12);
      ctx.quadraticCurveTo(f.chinX,f.chinY+d*.56,
        f.chinX+forkGap,f.chinY+d*1.12);
      ctx.quadraticCurveTo(f.chinX+bw*.74,f.chinY+d*1.08,
        f.chinX+mw,f.chinY+d*.7);
    }else if(c.tip==='point'){
      ctx.quadraticCurveTo(f.chinX-bw*.55,f.chinY+d*.96,f.chinX,f.chinY+d*1.3);
      ctx.quadraticCurveTo(f.chinX+bw*.55,f.chinY+d*.96,f.chinX+mw,f.chinY+d*.7);
    }else if(c.tip==='square'){
      ctx.quadraticCurveTo(f.chinX-bw*1.02,f.chinY+d*.94,f.chinX-bw*.9,f.chinY+d);
      ctx.lineTo(f.chinX+bw*.9,f.chinY+d);
      ctx.quadraticCurveTo(f.chinX+bw*1.02,f.chinY+d*.94,f.chinX+mw,f.chinY+d*.7);
    }else{
      ctx.quadraticCurveTo(f.chinX,f.chinY+d*1.06,f.chinX+mw,f.chinY+d*.7);
    }
    ctx.bezierCurveTo(f.chinX+jw,f.chinY+d*.22,
      jrx-fw*.012,mixV2(f.jawY,f.chinY,.75),jrx,f.jawY+hH*.035);
    ctx.bezierCurveTo(jrx+fw*.006,f.jawY-hH*.03,
      mixV2(rx,jrx,.5)+fw*.012,mixV2(top,f.jawY,.45),rx,top);
    ctx.quadraticCurveTo(f.mouthX+lip,f.mouthY-hH*.02,f.mouthX,f.mouthY+hH*.042);
    ctx.quadraticCurveTo(f.mouthX-lip,f.mouthY-hH*.02,lx,top);
    ctx.closePath();
  }
  function beardMask(ctx, f, len, c) {
    ctx.beginPath();
    if(c.tip==='chops')addChops(ctx,f);
    else if(c.tip!=='none')addBeard(ctx,f,len,c);
  }
  function paintBeard(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u,kind=spec.beardKind;
    if(kind!=='none'&&paintShape('beard',spec.beardCut,ctx,{layer:'beard',face:f,scaffold:scaffold,spec:spec,quality:q}))return;
    var c=cutOf(spec);
    if(kind==='none'||c.tip==='none')return;
    var rng=streamV2(spec.identity,'beard');
    var fw=f.right-f.left;
    var hH=f.chinBottom-f.top;
    var i,j,t;
    if(kind==='stubble'){
      /* a day's growth is shaped by the cut too */
      ctx.save();
      headPath(ctx,f);
      ctx.clip();
      beardMask(ctx,f,hH*.062,c);
      ctx.clip();
      /* a wash under the ticks, so the growth reads as a shaded jaw
         rather than scattered dirt */
      ctx.fillStyle=cssV2(spec.hair.deep,.14);
      ctx.fillRect(f.left-4*u,f.mouthY-hH*.2,fw+8*u,hH*.6);
      ink(ctx,.7*u,spec.hair.deep,.34,q);
      var ticks=q.fine?64:36;
      for(i=0;i<ticks;i++){
        var stx=mixV2(f.left+fw*.03,f.right-fw*.03,rng());
        var sty=mixV2(f.mouthY-hH*.125,f.chinY+hH*.06,rng());
        ctx.beginPath();
        ctx.moveTo(stx,sty);
        ctx.lineTo(stx+(rng()-.5)*1.4*u,sty+(1.3+rng())*u);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    var len=hH*(kind==='short'?.052:kind==='full'?.177:.354);
    /* a long beard tapers inside the card: run past the frame edge it
       clips into a slab with no tip */
    if(q.bottom){
      len=Math.min(len,(q.bottom-f.chinY-6*u)/Math.max(.5,c.drop*1.3));
    }
    var base=rgbMixV2(spec.hair.base,spec.hair.deep,.34);
    var lit=hairLit(spec,.26);
    if(spec.beardCut==='chinstrap'){
      /* Follow the face's own lower beziers and clip to the head. The
         old eye-high outer ribbon sat beyond those curves and read as a
         loose black harness. A real chinstrap begins on the lower cheek
         and turns with the jaw instead. */
      var strapTop=Math.max(f.eyeY+hH*.18,
        Math.min(f.jawY-4*u,f.mouthY-hH*.12));
      var outerInset=.35*u,topWidth=3.1*u,jawWidth=4.35*u;
      var chinWidth=5.15*u;
      var leftTop=faceEdgeAt(f,strapTop,-1)+outerInset;
      var rightTop=faceEdgeAt(f,strapTop,1)-outerInset;
      var band2=function () {
        ctx.beginPath();
        ctx.moveTo(leftTop,strapTop);
        ctx.quadraticCurveTo(faceEdgeAt(f,mixV2(strapTop,f.jawY,.55),-1)+
          outerInset,mixV2(strapTop,f.jawY,.55),f.jawL+outerInset,f.jawY+2*u);
        ctx.bezierCurveTo(f.jawL+(1+f.jawT*2)*u+outerInset,f.chinY-5*u,
          f.chinX-f.chinSpan+outerInset,f.chinBottom-outerInset,
          f.chinX,f.chinBottom-outerInset);
        ctx.bezierCurveTo(f.chinX+f.chinSpan-outerInset,
          f.chinBottom-outerInset,
          f.jawR-(1+f.jawT*2)*u-outerInset,f.chinY-5*u,
          f.jawR-outerInset,f.jawY+2*u);
        ctx.quadraticCurveTo(faceEdgeAt(f,mixV2(strapTop,f.jawY,.55),1)-
          outerInset,mixV2(strapTop,f.jawY,.55),rightTop,strapTop);
        ctx.lineTo(rightTop-topWidth,strapTop+1*u);
        ctx.quadraticCurveTo(faceEdgeAt(f,mixV2(strapTop,f.jawY,.55),1)-
          jawWidth,mixV2(strapTop,f.jawY,.55),f.jawR-jawWidth,f.jawY);
        ctx.bezierCurveTo(f.jawR-(1+f.jawT*2)*u-jawWidth,f.chinY-7*u,
          f.chinX+f.chinSpan-chinWidth,f.chinBottom-chinWidth,
          f.chinX,f.chinBottom-chinWidth);
        ctx.bezierCurveTo(f.chinX-f.chinSpan+chinWidth,
          f.chinBottom-chinWidth,
          f.jawL+(1+f.jawT*2)*u+jawWidth,f.chinY-7*u,
          f.jawL+jawWidth,f.jawY);
        ctx.quadraticCurveTo(faceEdgeAt(f,mixV2(strapTop,f.jawY,.55),-1)+
          jawWidth,mixV2(strapTop,f.jawY,.55),leftTop+topWidth,strapTop+1*u);
        ctx.closePath();
      };
      ctx.save();
      headPath(ctx,f);
      ctx.clip();
      band2();
      fillStrokeA(ctx,base,spec.hair.deep,1.2*u,.85,q);
      ctx.save();
      band2();
      ctx.clip();
      if(q.fine){
        var strapMid=mixV2(strapTop,f.jawY,.55);
        var strapLow=mixV2(f.jawY,f.chinBottom,.68);
        var edgeMid=(outerInset+jawWidth)*.5;
        var edgeLow=(outerInset+chinWidth)*.42;
        var centers=[
          [leftTop+topWidth*.5,strapTop],
          [faceEdgeAt(f,strapMid,-1)+edgeMid,strapMid],
          [f.jawL+edgeMid,f.jawY+1*u],
          [mixV2(f.jawL,f.chinX,.58)+edgeLow,strapLow],
          [f.chinX,f.chinBottom-(outerInset+chinWidth)*.5],
          [mixV2(f.jawR,f.chinX,.58)-edgeLow,strapLow],
          [f.jawR-edgeMid,f.jawY+1*u],
          [faceEdgeAt(f,strapMid,1)-edgeMid,strapMid],
          [rightTop-topWidth*.5,strapTop]
        ];
        for(i=0;i<28;i++){
          t=(i+.5)/28;
          var centerPos=t*(centers.length-1);
          var centerIndex=Math.min(centers.length-2,Math.floor(centerPos));
          var centerT=centerPos-centerIndex;
          var cxb=mixV2(centers[centerIndex][0],centers[centerIndex+1][0],
            centerT)+(rng()-.5)*.8*u;
          var cyb=mixV2(centers[centerIndex][1],centers[centerIndex+1][1],
            centerT)+(rng()-.5)*1.2*u;
          ink(ctx,.75*u,i%3?spec.hair.deep:hairLit(spec,.2),.45,q);
          ctx.beginPath();
          ctx.moveTo(cxb,cyb-2*u);
          ctx.lineTo(cxb+(rng()-.5)*1.4*u,cyb+1.8*u);
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.restore();
      return;
    }
    /* the mass gets what any large form gets: a lit plane toward the
       key, a core shadow away from it, a rim on the lit silhouette, and
       an edge against skin that is hair rather than vector */
    var topY=f.mouthY-hH*.085+(1-c.cheek)*hH*.145;
    var botY=f.chinY+len*c.drop;
    var jawMid=(f.jawY+f.chinY)*.5;
    var chopsClip=c.tip==='chops';
    if(chopsClip){
      ctx.save();
      headPath(ctx,f);
      ctx.clip();
    }
    beardMask(ctx,f,len,c);
    /* a thin band under a full beard's outline reads as a cut-out panel */
    if(chopsClip)fillStrokeA(ctx,base,spec.hair.deep,.9*u,.45,q);
    else fillStrokeA(ctx,base,spec.hair.deep,1.8*u,.9,q);
    ctx.save();
    beardMask(ctx,f,len,c);
    ctx.clip();
    var shX=f.chinX-spec.lightSide*fw*.3;
    softE(ctx,shX,jawMid,fw*.34,hH*.2,spec.hair.deep,.5);
    softE(ctx,f.chinX,botY-hH*.01,
      fw*.2*c.chinW,len*.5+hH*.03,spec.hair.deep,.42);
    if(c.tip!=='chops'){
      softRun(ctx,
        [[f.chinX+spec.lightSide*fw*.42,topY+hH*.02],
        [f.chinX+spec.lightSide*fw*.34,jawMid],
        [f.chinX+spec.lightSide*fw*.2,f.chinY],
        [f.chinX+spec.lightSide*fw*.08,botY-len*.5]],
        fw*.12,fw*.06,.34,.14,lit,9);
    }
    /* growth has a direction field: dark texture, then lit strands on
       the key side */
    if(c.tip==='chops'){
      /* strands run down the band and lean out over the jaw corner */
      var side2,chopTop=chopsTop(f);
      for(side2=-1;side2<=1;side2+=2){
        var pass2;
        for(pass2=0;pass2<2;pass2++){
          ink(ctx,.9*u,pass2?lit:spec.hair.deep,pass2?.42:.35,q);
          for(j=0;j<(q.fine?16:12);j++){
            t=rng();
            var by=mixV2(chopTop,f.jawY,t);
            var bandW=fw*mixV2(.07,.13,t);
            var bx=faceEdgeAt(f,by,side2)-side2*rng()*bandW;
            if(pass2&&side2*spec.lightSide<0)continue;
            ctx.beginPath();
            ctx.moveTo(bx,by);
            ctx.lineTo(bx-side2*(.3+t*1.2)*u,by+(3+rng()*3)*u);
            ctx.stroke();
          }
        }
      }
    }else{
      var pass;
      for(pass=0;pass<2;pass++){
        ink(ctx,.95*u,pass?lit:spec.hair.deep,pass?.42:.34,q);
        for(j=0;j<(pass?22:(q.fine?44:34));j++){
          t=rng();
          var y=mixV2(topY,botY,t);
          var span=mixV2((fw-fw*.1)*c.reach,fw*.26*c.chinW,t);
          var x=f.chinX+(rng()*2-1)*span*.5;
          if(pass&&(x-f.chinX)*spec.lightSide<0)continue;
          var toward=(f.chinX-x)*.16*(1-t*.5);
          var dl=(4+t*4)*u+t*len*.18+rng()*2*u;
          ctx.beginPath();
          ctx.moveTo(x,y);
          ctx.quadraticCurveTo(x+toward*.4+(rng()-.5)*1.6*u,y+dl*.5,
            x+toward+(rng()-.5)*1.8*u,y+dl);
          ctx.stroke();
        }
      }
      if(q.rich){
        /* Large renders: the beard falls in locks. Each lock is a dark
           parting line with a lit crest beside it on the key side, long
           enough to show the growth direction, so a dark beard reads as
           hair rather than a filled shape. */
        var crest=hairLit(spec,.6),lock;
        for(lock=0;lock<18;lock++){
          t=(lock+rng()*.8)/18;
          var ly=mixV2(topY+hH*.02,botY-len*.25,rng());
          var lspan=mixV2((fw-fw*.1)*c.reach,fw*.26*c.chinW,
            clampV2((ly-topY)/Math.max(1,botY-topY),0,1));
          var lx0=f.chinX+(t*2-1)*lspan*.46;
          var ldl=(9+rng()*7)*u+len*.12;
          var ltoward=(f.chinX-lx0)*.22;
          ink(ctx,.85*u,shadeV2(spec.hair.deep,-.2),.55,q);
          ctx.beginPath();
          ctx.moveTo(lx0,ly);
          ctx.quadraticCurveTo(lx0+ltoward*.3,ly+ldl*.55,lx0+ltoward,ly+ldl);
          ctx.stroke();
          if((lx0-f.chinX)*spec.lightSide>=-fw*.05){
            ink(ctx,1.05*u,crest,.34,q);
            ctx.beginPath();
            ctx.moveTo(lx0+spec.lightSide*1.6*u,ly+1*u);
            ctx.quadraticCurveTo(lx0+spec.lightSide*1.6*u+ltoward*.3,ly+ldl*.5,
              lx0+spec.lightSide*1.4*u+ltoward*.9,ly+ldl*.9);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
    /* the rim: the outline again, only where the key strikes it */
    ctx.save();
    ctx.beginPath();
    if(spec.lightSide>0)ctx.rect(f.cx,f.top,f.right-f.cx+fw*.3,hH*2);
    else ctx.rect(f.left-fw*.3,f.top,f.cx-f.left+fw*.3,hH*2);
    ctx.clip();
    beardMask(ctx,f,len,c);
    ink(ctx,1.1*u,lit,chopsClip?.22:.5,q);
    ctx.stroke();
    ctx.restore();
    if(chopsClip)ctx.restore();
    /* where the beard meets skin it is hair thinning out, not an edge */
    if(c.tip!=='chops'&&c.reach>.5){
      var side3;
      for(side3=-1;side3<=1;side3+=2){
        var ex2=f.chinX+side3*(f.right-f.chinX)*c.reach*.92;
        softRun(ctx,
          [[ex2,topY+hH*.012],
          [mixV2(ex2,f.chinX,.3),topY+hH*.04],
          [mixV2(ex2,f.chinX,.62),f.mouthY+hH*.016],
          [f.chinX+side3*fw*.1,f.mouthY+hH*.052]],
          fw*.035,fw*.025,.13,.06,base,8);
      }
      if(q.fine){
        for(i=0;i<14;i++){
          t=(i+.5)/14;
          var sideT=i&1?1:-1;
          var tx=f.chinX+sideT*mixV2(fw*.12,(f.right-f.chinX)*c.reach*.9,t);
          var ty=mixV2(f.mouthY+hH*.04,topY+hH*.015,t);
          ink(ctx,.75*u,i%3?base:spec.hair.deep,.3+rng()*.25,q);
          ctx.beginPath();
          ctx.moveTo(tx,ty);
          ctx.lineTo(tx+(rng()-.5)*2*u-sideT*u,ty-(1.5+rng()*2.5)*u);
          ctx.stroke();
        }
      }
    }
    /* the cut's signature marks sit on top of the texture */
    if(c.tip==='fork'){
      var df=len*c.drop;
      var forkMark=fw*.045*(c.forkGap||1);
      ctx.fillStyle=cssV2(spec.skin.base);
      ctx.beginPath();
      ctx.moveTo(f.chinX-forkMark,f.chinY+df*.7);
      ctx.quadraticCurveTo(f.chinX,f.chinY+df*.55,
        f.chinX+forkMark,f.chinY+df*.7);
      ctx.lineTo(f.chinX,f.chinY+df*1.08);
      ctx.closePath();
      ctx.fill();
      ink(ctx,.7*u,spec.skin.deep,.4,q);
      ctx.beginPath();
      ctx.moveTo(f.chinX,f.chinY+df*.61);
      ctx.lineTo(f.chinX,f.chinY+df*1.02);
      ctx.stroke();
    }
    if(c.tip==='point'||c.tip==='fork'){
      ink(ctx,.7*u,spec.hair.deep,.4,q);
      ctx.beginPath();
      ctx.moveTo(f.chinX,f.mouthY+hH*.06);
      ctx.quadraticCurveTo(f.chinX+1*u,f.chinY,
        f.chinX,f.chinY+len*c.drop*.7);
      ctx.stroke();
    }
    if(c.tip==='square'){
      ink(ctx,.9*u,lit,.3,q);
      ctx.beginPath();
      ctx.moveTo(f.chinX-fw*.165*c.chinW,f.chinY+len*c.drop*.9);
      ctx.quadraticCurveTo(f.chinX,f.chinY+len*c.drop*.96,
        f.chinX+fw*.165*c.chinW,f.chinY+len*c.drop*.9);
      ctx.stroke();
    }
    /* a long beard does not end in a hem: a few hairs carry past */
    if(len>hH*.1&&c.tip!=='chops'&&c.tip!=='square'&&q.fine){
      var tipW=fw*.215*c.chinW*
        mixV2(1,.78,clampV2(len*c.drop/(hH*.3),0,1));
      for(i=0;i<5;i++){
        t=(i+.5)/5;
        var lxp=f.chinX+(t*2-1)*tipW*.72;
        var lyp=botY-Math.abs(t*2-1)*hH*.022;
        ink(ctx,1.1*u,i&1?base:spec.hair.deep,.7,q);
        ctx.beginPath();
        ctx.moveTo(lxp,lyp-3.5*u);
        ctx.quadraticCurveTo(lxp+(rng()-.5)*1.4*u,lyp,
          lxp+(rng()-.5)*2*u,lyp+(1.2+rng()*1.6)*u);
        ctx.stroke();
      }
    }
  }
  function paintMustache(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u;
    if(spec.beardKind!=='none'&&paintShape('beard',spec.beardCut,ctx,{layer:'moustache',face:f,scaffold:scaffold,spec:spec,quality:q}))return;
    var c=cutOf(spec);
    if(spec.beardKind==='none'||spec.beardKind==='stubble'||!c.stache)return;
    var s=c.stache;
    var fw=f.right-f.left;
    var hH=f.chinBottom-f.top;
    var color=rgbMixV2(spec.hair.base,spec.hair.deep,.34);
    var lit=hairLit(spec,.28);
    var solo=c.tip==='none';
    var thick=(solo?1.55:1)*(c.stacheThick||1);
    var W=fw*(solo?.23:.185)*s;
    var T=hH*.054*thick;
    var tipY=f.mouthY-hH*.01+hH*.073*c.droop;
    var side;
    for(side=-1;side<=1;side+=2){
      ctx.beginPath();
      ctx.moveTo(f.mouthX+side*fw*.01,f.mouthY-T);
      ctx.bezierCurveTo(f.mouthX+side*W*.5,f.mouthY-T*1.34,
        f.mouthX+side*W*.86,f.mouthY-T*.96,f.mouthX+side*W,tipY);
      ctx.bezierCurveTo(f.mouthX+side*W*.57,
        f.mouthY-(solo?hH*.026:hH*.006),
        f.mouthX+side*W*.29,f.mouthY-(solo?hH*.005:-hH*.006),
        f.mouthX+side*fw*.01,f.mouthY-T*.38);
      ctx.closePath();
      ctx.fillStyle=cssV2(color);
      ctx.fill();
      fade(ctx,1.1*u,lit,f.mouthX,0,f.mouthX+side*W,0,
        .1,.12,side*spec.lightSide>0?.6:.28,q);
      ctx.beginPath();
      ctx.moveTo(f.mouthX+side*fw*.02,f.mouthY-T*.92);
      ctx.quadraticCurveTo(f.mouthX+side*W*.55,f.mouthY-T*1.22,
        f.mouthX+side*W*.9,f.mouthY-T*.55);
      ctx.stroke();
      if(q.fine){
        ink(ctx,.7*u,lit,.4,q);
        var mi;
        for(mi=0;mi<3;mi++){
          var mt=(mi+1)/3.5;
          ctx.beginPath();
          ctx.moveTo(f.mouthX+side*(fw*.033+W*.64*mt),
            f.mouthY-T*1.04+mt*hH*.015);
          ctx.quadraticCurveTo(f.mouthX+side*(fw*.066+W*.71*mt),
            f.mouthY-T*.77,
            f.mouthX+side*(fw*.082+W*.71*mt),
            f.mouthY-hH*.027+mt*c.droop*hH*.031);
          ctx.stroke();
        }
      }
      if(solo&&c.curl){
        ink(ctx,1.5*u,color,1,q);
        ctx.beginPath();
        ctx.moveTo(f.mouthX+side*W*.96,tipY-hH*.004);
        ctx.quadraticCurveTo(f.mouthX+side*W*(1.04+.07*c.curl),
          tipY+hH*(.006-.012*c.curl),
          f.mouthX+side*W*(1.02+.05*c.curl),
          tipY-hH*(.006+.025*c.curl));
        ctx.stroke();
      }else if(c.droop>.6){
        ink(ctx,1.2*u,color,.95,q);
        ctx.beginPath();
        ctx.moveTo(f.mouthX+side*W*.97,tipY-hH*.008);
        ctx.quadraticCurveTo(f.mouthX+side*W*1.04,tipY+hH*.021,
          f.mouthX+side*W*.99,tipY+hH*.044);
        ctx.stroke();
      }
    }
    if(c.tails){
      ctx.save();
      ctx.lineCap='round';
      ink(ctx,T*.72,color,1,q);
      for(side=-1;side<=1;side+=2){
        ctx.beginPath();
        ctx.moveTo(f.mouthX+side*W*.82,tipY-T*.15);
        ctx.bezierCurveTo(f.mouthX+side*W*.92,tipY+hH*.04,
          f.mouthX+side*W*.86,tipY+hH*.12,
          f.mouthX+side*W*.78,tipY+hH*.19);
        ctx.stroke();
      }
      ctx.restore();
    }
    ink(ctx,.7*u,spec.hair.deep,.5,q);
    ctx.beginPath();
    ctx.moveTo(f.mouthX,f.mouthY-T*1.04);
    ctx.lineTo(f.mouthX,f.mouthY-hH*.025);
    ctx.stroke();
  }
  /* a handful of hairs crossing the hairline is the whole difference
     between hair and a helmet rim */
  function fringeWisps(ctx, f, spec, rng, y, n, q) {
    if(!q.fine)return;
    var i,u=f.u;
    for(i=0;i<n;i++){
      var t=(i+.5)/n;
      var x=mixV2(f.left+4*u,f.right-4*u,t)+(rng()-.5)*4*u;
      var dy=(2.5+rng()*4)*u;
      ink(ctx,.8*u,i&1?spec.hair.deep:spec.hair.base,.42+rng()*.2,q);
      ctx.beginPath();
      ctx.moveTo(x,y-5*u);
      ctx.quadraticCurveTo(x+(rng()-.5)*2.4*u,y,
        x+(rng()-.5)*4*u,y+dy);
      ctx.stroke();
    }
  }
  /* Hair sits on the head, so it shades the forehead just under its edge.
     Without it the fringe read as a cut-out laid on flat skin. */
  function hairEdgeY(f, style) {
    var u=f.u;
    return style==='crop'||style==='sweptBack'||style==='tiedBack'
      ? f.hairY-2*u : (style==='bowl' ? f.hairY+8*u : f.hairY+3*u);
  }
  function paintHairShadow(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u,style=spec.hairStyle;
    if(paintShape('hair',style,ctx,{layer:'shadow',face:f,scaffold:scaffold,spec:spec,quality:q}))return;
    if(style==='bald'||style==='receding'||style==='tonsure')return;
    var edge=hairEdgeY(f,style),fw=f.right-f.left;
    ctx.save();
    headPath(ctx,f);
    ctx.clip();
    softE(ctx,f.cx-spec.lightSide*fw*.06,edge+2.5*u,fw*.6,(q.icon?4:6.5)*u,
      spec.skin.deep,q.icon?.22:.34);
    softE(ctx,f.cx-spec.lightSide*fw*.3,edge+5*u,fw*.3,9*u,spec.skin.shadow,.18);
    ctx.restore();
  }
  /* Large renders only: a broad sheen band across the crown toward the
     key and strands that run from the crown to the hair's edge. Dark hair
     gets the strongest lift, since its own light tone barely clears it. */
  function paintHairSheen(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u,style=spec.hairStyle,lx=spec.lightSide;
    if(paintShape('hair',style,ctx,{layer:'sheen',face:f,scaffold:scaffold,spec:spec,quality:q}))return;
    if(style==='bald'||style==='receding'||style==='tonsure')return;
    var rng=streamV2(spec.identity,'hair-sheen');
    var edge=hairEdgeY(f,style),top=f.top-5*u,i,t,x0,y0,x1,y1;
    var half=lx>0?f.halfR:f.halfL;
    ctx.save();
    capPath(ctx,f,style);
    ctx.clip();
    softE(ctx,f.cx+lx*half*.32,mixV2(top,edge,.36),half*.62,(edge-top)*.17,
      hairLit(spec,.5),.22,lx*.28);
    if(style!=='curly'){
      for(i=0;i<46;i++){
        t=rng();
        var lit=i%3===0;
        x1=mixV2(f.left-2*u,f.right+2*u,t);
        if(lit&&(x1-f.cx)*lx<-half*.2)continue;
        x0=f.crownX+(t-.5)*half*.5;
        y0=top+(2+rng()*4)*u;
        y1=mixV2(edge,f.eyeY-6*u,Math.pow(Math.abs(t*2-1),2))+(rng()-.5)*3*u;
        ink(ctx,(lit?.7:.6)*u,lit?hairLit(spec,.48):spec.hair.deep,
          lit?.24:.32,q);
        ctx.beginPath();
        ctx.moveTo(x0,y0);
        ctx.quadraticCurveTo(mixV2(x0,x1,.55)+(x1-f.cx)*.18,mixV2(y0,y1,.32),x1,y1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function paintFrontHair(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u,style=spec.hairStyle;
    if(paintShape('hair',style,ctx,{layer:'front',face:f,scaffold:scaffold,spec:spec,quality:q}))return;
    var rng=streamV2(spec.identity,'hair');
    var i;
    if(style==='bald')return;
    if(style==='receding'||style==='tonsure'){
      /* what is left is close-cropped side patches */
      var high=style==='tonsure'?f.top+18*u:f.hairY-5*u;
      var side;
      for(side=-1;side<=1;side+=2){
        var edge=side<0?f.left:f.right;
        var hw=side<0?f.halfL:f.halfR;
        ctx.beginPath();
        ctx.moveTo(edge,f.eyeY+4*u);
        ctx.bezierCurveTo(edge+side*3*u,high+12*u,
          f.cx+side*hw*.62,high,f.cx+side*hw*.42,high+3*u);
        ctx.lineTo(f.cx+side*hw*.63,high+11*u);
        ctx.quadraticCurveTo(edge-side*3*u,f.hairY+10*u,edge,f.eyeY+4*u);
        ctx.closePath();
        fillStrokeA(ctx,spec.hair.base,spec.hair.deep,1.5*u,.85,q);
        if(q.fine){
          ctx.save();
          ctx.clip();
          ink(ctx,.7*u,spec.hair.deep,.5,q);
          for(i=0;i<9;i++){
            var tx=edge+side*rng()*9*u;
            var ty=mixV2(high+4*u,f.eyeY+2*u,rng());
            ctx.beginPath();
            ctx.moveTo(tx,ty);
            ctx.lineTo(tx+side*(1+rng())*u,ty+(1.5+rng()*2)*u);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      return;
    }
    capPath(ctx,f,style);
    fillStrokeA(ctx,spec.hair.base,spec.hair.deep,1.8*u,.9,q);
    /* curly hair is a silhouette of ringlets, not a cap with bumps */
    if(style==='curly'){
      for(i=0;i<11;i++){
        var ct=i/10;
        var cx2=mixV2(f.left+2*u,f.right-2*u,ct);
        var arch=1-Math.pow(ct*2-1,2);
        var cy2=mixV2(f.hairY-1*u,f.top-5*u,arch)+(rng()-.5)*3*u;
        fEll(ctx,cx2,cy2,(6+rng()*2)*u,(5+rng()*2)*u,
          i&1?spec.hair.base:spec.hair.light);
        ink(ctx,1*u,spec.hair.deep,.55,q);
        ctx.beginPath();
        ctx.arc(cx2,cy2,(3+rng()*2)*u,.1,TAU*.82);
        ctx.stroke();
        ink(ctx,.8*u,spec.hair.light,.6,q);
        ctx.beginPath();
        ctx.arc(cx2-1*u,cy2-1*u,(1.6+rng()*1.4)*u,Math.PI*.9,Math.PI*1.9);
        ctx.stroke();
      }
      for(i=0;i<7;i++){
        fEll(ctx,mixV2(f.left+4*u,f.right-4*u,i/6)+(rng()-.5)*2*u,
          f.hairY+3*u+rng()*2*u,(2.6+rng())*u,(2.2+rng())*u,
          i&1?spec.hair.base:spec.hair.deep);
      }
    }
    ctx.save();
    capPath(ctx,f,style);
    ctx.clip();
    /* the underside sits dark against the fringe, the crown carries one
       broad sheen set toward the light */
    ink(ctx,2.6*u,spec.hair.deep,.3,q);
    ctx.beginPath();
    ctx.moveTo(f.left+2*u,f.hairY+3*u);
    ctx.quadraticCurveTo(f.cx,f.hairY+8*u,f.right-2*u,f.hairY+3*u);
    ctx.stroke();
    softE(ctx,f.cx+spec.lightSide*9*u,f.top+8*u,
      (f.right-f.left)*.4,5.5*u,spec.hair.light,.34);
    softE(ctx,f.cx+spec.lightSide*f.halfR*.45,f.top+16*u,
      f.halfR*.5,4*u,hairLit(spec,.42),.3);
    /* strand work is per style: every cut combs its own way */
    if(style==='crop'){
      if(q.fine){
        ink(ctx,.8*u,spec.hair.deep,.55,q);
        for(i=0;i<13;i++){
          var fx=mixV2(f.left+3*u,f.right-3*u,(i+.5)/13);
          var fy=f.hairY+1*u+Math.sin(i*2.7)*1.5*u;
          ctx.beginPath();
          ctx.moveTo(fx,fy-(3+rng()*2)*u);
          ctx.lineTo(fx+(rng()-.5)*1.5*u,fy+(1.5+rng()*1.5)*u);
          ctx.stroke();
        }
      }
      ink(ctx,.75*u,spec.hair.light,.4,q);
      for(i=0;i<8;i++){
        var cxx=mixV2(f.left+5*u,f.right-5*u,rng());
        ctx.beginPath();
        ctx.moveTo(cxx,f.top+(4+rng()*4)*u);
        ctx.quadraticCurveTo(cxx+(f.cx-cxx)*.2,f.hairY-6*u,
          cxx+(f.cx-cxx)*.12,f.hairY-1*u);
        ctx.stroke();
      }
    }else if(style==='bowl'){
      ink(ctx,.9*u,spec.hair.deep,.58,q);
      for(i=0;i<12;i++){
        var bowlT=(i+.5)/12;
        var bowlX=mixV2(f.left+3*u,f.right-3*u,bowlT);
        ctx.beginPath();
        ctx.moveTo(bowlX,f.top+(4+Math.abs(bowlT-.5)*8)*u);
        ctx.quadraticCurveTo(bowlX+(rng()-.5)*2*u,f.hairY+1*u,
          bowlX+(rng()-.5)*1.2*u,f.hairY+7*u);
        ctx.stroke();
      }
    }else if(style==='sweptBack'){
      ink(ctx,1*u,spec.hair.light,.5,q);
      for(i=0;i<10;i++){
        var sweptT=(i+.5)/10;
        var sweptX=mixV2(f.left+4*u,f.right-4*u,sweptT);
        ctx.beginPath();
        ctx.moveTo(sweptX,f.hairY-1*u);
        ctx.bezierCurveTo(sweptX+(sweptX-f.cx)*.15,f.top+13*u,
          f.crownX+(sweptX-f.cx)*.38,f.top+5*u,
          f.crownX+(sweptX-f.cx)*.52,f.top-2*u);
        ctx.stroke();
      }
    }else if(style==='shoulderWaves'){
      ink(ctx,.9*u,spec.hair.light,.46,q);
      for(i=0;i<9;i++){
        var shoulderX=mixV2(f.left+4*u,f.right-4*u,(i+.5)/9);
        ctx.beginPath();
        ctx.moveTo(shoulderX,f.top+4*u);
        ctx.quadraticCurveTo(shoulderX+(f.cx-shoulderX)*.1,
          f.hairY-5*u,shoulderX+(rng()-.5)*2*u,f.hairY+4*u);
        ctx.stroke();
      }
    }else if(style==='tiedBack'){
      ink(ctx,.9*u,spec.hair.light,.5,q);
      for(i=0;i<10;i++){
        var tiedX=mixV2(f.left+3*u,f.right-3*u,(i+.5)/10);
        ctx.beginPath();
        ctx.moveTo(tiedX,f.hairY-1*u);
        ctx.quadraticCurveTo(mixV2(tiedX,f.crownX,.65),f.top+4*u,
          f.crownX+(tiedX-f.cx)*.12,f.top-3*u);
        ctx.stroke();
      }
    }else if(style==='crownBraid'){
      ink(ctx,.9*u,spec.hair.deep,.45,q);
      for(i=0;i<8;i++){
        var crownX=mixV2(f.left+5*u,f.right-5*u,(i+.5)/8);
        ctx.beginPath();
        ctx.moveTo(crownX,f.hairY+1*u);
        ctx.quadraticCurveTo(crownX+(f.cx-crownX)*.25,f.top+7*u,
          f.crownX+(crownX-f.cx)*.18,f.top+1*u);
        ctx.stroke();
      }
    }else if(style==='sidePart'){
      var part=f.cx+f.halfR*.28;
      ink(ctx,.85*u,spec.hair.light,.5,q);
      for(i=0;i<7;i++){
        var t4=(i+.5)/7;
        ctx.beginPath();
        ctx.moveTo(part-1*u,f.top+(3+t4*10)*u);
        ctx.quadraticCurveTo(mixV2(part,f.left,.45),f.top+(8+t4*7)*u,
          mixV2(part,f.left+4*u,.82),f.hairY+(-1+t4*2.5)*u);
        ctx.stroke();
      }
      ink(ctx,.8*u,spec.hair.deep,.45,q);
      for(i=0;i<4;i++){
        var t7=(i+.5)/4;
        ctx.beginPath();
        ctx.moveTo(part+1*u,f.top+(3+t7*9)*u);
        ctx.quadraticCurveTo(mixV2(part,f.right,.4),f.top+(7+t7*7)*u,
          mixV2(part,f.right-3*u,.8),f.hairY+t7*2*u);
        ctx.stroke();
      }
    }else if(style==='bun'){
      ink(ctx,.8*u,spec.hair.light,.45,q);
      for(i=0;i<9;i++){
        var sx=mixV2(f.left+3*u,f.right-3*u,(i+.5)/9);
        ctx.beginPath();
        ctx.moveTo(sx,f.hairY+2*u);
        ctx.quadraticCurveTo(mixV2(sx,f.crownX,.5),f.top+8*u,
          f.crownX+(sx-f.cx)*.1,f.top-3*u);
        ctx.stroke();
      }
    }else if(style==='braids'){
      ink(ctx,1.1*u,spec.hair.deep,.72,q);
      ctx.beginPath();
      ctx.moveTo(f.crownX,f.top+1*u);
      ctx.quadraticCurveTo(f.cx+1*u,f.top+15*u,f.cx,f.hairY-3*u);
      ctx.stroke();
      ink(ctx,.8*u,spec.hair.light,.44,q);
      var bs;
      for(bs=-1;bs<=1;bs+=2){
        ctx.beginPath();
        ctx.moveTo(f.crownX+bs*2*u,f.top+5*u);
        ctx.quadraticCurveTo(f.cx+bs*f.halfL*.38,f.top+16*u,
          f.cx+bs*f.halfL*.62,f.hairY+1*u);
        ctx.stroke();
      }
    }else if(style==='longLoose'){
      ink(ctx,.85*u,spec.hair.light,.42,q);
      for(i=0;i<8;i++){
        var sx2=mixV2(f.left+4*u,f.right-4*u,(i+.5)/8);
        ctx.beginPath();
        ctx.moveTo(sx2,f.top+4*u);
        ctx.quadraticCurveTo(sx2+(f.cx-sx2)*.14,f.hairY-5*u,
          sx2+(f.cx-sx2)*.06+(rng()-.5)*2*u,f.hairY+4*u);
        ctx.stroke();
      }
    }else if(style==='curly'){
      for(i=0;i<6;i++){
        ink(ctx,.8*u,i&1?spec.hair.light:spec.hair.deep,.5,q);
        ctx.beginPath();
        ctx.arc(mixV2(f.left+6*u,f.right-6*u,rng()),
          mixV2(f.top+6*u,f.hairY-4*u,rng()),
          (1.8+rng()*1.6)*u,rng()*TAU,rng()*TAU+TAU*.55);
        ctx.stroke();
      }
    }
    ctx.restore();
    if(style==='sidePart'){
      /* the part is a strip of scalp with the mass pressed off it */
      var partX=f.cx+f.halfR*.25;
      ink(ctx,1*u,shadeV2(spec.skin.base,-.02),.75,q);
      ctx.beginPath();
      ctx.moveTo(partX,f.top+2*u);
      ctx.quadraticCurveTo(partX-2*u,f.top+16*u,partX-5*u,f.hairY-1*u);
      ctx.stroke();
      ink(ctx,1.5*u,spec.hair.deep,.75,q);
      ctx.beginPath();
      ctx.moveTo(partX+1.2*u,f.top+2*u);
      ctx.quadraticCurveTo(partX-.8*u,f.top+16*u,partX-3.8*u,f.hairY-1*u);
      ctx.stroke();
    }
    if(style==='bowl'){
      ink(ctx,1.2*u,spec.hair.deep,.75,q);
      ctx.beginPath();
      ctx.moveTo(f.left+4*u,f.hairY+7*u);
      for(i=1;i<=8;i++){
        var bowlEdge=mixV2(f.left+4*u,f.right-4*u,i/8);
        ctx.quadraticCurveTo(bowlEdge-3*u,
          f.hairY+(i%2?9:6)*u,bowlEdge,f.hairY+7*u);
      }
      ctx.stroke();
    }
    if(style==='crownBraid'){
      var braidCount=11;
      for(i=0;i<braidCount;i++){
        var braidT=i/(braidCount-1);
        var braidX=mixV2(f.left+5*u,f.right-5*u,braidT);
        var braidArch=1-Math.pow(braidT*2-1,2);
        var braidY=mixV2(f.hairY-1*u,f.top+3*u,braidArch);
        fEll(ctx,braidX,braidY,4.6*u,3.4*u,
          i&1?spec.hair.base:hairLit(spec,.18));
        ink(ctx,.8*u,spec.hair.deep,.62,q);
        ctx.beginPath();
        ctx.ellipse(braidX,braidY,4.6*u,3.4*u,
          (i&1?.45:-.45),0,TAU);
        ctx.stroke();
      }
    }
    var hH=f.chinBottom-f.top;
    if(style==='longLoose'){
      /* the lock in front of the shoulder is a mass with its own
         silhouette, one crease and one lit ridge, ending in a point */
      var s;
      for(s=-1;s<=1;s+=2){
        var hw2=s<0?f.halfL:f.halfR;
        var N=11,ps=[],hs=[],le=[],re=[],k,t;
        for(k=0;k<N;k++){
          t=k/(N-1);
          ps.push([f.cx+s*(hw2*.84+hH*
            (.012+Math.sin(t*Math.PI*.9)*.075+t*.055)),
            f.top+hH*.05+t*hH*.95]);
          hs.push(hH*.054*Math.sin(Math.pow(t,.62)*Math.PI)+hH*.004);
        }
        for(k=0;k<N;k++){
          le.push([ps[k][0]-hs[k],ps[k][1]]);
          re.push([ps[k][0]+hs[k],ps[k][1]]);
        }
        fallPath(ctx,ps,hs);
        ctx.fillStyle=cssV2(hairLit(spec,.07));
        ctx.fill();
        ctx.save();
        fallPath(ctx,ps,hs);
        ctx.clip();
        var pa=ps[2],pb=ps[N-3];
        fade(ctx,1.4*u,spec.hair.deep,pa[0],pa[1],pb[0],pb[1],0,.06,.34,q);
        ctx.beginPath();
        ctx.moveTo(pa[0]-s*hs[2]*.25,pa[1]);
        ctx.quadraticCurveTo(ps[5][0]-s*hs[5]*.35,ps[5][1],
          pb[0]-s*hs[N-3]*.25,pb[1]);
        ctx.stroke();
        ctx.restore();
        var inner=s<0?re:le;
        var outer=s<0?le:re;
        fade(ctx,1.4*u,spec.hair.deep,inner[1][0],inner[1][1],
          inner[N-1][0],inner[N-1][1],.12,.04,.7,q);
        ctx.beginPath();
        edgeThrough(ctx,inner,true);
        ctx.stroke();
        if(s*spec.lightSide>0){
          fade(ctx,1.3*u,hairLit(spec,.34),outer[1][0],outer[1][1],
            outer[N-1][0],outer[N-1][1],.06,.04,.58,q);
        }else{
          fade(ctx,1.2*u,spec.hair.deep,outer[1][0],outer[1][1],
            outer[N-1][0],outer[N-1][1],.08,.04,.45,q);
        }
        ctx.beginPath();
        edgeThrough(ctx,outer,true);
        ctx.stroke();
      }
      fringeWisps(ctx,f,spec,rng,f.hairY+3*u,7,q);
    }
    if(style==='bun'||style==='curly'||style==='shoulderWaves'){
      fringeWisps(ctx,f,spec,rng,f.hairY+3*u,6,q);
    }
    if(style==='braids'){
      /* loose wisps at the temple before the ropes begin */
      ink(ctx,.7*u,spec.hair.base,.6,q);
      var ws;
      for(ws=-1;ws<=1;ws+=2){
        var hw3=ws<0?f.halfL:f.halfR;
        ctx.beginPath();
        ctx.moveTo(f.cx+ws*(hw3-7*u),f.hairY+2*u);
        ctx.quadraticCurveTo(f.cx+ws*(hw3-3*u),f.eyeY-2*u,
          f.cx+ws*(hw3-10*u),f.eyeY+7*u);
        ctx.stroke();
      }
      fringeWisps(ctx,f,spec,rng,f.hairY+1*u,5,q);
      /* the ropes themselves hang from the back pass, behind the head */
    }
  }
  /* ---------- headwear ----------
     Every offset is in head units so a piece sits on the skull at any
     framing. Veils and hoods FRAME the face: the dome ends at the
     hairline and what hangs falls behind the head in the back-costume
     pass, never over the features. */
  function hwKnobs(f, spec) {
    return {u:f.u,hh:f.chinBottom-f.top,fit:spec.hwFit,
      drop:(spec.hwFit-.5)*11*f.u,vol:spec.hwVolume,
      lift:mixV2(.5,1.6,spec.hwVolume),drape:spec.hwDrape,
      fall:mixV2(.4,1.5,spec.hwDrape),trim:spec.hwTrim,
      studs:spec.hwTrim<.22?0:spec.hwTrim<.62?1:2};
  }
  function domePath(ctx, f, yBot, lift) {
    var u=f.u;
    lift*=u;
    ctx.beginPath();
    ctx.moveTo(f.left-2*u,yBot);
    ctx.bezierCurveTo(f.left-2*u,f.top+12*u,
      f.crownX-18*u,f.top-lift,f.crownX,f.top-lift);
    ctx.bezierCurveTo(f.crownX+18*u,f.top-lift,
      f.right+2*u,f.top+12*u,f.right+2*u,yBot);
    ctx.quadraticCurveTo(f.cx,yBot-6*u,f.left-2*u,yBot);
    ctx.closePath();
  }
  function band(ctx, f, y, height, color, edge, q) {
    var u=f.u;
    height*=u;
    ctx.beginPath();
    ctx.moveTo(f.left-3*u,y);
    ctx.quadraticCurveTo(f.cx,y-6*u,f.right+3*u,y);
    ctx.lineTo(f.right+2*u,y+height);
    ctx.quadraticCurveTo(f.cx,y+height-5*u,f.left-2*u,y+height);
    ctx.closePath();
    fillStrokeA(ctx,color,edge||shadeV2(color,-.25),1.3*u,.76,q);
  }
  /* a brim is an ellipse the head sits in; tilt lifts the front edge */
  function brimPath(ctx, f, y, out, tilt) {
    var u=f.u;
    var l=f.left-out*u,r=f.right+out*u;
    ctx.beginPath();
    ctx.moveTo(l,y);
    ctx.quadraticCurveTo(f.cx,y+(12-tilt)*u,r,y);
    ctx.quadraticCurveTo(f.cx,y-(8+tilt)*u,l,y);
    ctx.closePath();
  }
  /* a fur band is a band with the pile showing */
  function furBand(ctx, f, y, h, color, q) {
    var u=f.u,i,n=10,t,x,yb;
    band(ctx,f,y,h,color,shadeV2(color,-.32),q);
    for(i=0;i<=n;i++){
      t=i/n;
      x=mixV2(f.left-2*u,f.right+2*u,t);
      yb=y+h*u-Math.sin(t*Math.PI)*4*u;
      fEll(ctx,x,yb,3.6*u,2.7*u,
        i&1?color:shadeV2(color,.12),.95);
    }
    if(!q.fine)return;
    ink(ctx,.8*u,shadeV2(color,-.34),.45,q);
    for(i=0;i<n;i++){
      t=(i+.5)/n;
      x=mixV2(f.left-1*u,f.right+1*u,t);
      ctx.beginPath();
      ctx.moveTo(x,y+2*u);
      ctx.lineTo(x+(i&1?1.6:-1.6)*u,y+h*u-1*u);
      ctx.stroke();
    }
  }
  /* crossed diagonals, which is a net as soon as there are enough */
  function netFill(ctx, f, y0, y1, step, color, q) {
    var u=f.u,x,span=y1-y0;
    ink(ctx,.7*u,color,.5,q);
    for(x=f.left-span-8*u;x<f.right+span+8*u;x+=step){
      ctx.beginPath();
      ctx.moveTo(x,y0);ctx.lineTo(x+span,y1);
      ctx.moveTo(x,y1);ctx.lineTo(x+span,y0);
      ctx.stroke();
    }
  }
  /* Five graduated points over four valleys, the centre standing
     tallest; a fleuron rounds the same tips. The reference's four fat
     points were dainty on its small head, but ornament scales by
     DENSITY, not magnification: blown up with the face they read as
     mitten fingers. */
  function crownRim(ctx, f, y, rise, round) {
    var u=f.u,n=5;
    var i,t,tx,ty,vx;
    ctx.beginPath();
    ctx.moveTo(f.left-3*u,y+5*u);
    for(i=0;i<n;i++){
      t=i/(n-1);
      tx=mixV2(f.left,f.right,t);
      ty=y-(11+8*Math.sin(t*Math.PI))*u*rise;
      if(round){
        ctx.quadraticCurveTo(tx-3*u,ty-2*u,tx,ty);
        ctx.quadraticCurveTo(tx+3*u,ty-2*u,tx+2.2*u,y-2*u);
      }else{
        ctx.lineTo(tx,ty);
      }
      if(i<n-1){
        vx=mixV2(f.left,f.right,(i+.5)/(n-1));
        ctx.lineTo(vx,y-4*u);
      }
    }
    ctx.lineTo(f.right+3*u,y+5*u);
    ctx.closePath();
  }
  function hoodEdge(ctx, f, K, wide) {
    var u=K.u;
    ctx.beginPath();
    ctx.moveTo(f.left-5*u,f.jawY+12*u);
    ctx.bezierCurveTo(f.left-18*u*wide,f.eyeY-18*u,
      f.left-8*u,f.top-8*u*K.lift,f.cx,f.top-13*u*K.lift);
    ctx.bezierCurveTo(f.right+8*u,f.top-8*u*K.lift,
      f.right+18*u*wide,f.eyeY-18*u,f.right+5*u,f.jawY+12*u);
  }
  function hwCirclet(ctx, f, spec, K, vr, q) {
    var u=K.u,y=f.hairY+1*u+K.drop;
    band(ctx,f,y-1*u,5,GOLD,shadeV2(GOLD,-.3),q);
    if(vr==='gemmed'&&K.studs){
      gemDot(ctx,f.cx-f.halfR*.52,y+1.4*u,1.7*u,[136,62,58],q);
      gemDot(ctx,f.cx+f.halfR*.52,y+1.4*u,1.7*u,[136,62,58],q);
      gemDot(ctx,f.cx,y,2.6*u,[42,104,108],q);
    }else if(K.studs){
      gemDot(ctx,f.cx,y,2.6*u,[42,104,108],q);
    }
  }
  function hwDiadem(ctx, f, spec, K, vr, q) {
    var u=K.u,y=f.hairY+K.drop,i,t,x,yy;
    band(ctx,f,y,5,GOLD,shadeV2(GOLD,-.3),q);
    for(i=0;i<=10;i++){
      t=i/10;x=mixV2(f.left-2*u,f.right+2*u,t);
      yy=y-Math.sin(t*Math.PI)*5*u;
      fEll(ctx,x,yy+1*u,1.4*u,1.4*u,LINEN,.98);
      fEll(ctx,x,yy+4*u,1.4*u,1.4*u,LINEN,.98);
    }
    if(vr==='gemmed')gemDot(ctx,f.cx,y-1*u,2.5*u,[130,57,71],q);
    /* Short pearl pendants fall beside the temples, without crown arches. */
    for(i=-1;i<=1;i+=2){
      x=i<0?f.left-2*u:f.right+2*u;
      ink(ctx,1*u,GOLD,.9,q);ctx.beginPath();ctx.moveTo(x,y+4*u);
      ctx.lineTo(x,y+16*u);ctx.stroke();
      fEll(ctx,x,y+10*u,1.6*u,1.6*u,LINEN,1);
      fEll(ctx,x,y+16*u,2*u,2.4*u,LINEN,1);
    }
  }
  function hwRidgeHelm(ctx, f, spec, K, vr, q, pal) {
    var u=K.u,y=f.hairY+8*u+K.drop;
    var metal=pal&&pal.metal?pal.metal:vr==='gilded'?[176,155,110]:STEEL;
    domePath(ctx,f,y,6*K.lift);
    fillStrokeA(ctx,metal,shadeV2(metal,-.3),1.4*u,.95,q);
    band(ctx,f,y-3*u,5,shadeV2(metal,-.15),undefined,q);
    ink(ctx,3*u,shadeV2(metal,.22),.9,q);
    ctx.beginPath();ctx.moveTo(f.crownX,f.top-6*u*K.lift);
    ctx.lineTo(f.cx,y-3*u);ctx.stroke();
    [-1,1].forEach(function (side) {
      var x=side<0?f.left:f.right;
      ctx.beginPath();ctx.moveTo(x,y+1*u);
      ctx.lineTo(x+side*3*u,f.jawY+5*u);
      ctx.lineTo(x-side*7*u,f.jawY+8*u);
      ctx.lineTo(x-side*5*u,f.eyeY+10*u);ctx.closePath();
      fillStrokeA(ctx,shadeV2(metal,-.08),shadeV2(metal,-.3),1.2*u,.95,q);
    });
  }
  function hwCrown(ctx, f, spec, K, vr, q, pal) {
    var u=K.u,y=f.hairY+1*u+K.drop;
    var gold=pal&&pal.metal?pal.metal:GOLD;
    var gem1=pal&&pal.gem?pal.gem:[62,76,148];
    var gem2=pal&&pal.gem?shadeV2(pal.gem,-.18):[136,62,58];
    crownRim(ctx,f,y,K.lift,vr==='fleurons');
    fillStrokeA(ctx,gold,shadeV2(gold,-.32),1.7*u,.9,q);
    band(ctx,f,y+1*u,6,gold,shadeV2(gold,-.32),q);
    if(K.studs)gemDot(ctx,f.cx,y+3*u,2.7*u,gem1,q);
    if(K.studs>1){
      gemDot(ctx,f.cx-f.halfL*.62,y+4*u,1.8*u,gem2,q);
      gemDot(ctx,f.cx+f.halfR*.62,y+4*u,1.8*u,gem2,q);
    }
  }
  function hwImperial(ctx, f, spec, K, vr, q) {
    var u=K.u,y=f.hairY+1*u+K.drop;
    var cap=[124,34,42];
    domePath(ctx,f,y+2*u,9*K.lift);
    fillStrokeA(ctx,cap,[70,24,30],1.5*u,.9,q);
    if(vr==='mitred'){
      ink(ctx,2.2*u,GOLD,1,q);
      ctx.beginPath();
      ctx.moveTo(f.cx,y+1*u);
      ctx.lineTo(f.cx,y-15*u*K.lift);
      ctx.stroke();
    }else{
      ink(ctx,2.4*u,GOLD,1,q);
      ctx.beginPath();
      ctx.moveTo(f.left+2*u,y-1*u);
      ctx.quadraticCurveTo(f.cx,y-26*u*K.lift,f.right-2*u,y-1*u);
      ctx.stroke();
      fEll(ctx,f.cx,y-20*u*K.lift,2.6*u,2.6*u,GOLD_L,1);
    }
    hwCrown(ctx,f,spec,K,vr==='mitred'?'fleurons':'points',q);
  }
  function hwHelm(ctx, f, spec, K, vr, q, pal) {
    var u=K.u;
    var steel=pal&&pal.metal?pal.metal:STEEL;
    var steelL=pal&&pal.metal?shadeV2(steel,.42):STEEL_L;
    var yBot=f.eyeY-7*u+K.drop;
    domePath(ctx,f,yBot,6*K.lift);
    fillStrokeA(ctx,steel,shadeV2(steel,-.5),1.8*u,.9,q);
    ctx.save();
    domePath(ctx,f,yBot,6*K.lift);
    ctx.clip();
    ctx.fillStyle=cssV2(steelL,.35);
    ctx.fillRect(f.cx+spec.lightSide*6*u,f.top-12*u,
      16*u*spec.lightSide,f.eyeY-f.top+14*u);
    if(vr==='banded'){
      /* a spangenhelm is plates on a frame, and the frame is what a
         viewer reads */
      ink(ctx,2.2*u,shadeV2(steel,-.22),.9,q);
      var i;
      for(i=-1;i<=1;i++){
        ctx.beginPath();
        ctx.moveTo(f.cx+i*f.halfR*.62,yBot+2*u);
        ctx.quadraticCurveTo(f.cx+i*f.halfR*.3,f.top-2*u,
          f.cx+i*2*u,f.top-5*u*K.lift);
        ctx.stroke();
      }
    }
    ctx.restore();
    band(ctx,f,f.eyeY-10*u+K.drop,6,shadeV2(steel,-.1),
      shadeV2(steel,-.55),q);
    ctx.fillStyle=cssV2(shadeV2(steel,-.05));
    ctx.fillRect(f.cx-2.3*u,f.eyeY-8*u+K.drop,4.6*u,
      f.A.noseBase[1]-f.eyeY+13*u);
  }
  function hwCoif(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var yBot=f.hairY+6*u+K.drop;
    domePath(ctx,f,yBot,2*K.lift);
    fillStrokeA(ctx,LINEN,[116,108,96],1.6*u,.9,q);
    band(ctx,f,f.hairY+K.drop,4,shadeV2(LINEN,-.04),[116,108,96],q);
  }
  function hwChaperon(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var cloth=shadeV2(spec.cloth.raw,-.12);
    if(vr==='rolled'){
      /* worn as a hat: the opening rolled into a doughnut, the tail
         hanging behind */
      var y=f.hairY+2*u+K.drop;
      domePath(ctx,f,y+6*u,3*K.lift);
      fillStrokeA(ctx,shadeV2(cloth,-.1),shadeV2(spec.cloth.raw,-.22),1.5*u,.9,q);
      ink(ctx,11*u*K.lift,cloth,1,q);
      ctx.beginPath();
      ctx.moveTo(f.left-4*u,y+2*u);
      ctx.quadraticCurveTo(f.cx,y-11*u*K.lift,f.right+4*u,y+2*u);
      ctx.stroke();
      return;
    }
    /* worn up as a hood: the near edge of the opening frames the face */
    ink(ctx,9*u,shadeV2(cloth,.08),1,q);
    hoodEdge(ctx,f,K,1);
    ctx.stroke();
    ink(ctx,1.7*u,shadeV2(spec.cloth.raw,-.22),.8,q);
    hoodEdge(ctx,f,K,1);
    ctx.stroke();
  }
  function hwVeil(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var yBot=f.hairY+6*u+K.drop;
    domePath(ctx,f,yBot,5*K.lift);
    fillStrokeA(ctx,LINEN,shadeV2(LINEN,-.22),1.5*u,.9,q);
    if(vr==='pinned'){
      ink(ctx,1.3*u,shadeV2(LINEN,-.26),.7,q);
      ctx.beginPath();
      ctx.moveTo(f.left+1*u,f.hairY+4*u+K.drop);
      ctx.quadraticCurveTo(f.cx+6*u,f.top+2*u,
        f.right-2*u,f.hairY-1*u+K.drop);
      ctx.stroke();
      if(K.studs){
        gemDot(ctx,f.right-4*u,f.hairY+1*u+K.drop,1.8*u,
          FB.station.rulesRealm(spec, null)?GOLD_L:[136,62,58],q);
      }
      return;
    }
    band(ctx,f,f.hairY+1*u+K.drop,5,
      FB.station.rulesRealm(spec, null)&&K.studs?GOLD:shadeV2(LINEN,-.08),undefined,q);
  }
  function hwWimple(ctx, f, spec, K, vr, q) {
    var u=K.u;
    hwVeil(ctx,f,spec,K,'fall',q);
    /* the bib: up over the jaw and down the throat */
    var deep=K.fall;
    ctx.beginPath();
    ctx.moveTo(f.jawL-3*u,f.jawY);
    ctx.quadraticCurveTo(f.chinX,f.chinY+13*u,f.jawR+3*u,f.jawY);
    ctx.lineTo(f.throatX+18*u,f.throatY+8*u*deep);
    ctx.quadraticCurveTo(f.throatX,f.throatY+17*u*deep,
      f.throatX-18*u,f.throatY+8*u*deep);
    ctx.closePath();
    fillStrokeA(ctx,LINEN,[116,108,96],1.4*u,.9,q);
    if(vr==='banded'){
      band(ctx,f,f.hairY+6*u+K.drop,4,shadeV2(LINEN,-.1),undefined,q);
    }
  }
  function hwTurban(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var turban=[224,214,192];
    /* the volume knob is capped: a turban is a wrap, not a beehive */
    var lift=Math.min(K.lift,1.05);
    var top=f.top-(lift-1)*8*u;
    domePath(ctx,f,f.hairY+9*u+K.drop,12*lift);
    fillStrokeA(ctx,turban,shadeV2(turban,-.24),1.7*u,.9,q);
    band(ctx,f,top+9*u,8,shadeV2(turban,-.08),undefined,q);
    band(ctx,f,top+20*u,8,turban,undefined,q);
    band(ctx,f,f.hairY+1*u+K.drop,8,shadeV2(turban,-.04),undefined,q);
    ink(ctx,1.2*u,shadeV2(turban,.22),.65,q);
    ctx.beginPath();
    ctx.moveTo(f.cx-3*u,top-8*u);
    ctx.quadraticCurveTo(f.cx+7*u,top+10*u,
      f.cx+2*u,f.hairY+8*u+K.drop);
    ctx.stroke();
    if(FB.station.isDucal(spec, null)&&K.studs){
      gemDot(ctx,f.cx+2*u,f.hairY+2*u+K.drop,2.6*u,[42,104,82],q);
    }
  }
  function hwCap(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var felt=[92,70,54];
    var y=f.hairY+K.drop;
    if(vr==='brimmed'){
      brimPath(ctx,f,y+4*u,7,0);
      fillStrokeA(ctx,shadeV2(felt,-.14),shadeV2(felt,-.34),1.6*u,.9,q);
    }
    domePath(ctx,f,y+4*u,8*K.lift);
    fillStrokeA(ctx,felt,shadeV2(felt,-.26),1.7*u,.9,q);
    band(ctx,f,y,5,shadeV2(felt,-.08),undefined,q);
    if(K.studs>1){
      gemDot(ctx,f.cx+spec.lightSide*f.halfR*.6,y-1*u,1.9*u,GOLD_L,q);
    }
  }
  function hwKerchief(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var cloth=shadeV2(LINEN,-.07);
    /* wrapped low: ending at the hairline left a tall bare brow */
    var y=f.hairY+6*u+K.drop;
    domePath(ctx,f,y+4*u,3);
    fillStrokeA(ctx,cloth,shadeV2(cloth,-.28),1.5*u,.9,q);
    ink(ctx,1.1*u,shadeV2(cloth,-.22),.6,q);
    ctx.beginPath();
    ctx.moveTo(f.left-1*u,y+2*u);
    ctx.quadraticCurveTo(f.cx,y-5*u,f.right+1*u,y+2*u);
    ctx.stroke();
    if(vr==='chin'){
      /* tied under the chin: the edges frame the face and meet in a
         knot below the jaw */
      ctx.beginPath();
      ctx.moveTo(f.left-1*u,y+1*u);
      ctx.bezierCurveTo(f.left-4*u,f.jawY,f.chinX-12*u,
        f.chinY+6*u,f.chinX-2*u,f.chinY+10*u);
      ctx.lineTo(f.chinX+2*u,f.chinY+10*u);
      ctx.bezierCurveTo(f.chinX+12*u,f.chinY+6*u,
        f.right+4*u,f.jawY,f.right+1*u,y+1*u);
      ctx.lineTo(f.right+5*u,f.eyeY-2*u);
      ctx.bezierCurveTo(f.right+4*u,f.jawY+8*u,f.chinX+8*u,
        f.chinY+16*u,f.chinX,f.chinY+17*u);
      ctx.bezierCurveTo(f.chinX-8*u,f.chinY+16*u,
        f.left-4*u,f.jawY+8*u,f.left-5*u,f.eyeY-2*u);
      ctx.closePath();
      fillStrokeA(ctx,cloth,shadeV2(cloth,-.28),1.4*u,.9,q);
      fEll(ctx,f.chinX,f.chinY+14*u,4.6*u,3.4*u,shadeV2(cloth,.06),1);
      ink(ctx,1*u,shadeV2(cloth,-.3),.6,q);
      ctx.beginPath();
      ctx.moveTo(f.chinX-3*u,f.chinY+12*u);
      ctx.quadraticCurveTo(f.chinX,f.chinY+16*u,f.chinX+3*u,
        f.chinY+12*u);
      ctx.stroke();
      return;
    }
    /* the nape knot is laid in by the back pass, behind the head */
  }
  function hwFillet(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var cloth=shadeV2(LINEN,-.02);
    var y=f.hairY+2*u+K.drop;
    if(vr==='barbette'){
      /* the strap that passes under the chin goes on first */
      ink(ctx,5*u,cloth,1,q);
      ctx.beginPath();
      ctx.moveTo(f.left+1*u,y+2*u);
      ctx.bezierCurveTo(f.left-2*u,f.jawY+2*u,
        f.chinX-10*u,f.chinY+9*u,f.chinX,f.chinY+10*u);
      ctx.bezierCurveTo(f.chinX+10*u,f.chinY+9*u,
        f.right+2*u,f.jawY+2*u,f.right-1*u,y+2*u);
      ctx.stroke();
      ink(ctx,1*u,[150,142,126],.55,q);
      ctx.stroke();
    }
    band(ctx,f,y,5,cloth,[146,138,122],q);
    if(K.studs){
      band(ctx,f,y+1*u,2,GOLD,shadeV2(GOLD,-.3),q);
    }
    if(K.studs>1){
      gemDot(ctx,f.cx,y+2*u,1.8*u,[136,62,58],q);
    }
  }
  function hwStrawHat(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var straw=[206,178,112];
    var y=f.hairY+2*u+K.drop;
    var pilgrim=vr==='pilgrim';
    brimPath(ctx,f,y+5*u,pilgrim?12:16,pilgrim?7:0);
    fillStrokeA(ctx,straw,shadeV2(straw,-.3),1.7*u,.9,q);
    if(q.fine){
      /* plaited straw: rings round the brim, not a flat wash */
      ctx.save();
      brimPath(ctx,f,y+5*u,pilgrim?12:16,pilgrim?7:0);
      ctx.clip();
      ink(ctx,.8*u,shadeV2(straw,-.24),.45,q);
      var r;
      for(r=4;r<=16;r+=4){
        ctx.beginPath();
        ctx.ellipse(f.cx,y+5*u,f.halfR+r*u,(3+r*.5)*u,0,0,TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    domePath(ctx,f,y+4*u,(pilgrim?9:5)*K.lift);
    fillStrokeA(ctx,shadeV2(straw,.04),shadeV2(straw,-.3),1.6*u,.9,q);
    band(ctx,f,y+1*u,4,shadeV2(straw,-.16),undefined,q);
    /* no chin cord: at this framing a strap from brim to chin lies
       across the face and reads as a scratch on the drawing */
  }
  function hwFurHat(ctx, f, spec, K, vr, q) {
    var u=K.u;
    /* felt stays a hat brown; taking it from the garment handed a green
       tunic a green hat */
    var felt=[104,82,62];
    var fur=[96,80,66];
    var y=f.hairY+1*u+K.drop;
    var tall=vr==='tall'?1.6:1;
    domePath(ctx,f,y+5*u,10*K.lift*tall);
    fillStrokeA(ctx,felt,shadeV2(felt,-.3),1.7*u,.9,q);
    if(vr==='tall'&&q.fine){
      ink(ctx,1.1*u,shadeV2(felt,-.22),.5,q);
      ctx.beginPath();
      ctx.moveTo(f.cx-4*u,f.top-8*u*K.lift*tall);
      ctx.quadraticCurveTo(f.cx+3*u,f.top+6*u,f.cx-1*u,y+2*u);
      ctx.stroke();
    }
    furBand(ctx,f,y,7,fur,q);
    if(K.studs>1)gemDot(ctx,f.cx,y-2*u,2*u,GOLD_L,q);
  }
  function hwMitre(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var cloth=[238,233,222];
    var y=f.hairY+2*u+K.drop;
    var h=42*u*K.lift;
    ctx.beginPath();
    ctx.moveTo(f.left-1*u,y+3*u);
    ctx.bezierCurveTo(f.left+1*u,y-h*.46,
      f.cx-9*u,y-h*.84,f.cx,y-h);
    ctx.bezierCurveTo(f.cx+9*u,y-h*.84,
      f.right-1*u,y-h*.46,f.right+1*u,y+3*u);
    ctx.closePath();
    fillStrokeA(ctx,cloth,[166,158,142],1.7*u,.9,q);
    if(vr==='orphrey'){
      ink(ctx,4*u,GOLD,1,q);
      ctx.beginPath();
      ctx.moveTo(f.cx,y+2*u);
      ctx.lineTo(f.cx,y-h*.94);
      ctx.stroke();
      if(K.studs){
        gemDot(ctx,f.cx,y-h*.5,2.1*u,[62,76,148],q);
        if(K.studs>1)gemDot(ctx,f.cx,y-h*.76,1.6*u,[136,62,58],q);
      }
    }
    band(ctx,f,y,6,vr==='orphrey'?GOLD:shadeV2(cloth,-.1),undefined,q);
  }
  function hwGarland(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var y=f.hairY+1*u+K.drop;
    var n=vr==='laurel'?9:8;
    var leaf=[92,118,74];
    var accent=[196,110,100];
    var i,t,x,yy,side;
    ink(ctx,1.4*u,shadeV2(leaf,-.24),.8,q);
    ctx.beginPath();
    ctx.moveTo(f.left-2*u,y+1*u);
    ctx.quadraticCurveTo(f.cx,y-6*u,f.right+2*u,y+1*u);
    ctx.stroke();
    for(i=0;i<=n;i++){
      t=i/n;
      x=mixV2(f.left-2*u,f.right+2*u,t);
      yy=y+1*u-Math.sin(t*Math.PI)*7*u;
      side=i&1?1:-1;
      if(vr==='laurel'){
        fEll(ctx,x,yy-1.5*u,3.4*u,1.5*u,
          i&1?leaf:shadeV2(leaf,.12),.95,side*.5);
        fEll(ctx,x,yy+1.5*u,3.2*u,1.4*u,
          shadeV2(leaf,-.14),.95,-side*.5);
      }else{
        fEll(ctx,x,yy,2*u,1.6*u,shadeV2(leaf,-.06),.95);
        fEll(ctx,x,yy-1.4*u,2.4*u,2.2*u,
          i%3?[232,226,208]:accent,.95);
        if(K.studs){
          fEll(ctx,x,yy-1.4*u,.9*u,.9*u,[214,186,96],1);
        }
      }
    }
  }
  function hwCrespine(ctx, f, spec, K, vr, q) {
    var u=K.u;
    var y=f.hairY+5*u+K.drop;
    /* the caul holds the hair, so what is inside it is hair */
    domePath(ctx,f,y,4*K.lift);
    fillStrokeA(ctx,spec.hair.base,shadeV2(spec.hair.deep,-.1),1.4*u,.9,q);
    ctx.save();
    domePath(ctx,f,y,4*K.lift);
    ctx.clip();
    netFill(ctx,f,f.top-6*u,y,6*u,GOLD,q);
    if(K.studs>1&&q.fine){
      var gx,gy;
      for(gy=f.top-2*u;gy<y;gy+=6*u){
        for(gx=f.left;gx<f.right;gx+=6*u){
          fEll(ctx,gx,gy,1.1*u,1.1*u,[238,232,220],.9);
        }
      }
    }
    ctx.restore();
    band(ctx,f,f.hairY+1*u+K.drop,4,
      vr==='filleted'?GOLD:shadeV2(LINEN,-.06),undefined,q);
  }
  var HEADWEAR_DRAW = {
    diadem:hwDiadem,ridgeHelm:hwRidgeHelm,
    circlet:hwCirclet,crown:hwCrown,imperial:hwImperial,helm:hwHelm,
    coif:hwCoif,chaperon:hwChaperon,veil:hwVeil,wimple:hwWimple,
    turban:hwTurban,cap:hwCap,kerchief:hwKerchief,fillet:hwFillet,
    strawHat:hwStrawHat,furHat:hwFurHat,mitre:hwMitre,
    garland:hwGarland,crespine:hwCrespine
  };
  function paintGeneratedHeadwear(ctx, scaffold, spec, quality) {
    var kind=spec.headwear;
    if(kind==='none')return;
    var draw=HEADWEAR_DRAW[kind];
    if(!draw){paintShape('headwear',kind,ctx,{layer:'front',face:scaffold.face,scaffold:scaffold,spec:spec,quality:quality});return;}
    draw(ctx,scaffold.face,spec,hwKnobs(scaffold.face,spec),
      spec.headwearVariant,quality);
  }
  function hexToRgbV2(value) {
    if(Array.isArray(value))return value;
    if(typeof value!=='string')return null;
    var m=/^#([0-9a-f]{6})$/i.exec(value);
    if(!m)return null;
    var n=parseInt(m[1],16);
    return [(n>>16)&255,(n>>8)&255,n&255];
  }
  /* An equipped crown or helm uses the same construction the generated
     wardrobe does; the item's metal, gem, quality, and visual seed
     choose its colors and details. Other head art kinds fall back to
     the procedural item art scaled to the head. */
  function paintHeadItem(ctx, scaffold, spec, item, q) {
    var f=scaffold.face,kind=item.art.kind;
    if(kind==='ridgeHelm'){
      var ridge=hwKnobs(f,spec);
      hwRidgeHelm(ctx,f,spec,ridge,item.quality==='masterwork'?'gilded':'iron',q,
        { metal:hexToRgbV2(pickArt(item,['metals'],'#8e999e',1)) });
      if(item.art.mask){
        var half=(f.right-f.left)*.37,brow=f.eyeY-6*f.u;
        var low=f.eyeY+(f.chinBottom-f.eyeY)*.6;
        ctx.save();
        ctx.fillStyle=pickArt(item,['metals'],'#8e999e',1);
        ctx.strokeStyle='#2b2420';ctx.lineWidth=1.2*f.u;
        ctx.beginPath();ctx.moveTo(f.cx-half,brow);ctx.lineTo(f.cx+half,brow);
        ctx.lineTo(f.cx+half*.7,low);ctx.lineTo(f.cx-half*.7,low);
        ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle='#1d1815';
        [-1,1].forEach(function (side) {
          ctx.beginPath();
          ctx.ellipse(f.cx+side*half*.5,f.eyeY,half*.3,half*.17,0,0,Math.PI*2);
          ctx.fill();
        });
        ctx.strokeStyle=pickArt(item,['trims'],'#c5a454',3);ctx.lineWidth=2*f.u;
        ctx.beginPath();ctx.moveTo(f.cx-half,brow);ctx.lineTo(f.cx+half,brow);
        ctx.moveTo(f.cx,brow);ctx.lineTo(f.cx,f.eyeY+(low-f.eyeY)*.6);
        ctx.moveTo(f.cx-half*.45,low-2*f.u);ctx.lineTo(f.cx,f.eyeY+(low-f.eyeY)*.6);
        ctx.lineTo(f.cx+half*.45,low-2*f.u);ctx.stroke();
        ctx.restore();
      }
      return;
    }
    if(kind==='bascinet'||(kind==='helm'&&item.art.great)){
      drawItemArt(ctx,item,f.cx,(f.top+f.chinBottom)/2,
        (f.chinBottom-f.top)/60,0,false);
      return;
    }
    if(item.art.temples){
      /* a small pendant hangs at each side of the face, not across the crown */
      var drop=(f.right-f.left)*.1;
      [f.left,f.right].forEach(function (x) {
        ctx.strokeStyle=pickArt(item,['cords'],'#c8a04a',2);ctx.lineWidth=drop*.22;
        ctx.beginPath();ctx.moveTo(x,f.eyeY-drop*2);ctx.lineTo(x,f.eyeY+drop);ctx.stroke();
        ctx.fillStyle=pickArt(item,['metals'],'#d6b044',1);
        ctx.strokeStyle='#30271f';ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(x,f.eyeY+drop*2,drop,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle=pickArt(item,['gems'],'#285e83',3);
        ctx.beginPath();ctx.arc(x,f.eyeY+drop*2,drop*.45,0,Math.PI*2);ctx.fill();
      });
      return;
    }
    if(kind==='coif'){
      ctx.save();
      ctx.beginPath();ctx.ellipse(f.cx,(f.top+f.chinBottom)/2,
        (f.right-f.left)*.64,(f.chinBottom-f.top)*.66,0,0,Math.PI*2);
      ctx.ellipse(f.cx,(f.top+f.chinBottom)/2,
        (f.right-f.left)*.46,(f.chinBottom-f.top)*.46,0,0,Math.PI*2,true);
      ctx.fillStyle=pickArt(item,['metals'],'#939fa6',1);ctx.fill();ctx.clip();
      ctx.strokeStyle='#505d65';ctx.lineWidth=.7;
      for(var cy=f.top-20;cy<f.chinBottom+30;cy+=4){
        for(var cx=f.left-30;cx<f.right+30;cx+=4){
          ctx.beginPath();ctx.arc(cx,cy,1.6,0,Math.PI*2);ctx.stroke();
        }
      }
      ctx.restore();return;
    }
    if(kind!=='helm'&&kind!=='crown'){
      drawItemArt(ctx,item,f.cx,f.top+2,(f.right-f.left)/52,0,false);
      return;
    }
    var K=hwKnobs(f,spec);
    K.studs=item.quality==='masterwork'||item.quality==='unique'?2:1;
    K.lift=mixV2(.9,1.5,byte(item.visualSeed,5)/255);
    var pal={
      metal:hexToRgbV2(item.art.metals&&item.art.metals[0])||
        (kind==='crown'?GOLD:STEEL),
      gem:hexToRgbV2(item.art.gems&&item.art.gems[0])
    };
    if(kind==='helm'){
      hwHelm(ctx,f,spec,K,byte(item.visualSeed,4)&1?'banded':'nasal',q,pal);
    }else{
      hwCrown(ctx,f,spec,K,
        K.studs>1||(byte(item.visualSeed,4)&1)?'fleurons':'points',q,pal);
    }
  }
  /* ---------- what hangs behind the head ----------
     Drawn between the body and the head so it reads as cloth the head
     is in front of. */
  function backFall(ctx, f, wide, depth, color, edge, width, alpha, q) {
    var u=f.u,hh=f.chinBottom-f.top;
    var bot=f.chinBottom+hh*depth;
    ctx.beginPath();
    ctx.moveTo(f.cx,f.top-9*u);
    ctx.bezierCurveTo(f.right+wide*.58,f.top+2*u,
      f.right+wide*.78,f.eyeY+hh*.22,f.right+wide,bot-hh*.1);
    ctx.lineTo(f.cx+wide*.8,bot);
    ctx.lineTo(f.cx-wide*.8,bot);
    ctx.lineTo(f.left-wide,bot-hh*.1);
    ctx.bezierCurveTo(f.left-wide*.78,f.eyeY+hh*.22,
      f.left-wide*.58,f.top+2*u,f.cx,f.top-9*u);
    ctx.closePath();
    fillStrokeA(ctx,color,edge,width,alpha,q);
  }
  /* a rope of cloth hanging off the head: a liripipe, a kerchief tail,
     a mitre lappet, a turban tail */
  function clothTail(ctx, f, x, top, side, len, wide, color, edge, q) {
    var N=9,pts=[],half=[],i,t;
    for(i=0;i<N;i++){
      t=i/(N-1);
      pts.push([x+side*Math.sin(t*1.9)*wide*1.5,top+len*t]);
      half.push(wide*(1-t*.42)*(1+Math.sin(t*Math.PI)*.14));
    }
    fallPath(ctx,pts,half);
    fillStrokeA(ctx,color,edge,1.4*f.u,.9,q);
  }
  function paintBackCostume(ctx, scaffold, spec, q) {
    var f=scaffold.face,hw=spec.headwear,vr=spec.headwearVariant;
    if(hw==='none')return;
    if(paintShape('headwear',hw,ctx,{layer:'back',face:f,scaffold:scaffold,spec:spec,quality:q}))return;
    var K=hwKnobs(f,spec),u=K.u,hh=K.hh;
    var sx=-spec.lightSide;
    if(hw==='chaperon'){
      var cloth=shadeV2(spec.cloth.raw,-.12);
      backFall(ctx,f,32*u,1.06*K.fall,cloth,
        shadeV2(spec.cloth.raw,-.22),2*u,.9,q);
      var rolled=vr==='rolled';
      clothTail(ctx,f,f.cx+sx*(f.halfR+6*u),
        rolled?f.eyeY:f.top+4*u,sx,
        hh*(rolled?.85:1.15)*K.fall,5*u,
        shadeV2(cloth,-.06),shadeV2(spec.cloth.raw,-.22),q);
      return;
    }
    if(hw==='veil'||hw==='wimple'||hw==='kerchief'){
      if(hw==='kerchief'){
        if(vr==='chin')return;
        /* the nape knot peeks from behind the jaw: drawn in the back
           pass and overlapping the silhouette, the head crops it, so it
           cannot float beside the face */
        var ks=sx<0?-1:1;
        var kx=faceEdgeAt(f,f.jawY-1*u,ks)+ks*2.5*u;
        fEll(ctx,kx,f.jawY-1*u,4.6*u,3.6*u,shadeV2(LINEN,-.04),1);
        ink(ctx,1*u,shadeV2(LINEN,-.3),.55,q);
        ctx.beginPath();
        ctx.ellipse(kx,f.jawY-1*u,4.6*u,3.6*u,0,0,TAU);
        ctx.stroke();
        return;
      }
      backFall(ctx,f,22*u,(vr==='pinned'?.58:.83)*K.fall,LINEN,
        shadeV2(LINEN,-.2),1.7*u,.65,q);
      return;
    }
    if(hw==='mitre'){
      clothTail(ctx,f,f.cx-f.halfR*.62,f.hairY+6*u,-.3,
        hh*.78*K.fall,3.4*u,[232,226,214],[166,158,142],q);
      clothTail(ctx,f,f.cx+f.halfR*.62,f.hairY+6*u,.3,
        hh*.78*K.fall,3.4*u,[232,226,214],[166,158,142],q);
      return;
    }
    if(hw==='turban'&&vr==='tailed'){
      /* the tail starts tucked inside the silhouette so only its lower
         fall shows past the jaw; a full-length slab beside the face
         read as a plank, not cloth */
      clothTail(ctx,f,f.cx+sx*(f.halfR-1*u),f.eyeY-10*u,sx,
        hh*.42*K.fall,4*u,[224,214,192],
        shadeV2([224,214,192],-.26),q);
    }
  }
  /* where each wound place sits on the face */
  function woundSpot(f, place, side) {
    var u=f.u;
    var eye=side<0?f.A.eyeL:f.A.eyeR;
    var edge=side<0?f.left:f.right;
    if(place==='brow')return {x:eye[0]+side*2*u,y:eye[1]-11*u,r:9*u};
    if(place==='jaw'){
      return {x:mixV2(f.chinX,edge,.58),y:f.jawY+2*u,r:8*u};
    }
    return {x:mixV2(eye[0],edge,.32),y:mixV2(eye[1],f.jawY,.58),r:9.5*u};
  }
  function paintMarks(ctx, scaffold, spec, q) {
    var f=scaffold.face,a=scaffold.anchors,u=f.u,i,side;
    var rng=streamV2(spec.identity,'detail');
    ctx.save();
    headPath(ctx,f);
    ctx.clip();
    if(spec.elder>.08&&q.fine){
      /* crow's feet and the forehead's own lines */
      ink(ctx,.8*u,spec.skin.line,.18+spec.elder*.2,q);
      for(i=0;i<3;i++){
        for(side=-1;side<=1;side+=2){
          var ex=side<0?a.eyeL[0]:a.eyeR[0];
          ctx.beginPath();
          ctx.moveTo(ex+side*(6+i*1.5)*u,f.eyeY+(4+i*2)*u);
          ctx.quadraticCurveTo(ex+side*10*u,f.eyeY+(5+i*2)*u,
            ex+side*(12+i)*u,f.eyeY+(4+i*2)*u);
          ctx.stroke();
        }
      }
      ink(ctx,.7*u,spec.skin.line,.14+spec.elder*.18,q);
      for(i=0;i<2;i++){
        ctx.beginPath();
        ctx.moveTo(f.cx-11*u,f.eyeY-(20+i*5)*u);
        ctx.quadraticCurveTo(f.cx,f.eyeY-(23+i*5)*u,
          f.cx+11*u,f.eyeY-(20+i*5)*u);
        ctx.stroke();
      }
    }
    if(spec.freckles>0&&q.fine){
      var count=Math.round(spec.freckles*18);
      ctx.fillStyle=cssV2(shadeV2(spec.skin.deep,-.02),.28);
      for(i=0;i<count;i++){
        var fs=rng()<.5?-1:1;
        var fe=fs<0?a.eyeL:a.eyeR;
        ctx.beginPath();
        ctx.arc(fe[0]+(rng()-.5)*16*u,f.eyeY+(9+rng()*9)*u,
          (.45+rng()*.45)*u,0,TAU);
        ctx.fill();
      }
    }
    if(spec.scarred){
      var sEye=spec.woundSide<0?a.eyeL:a.eyeR;
      ink(ctx,1.4*u,[154,84,72],.72,q);
      ctx.beginPath();
      ctx.moveTo(sEye[0]+spec.woundSide*7*u,sEye[1]-7*u);
      ctx.quadraticCurveTo(sEye[0]+spec.woundSide*10*u,sEye[1]+3*u,
        sEye[0]+spec.woundSide*8*u,sEye[1]+13*u);
      ctx.stroke();
    }
    /* wound decals rotate places so several never stack blindly;
       bandages wait for the overlay pass */
    var places=['cheek','brow','jaw'];
    for(i=0;i<spec.marks.length;i++){
      var mark=spec.marks[i];
      if(mark.mark==='bandage')continue;
      side=i%2?-spec.woundSide:spec.woundSide;
      var spot=woundSpot(f,places[i%3],side);
      var sev=.55+clampV2(mark.severity,0,2)*.45;
      if(mark.mark==='cut'){
        ink(ctx,1.3*u,[148,46,40],.72,q);
        ctx.beginPath();
        ctx.moveTo(spot.x-side*spot.r*.4,spot.y-spot.r*.55*sev);
        ctx.quadraticCurveTo(spot.x+side*spot.r*.15,spot.y,
          spot.x+side*spot.r*.35,spot.y+spot.r*.6*sev);
        ctx.stroke();
        if(q.fine){
          ink(ctx,.7*u,[104,32,28],.6,q);
          var ci;
          for(ci=0;ci<2;ci++){
            var cy2=mixV2(spot.y-spot.r*.3,spot.y+spot.r*.3,(ci+.5)/2);
            ctx.beginPath();
            ctx.moveTo(spot.x-side*spot.r*.14-spot.r*.16,cy2);
            ctx.lineTo(spot.x-side*spot.r*.14+spot.r*.16,cy2+1*u);
            ctx.stroke();
          }
        }
      }else{
        softE(ctx,spot.x,spot.y,spot.r*.85*sev,spot.r*.65*sev,
          [92,54,100],.34);
        softE(ctx,spot.x+side*spot.r*.15,spot.y,spot.r*.4*sev,
          spot.r*.3*sev,[64,40,80],.3);
      }
    }
    ctx.restore();
    if(spec.oneEyed){
      /* the socket goes dark and the lids close over it */
      var eye=spec.woundSide<0?a.eyeL:a.eyeR;
      fEll(ctx,eye[0],eye[1],8*u,6*u,[45,34,29]);
      ink(ctx,1.7*u,[35,25,22],.9,q);
      ctx.beginPath();
      ctx.moveTo(eye[0]-10*u,eye[1]-3*u);
      ctx.lineTo(eye[0]+10*u,eye[1]+3*u);
      ctx.stroke();
    }
  }
  /* Linen goes over everything: over the hair, over the hat, over the
     mark it is dressing, so it draws in its own pass at the end. */
  function paintMarkOverlay(ctx, scaffold, spec, q) {
    var f=scaffold.face,u=f.u,i,n=0;
    for(i=0;i<spec.marks.length;i++){
      if(spec.marks[i].mark!=='bandage')continue;
      var sev=clampV2(spec.marks[i].severity*.5,.3,1);
      var wrap=spec.marks[i].severity>=2&&
        saltedByte(spec.identity,'decal-wrap',i)>128;
      var drop=n*4*u;
      n++;
      if(wrap){
        /* wrapped over the skull: the cap of linen and the turns of it */
        var yBot=f.eyeY-6*u+drop;
        domePath(ctx,f,yBot,3);
        fillStrokeA(ctx,LINEN,[128,116,98],1.5*u,.9,q);
        ink(ctx,1*u,[176,164,142],.7,q);
        var w;
        for(w=0;w<3;w++){
          ctx.beginPath();
          ctx.moveTo(f.left-1*u,yBot-w*7*u-2*u);
          ctx.quadraticCurveTo(f.cx+spec.woundSide*6*u,yBot-w*7*u-8*u,
            f.right+1*u,yBot-w*7*u-4*u);
          ctx.stroke();
        }
        fEll(ctx,f.cx+spec.woundSide*(f.halfR*.72),yBot-3*u,4*u,3*u,
          shadeV2(LINEN,-.05),1);
      }else{
        /* the brow strip */
        var y0=f.eyeY-(21+sev*5)*u+drop;
        var h=(6+sev*3)*u;
        ctx.beginPath();
        ctx.moveTo(f.left-1*u,y0);
        ctx.quadraticCurveTo(f.cx,y0-4*u,f.right+1*u,y0);
        ctx.lineTo(f.right,y0+h);
        ctx.quadraticCurveTo(f.cx,y0+h-4*u,f.left,y0+h);
        ctx.closePath();
        fillStrokeA(ctx,LINEN,[128,116,98],1*u,.9,q);
        if(q.fine){
          ink(ctx,.7*u,[154,139,114],.45,q);
          var s;
          for(s=-1;s<=1;s+=2){
            ctx.beginPath();
            ctx.moveTo(f.cx+s*8*u,y0-1*u);
            ctx.lineTo(f.cx+s*9*u,y0+h-1*u);
            ctx.stroke();
          }
        }
      }
    }
  }
  function paintJewelry(ctx, scaffold, spec, descriptor, q) {
    var f=scaffold.face,a=scaffold.anchors,u=f.u;
    /* Nothing hangs at the neck in a bust: the crop leaves no chest to
       hang it on. The full figure has one, so it carries equipped neck
       items and the generated neckwear of rank and clergy. */
    if(descriptor.frame==='figure'&&descriptor.loadout.neck){
      drawItemArt(ctx,descriptor.loadout.neck,f.throatX,f.collarY+14,
        .68,0,false);
    }else if(descriptor.frame==='figure'&&spec.neckChain){
      var chainY=f.collarY+8*u;
      ink(ctx,1.2*u,GOLD,.9,q);
      ctx.beginPath();
      ctx.moveTo(f.throatX-11*u,chainY-3*u);
      ctx.quadraticCurveTo(f.throatX,chainY+5*u,f.throatX+11*u,chainY-3*u);
      ctx.stroke();
      if(spec.pendant==='cross'){
        ctx.fillStyle=cssV2(GOLD_L);
        ctx.fillRect(f.throatX-1*u,chainY+3*u,2*u,7*u);
        ctx.fillRect(f.throatX-3*u,chainY+5*u,6*u,1.8*u);
      }else{
        gemDot(ctx,f.throatX,chainY+5*u,2.2*u,[42,104,108],q);
      }
    }
    if(spec.earring){
      var ears=[a.earL,a.earR],i;
      for(i=0;i<2;i++){
        ink(ctx,1.1*u,GOLD,.9,q);
        ctx.beginPath();
        ctx.arc(ears[i][0],ears[i][1]+11*u*spec.earSize,2.2*u,0,TAU);
        ctx.stroke();
      }
    }
  }
  /* ---------- the standing figure ----------
     js/portrait_figure.js paints the standing figure's body in layers and
     js/portrait_anatomy.js draws its legs, gown outline, sleeves and hands;
     both load after this file and reach its drawing helpers through
     FB.portraitFigureBridge (the figures and garments block at the end of
     this file). These are the figure's entry points. */
  function paintFigureBody(ctx, scaffold, descriptor, q) {
    /* an infant has no standing figure: one swaddled or carried bundle */
    if(descriptor.spec.infant&&FB.portraitAnatomy&&FB.portraitAnatomy.paintInfant){
      FB.portraitAnatomy.paintInfant(ctx,scaffold,descriptor,q);
      return;
    }
    if(FB.portraitFigure)FB.portraitFigure.paint(ctx,scaffold,descriptor,q);
  }
  function paintFigureInsets(ctx, descriptor, q) {
    if(descriptor.spec.infant)return;
    if(FB.portraitFigure)FB.portraitFigure.insets(ctx,descriptor,q);
  }
  /* A registered garment paints its own figure detail in place of the
     built-in detail the figure painter passes in. */
  function figureGarmentDetail(ctx, b, spec, cl, q, builtIn) {
    var kind=b.kind;
    if(paintShape('garment',kind,ctx,{layer:'figure',body:b,cloth:cl,spec:spec,quality:q}))return;
    builtIn(ctx,b,spec,cl,q);
  }
  function paintIllustration(ctx, descriptor, targetWidth, targetHeight, viewportX, viewportY,
      qualityProfile) {
    var designW=256,designH=descriptor.frame==='figure'?480:288;
    var scale=Math.min(targetWidth/designW,targetHeight/designH);
    var quality={scale:scale,strokeFloor:1/scale,bold:1,fine:true,grow:1,
      bottom:designH-10};
    if(qualityProfile&&qualityProfile.strokeFloor){
      quality.strokeFloor=Math.max(quality.strokeFloor,qualityProfile.strokeFloor);
    }
    var ox=(targetWidth-designW*scale)/2,oy=(targetHeight-designH*scale)/2;
    var scaffold=analyticScaffold(descriptor);
    var spec=descriptor.spec,f=scaffold.face;
    var icon=!!(qualityProfile&&qualityProfile.icon)&&descriptor.frame!=='figure';
    if(icon){
      /* An icon spends its few pixels on the head: zoom past the shoulders,
         keep the crown and headwear, and centre on the face. */
      var zoom=ICON_ZOOM,winW=designW/zoom,winH=designH/zoom;
      var faceH=f.chinBottom-f.top;
      var winX=clampV2(f.cx-winW/2,0,designW-winW);
      var winY=clampV2(f.top-faceH*.34,0,designH-winH);
      scale*=zoom;
      ox=(targetWidth-designW*scale/zoom)/2-winX*scale;
      oy=(targetHeight-designH*scale/zoom)/2-winY*scale;
      /* no mark may fall below about a cell pixel and a quarter, or the
         shrink to the smallest targets erases it */
      quality.scale=scale;
      quality.strokeFloor=Math.max(1.25/scale,qualityProfile.strokeFloor||0);
      quality.icon=true;
    }
    viewportX=viewportX||0;viewportY=viewportY||0;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(viewportX,viewportY,targetWidth,targetHeight);
    ctx.beginPath();ctx.rect(viewportX,viewportY,targetWidth,targetHeight);ctx.clip();
    ctx.translate(viewportX+ox,viewportY+oy);ctx.scale(scale,scale);
    paintCourtBackdrop(ctx,descriptor,designW,designH);
    /* Stylisation against apparent size: on a small head the features
       take more of the face to survive, and micro-detail is dropped so
       it cannot compete with the marks that carry identity. An atlas
       master supplies targets far smaller than the cell it renders at,
       so its caller floors the boldness for the sizes it will serve. */
    quality.bold=clampV2(96/Math.max(8,(f.chinBottom-f.top)*scale),1,2);
    if(qualityProfile&&qualityProfile.boldFloor){
      quality.bold=Math.max(quality.bold,qualityProfile.boldFloor);
    }
    /* the frame-filling head has the pixels to carry fine marks well
       into the bold range, so the gate sits higher than the reference's */
    quality.fine=quality.bold<1.6;
    quality.grow=1+(quality.bold-1)*.38;
    /* a large direct render has the pixels for strand-level texture that
       would only be noise in a cached card */
    quality.rich=quality.fine&&!quality.icon&&(f.chinBottom-f.top)*scale>=80;
    var headItem=descriptor.loadout.head;
    var coversHair=(headItem&&(headItem.art.kind==='ridgeHelm'||headItem.art.kind==='helm'||headItem.art.kind==='coif'||headItem.art.kind==='bascinet'))||
      (!headItem&&spec.coversHair);
    /* Attachment order is structural: back hair behind the body, the
       neck under the robe, draped cloth behind the head, then the face
       stack, hair, headwear, jewelry, and linen dressings last. */
    if(!coversHair)paintBackHair(ctx,scaffold,spec,quality);
    if(descriptor.frame==='figure'){
      /* the gown has a neckline, so the neck goes under it; the bust
         torso covers its own neck base, so there the neck goes on top */
      paintNeck(ctx,f,spec,quality);
      paintFigureBody(ctx,scaffold,descriptor,quality);
    }else{
      paintBustBody(ctx,f,spec,descriptor,quality);
      paintNeck(ctx,f,spec,quality);
    }
    if(!headItem)paintBackCostume(ctx,scaffold,spec,quality);
    paintEars(ctx,scaffold,spec,quality);
    paintHead(ctx,scaffold,spec,quality);
    paintFaceStructure(ctx,scaffold,spec,quality);
    if(!coversHair)paintHairShadow(ctx,scaffold,spec,quality);
    paintBeard(ctx,scaffold,spec,quality);
    paintFeatures(ctx,scaffold,spec,quality);
    paintMustache(ctx,scaffold,spec,quality);
    paintMarks(ctx,scaffold,spec,quality);
    if(!coversHair){
      paintFrontHair(ctx,scaffold,spec,quality);
      if(quality.rich)paintHairSheen(ctx,scaffold,spec,quality);
    }
    if(headItem)paintHeadItem(ctx,scaffold,spec,headItem,quality);
    else paintGeneratedHeadwear(ctx,scaffold,spec,quality);
    paintJewelry(ctx,scaffold,spec,descriptor,quality);
    paintMarkOverlay(ctx,scaffold,spec,quality);
    if(descriptor.frame==='figure')paintFigureInsets(ctx,descriptor,quality);
    ctx.restore();
  }

  /* Two compact tiers share the LRU rules: the bust tier serves targets
     up to its 96x108 cell, the icon tier serves targets up to 50x57 in
     the icon style. The bust atlas lives for the session; the icon atlas
     is freed whenever the derived portraits are cleared. */
  function atlasTier(name,cellW,cellH,strideW,strideH,width,height,profile,freeOnClear) {
    return {name:name,cellW:cellW,cellH:cellH,strideW:strideW,strideH:strideH,
      width:width,height:height,profile:profile,freeOnClear:freeOnClear,
      canvas:null,context:null,entries:Object.create(null),used:0};
  }
  /* the bust cell serves 50x57 through 96x108 CSS-pixel targets (cell
     and targets scale by the same DPR, so shrink ratios are unchanged):
     draw it bold enough for the faces it will be shrunk into, but with
     fine marks kept now that the head fills the cell */
  var BUST_TIER=atlasTier('bust',CELL_W,CELL_H,ATLAS_STRIDE_W,ATLAS_STRIDE_H,
    ATLAS_W,ATLAS_H,{boldFloor:1.55},false);
  var ICON_TIER=atlasTier('icon',ICON_W,ICON_H,ICON_STRIDE_W,ICON_STRIDE_H,
    ICON_ATLAS_W,ICON_ATLAS_H,{icon:true,boldFloor:ICON_BOLD},true);
  var ATLAS_TIERS=[BUST_TIER,ICON_TIER];
  var portraitState=null,portraitGeneration=0,figureMru=null;
  var pendingKeys=Object.create(null),pendingOrder=[],queueFrame=0;
  var cacheCounts={targetHits:0,atlasHits:0,coldRenders:0};

  function clearDerivedPortraits(keepState) {
    portraitGeneration++;
    ATLAS_TIERS.forEach(function(tier){
      tier.entries=Object.create(null);tier.used=0;
      if(tier.freeOnClear){tier.canvas=null;tier.context=null;}
    });
    figureMru=null;
    pendingKeys=Object.create(null);pendingOrder=[];
    if(queueFrame&&window.cancelAnimationFrame)window.cancelAnimationFrame(queueFrame);
    queueFrame=0;cacheCounts={targetHits:0,atlasHits:0,coldRenders:0};
    if(!keepState)portraitState=null;
  }
  function ensurePortraitState(state) {
    if(portraitState!==state){clearDerivedPortraits(true);portraitState=state;}
  }
  function ensureAtlas(tier) {
    if(tier.canvas)return;
    tier.canvas=document.createElement('canvas');tier.canvas.width=tier.width;tier.canvas.height=tier.height;
    tier.context=tier.canvas.getContext('2d',{alpha:false});
  }
  function desiredStamp(canvas,key) {
    return portraitGeneration+'|'+key+'@'+canvas.width+'x'+canvas.height;
  }
  function hasTargetStamp(canvas,key) {
    if(canvas._fbPortraitStamp===desiredStamp(canvas,key)){
      cacheCounts.targetHits++;return true;
    }
    return false;
  }
  function setTargetStamp(canvas,key) {
    canvas._fbPortraitStamp=desiredStamp(canvas,key);
  }
  function atlasEntry(tier,key) {
    var entry=tier.entries[key];
    if(entry)entry.used=++tier.used;
    return entry;
  }
  function atlasSlot(tier) {
    var occupied=[],key,entry,oldest=null;
    for(key in tier.entries){entry=tier.entries[key];occupied[entry.slot]=true;
      if(!oldest||entry.used<oldest.used)oldest=entry;}
    for(var i=0;i<ATLAS_SLOTS;i++)if(!occupied[i])return i;
    if(oldest){delete tier.entries[oldest.key];return oldest.slot;}
    return 0;
  }
  function renderAtlasEntry(tier,descriptor) {
    ensureAtlas(tier);var slot=atlasSlot(tier),x=(slot%8)*tier.strideW+ATLAS_GUTTER,
      y=Math.floor(slot/8)*tier.strideH+ATLAS_GUTTER;
    paintIllustration(tier.context,descriptor,tier.cellW,tier.cellH,x,y,tier.profile);
    var entry={key:descriptor.key,slot:slot,used:++tier.used};
    tier.entries[descriptor.key]=entry;cacheCounts.coldRenders++;return entry;
  }
  function blitAtlas(tier,canvas,entry,key) {
    var ctx=canvas.getContext('2d'),x=(entry.slot%8)*tier.strideW+ATLAS_GUTTER,
      y=Math.floor(entry.slot/8)*tier.strideH+ATLAS_GUTTER;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;
    if('imageSmoothingQuality' in ctx)ctx.imageSmoothingQuality='high';
    ctx.drawImage(tier.canvas,x,y,tier.cellW,tier.cellH,0,0,canvas.width,canvas.height);ctx.restore();
    setTargetStamp(canvas,key);
  }
  /* The compact tier for a canvas, or null when it paints directly. */
  function compactTier(canvas,descriptor) {
    if(descriptor.frame!=='bust'||descriptor.transparent||
      !(canvas.width>0&&canvas.height>0))return null;
    if(canvas.width<=ICON_W&&canvas.height<=ICON_H)return ICON_TIER;
    if(canvas.width<=CELL_W&&canvas.height<=CELL_H)return BUST_TIER;
    return null;
  }
  function compactStatus(tier,canvas,descriptor) {
    if(hasTargetStamp(canvas,descriptor.key))return 'target';
    var entry=atlasEntry(tier,descriptor.key);
    if(entry){cacheCounts.atlasHits++;blitAtlas(tier,canvas,entry,descriptor.key);return 'atlas';}
    return 'cold';
  }
  function paintDirect(canvas,descriptor) {
    var ctx=canvas.getContext('2d');
    paintIllustration(ctx,descriptor,canvas.width,canvas.height);
    cacheCounts.coldRenders++;setTargetStamp(canvas,descriptor.key);
  }

  FB.clearPortraitCache=function(){clearDerivedPortraits(false);};
  /* entries and bytes total both compact tiers; bytes counts only
     allocated atlases. */
  FB.portraitCacheStats=function(){
    var entries=0,bytes=0,key;
    ATLAS_TIERS.forEach(function(tier){
      for(key in tier.entries)entries++;
      if(tier.canvas)bytes+=tier.width*tier.height*4;
    });
    return {entries:entries,bytes:bytes,
      targetHits:cacheCounts.targetHits,atlasHits:cacheCounts.atlasHits,
      coldRenders:cacheCounts.coldRenders,queued:pendingOrder.length};
  };
  FB.paintPortrait=function(canvas,c,year,opts){
    if(!canvas||!c)return;opts=opts||{};
    var state=opts.state||FB.state;ensurePortraitState(state);
    var descriptor=portraitDescriptor(state,c,year,opts);
    if(hasTargetStamp(canvas,descriptor.key))return;
    var tier=compactTier(canvas,descriptor);
    if(tier){
      var entry=atlasEntry(tier,descriptor.key);
      if(entry){cacheCounts.atlasHits++;blitAtlas(tier,canvas,entry,descriptor.key);return;}
      entry=renderAtlasEntry(tier,descriptor);blitAtlas(tier,canvas,entry,descriptor.key);return;
    }
    paintDirect(canvas,descriptor);
  };

  FB.paintItem = function (canvas, state, value) {
    if (!canvas || !value) return;
    let item = typeof value === 'object' && value.defId
      ? (FB.resolveItemSnapshot ? FB.resolveItemSnapshot(value) : null)
      : (state && FB.resolveItemReadOnly
        ? FB.resolveItemReadOnly(state, value)
        : null);
    if (!item) return;
    var era = FB.campaignEra ? FB.campaignEra(state) : null;
    if ((item.def && item.def.artEras && item.def.artEras[era]) ||
        periodItemArtApplies(item, state)) {
      item = Object.assign({}, item, { art:normalizedArt(item, state, null) });
    }
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const hue = byte(item.visualSeed, 8) % 360;
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.42, 2, W * 0.5, H * 0.5, W * 0.7);
    grad.addColorStop(0, 'hsl(' + hue + ',18%,27%)');
    grad.addColorStop(1, '#171612');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    let artScale = Math.min(W, H) / 125;
    if (item.art && (item.art.kind === 'shield' || item.art.kind === 'book' ||
      item.art.kind === 'chest' || item.art.kind === 'jack')) artScale *= 0.9;
    drawItemArt(ctx, item, W / 2, H / 2, artScale, 0, false);
    /* ===== Figures and garments: item card variation =====
       A worn kind with a variation table (FBDATA.itemVariation) decorates
       its item card picture here, clipped to the garment silhouette; a
       kind with no table, and a small icon, are left as drawn above. */
    if (FB.itemVariation) FB.itemVariation.paintCard(ctx, item, W, H, artScale);
    /* ===== end item card variation ===== */
    ctx.strokeStyle = item.quality === 'masterwork' ? 'rgba(235,201,102,0.85)' :
      'rgba(200,170,90,0.35)';
    ctx.lineWidth = Math.max(1, W / 90);
    ctx.strokeRect(1, 1, W - 2, H - 2);
  };

  function copyPortraitOptions(opts) {
    var out={},key;opts=opts||{};for(key in opts)out[key]=opts[key];return out;
  }
  FB.paintPaperDoll=function(canvas,c,state,opts){
    if(!canvas||!c||!state)return;opts=copyPortraitOptions(opts);opts.frame='figure';opts.state=state;
    /* ===== Figures and garments: paper doll loading =====
       The figure-only scripts (js/portrait_anatomy.js,
       js/portrait_poses.js, js/portrait_figure.js and
       js/portrait_carry.js) load on the first figure paint through
       FB.figureFiles (js/main.js). Until they are ready the canvas shows a
       placeholder, is left unstamped and is painted again when they
       arrive; a canvas painted for another character meanwhile is not
       touched. Without the loader the figure paints as the page has it. */
    var figureFiles=FB.figureFiles;
    if(figureFiles&&!figureFiles.ready()){
      var waiting={c:c,state:state,opts:opts};
      canvas._fbFigureWait=waiting;
      canvas.setAttribute('data-figure-loading','true');canvas.setAttribute('aria-busy','true');
      var pctx=canvas.getContext('2d'),pw=canvas.width,ph=canvas.height;
      if(pctx&&pw&&ph){
        pctx.save();pctx.setTransform(1,0,0,1,0,0);pctx.clearRect(0,0,pw,ph);
        pctx.fillStyle='rgba(200,170,90,0.14)';
        pctx.beginPath();pctx.arc(pw*0.5,ph*0.14,pw*0.13,0,Math.PI*2);pctx.fill();
        pctx.beginPath();pctx.moveTo(pw*0.3,ph*0.3);pctx.lineTo(pw*0.7,ph*0.3);
        pctx.lineTo(pw*0.74,ph*0.62);pctx.lineTo(pw*0.66,ph*0.94);pctx.lineTo(pw*0.34,ph*0.94);
        pctx.lineTo(pw*0.26,ph*0.62);pctx.closePath();pctx.fill();pctx.restore();
      }
      figureFiles.load(function(error){
        if(canvas._fbFigureWait!==waiting)return;
        canvas._fbFigureWait=null;
        if(error){canvas.setAttribute('data-figure-loading','failed');canvas.removeAttribute('aria-busy');return;}
        FB.paintPaperDoll(canvas,c,state,waiting.opts);
      });
      return;
    }
    canvas._fbFigureWait=null;
    if(canvas.hasAttribute('data-figure-loading')){
      canvas.removeAttribute('data-figure-loading');canvas.removeAttribute('aria-busy');
    }
    /* ===== end paper doll loading ===== */
    ensurePortraitState(state);
    var descriptor=portraitDescriptor(state,c,state.date.year,opts);
    if(hasTargetStamp(canvas,descriptor.key))return;
    if(descriptor.transparent){paintDirect(canvas,descriptor);return;}
    if(!figureMru){
      var master=document.createElement('canvas');master.width=FIGURE_W;master.height=FIGURE_H;
      figureMru={key:'',canvas:master};
    }
    if(figureMru.key!==descriptor.key){
      paintIllustration(figureMru.canvas.getContext('2d'),descriptor,FIGURE_W,FIGURE_H);
      cacheCounts.coldRenders++;figureMru.key=descriptor.key;
    }
    var ctx=canvas.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=true;
    if('imageSmoothingQuality' in ctx)ctx.imageSmoothingQuality='high';
    ctx.drawImage(figureMru.canvas,0,0,canvas.width,canvas.height);ctx.restore();
    setTargetStamp(canvas,descriptor.key);
  };

  function queueOptions(state,c) {
    return {};
  }
  function waiterDescriptor(waiter) {
    if(waiter.state!==portraitState||!waiter.state.chars)return null;
    var c=waiter.state.chars[waiter.charId];if(!c)return null;
    var opts=queueOptions(waiter.state,c);
    return portraitDescriptor(waiter.state,c,waiter.state.date.year,opts);
  }
  /* A waiter stays valid while its canvas is live, its character still
     produces the group's key, and its size still selects the group's tier. */
  function validWaiter(waiter,group) {
    if(!waiter.canvas||waiter.canvas.isConnected===false||
      !waiter.canvas.width||!waiter.canvas.height)return null;
    var descriptor=waiterDescriptor(waiter);
    if(!descriptor||descriptor.key!==group.key)return null;
    return compactTier(waiter.canvas,descriptor)===group.tier?descriptor:null;
  }
  function prunePending() {
    var next=[],i,key,group,j,kept;
    for(i=0;i<pendingOrder.length;i++){key=pendingOrder[i];group=pendingKeys[key];
      if(!group)continue;kept=[];
      for(j=0;j<group.waiters.length;j++)if(validWaiter(group.waiters[j],group))kept.push(group.waiters[j]);
      if(kept.length){group.waiters=kept;next.push(key);}else delete pendingKeys[key];
    }
    pendingOrder=next;
  }
  function queueCompact(tier,canvas,c,state,year,descriptor) {
    var queueKey=tier.name+'|'+descriptor.key;
    var group=pendingKeys[queueKey],i;
    if(!group){
      if(pendingOrder.length>=128)prunePending();
      if(pendingOrder.length>=128)return false;
      group={key:descriptor.key,tier:tier,descriptor:descriptor,waiters:[]};
      pendingKeys[queueKey]=group;pendingOrder.push(queueKey);
    }
    for(i=0;i<group.waiters.length;i++)if(group.waiters[i].canvas===canvas)return true;
    group.waiters.push({canvas:canvas,charId:c.id,state:state,year:year});return true;
  }
  function paintPendingGroup(group) {
    var live=[],i,descriptor;
    for(i=0;i<group.waiters.length;i++){
      descriptor=validWaiter(group.waiters[i],group);
      if(descriptor)live.push({waiter:group.waiters[i],descriptor:descriptor});
    }
    if(!live.length)return false;
    var entry=atlasEntry(group.tier,group.key);
    if(!entry)entry=renderAtlasEntry(group.tier,live[0].descriptor);
    else cacheCounts.atlasHits++;
    for(i=0;i<live.length;i++)blitAtlas(group.tier,live[i].waiter.canvas,entry,group.key);
    return true;
  }
  function flushPortraitQueue(all) {
    queueFrame=0;
    // Dress follows rank and faith: wait until no day is half done.
    if(!all&&FB.game&&FB.game.dayOpen&&FB.game.dayOpen()){schedulePortraitQueue();return;}
    var start=window.performance&&performance.now?performance.now():Date.now();
    var painted=0,key,group,now;
    while(pendingOrder.length){
      key=pendingOrder.shift();group=pendingKeys[key];delete pendingKeys[key];
      if(group&&paintPendingGroup(group))painted++;
      now=window.performance&&performance.now?performance.now():Date.now();
      if(!all&&painted>=1&&now-start>=6)break;
    }
    if(pendingOrder.length&&!all)queueFrame=requestAnimationFrame(function(){flushPortraitQueue(false);});
  }
  function schedulePortraitQueue() {
    if(!queueFrame&&pendingOrder.length)queueFrame=requestAnimationFrame(function(){flushPortraitQueue(false);});
  }

  /* Paint retained portrait canvases after a DOM render. The first cold
     compact face is synchronous; later keys share a bounded frame queue. */
  FB.paintFaces=function(root,state,options){
    if(!root||!state)return;options=options||{};ensurePortraitState(state);
    var list=root.querySelectorAll('canvas.pface[data-cid]'),coldPainted=false;
    var i,canvas,c,opts,descriptor,status,entry,tier;
    for(i=0;i<list.length;i++){
      canvas=list[i];c=state.chars[canvas.getAttribute('data-cid')];if(!c)continue;
      opts=queueOptions(state,c);descriptor=portraitDescriptor(state,c,state.date.year,opts);
      tier=compactTier(canvas,descriptor);
      if(!tier){FB.paintPortrait(canvas,c,state.date.year,opts);continue;}
      status=compactStatus(tier,canvas,descriptor);if(status!=='cold')continue;
      if(options.immediate||!coldPainted){
        entry=renderAtlasEntry(tier,descriptor);blitAtlas(tier,canvas,entry,descriptor.key);coldPainted=true;
      }else if(!queueCompact(tier,canvas,c,state,state.date.year,descriptor)){
        entry=renderAtlasEntry(tier,descriptor);blitAtlas(tier,canvas,entry,descriptor.key);
      }
    }
    if(options.immediate)flushPortraitQueue(true);else schedulePortraitQueue();
    var dolls=root.querySelectorAll('canvas.paperdoll[data-cid]');
    for(i=0;i<dolls.length;i++){c=state.chars[dolls[i].getAttribute('data-cid')];
      if(c)FB.paintPaperDoll(dolls[i],c,state);}
    var items=root.querySelectorAll('canvas.itemart[data-item]');
    for(i=0;i<items.length;i++)FB.paintItem(items[i],state,items[i].getAttribute('data-item'));
    FB.paintCrests(root);
  };
  FB.portraitDpr = DPR;
  /* w/h are CSS pixels; the backing store scales by the shared portrait DPR. */
  FB.sizeFaceCanvas = function (canvas, w, h) {
    if (!canvas) return;
    canvas.width = Math.round(w * DPR); canvas.height = Math.round(h * DPR);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  };
  FB.faceTag = function (c, w, h) {
    return '<canvas class="pface" data-cid="' + c.id + '" width="' + Math.round(w * DPR) +
      '" height="' + Math.round(h * DPR) + '" style="width:' + w + 'px;height:' + h +
      'px"></canvas>';
  };

  /* ===== Period appearance: look resolver hook =====
     portraitDescriptor calls periodLook(period) after it has generated hair
     and beard grooming and before authored portrait profiles and saved
     appearance choices override them. period carries the subject (c), state,
     year, culture, culture profile, religion, faith attire, identity, dress
     and spec; a hook that changes the look pushes its resolved profile ids
     into period.keys so the visual key changes with it. The look resolver
     (FB.periodLooks, js/portrait_looks.js) rewrites the generated grooming
     from the period look profiles of data/looks.js; without it, or without
     its general tables, the painter's own grooming stands. */
  function periodLook(period) {
    var looks = FB.periodLooks;
    if (looks && typeof looks.apply === 'function') looks.apply(period);
    return period;
  }
  /* Ids the painter can draw for a table, including generated-only hair
     (receding, bald, tonsure): the look validator checks the styles a
     profile may draw against this, and the selectable ones against known. */
  FB.portraitShapes.paints = function (table, id) {
    return typeof id === 'string' && (builtinShape(table, id) || !!registeredShape(table, id));
  };
  /* ===== end look resolver hook ===== */

  /* ===== Period appearance: wardrobe selection =====
     portraitDescriptor calls periodWardrobe(period) once the era or
     government wardrobe is chosen. A hook may set period.wardrobeId and
     period.dress.wardrobe; station and role rules stay inside the wardrobe.

     FB.periodDress picks each wardrobe part (garments, trim, fur, headwear,
     chain) from the wardrobes whose dresses entries name the subject's
     culture, tradition or faith, through the look resolver's chain: the
     faith layer while the subject's faith dress holds, then the culture,
     its lookFrom cultures, its parents and its tradition, each nearest the
     year. A part no entry supplies comes from the era or government
     wardrobe chosen before, so without dresses entries every portrait wears
     today's wardrobe. A government form costume keeps its override. At a
     foreign court (the residence holder's or liege's) the culture side
     follows the court's culture unless the subject's rank latitude
     (FBDATA.looks.courtLatitude) lets them keep their own; faith dress and
     the keepRoles careers always follow the subject's own faith. Pure: no
     RNG, no state change. Schema: docs/MODDING.md (Period appearance, Dress
     follows culture, faith, period and court). */
  var DRESS_PARTS = ['garments', 'trim', 'fur', 'headwear', 'chain'];
  var DRESS_ENTRY_FIELDS = { culture:1, tradition:1, faith:1, yearMin:1, yearMax:1, basis:1 };
  var dressCapture = null;
  function hasOwnV2(table, key) {
    return plainObjectV2(table) && Object.prototype.hasOwnProperty.call(table, key);
  }
  function dressLooks() {
    return plainObjectV2(FBDATA.looks) ? FBDATA.looks : {};
  }
  /* Every dresses entry, keyed by owner: c:culture, t:tradition, r:faith. */
  function dressIndex(tables) {
    var index = Object.create(null), any = false;
    Object.keys(tables).forEach(function (id) {
      var wardrobe = tables[id];
      if (!plainObjectV2(wardrobe) || !Array.isArray(wardrobe.dresses)) return;
      wardrobe.dresses.forEach(function (entry, at) {
        if (!plainObjectV2(entry)) return;
        var cultureId = entry.culture, traditionId = entry.tradition, faithId = entry.faith;
        var key = typeof cultureId === 'string' ? 'c:' + cultureId
          : typeof traditionId === 'string' ? 't:' + traditionId
            : typeof faithId === 'string' ? 'r:' + faithId : '';
        if (!key) return;
        (index[key] = index[key] || []).push({ wardrobe:id, entry:entry, at:at });
        any = true;
      });
    });
    return any ? index : null;
  }
  /* An owner's entries nearest the year first: the one covering it, then
     the others by distance, an earlier one first on a tie. */
  function dressRows(index, key, year, link) {
    var list = index[key] || [];
    return list.map(function (row, order) {
      var entry = row.entry;
      var lo = typeof entry.yearMin === 'number' ? entry.yearMin : -Infinity;
      var hi = typeof entry.yearMax === 'number' ? entry.yearMax : Infinity;
      var later = year < lo, gap = later ? lo - year : (year > hi ? year - hi : 0);
      return { wardrobe:row.wardrobe, owner:key.slice(2), gap:gap, later:later, order:order,
        link:link || (gap === 0 ? 'sameDate' : (later ? 'laterDate' : 'earlierDate')),
        yearMin:entry.yearMin, yearMax:entry.yearMax };
    }).sort(function (a, b) {
      return a.gap - b.gap || (a.later ? 1 : 0) - (b.later ? 1 : 0) || a.order - b.order;
    });
  }
  function lookRecordOf(id) {
    var regional = FBDATA.lookCultures, base = dressLooks().baseCultures;
    if (hasOwnV2(regional, id) && plainObjectV2(regional[id])) return regional[id];
    return hasOwnV2(base, id) && plainObjectV2(base[id]) ? base[id] : null;
  }
  /* The culture side of the chain: the culture, its lookFrom cultures in
     declared order (depth first), its parents nearest first, its tradition. */
  function dressCultureLinks(index, state, culture, year) {
    var links = [], seen = Object.create(null);
    function push(rows) { Array.prototype.push.apply(links, rows); }
    seen[culture] = true;
    push(dressRows(index, 'c:' + culture, year, null));
    (function follow(record) {
      var from = record && Array.isArray(record.lookFrom) ? record.lookFrom : [];
      for (var i = 0; i < from.length; i++) {
        var id = from[i];
        if (typeof id !== 'string' || seen[id]) continue;
        seen[id] = true;
        push(dressRows(index, 'c:' + id, year, 'lookFrom'));
        follow(lookRecordOf(id));
      }
    })(lookRecordOf(culture));
    var exists = !!(FB.cultureExists && FB.cultureExists(culture, state));
    var lineage = exists && FB.cultureLineage ? FB.cultureLineage(culture, state) : [];
    for (var i = 1; i < lineage.length; i++) {
      if (seen[lineage[i]]) continue;
      seen[lineage[i]] = true;
      push(dressRows(index, 'c:' + lineage[i], year, 'parentCulture'));
    }
    var tradition = exists && FB.cultureGroup ? FB.cultureGroup(culture, state) : '';
    if (tradition) push(dressRows(index, 't:' + tradition, year, 'traditionProfile'));
    return links;
  }
  function dressFaithLinks(index, faithLineage, year) {
    var links = [];
    faithLineage.forEach(function (id) {
      Array.prototype.push.apply(links, dressRows(index, 'r:' + id, year, 'faithProfile'));
    });
    return links;
  }
  /* Each part from the first link whose wardrobe declares it, else from the
     base wardrobe. */
  function dressParts(tables, links, baseId) {
    var out = {};
    DRESS_PARTS.forEach(function (part) {
      for (var i = 0; i < links.length; i++) {
        var wardrobe = tables[links[i].wardrobe];
        if (plainObjectV2(wardrobe) && Array.isArray(wardrobe[part])) {
          var row = links[i];
          out[part] = { wardrobe:row.wardrobe, link:row.link, owner:row.owner,
            yearMin:row.yearMin, yearMax:row.yearMax };
          return;
        }
      }
      out[part] = { wardrobe:baseId, link:'baseWardrobe' };
    });
    return out;
  }
  /* A faith weight moved by the traitWeights faith weights of a subject's
     traits, each counted once, kept from 0 to 1. */
  function traitFaithWeight(base, traits, looks) {
    var weight = base, weights = plainObjectV2(looks.traitWeights) ? looks.traitWeights : {};
    var counted = Object.create(null);
    traits.forEach(function (trait) {
      if (typeof trait !== 'string' || counted[trait] || !hasOwnV2(weights, trait)) return;
      counted[trait] = true;
      var shift = plainObjectV2(weights[trait]) ? weights[trait].faith : null;
      if (typeof shift === 'number' && isFinite(shift)) weight += shift;
    });
    return clampV2(weight, 0, 1);
  }
  /* The share of subjects who keep their faith's dress (covers, garment
     swaps, faith wardrobes): looks.courtDress.faithDress moved by the
     traitWeights faith weights. Without faithDress the faith dress holds. */
  function faithDressHolds(c, identity, looks) {
    var court = plainObjectV2(looks.courtDress) ? looks.courtDress : null;
    if (!court || typeof court.faithDress !== 'number') return { holds:true, weight:null };
    var weight = traitFaithWeight(court.faithDress, Array.isArray(c.traits) ? c.traits : [], looks);
    return { holds:weight >= 1 || saltedUnit(identity, 'look-faith', 0) < weight, weight:weight };
  }
  /* The realm whose court a subject lives at, as the portrait's government
     scope reads it: the player's liege or local holder, a ruler's own realm
     (no foreign court), otherwise the residence holder. */
  function dressCourtRealm(state, c) {
    if (!state || !plainObjectV2(state.realms) || !c) return null;
    var p = state.player;
    if (p && c.id && c.id === p.charId) {
      if (state.realms.player && state.realms.player.alive) return null;
      return p.liege || (state.holder && state.holder[p.provinceId]) ||
        (state.owner && state.owner[p.provinceId]) || null;
    }
    if (c.id && hasOwnV2(state.realms, c.id) && state.realms[c.id] === c) return null;
    if (c.id && state.chars && FB.realmIdForRulerCharacter &&
        FB.realmIdForRulerCharacter(state, c)) return null;
    if (typeof c.realmId === 'string' && hasOwnV2(state.realms, c.realmId)) return c.realmId;
    var pid = c.homeProvinceId || c.provinceId;
    if (!pid && p && c.id && FB.characterResidence) pid = FB.characterResidence(state, c);
    return pid && (state.holder && state.holder[pid] || state.owner && state.owner[pid]) || null;
  }
  /* The descriptor's station tier and career, read the same way. */
  function dressSubject(period) {
    var state = period.state, c = period.c || {}, opts = period.opts || {};
    var isPlayer = !!(state && state.player && c.id === state.player.charId);
    var tier = opts.tier !== undefined ? opts.tier : (isPlayer
      ? state.player.tier : (FB.stationOf ? FB.stationOf(c) : c.station || 0));
    var year = Number(period.year) || 0;
    var child = year - (isFinite(c.born) ? c.born : year) < 13;
    var profession = opts.profession !== undefined && opts.profession !== null ? opts.profession
      : (c.career && c.career.profession) ||
        (isPlayer && state.player.profession) || c.role || 'none';
    return { tier:clampV2(Math.round(Number(tier) || 0), 0, 7),
      profession:child ? 'none' : (profession || 'none') };
  }
  function governmentCostume(period, tables) {
    var forms = FBDATA.governmentForms || {};
    var formId = period.ladderContext && period.ladderContext.formId;
    var form = typeof formId === 'string' && hasOwnV2(forms, formId) ? forms[formId] : null;
    return !!(form && typeof form.costume === 'string' && hasOwnV2(tables, form.costume));
  }
  /* Neither the government form nor the era named a costume: the first
     wardrobe marked default, else the wardrobe chosen before. */
  function defaultWardrobeId(period, tables) {
    var eras = FBDATA.eras || {}, c = period.c || {};
    var eraId = typeof c.era === 'string' && hasOwnV2(eras, c.era) ? c.era
      : FB.campaignEra ? FB.campaignEra(period.state) : null;
    var era = eraId && hasOwnV2(eras, eraId) ? eras[eraId] : null;
    if (era && typeof era.costume === 'string' && hasOwnV2(tables, era.costume)) return period.wardrobeId;
    var ids = Object.keys(tables);
    for (var i = 0; i < ids.length; i++) {
      if (plainObjectV2(tables[ids[i]]) && tables[ids[i]].default === true) return ids[i];
    }
    return period.wardrobeId;
  }
  function hasFaithCover(rules) {
    return Array.isArray(rules) && rules.some(function (rule) {
      return plainObjectV2(rule) && !!rule.faithCover;
    });
  }
  function resolveDress(period) {
    var tables = FBDATA.wardrobes, looks = dressLooks();
    var info = { applied:false };
    if (!plainObjectV2(tables) || !period || !period.dress) return info;
    var c = period.c || {}, state = period.state || null;
    var government = governmentCostume(period, tables);
    var baseId = government ? period.wardrobeId : defaultWardrobeId(period, tables);
    var base = plainObjectV2(tables[baseId]) ? tables[baseId] : {};
    var keys = [];
    info.applied = true;
    info.base = baseId;
    info.government = government;
    /* Faith dress: a subject whose faith dress lapses (the cynical weight)
       sheds the faith's covers and garment swaps and its faith wardrobes. */
    var faith = faithDressHolds(c, period.identity, looks);
    info.faithDress = faith.holds;
    info.faithDressWeight = faith.weight;
    var attire = plainObjectV2(period.dress.attire) ? period.dress.attire : {};
    if (!faith.holds && (attire.covers !== undefined || attire.garments !== undefined)) {
      var relaxed = {};
      Object.keys(attire).forEach(function (key) {
        if (key !== 'covers' && key !== 'garments') relaxed[key] = attire[key];
      });
      period.dress.attire = relaxed;
      keys.push('faithDress=relaxed');
    }
    var parts = null, index = government ? null : dressIndex(tables);
    var year = Math.floor(Number(period.year) || 0);
    var culture = String(period.culture || '');
    /* Without dresses entries the court changes nothing, so it is read only
       for explain. */
    if (index || (dressCapture && !government)) {
      var religion = period.religion;
      var faithId = religion && typeof religion.id === 'string' ? religion.id : '';
      var lineage = faithId && FB.faithLineage ? FB.faithLineage(faithId, state) : [];
      if (faithId && !lineage.length) lineage = [faithId];
      var faithSide = index && faith.holds ? dressFaithLinks(index, lineage, year) : [];
      if (index) {
        parts = dressParts(tables, faithSide.concat(dressCultureLinks(index, state, culture, year)), baseId);
      }
      /* The foreign-court rule: hair and beard never change here; the
         culture side of dress follows the court unless rank keeps it. A
         latitude of 1 always keeps, 0 always conforms. */
      var courtRealm = dressCourtRealm(state, c);
      var courtCulture = courtRealm && FB.realmCultureId ? FB.realmCultureId(state, courtRealm) : null;
      if (courtCulture && courtCulture !== culture) {
        var subject = dressSubject(period);
        var court = plainObjectV2(looks.courtDress) ? looks.courtDress : {};
        var keeps = faith.holds && Array.isArray(court.keepRoles) && court.keepRoles.length &&
          FB.professionHasRole && FB.professionHasRole(subject.profession, court.keepRoles);
        var latitude = FB.periodLooks && FB.periodLooks.courtLatitude
          ? FB.periodLooks.courtLatitude(subject.tier) : null;
        var roll = saltedByte(period.identity, 'look-court', 0) / 256;
        var conforms = !keeps && typeof latitude === 'number' && roll >= latitude;
        info.court = { realm:courtRealm, culture:courtCulture, tier:subject.tier, latitude:latitude,
          roll:roll, keepsRole:!!keeps, conforms:conforms };
        if (conforms && index) {
          var ownParts = parts;
          parts = dressParts(tables, faithSide.concat(dressCultureLinks(index, state, courtCulture, year)), baseId);
          info.ownParts = ownParts;
          if (DRESS_PARTS.some(function (part) {
            return parts[part].wardrobe !== ownParts[part].wardrobe;
          })) keys.push('court=' + courtCulture);
        }
      }
    }
    if (parts) {
      var differs = DRESS_PARTS.some(function (part) { return parts[part].wardrobe !== baseId; });
      var wardrobe = {};
      DRESS_PARTS.forEach(function (part) {
        var source = tables[parts[part].wardrobe];
        wardrobe[part] = plainObjectV2(source) ? source[part] : undefined;
      });
      /* The under, over and cloak layers follow the wardrobe that dresses
         the body. */
      var bodySource = tables[parts.garments.wardrobe];
      FIGURE_WARDROBE_LAYERS.forEach(function (layer) {
        wardrobe[layer] = plainObjectV2(bodySource) ? bodySource[layer] : undefined;
      });
      /* Faith covers come from the subject's own faith at any court: a court
         headwear without a faith cover rule keeps the subject's own ones. */
      var ownHead = info.ownParts && tables[info.ownParts.headwear.wardrobe];
      if (info.ownParts && parts.headwear.wardrobe !== info.ownParts.headwear.wardrobe &&
          !hasFaithCover(wardrobe.headwear) && plainObjectV2(ownHead) && hasFaithCover(ownHead.headwear)) {
        wardrobe.headwear = ownHead.headwear.filter(function (rule) {
          return plainObjectV2(rule) && !!rule.faithCover;
        }).concat(Array.isArray(wardrobe.headwear) ? wardrobe.headwear : []);
        parts.headwear.ownCovers = true;
      }
      info.parts = parts;
      if (!differs && !parts.headwear.ownCovers) parts = null;
    }
    if (parts) {
      period.dress.wardrobe = wardrobe;
      period.wardrobeId = parts.garments.wardrobe;
      keys.push('dress=' + DRESS_PARTS.map(function (part) {
        return part + ':' + parts[part].wardrobe;
      }).join(';') + (parts.headwear.ownCovers ? ';ownCovers' : ''));
    } else if (baseId !== period.wardrobeId) {
      period.dress.wardrobe = base;
      period.wardrobeId = baseId;
      keys.push('dress=' + baseId);
    }
    if (!info.parts) info.parts = dressParts(tables, [], period.wardrobeId);
    info.wardrobe = period.wardrobeId;
    info.keys = keys.slice();
    if (keys.length && Array.isArray(period.keys)) Array.prototype.push.apply(period.keys, keys);
    return info;
  }
  /* Without FB.periodDress (a test taking it away), the era or government
     wardrobe stands as chosen. */
  function periodWardrobe(period) {
    var selection = FB.periodDress;
    if (selection && typeof selection.apply === 'function') selection.apply(period);
    return period;
  }
  FB.periodDress = {
    apply:function (period) {
      var info = resolveDress(period);
      if (dressCapture) {
        Object.keys(info).forEach(function (key) { dressCapture[key] = info[key]; });
      }
      return period;
    },
    /* What dressed one subject: the base wardrobe, whether a government
       costume overrode the chain, the faith dress roll, the court (realm,
       culture, rank latitude, roll, conformity) and each part's source
       wardrobe and link. Pure; tests and tools read it. */
    explain:function (c, year, state, opts) {
      var out = { applied:false }, previous = dressCapture;
      dressCapture = out;
      try { FB.characterLook(c, year, state, opts || {}); }
      finally { dressCapture = previous; }
      return out;
    },
    courtRealm:dressCourtRealm
  };

  /* Validation of wardrobe dresses entries and default marks, and of the
     courtDress look field. Ids are checked against the given catalogue. */
  function dressBookmarkHas(data, table, id) {
    var bookmarks = plainObjectV2(data.bookmarks) ? data.bookmarks : {};
    return Object.keys(bookmarks).some(function (key) {
      var def = bookmarks[key];
      if (!plainObjectV2(def)) return false;
      if (hasOwnV2(def[table], id)) return true;
      var revisions = plainObjectV2(def.revisions) ? def.revisions : {};
      return Object.keys(revisions).some(function (r) {
        return plainObjectV2(revisions[r]) && hasOwnV2(revisions[r][table], id);
      });
    });
  }
  function dressKnown(data, kind, id) {
    if (typeof id !== 'string' || !id) return false;
    if (kind === 'culture') {
      return hasOwnV2(data.cultures, id) || dressBookmarkHas(data, 'cultures', id) ||
        !!(FB.cultureExists && FB.cultureExists(id, null));
    }
    if (kind === 'faith') {
      return hasOwnV2(data.religions, id) || dressBookmarkHas(data, 'religions', id) ||
        !!(FB.faithExists && FB.faithExists(id, null));
    }
    return hasOwnV2(data.cultureTraditions, id);
  }
  function dressRoleKnown(data, role) {
    if (typeof role !== 'string') return false;
    if (hasOwnV2(FB.CAREER_ROLES, role)) return true;
    var careers = plainObjectV2(data.careers) ? data.careers : {};
    return Object.keys(careers).some(function (key) {
      var def = careers[key];
      return plainObjectV2(def) && (def.role === role ||
        (Array.isArray(def.roles) && def.roles.indexOf(role) >= 0));
    });
  }
  function dressBasisFault(data, basis) {
    if (basis === 'attested') return '';
    if (!plainObjectV2(basis)) return FB.T('needs a basis: attested, or from, year and reason for an approximation.');
    var extra = Object.keys(basis).filter(function (key) {
      return key !== 'from' && key !== 'year' && key !== 'reason';
    });
    if (extra.length) return FB.T('has an unrecognized basis field {field}.', { field:extra[0] });
    if (!(dressKnown(data, 'culture', basis.from) || dressKnown(data, 'faith', basis.from) ||
        dressKnown(data, 'tradition', basis.from))) {
      return FB.T('has a basis that names no culture, faith or tradition.');
    }
    if (typeof basis.year !== 'number' || Math.floor(basis.year) !== basis.year) {
      return FB.T('has a basis year that is not an integer.');
    }
    if (typeof basis.reason !== 'string' || !basis.reason.trim() || basis.reason.length > 240) {
      return FB.T('has a basis reason that is not one line of 1 to 240 characters.');
    }
    return '';
  }
  function dressFaults(data) {
    data = data || FBDATA;
    var out = [], tables = plainObjectV2(data.wardrobes) ? data.wardrobes : {};
    var spans = Object.create(null);
    function bad(id, at, detail) {
      out.push(FB.T('Wardrobe {id} dresses entry {index} {detail}',
        { id:id, index:at, detail:detail }));
    }
    Object.keys(tables).forEach(function (id) {
      var wardrobe = tables[id];
      if (!plainObjectV2(wardrobe)) return;
      if (wardrobe.default !== undefined && typeof wardrobe.default !== 'boolean') {
        out.push(FB.T('Wardrobe {id} default must be true or false.', { id:id }));
      }
      if (wardrobe.dresses === undefined) return;
      if (!Array.isArray(wardrobe.dresses) || wardrobe.dresses.length > 64) {
        out.push(FB.T('Wardrobe {id} dresses must list up to 64 entries.', { id:id }));
        return;
      }
      wardrobe.dresses.forEach(function (entry, at) {
        if (!plainObjectV2(entry)) { bad(id, at, FB.T('must be an object.')); return; }
        Object.keys(entry).forEach(function (key) {
          if (!hasOwnV2(DRESS_ENTRY_FIELDS, key)) bad(id, at, FB.T('has an unrecognized field {field}.', { field:key }));
        });
        var kinds = ['culture', 'tradition', 'faith'].filter(function (kind) {
          return entry[kind] !== undefined;
        });
        if (kinds.length !== 1) {
          bad(id, at, FB.T('must name exactly one culture, tradition or faith.'));
          return;
        }
        var kind = kinds[0];
        if (!dressKnown(data, kind, entry[kind])) {
          bad(id, at, FB.T('names an unknown {kind} {value}.', { kind:kind, value:String(entry[kind]) }));
        }
        var fault = dressBasisFault(data, entry.basis);
        if (fault) bad(id, at, fault);
        ['yearMin', 'yearMax'].forEach(function (key) {
          var value = entry[key];
          if (value !== undefined && (typeof value !== 'number' || Math.floor(value) !== value)) {
            bad(id, at, FB.T('has a {field} that is not an integer year.', { field:key }));
          }
        });
        var lo = typeof entry.yearMin === 'number' ? entry.yearMin : -Infinity;
        var hi = typeof entry.yearMax === 'number' ? entry.yearMax : Infinity;
        if (lo > hi) { bad(id, at, FB.T('has yearMin after yearMax.')); return; }
        var owner = kind + ':' + entry[kind];
        (spans[owner] = spans[owner] || []).push({ lo:lo, hi:hi, id:id, at:at });
      });
    });
    Object.keys(spans).forEach(function (owner) {
      var list = spans[owner].sort(function (a, b) { return a.lo - b.lo; });
      for (var i = 1; i < list.length; i++) {
        if (list[i].lo <= list[i - 1].hi) {
          out.push(FB.T('Wardrobes {first} and {second} dress {owner} in overlapping years.',
            { first:list[i - 1].id, second:list[i].id, owner:owner }));
          break;
        }
      }
    });
    return out;
  }
  FB.periodDress.faults = dressFaults;
  /* Base and bookmark validation of wardrobes also checks dresses entries. */
  var wardrobeShapeChecks = FB.validateWardrobeData;
  FB.validateWardrobeData = function () {
    return wardrobeShapeChecks.apply(this, arguments).concat(dressFaults(FBDATA));
  };
  /* looks.courtDress: { keepRoles, faithDress }, checked by the look
     validator (js/portrait_looks.js) through its extension table. */
  FB.periodLookFields = FB.periodLookFields || {};
  if (!FB.periodLookFields.looks) FB.periodLookFields.looks = {};
  if (!FB.periodLookFields.profile) FB.periodLookFields.profile = {};
  FB.periodLookFields.looks.courtDress = function (value, path, data) {
    data = data || FBDATA;
    if (!plainObjectV2(value)) return FB.T('must be an object of keepRoles and faithDress.');
    var extra = Object.keys(value).filter(function (key) {
      return key !== 'keepRoles' && key !== 'faithDress';
    });
    if (extra.length) return FB.T('has an unrecognized field {field}.', { field:extra[0] });
    if (value.keepRoles !== undefined) {
      if (!Array.isArray(value.keepRoles) || value.keepRoles.length > 16) {
        return FB.T('keepRoles must list up to 16 career roles.');
      }
      for (var i = 0; i < value.keepRoles.length; i++) {
        if (!dressRoleKnown(data, value.keepRoles[i])) {
          return FB.T('keepRoles names a role no career has: {role}.', { role:String(value.keepRoles[i]) });
        }
      }
    }
    if (value.faithDress !== undefined && !(typeof value.faithDress === 'number' &&
        isFinite(value.faithDress) && value.faithDress >= 0 && value.faithDress <= 1)) {
      return FB.T('faithDress must be a number from 0 to 1.');
    }
    return '';
  };
  /* ===== end wardrobe selection ===== */

  /* ===== Period appearance: item art selection =====
     normalizedArt calls periodItemArt(item, state, art, period) after artEras
     with the art source it will paint; period is the wearer's descriptor
     context or null for a standalone item picture. FB.paintItem asks
     periodItemArtApplies(item, state) whether to normalize an item without
     artEras.

     Item art profiles (FBDATA.itemArtProfiles, joined from
     data/item_art_<region>.js and JSON mods) patch an item's art kind,
     materials and motifs by culture, tradition or faith and year. An item
     with a saved origin { culture, year } resolves by the culture and year
     that made it; any other item resolves by its holder's culture, faith
     and the current campaign year. The chain is the look resolver's: the
     culture's own profiles nearest the year first, then its lookFrom
     cultures, its parent cultures and its tradition; each art field takes
     the first link that sets it, and the item's own art (after artEras)
     is the global default. A holder's faith profiles then win where they
     set a field, unless the holder's faith weight (FBDATA.looks faithWeight
     and traitWeights) is below one half, when they only fill fields the
     culture chain leaves out. Resolution is a pure read; the item's visual
     key carries the resolved art. Schema: docs/MODDING.md (Period
     appearance, Item art follows culture, faith and period). */
  var itemArtOwn = Object.prototype.hasOwnProperty;
  /* The art fields normalizedArt keeps, besides kind. */
  var ITEM_ART_MATERIALS = { metals:1, gems:1, cloths:1, leathers:1, stones:1, woods:1, covers:1,
    grips:1, cords:1, wraps:1, threads:1, trims:1, pages:1 };
  var ITEM_ART_MOTIFS = { runes:1, pattern:1, seal:1, mark:1, glow:1, wings:1, spurs:1, stem:1,
    bird:1, mace:1, curve:1, arm:1, hammer:1, cross:1, globes:1, drop:1, oval:1, disc:1, lid:1,
    pouch:1, face:1, mask:1, hung:1, bands:1, lapped:1, cabochon:1, great:1, beast:1, temples:1,
    tablet:1, wreath:1, chart:1, dial:1, rondel:1, studs:1 };
  var ITEM_ART_KIND = { kind:1 };
  var ITEM_ART_PROFILE_FIELDS = { basis:1, culture:1, tradition:1, faith:1, yearMin:1, yearMax:1,
    items:1, kinds:1 };
  var ITEM_ART_BASIS_FIELDS = { from:1, year:1, reason:1 };
  /* The owner fields a profile names exactly one of, in chain order. Field
     names stay object keys so engine code quotes no content-like id. */
  var ITEM_ART_OWNERS = Object.keys({ culture:1, tradition:1, faith:1 });
  var OWNER_CULTURE = ITEM_ART_OWNERS[0], OWNER_TRADITION = ITEM_ART_OWNERS[1],
    OWNER_FAITH = ITEM_ART_OWNERS[2];
  var ITEM_ART_ID = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
  var ITEM_ART_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

  function itemArtHas(table, key) {
    return plainObjectV2(table) && itemArtOwn.call(table, key);
  }
  function itemArtField(key) {
    return itemArtOwn.call(ITEM_ART_KIND, key) || itemArtOwn.call(ITEM_ART_MATERIALS, key) ||
      itemArtOwn.call(ITEM_ART_MOTIFS, key);
  }
  function itemArtProfiles() {
    var table = window.FBDATA && FBDATA.itemArtProfiles;
    return plainObjectV2(table) && Object.keys(table).length ? table : null;
  }
  function itemArtWholeYear(value) {
    return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
  }
  function itemArtOriginOf(value) {
    var maker = plainObjectV2(value) ? value.culture : null;
    return typeof maker === 'string' && maker &&
      itemArtWholeYear(value.year) ? { culture:maker, year:value.year } : null;
  }
  /* The origin a resolved item or snapshot carries, or the one its saved
     instance holds. */
  function itemArtOrigin(item, state) {
    var origin = itemArtOriginOf(item && item.origin);
    if (origin) return origin;
    var instances = state && state.itemInstances, ref = item && item.ref;
    if (typeof ref !== 'string' || !itemArtHas(instances, ref)) return null;
    var inst = instances[ref];
    return inst && inst.defId === item.defId ? itemArtOriginOf(inst.origin) : null;
  }
  /* Who holds an item, read only: the character wearing it, the character
     carrying it, else the household head. */
  function itemArtHolder(item, state) {
    var chars = state && state.chars, player = state && state.player;
    if (!plainObjectV2(chars)) return null;
    var ref = item && item.ref, cid, slot;
    if (typeof ref === 'string' && ref) {
      var loadouts = player && plainObjectV2(player.loadouts) ? player.loadouts : {};
      for (cid in loadouts) {
        if (!itemArtOwn.call(loadouts, cid) || !plainObjectV2(loadouts[cid]) || !chars[cid]) continue;
        for (slot in loadouts[cid]) {
          if (itemArtOwn.call(loadouts[cid], slot) && loadouts[cid][slot] === ref) return chars[cid];
        }
      }
      for (cid in chars) {
        var list = itemArtOwn.call(chars, cid) && chars[cid] ? chars[cid].items : null;
        if (Array.isArray(list) && list.indexOf(ref) >= 0) return chars[cid];
      }
    }
    return player && itemArtOwn.call(chars, player.charId) ? chars[player.charId] : null;
  }
  /* The culture, faith and year an item's art resolves by. */
  function itemArtContext(item, state, period) {
    var origin = itemArtOrigin(item, state);
    if (origin) {
      return { byOrigin:true, culture:origin.culture, year:origin.year, faith:'', traits:[] };
    }
    var c = period && period.c ? period.c : itemArtHolder(item, state);
    if (!c) return null;
    var year = period ? period.year : (state && state.date ? state.date.year : 0);
    var culture = period ? period.culture
      : (c.culture || (FB.eraDefaultCulture ? FB.eraDefaultCulture(state) : ''));
    var religion = period ? period.religion
      : (FB.religionOf ? FB.religionOf(c.religion, state) : null);
    return { byOrigin:false, holder:c.id, culture:String(culture || ''),
      year:Math.floor(Number(year) || 0),
      faith:religion && typeof religion.id === 'string' ? religion.id : '',
      traits:Array.isArray(c.traits) ? c.traits : [] };
  }
  /* A culture's look record, as the look resolver reads it: a lookCultures
     record before the built-in looks.baseCultures one. */
  function itemArtLookRecord(id) {
    var regional = window.FBDATA && FBDATA.lookCultures;
    if (itemArtHas(regional, id) && plainObjectV2(regional[id])) return regional[id];
    var looks = window.FBDATA && FBDATA.looks;
    var base = plainObjectV2(looks) ? looks.baseCultures : null;
    return itemArtHas(base, id) && plainObjectV2(base[id]) ? base[id] : null;
  }
  /* Owners in chain order: culture links, then faith links. */
  function itemArtOwners(ctx, state) {
    var cultures = [], seen = Object.create(null);
    function add(id) {
      if (typeof id !== 'string' || !id || seen[id]) return false;
      seen[id] = true;
      cultures.push(id);
      return true;
    }
    add(ctx.culture);
    (function follow(id) {
      var record = itemArtLookRecord(id);
      var from = record && Array.isArray(record.lookFrom) ? record.lookFrom : [];
      for (var i = 0; i < from.length; i++) if (add(from[i])) follow(from[i]);
    })(ctx.culture);
    var lineage = ctx.culture && FB.cultureLineage ? FB.cultureLineage(ctx.culture, state) : [];
    for (var i = 1; i < lineage.length; i++) add(lineage[i]);
    var exists = !!(ctx.culture && FB.cultureExists && FB.cultureExists(ctx.culture, state));
    var tradition = exists && FB.cultureGroup ? FB.cultureGroup(ctx.culture, state) : '';
    var faiths = ctx.faith && FB.faithLineage ? FB.faithLineage(ctx.faith, state) : [];
    if (ctx.faith && !faiths.length) faiths = [ctx.faith];
    return { cultures:cultures, tradition:tradition || '', faiths:faiths };
  }
  function itemArtOwnerOf(profile) {
    for (var i = 0; i < ITEM_ART_OWNERS.length; i++) {
      var value = profile[ITEM_ART_OWNERS[i]];
      if (typeof value === 'string' && value) return { type:ITEM_ART_OWNERS[i], id:value };
    }
    return null;
  }
  /* An owner's profiles, the one covering the year first, then the others
     by distance, an earlier one first on a tie. */
  function itemArtRows(table, type, id, year) {
    var rows = [];
    Object.keys(table).forEach(function (key, index) {
      var profile = table[key];
      if (!plainObjectV2(profile) || profile[type] !== id) return;
      var owner = itemArtOwnerOf(profile);
      if (!owner || owner.type !== type) return;
      var lo = typeof profile.yearMin === 'number' ? profile.yearMin : -Infinity;
      var hi = typeof profile.yearMax === 'number' ? profile.yearMax : Infinity;
      var later = year < lo, gap = later ? lo - year : (year > hi ? year - hi : 0);
      rows.push({ id:key, profile:profile, gap:gap, later:later, index:index });
    });
    rows.sort(function (a, b) {
      return a.gap - b.gap || (a.later ? 1 : 0) - (b.later ? 1 : 0) || a.index - b.index;
    });
    return rows;
  }
  /* Each art field from the first row that sets it, the row's item entry
     before its kind entry. */
  function itemArtFirstFields(rows, defId, kind) {
    var fields = {}, from = {}, ids = [];
    rows.forEach(function (row) {
      var profile = row.profile, patches = [];
      if (itemArtHas(profile.items, defId) && plainObjectV2(profile.items[defId])) {
        patches.push(profile.items[defId]);
      }
      if (itemArtHas(profile.kinds, kind) && plainObjectV2(profile.kinds[kind])) {
        patches.push(profile.kinds[kind]);
      }
      patches.forEach(function (patch) {
        Object.keys(patch).forEach(function (key) {
          if (!itemArtField(key) || itemArtOwn.call(fields, key)) return;
          fields[key] = Array.isArray(patch[key]) ? patch[key].slice() : patch[key];
          from[key] = row.id;
          if (ids.indexOf(row.id) < 0) ids.push(row.id);
        });
      });
    });
    return { fields:fields, from:from, ids:ids };
  }
  /* The holder's faith weight, as the look resolver weighs it. */
  function itemArtFaithFirst(traits) {
    var looks = window.FBDATA && plainObjectV2(FBDATA.looks) ? FBDATA.looks : {};
    var weight = typeof looks.faithWeight === 'number' ? looks.faithWeight : 1;
    return traitFaithWeight(weight, traits, looks) >= .5;
  }
  /* The profile fields an item's art takes, or null when none applies. */
  function resolveItemArt(item, state, art, period) {
    var table = itemArtProfiles();
    if (!table || !item || !item.defId) return null;
    var ctx = itemArtContext(item, state, period);
    if (!ctx || !ctx.culture) return null;
    var owners = itemArtOwners(ctx, state);
    var kind = art && typeof art.kind === 'string' ? art.kind : 'generic';
    var cultureRows = [], faithRows = [];
    owners.cultures.forEach(function (id) {
      Array.prototype.push.apply(cultureRows, itemArtRows(table, OWNER_CULTURE, id, ctx.year));
    });
    if (owners.tradition) {
      Array.prototype.push.apply(cultureRows,
        itemArtRows(table, OWNER_TRADITION, owners.tradition, ctx.year));
    }
    owners.faiths.forEach(function (id) {
      Array.prototype.push.apply(faithRows, itemArtRows(table, OWNER_FAITH, id, ctx.year));
    });
    var culture = itemArtFirstFields(cultureRows, item.defId, kind);
    var faith = itemArtFirstFields(faithRows, item.defId, kind);
    var faithFirst = faith.ids.length ? itemArtFaithFirst(ctx.traits) : false;
    var first = faithFirst ? faith : culture, second = faithFirst ? culture : faith;
    var fields = Object.assign({}, second.fields, first.fields);
    var from = Object.assign({}, second.from, first.from);
    if (!Object.keys(fields).length) return null;
    /* The profiles that set a painted field, in chain order. */
    var winners = Object.create(null);
    Object.keys(from).forEach(function (key) { winners[from[key]] = true; });
    return { fields:fields, context:ctx, faithFirst:faithFirst,
      profiles:first.ids.concat(second.ids).filter(function (id) { return winners[id]; }) };
  }
  function periodItemArt(item, state, art, period) {
    var resolved = resolveItemArt(item, state, art, period);
    return resolved ? Object.assign({}, art, resolved.fields) : art;
  }
  function itemArtEraSource(item, state) {
    var source = item && item.art || {};
    var eras = item && item.def && item.def.artEras, era = FB.campaignEra ? FB.campaignEra(state) : null;
    if (plainObjectV2(eras) && plainObjectV2(eras[era])) source = Object.assign({}, source, eras[era]);
    return source;
  }
  function periodItemArtApplies(item, state) {
    if (!itemArtProfiles()) return false;
    return !!resolveItemArt(item, state, itemArtEraSource(item, state), null);
  }

  FB.periodItemArt = {
    /* What an item's art resolves to. value is an item ref, a snapshot or a
       resolved item; c, when given, is the holder, as on a portrait. Pure. */
    explain:function (state, value, c) {
      var item = null;
      if (value && typeof value === 'object' && value.def) item = value;
      else if (value && typeof value === 'object' && value.defId) {
        item = FB.resolveItemSnapshot ? FB.resolveItemSnapshot(value) : null;
      } else if (typeof value === 'string' && state && FB.resolveItemReadOnly) {
        item = FB.resolveItemReadOnly(state, value);
      }
      if (!item) return null;
      var period = null;
      if (c) {
        period = { c:c, year:state && state.date ? state.date.year : 0,
          culture:c.culture || (FB.eraDefaultCulture ? FB.eraDefaultCulture(state) : ''),
          religion:FB.religionOf ? FB.religionOf(c.religion, state) : null };
      }
      var source = itemArtEraSource(item, state);
      var resolved = resolveItemArt(item, state, source, period);
      var ctx = resolved ? resolved.context : itemArtContext(item, state, period);
      return {
        byOrigin:ctx ? ctx.byOrigin : null, culture:ctx ? ctx.culture : '',
        year:ctx ? ctx.year : null, faith:ctx ? ctx.faith : '',
        faithFirst:resolved ? resolved.faithFirst : false,
        profiles:resolved ? resolved.profiles : [],
        art:normalizedArt(item, state, period)
      };
    },
    /* Pure checks of data.itemArtProfiles; an empty list means valid. */
    faults:function (data) {
      data = data || window.FBDATA || {};
      var out = [];
      function bad(path, message) { out.push(path + ' ' + message); }
      var table = data.itemArtProfiles;
      if (table === undefined) return out;
      if (!plainObjectV2(table)) { bad('itemArtProfiles', 'must be an object keyed by id.'); return out; }
      /* A bookmark, or one of its revisions, declaring the id in the table
         tableOf picks. */
      function bookmarkHas(tableOf, id) {
        var bookmarks = plainObjectV2(data.bookmarks) ? data.bookmarks : {};
        return Object.keys(bookmarks).some(function (key) {
          var def = bookmarks[key];
          if (!plainObjectV2(def)) return false;
          if (itemArtHas(tableOf(def), id)) return true;
          var revisions = plainObjectV2(def.revisions) ? def.revisions : {};
          return Object.keys(revisions).some(function (r) {
            return plainObjectV2(revisions[r]) && itemArtHas(tableOf(revisions[r]), id);
          });
        });
      }
      function knownCulture(id) {
        return typeof id === 'string' && (itemArtHas(data.cultures, id) ||
          bookmarkHas(function (row) { return row.cultures; }, id) ||
          !!(FB.cultureExists && FB.cultureExists(id, null)));
      }
      function knownFaith(id) {
        return typeof id === 'string' && (itemArtHas(data.religions, id) ||
          bookmarkHas(function (row) { return row.religions; }, id) ||
          !!(FB.faithExists && FB.faithExists(id, null)));
      }
      function knownTradition(id) {
        return typeof id === 'string' && itemArtHas(data.cultureTraditions, id);
      }
      var KNOWN = { culture:knownCulture, tradition:knownTradition, faith:knownFaith };
      function patchCheck(patch, path) {
        if (!plainObjectV2(patch)) { bad(path, 'must be an object of art fields.'); return; }
        var keys = Object.keys(patch);
        if (!keys.length) bad(path, 'must set at least one art field.');
        keys.forEach(function (key) {
          var value = patch[key], at = path + '.' + key;
          if (itemArtOwn.call(ITEM_ART_KIND, key)) {
            if (typeof value !== 'string' || !ITEM_ART_ID.test(value)) {
              bad(at, 'must be an art kind id of letters, digits or underscores.');
            }
          } else if (itemArtOwn.call(ITEM_ART_MATERIALS, key)) {
            if (!Array.isArray(value) || !value.length || value.length > 16 ||
                !value.every(function (color) { return typeof color === 'string' && ITEM_ART_COLOR.test(color); })) {
              bad(at, 'must list 1 to 16 colours such as #a0b0c0.');
            }
          } else if (itemArtOwn.call(ITEM_ART_MOTIFS, key)) {
            var ok = typeof value === 'boolean' || (typeof value === 'number' && isFinite(value)) ||
              (typeof value === 'string' && value.length <= 40);
            if (!ok) bad(at, 'must be true, false, a number or a short text.');
          } else {
            bad(at, 'is not a recognized art field.');
          }
        });
      }
      function entriesCheck(entries, path, keyKnown, unknown) {
        if (entries === undefined) return 0;
        if (!plainObjectV2(entries)) { bad(path, 'must be an object keyed by id.'); return 0; }
        var keys = Object.keys(entries);
        if (keys.length > 256) bad(path, 'must have at most 256 entries.');
        keys.forEach(function (key) {
          if (!keyKnown(key)) bad(path + '.' + key, unknown);
          patchCheck(entries[key], path + '.' + key);
        });
        return keys.length;
      }
      var spans = Object.create(null);
      Object.keys(table).forEach(function (id) {
        var profile = table[id], path = 'itemArtProfiles.' + id;
        if (!plainObjectV2(profile)) { bad(path, 'must be an object.'); return; }
        Object.keys(profile).forEach(function (key) {
          if (!itemArtOwn.call(ITEM_ART_PROFILE_FIELDS, key)) bad(path + '.' + key, 'is not a recognized profile field.');
        });
        var named = ITEM_ART_OWNERS.filter(function (type) { return profile[type] !== undefined; });
        if (named.length !== 1) {
          bad(path, 'must name exactly one culture, tradition or faith.');
        } else if (!KNOWN[named[0]](profile[named[0]])) {
          bad(path + '.' + named[0], 'names an unknown ' + named[0] + ' ' + String(profile[named[0]]) + '.');
        }
        var basis = profile.basis;
        if (basis !== 'attested') {
          if (!plainObjectV2(basis)) {
            bad(path + '.basis', 'is required: attested, or {from, year, reason} for an approximation.');
          } else {
            Object.keys(basis).forEach(function (key) {
              if (!itemArtOwn.call(ITEM_ART_BASIS_FIELDS, key)) bad(path + '.basis.' + key, 'is not recognized.');
            });
            if (!(knownCulture(basis.from) || knownFaith(basis.from) || knownTradition(basis.from))) {
              bad(path + '.basis.from', 'must name the culture, faith or tradition it follows.');
            }
            if (!itemArtWholeYear(basis.year)) bad(path + '.basis.year', 'must be an integer year.');
            if (typeof basis.reason !== 'string' || !basis.reason.trim() || basis.reason.length > 240) {
              bad(path + '.basis.reason', 'must be a one-line reason of 1 to 240 characters.');
            }
          }
        }
        if (profile.yearMin !== undefined && !itemArtWholeYear(profile.yearMin)) {
          bad(path + '.yearMin', 'must be an integer year.');
        }
        if (profile.yearMax !== undefined && !itemArtWholeYear(profile.yearMax)) {
          bad(path + '.yearMax', 'must be an integer year.');
        }
        var lo = itemArtWholeYear(profile.yearMin) ? profile.yearMin : -Infinity;
        var hi = itemArtWholeYear(profile.yearMax) ? profile.yearMax : Infinity;
        if (lo > hi) bad(path, 'has yearMin after yearMax.');
        var count = entriesCheck(profile.items, path + '.items', function (key) {
          return itemArtHas(data.items, key);
        }, 'names an unknown item.');
        count += entriesCheck(profile.kinds, path + '.kinds', function (key) {
          return ITEM_ART_ID.test(key);
        }, 'is not an art kind id of letters, digits or underscores.');
        if (!count) bad(path, 'must set items or kinds.');
        if (named.length === 1 && typeof profile[named[0]] === 'string') {
          var owner = named[0] + ':' + profile[named[0]];
          var list = spans[owner] || (spans[owner] = []);
          list.forEach(function (other) {
            if (lo <= other.hi && other.lo <= hi) {
              bad(path, 'overlaps the years of itemArtProfiles.' + other.id + ' for the same ' + named[0] + '.');
            }
          });
          list.push({ id:id, lo:lo, hi:hi });
        }
      });
      return out;
    }
  };
  /* ===== end item art selection ===== */

  /* ===== Figures and garments: shared setup =====
     Declared figure kinds (FBDATA.figureKinds) name the garments, armour,
     cloaks, gloves and footwear the figure and the bust may draw; wardrobe
     rules and item art name them like built-in shapes and, until a painter
     registers for a kind, it draws as its fallback. Wardrobes may also
     dress the under, over and cloak layers (spec.layers). The figure
     registries (FB.portraitShapes.figure) hold the painters later files
     register for those kinds, for carried hand items and for item motifs;
     every registry starts empty and the painter consults each one only for
     a kind or id worn, so an empty registry paints today's figure and bust.
     Painters draw through the shape kit, whose formShade, variation and
     finish hooks add nothing by default (the figure pipeline installs the
     flat form shading). FB.portraitShapes.preview paints one layer, or the
     whole stack, on a standard frame. docs/designs/characters.md (Figures
     and garments) is the reference. */
  var FIGURE_KIND_LAYERS = ['under', 'body', 'over', 'cloak', 'gloves', 'feet'];
  var FIGURE_SLOT_IDS = ['head', 'neck', 'cloak', 'body', 'waist', 'gloves', 'feet',
    'leftHand', 'rightHand', 'ring'];
  var FIGURE_SILHOUETTE = {
    length:['floor', 'calf', 'knee', 'thigh', 'hip', 'short', 'ankle', 'wrist', 'forearm', 'none'],
    sleeves:['long', 'wide', 'short', 'none'],
    opening:['none', 'slit', 'front', 'crossover', 'side'],
    closure:['none', 'laced', 'buttons', 'belt', 'pin', 'tie', 'buckles', 'clasp']
  };
  var FIGURE_KIND_FIELDS = { layer:1, slot:1, name:1, silhouette:1, fallback:1 };
  var FIGURE_FEET_FALLBACKS = ['shoes', 'mail_boots', 'plate_boots'];
  var FIGURE_WARDROBE_LAYERS = ['under', 'over', 'cloak'];
  function figureKindRecord(id) {
    var kinds = FBDATA.figureKinds;
    return typeof id === 'string' && hasOwnV2(kinds, id) && plainObjectV2(kinds[id]) ? kinds[id] : null;
  }
  function figureLayerKind(id, layer) {
    var record = figureKindRecord(id);
    return !!record && record.layer === layer;
  }
  /* The fallback a declared kind draws: a built-in garment that is not
     armour for under and body kinds, any built-in garment for over kinds,
     built-in footwear for feet kinds and none for cloaks and gloves. */
  function figureFallbackValid(layer, fallback) {
    if (layer === 'under' || layer === 'body') {
      return shapeOwn(GARMENTS, fallback) && !ITEM_GARMENTS[fallback];
    }
    if (layer === 'over') return shapeOwn(GARMENTS, fallback);
    if (layer === 'feet') return FIGURE_FEET_FALLBACKS.indexOf(fallback) >= 0;
    return fallback === 'none';
  }
  function figureDisplayField(value) {
    if (typeof value === 'string') return !!value;
    return plainObjectV2(value) && typeof value.default === 'string' && !!value.default;
  }
  /* Pure check of data.figureKinds; returns readable faults. */
  function figureKindFaults(data) {
    data = data || FBDATA;
    var out = [], table = data.figureKinds;
    function bad(path, message) { out.push(path + ' ' + message); }
    if (table === undefined) return out;
    if (!plainObjectV2(table)) { bad('figureKinds', 'must be an object keyed by id.'); return out; }
    Object.keys(table).forEach(function (id) {
      var record = table[id], path = 'figureKinds.' + id;
      if (!SHAPE_ID.test(id) || id in Object.prototype) {
        bad(path, 'needs a letter followed by letters, digits or underscores.');
        return;
      }
      if (!plainObjectV2(record)) { bad(path, 'must be an object.'); return; }
      Object.keys(record).forEach(function (field) {
        if (!shapeOwn(FIGURE_KIND_FIELDS, field)) bad(path + '.' + field, 'is not a figure kind field.');
      });
      if (FIGURE_KIND_LAYERS.indexOf(record.layer) < 0) {
        bad(path + '.layer', 'must be one of ' + FIGURE_KIND_LAYERS.join(', ') + '.');
      }
      if (FIGURE_SLOT_IDS.indexOf(record.slot) < 0) {
        bad(path + '.slot', 'must be one of ' + FIGURE_SLOT_IDS.join(', ') + '.');
      }
      if (!figureDisplayField(record.name)) bad(path + '.name', 'needs display text.');
      var silhouette = record.silhouette;
      if (!plainObjectV2(silhouette)) {
        bad(path + '.silhouette', 'must be an object.');
      } else {
        Object.keys(silhouette).forEach(function (field) {
          if (!shapeOwn(FIGURE_SILHOUETTE, field)) bad(path + '.silhouette.' + field, 'is not a silhouette field.');
        });
        Object.keys(FIGURE_SILHOUETTE).forEach(function (field) {
          if (FIGURE_SILHOUETTE[field].indexOf(silhouette[field]) < 0) {
            bad(path + '.silhouette.' + field, 'must be one of ' + FIGURE_SILHOUETTE[field].join(', ') + '.');
          }
        });
      }
      if (FIGURE_KIND_LAYERS.indexOf(record.layer) >= 0 && !figureFallbackValid(record.layer, record.fallback)) {
        bad(path + '.fallback', 'is not a fallback the ' + record.layer + ' layer can draw.');
      }
      if (shapeOwn(GARMENTS, id) && record.fallback !== id) {
        bad(path + '.fallback', 'must be ' + id + ', the built-in garment of the same id.');
      }
    });
    return out;
  }
  FB.figureKinds = {
    layers:FIGURE_KIND_LAYERS.slice(),
    slots:FIGURE_SLOT_IDS.slice(),
    get:function (id) { return figureKindRecord(id); },
    ids:function (layer) {
      var kinds = plainObjectV2(FBDATA.figureKinds) ? FBDATA.figureKinds : {};
      return Object.keys(kinds).filter(function (id) {
        return plainObjectV2(kinds[id]) && (layer === undefined || kinds[id].layer === layer);
      });
    },
    fallback:function (id) {
      var record = figureKindRecord(id);
      return record ? String(record.fallback) : '';
    },
    label:function (id, state) {
      var record = figureKindRecord(id);
      return record ? FB.dataText(state || null, null, 'figureKind', id, record, 'name') : '';
    },
    faults:figureKindFaults
  };

  /* A wardrobe rule list for the under, over and cloak layers: the first
     rule that holds names a declared kind of that layer and, optionally,
     its cloth color (else the garment's). The layers and a wardrobe
     garment's declared kind join the visual key only when present. */
  function dressFigureLayers(spec, dress, period) {
    var layers = null;
    FIGURE_WARDROBE_LAYERS.forEach(function (layer) {
      var rule = firstDressRule(dress.wardrobe[layer], spec, dress);
      if (!rule || !figureLayerKind(rule.kind, layer)) return;
      layers = layers || {};
      layers[layer] = { kind:rule.kind,
        raw:validColorV2(rule.color) ? rule.color.slice() : spec.cloth.raw.slice() };
    });
    if (spec.cloth.figureKind) period.keys.push('figureKind=' + spec.cloth.figureKind);
    if (!layers) return;
    spec.layers = layers;
    period.keys.push('layers=' + FIGURE_WARDROBE_LAYERS.filter(function (layer) {
      return !!layers[layer];
    }).map(function (layer) {
      return layer + ':' + layers[layer].kind + ':' + layers[layer].raw.join(',');
    }).join(';'));
  }
  /* The pose the figure takes, chosen in js/portrait_poses.js; empty is the
     default pose. */
  function figurePoseOf(period) {
    var poses = FB.figurePose;
    var id = poses && typeof poses.select === 'function' ? poses.select(period) : '';
    return figurePoseRecord(id) ? id : '';
  }
  /* The work tool the selected pose gives the figure, from the pose's tools
     table by profession role; empty for none. */
  function figurePoseToolOf(period, id) {
    var poses = FB.figurePose;
    var tool = poses && typeof poses.tool === 'function' ? poses.tool(period, id) : '';
    return typeof tool === 'string' ? tool : '';
  }
  /* A pose record: a figurePoses entry with arms (rule rows share the table). */
  function figurePoseRecord(id) {
    return typeof id === 'string' && plainObjectV2(FBDATA.figurePoses) && hasOwnV2(FBDATA.figurePoses, id) &&
      plainObjectV2(FBDATA.figurePoses[id]) && plainObjectV2(FBDATA.figurePoses[id].arms);
  }

  /* The figure registries. bodyKind holds painters for declared under,
     body, over and feet kinds (figure, sleeves and shoulders), cloak for
     cloak kinds (back, front and shoulders), gloves for glove kinds
     (hands), carry for hand item art kinds (paint) and motif for item
     motifs (paint). */
  var FIGURE_TABLES = ['bodyKind', 'cloak', 'gloves', 'carry', 'motif'];
  var FIGURE_PAINTERS = { bodyKind:['figure', 'sleeves', 'shoulders'],
    cloak:['back', 'front', 'shoulders'], gloves:['hands'], carry:['paint'], motif:['paint'] };
  var FIGURE_TABLE_LAYERS = { bodyKind:['under', 'body', 'over', 'feet'], cloak:['cloak'],
    gloves:['gloves'] };
  var FIGURE_SHAPES = { bodyKind:{}, cloak:{}, gloves:{}, carry:{}, motif:{} };
  var FIGURE_SHAPE_ORDER = { bodyKind:[], cloak:[], gloves:[], carry:[], motif:[] };
  function figureShape(table, id) {
    var entries = FIGURE_SHAPES[table];
    return entries && typeof id === 'string' && shapeOwn(entries, id) ? entries[id] : null;
  }
  function figureShapeFault(table, id, entry) {
    if (FIGURE_TABLES.indexOf(table) < 0) return 'names an unknown figure table.';
    if (typeof id !== 'string' || !SHAPE_ID.test(id) || id in Object.prototype) {
      return 'needs a letter followed by letters, digits or underscores.';
    }
    var layers = FIGURE_TABLE_LAYERS[table];
    if (layers) {
      var record = figureKindRecord(id);
      if (!record || layers.indexOf(record.layer) < 0) return 'is not a declared kind of this table.';
    }
    if (figureShape(table, id)) return 'is already registered.';
    if (!plainObjectV2(entry)) return 'needs an entry object.';
    var painters = FIGURE_PAINTERS[table], painted = false, unknown = false;
    Object.keys(entry).forEach(function (key) {
      if (painters.indexOf(key) >= 0) {
        if (typeof entry[key] !== 'function') unknown = true;
        else painted = true;
      } else if (key !== 'label') unknown = true;
    });
    if (unknown) return 'may set only ' + painters.join(', ') + ' painter functions and label.';
    if (!painted) return 'needs a painter function: ' + painters.join(', ') + '.';
    if (entry.label !== undefined && typeof entry.label !== 'function') {
      return 'needs a label function returning routed display text.';
    }
    if (!layers && typeof entry.label !== 'function') {
      return 'needs a label function returning routed display text.';
    }
    return '';
  }
  /* Paints one painter of a registered entry; false when none is
     registered. */
  function paintFigureShape(table, id, painter, ctx, part) {
    var record = figureShape(table, id);
    if (!record || typeof record[painter] !== 'function') return false;
    part.id = id;
    part.kit = SHAPE_KIT;
    ctx.save();
    try { record[painter](ctx, part); } finally { ctx.restore(); }
    return true;
  }
  /* The kit hooks every painter calls. formShade(ctx, part, path) shades
     the form inside the outline path traces; variation(part) and
     finish(part) return a decoration, null or { paint(ctx, part) }. */
  var KIT_HOOK_DEFAULTS = {
    formShade:function () {},
    variation:function () { return null; },
    finish:function () { return null; }
  };
  var KIT_HOOKS = Object.assign({}, KIT_HOOK_DEFAULTS);
  /* The bust's form shading. Every bust paints it, so it lives here with
     the eager painter and is the formShade hook from boot; the figure
     files, which load later, add the standing figure's shading and keep
     this for the bust, so a bust has the same pixels before and after they
     load. setHook('formShade', null) still restores the empty default. */
  function easeStep(t) {
    t=t<0?0:t>1?1:t;
    return t*t*(3-2*t);
  }
  /* A horizontal gradient from the lit side (t 0) to the shadow side
     (t 1) whose alpha follows curve(t), in enough stops to read smooth. */
  function sideRamp(ctx, x0, x1, rgb, peak, curve) {
    var g=ctx.createLinearGradient(x0,0,x1,0),i,t;
    for(i=0;i<=12;i++){
      t=i/12;
      g.addColorStop(t,cssV2(rgb,Math.round(peak*curve(t)*1000)/1000));
    }
    return g;
  }
  function shadowCurve(t) { return easeStep((t-.34)/.66); }
  function coreCurve(t) {
    var d=(t-.2)/.15;
    return Math.exp(-d*d);
  }
  function softBlob(ctx, x, y, rx, ry, rgb, alpha) {
    SHAPE_KIT.softEllipse(ctx,x,y,rx,ry,rgb,alpha);
  }
  /* A soft crease: three nested strokes, each faint, so the cross section
     is a gentle valley with no hard edge, with a two-stroke lift beside it
     on the lit side. trace(dx) lays the centre line, offset sideways by dx. */
  function creaseStroke(ctx, trace, w, rgb, alpha, lift, liftDx) {
    var widths=[2.8,1.7,.8],i;
    ctx.lineCap='round';
    ctx.lineJoin='round';
    for(i=0;i<widths.length;i++){
      ctx.lineWidth=w*widths[i];
      ctx.strokeStyle=cssV2(rgb,Math.round(alpha*.4*1000)/1000);
      trace(0);ctx.stroke();
    }
    if(lift){
      for(i=1;i<widths.length;i++){
        ctx.lineWidth=w*widths[i];
        ctx.strokeStyle=cssV2(lift,Math.round(alpha*.28*1000)/1000);
        trace(liftDx);ctx.stroke();
      }
    }
  }
  function bustShade(ctx, part) {
    var f=part.face,cl=part.cloth,q=part.quality,lx=part.spec.lightSide,sx=-lx;
    var u=f.u||1,cx=f.throatX,W=f.shoulderHalf+22,bottom=294,s;
    var light=shadeV2(cl.base,.3),top=f.neckTop;
    ctx.fillStyle=sideRamp(ctx,cx-sx*W,cx+sx*W,cl.deep,.5,shadowCurve);
    ctx.fillRect(cx-W*1.3,top,W*2.6,bottom-top);
    ctx.fillStyle=sideRamp(ctx,cx-sx*W,cx+sx*W,light,.3,coreCurve);
    ctx.fillRect(cx-W*1.3,top,W*2.6,bottom-top);
    /* the near shoulder catches light along its top; the far one turns in */
    softBlob(ctx,cx+lx*(f.neckBaseW+W)*.5,f.collarY+8*u,W*.4,7*u,light,.34);
    for(s=-1;s<=1;s+=2){
      softBlob(ctx,cx+s*(f.shoulderHalf+8),bottom-24*u,16*u,44*u,cl.deep,s===sx?.4:.26);
    }
    if(q&&q.icon)return;
    /* folds hang from the shoulders */
    for(s=-1;s<=1;s+=2){
      [[1.5,.5],[2.6,.82]].forEach(function (row) {
        var x0=cx+s*f.neckBaseW*row[0],x1=cx+s*f.shoulderHalf*row[1];
        creaseStroke(ctx,function (dx) {
          ctx.beginPath();
          ctx.moveTo(x0+dx,f.collarY+5*u);
          ctx.quadraticCurveTo(x0+s*(x1-x0)*.1+dx,(f.collarY+bottom)/2,x1+dx,bottom);
        },2.4*u,cl.deep,s===sx?.2:.13,light,-sx*2.4*u);
      });
    }
  }
  function bustFormShade(ctx, part, path) {
    var cl=part&&part.cloth;
    if(!cl||!part.spec||!Array.isArray(cl.deep)||!Array.isArray(cl.base)||typeof path!=='function')return;
    if(part.view==='figure'||!part.face||!isFinite(part.face.throatX))return;
    ctx.save();
    try{
      path();
      ctx.clip();
      bustShade(ctx,part);
    }finally{
      ctx.restore();
    }
  }
  KIT_HOOKS.formShade = bustFormShade;
  function paintDecoration(ctx, part, decoration) {
    if (!decoration || typeof decoration.paint !== 'function') return false;
    ctx.save();
    try { decoration.paint(ctx, part); } finally { ctx.restore(); }
    return true;
  }
  /* The item fields a layer painter reads. */
  function figureItemPart(item) {
    if (!item) return null;
    return { defId:item.defId, ref:item.ref, slot:item.slot, quality:item.quality,
      rarity:item.rarity || '', visualSeed:item.visualSeed, motif:item.motif || '',
      origin:item.origin || null, art:item.art };
  }
  FB.portraitShapes.figure = {
    tables:FIGURE_TABLES.slice(),
    painters:function (table) {
      return FIGURE_PAINTERS[table] ? FIGURE_PAINTERS[table].slice() : [];
    },
    register:function (table, id, entry) {
      var fault = figureShapeFault(table, id, entry);
      if (fault) throw new Error('Figure shape ' + table + '.' + id + ' ' + fault);
      var record = { id:id, table:table, label:entry.label || null };
      FIGURE_PAINTERS[table].forEach(function (painter) {
        if (typeof entry[painter] === 'function') record[painter] = entry[painter];
      });
      FIGURE_SHAPES[table][id] = record;
      FIGURE_SHAPE_ORDER[table].push(id);
      return record;
    },
    unregister:function (table, id) {
      if (!figureShape(table, id)) return false;
      delete FIGURE_SHAPES[table][id];
      FIGURE_SHAPE_ORDER[table].splice(FIGURE_SHAPE_ORDER[table].indexOf(id), 1);
      return true;
    },
    get:function (table, id) { return figureShape(table, id); },
    ids:function (table) {
      return FIGURE_SHAPE_ORDER[table] ? FIGURE_SHAPE_ORDER[table].slice() : [];
    },
    label:function (table, id) {
      var record = figureShape(table, id);
      if (record && record.label) return String(record.label());
      return record ? FB.figureKinds.label(id) : '';
    },
    /* Installs a kit hook (null restores the empty default) and returns
       the one it replaced. */
    setHook:function (name, fn) {
      if (!shapeOwn(KIT_HOOK_DEFAULTS, name)) throw new Error('Unknown kit hook ' + name);
      if (fn !== null && typeof fn !== 'function') throw new Error('Kit hook ' + name + ' needs a function.');
      var previous = KIT_HOOKS[name];
      KIT_HOOKS[name] = fn || KIT_HOOK_DEFAULTS[name];
      return previous;
    },
    hook:function (name) {
      return shapeOwn(KIT_HOOKS, name) ? KIT_HOOKS[name] : null;
    }
  };
  /* Drawing helpers the figure files share with this painter. */
  FB.portraitFigureBridge = {
    shadeV2:shadeV2, mixV2:mixV2, ink:ink, fillStrokeA:fillStrokeA, fEll:fEll,
    gemDot:gemDot, cssV2:cssV2, hexToRgbV2:hexToRgbV2, pickArt:pickArt,
    garmentShape:garmentShape, drawItemArt:drawItemArt, GOLD:GOLD, TAU:TAU,
    kit:SHAPE_KIT, figureKind:figureKindRecord, figureShape:figureShape,
    paintFigureShape:paintFigureShape, decorate:paintDecoration, itemPart:figureItemPart,
    garmentDetail:figureGarmentDetail,
    shading:{ sideRamp:sideRamp, shadowCurve:shadowCurve, coreCurve:coreCurve, softBlob:softBlob,
      creaseStroke:creaseStroke, bust:bustFormShade }
  };

  /* The bust's layers: back behind the shoulders, then the body kind's
     shoulders, the over kind and the cloak over the built-in torso. A bust
     body item that is not a declared kind keeps the built-in torso alone. */
  var BUST_LAYERS = ['back', 'body', 'over', 'cloak', 'neck'];
  function bustFrame(f) {
    function side(s) {
      var x=f.throatX+s*f.shoulderHalf;
      return { shoulder:{ x:x, y:f.torsoY,
        slope:(f.torsoY-f.collarY)/Math.max(1,f.shoulderHalf-f.neckBaseW) } };
    }
    return { cx:f.throatX, headH:f.chinBottom-f.top,
      neckBase:{ x:f.throatX, y:f.collarY, half:f.neckBaseW },
      chest:{ x:f.throatX, y:f.torsoY+(294-f.torsoY)*.5, half:f.shoulderHalf*.9 },
      right:side(-1), left:side(1) };
  }
  function bustKinds(spec, descriptor, view) {
    var bodyItem = descriptor.loadout.body, layers = spec.layers || {};
    var worn = bodyItem ? figureKindRecord(bodyItem.art.kind) : null, out = {};
    FIGURE_WARDROBE_LAYERS.forEach(function (layer) {
      if (worn && worn.layer === layer) out[layer] = bodyItem.art.kind;
      else if (layers[layer]) out[layer] = layers[layer].kind;
    });
    if (worn && worn.layer === FIGURE_KIND_LAYERS[1]) out.body = bodyItem.art.kind;
    else if (!bodyItem) out.body = spec.cloth.figureKind || spec.cloth.kind;
    var shown = view && view.kind ? figureKindRecord(view.kind) : null;
    if (shown) out[shown.layer] = view.kind;
    return out;
  }
  function paintBustFigureLayers(ctx, f, spec, descriptor, q, stage, view) {
    var only = descriptor.previewLayer || '';
    var kinds = bustKinds(spec, descriptor, view || descriptor.previewView || null);
    var raw = spec.cloth.raw, bodyItem = descriptor.loadout.body;
    function bustPart(layer, kind) {
      return { layer:layer, view:descriptor.frame, kind:kind, frame:bustFrame(f), face:f,
        pose:null, cloth:{ base:raw, dark:shadeV2(raw,-.12), deep:shadeV2(raw,-.22),
          light:shadeV2(raw,.11), trim:spec.cloth.trimRaw.slice(), fur:spec.cloth.furRaw.slice() },
        item:figureItemPart(bodyItem), spec:spec, quality:q, kit:SHAPE_KIT };
    }
    function consult(table, kind, painter, layer) {
      if (!kind || (only && only !== layer)) return false;
      return paintFigureShape(table, kind, painter, ctx, bustPart(layer, kind));
    }
    if (stage === BUST_LAYERS[0]) {
      consult('cloak', kinds.cloak, 'back', BUST_LAYERS[0]);
      return;
    }
    consult('bodyKind', kinds.body, 'shoulders', BUST_LAYERS[1]);
    consult('bodyKind', kinds.over, 'shoulders', BUST_LAYERS[2]);
    consult('cloak', kinds.cloak, 'shoulders', BUST_LAYERS[3]);
    if (bodyItem && bodyItem.motif && (!only || only === BUST_LAYERS[1])) {
      paintFigureShape('motif', bodyItem.motif, 'paint', ctx,
        bustPart(BUST_LAYERS[1], kinds.body || ''));
    }
  }

  /* Base and bookmark validation of wardrobes also checks figure kinds. */
  var wardrobeDressChecks = FB.validateWardrobeData;
  FB.validateWardrobeData = function () {
    return wardrobeDressChecks.apply(this, arguments).concat(figureKindFaults(FBDATA));
  };

  /* Paints one layer of a standard figure or bust, or the whole stack, on
     a transparent canvas. options: frame (figure, the default, or the
     bust), layer (stack, the default, or a layer id), kind (a declared
     kind, or a built-in garment), item (an item snapshot, worn in its own
     slot or options.slot), pose (a pose id or record) and spec (sex, age,
     year, era, culture, religion, tier, lightSide and a cloth color).
     Pure: the same options paint the same pixels. */
  var PREVIEW_YEAR = 1000;
  function previewSlot(item, slot) {
    if (typeof slot === 'string' && slot) return slot;
    var resolved = FB.resolveItemSnapshot ? FB.resolveItemSnapshot(item) : null;
    var own = resolved && resolved.slot;
    return own === 'hand' ? 'rightHand' : (own || 'body');
  }
  function previewDescriptor(options) {
    var input = plainObjectV2(options.spec) ? options.spec : {};
    var year = isFinite(input.year) ? Math.round(input.year) : PREVIEW_YEAR;
    var sex = input.sex === 'f' ? 'f' : 'm';
    var age = isFinite(input.age) ? clampV2(Math.round(input.age), 0, 90) : 30;
    function text(value) { return typeof value === 'string' ? value : ''; }
    var c = { id:'figure-preview-' + sex, name:'Preview', sex:sex, born:year - age,
      culture:text(input.culture), religion:text(input.religion),
      station:0, role:'none', health:8, traits:[], era:text(input.era) || undefined };
    var loadout = {};
    if (plainObjectV2(options.item) && options.item.defId) {
      loadout[previewSlot(options.item, options.slot)] = options.item;
    }
    var descriptor = portraitDescriptor(null, c, year, {
      frame:options.frame === undefined ? 'figure' : options.frame,
      tier:isFinite(input.tier) ? input.tier : 0, profession:'none', loadout:loadout,
      transparent:true });
    var spec = descriptor.spec;
    if (input.lightSide === -1 || input.lightSide === 1) spec.lightSide = input.lightSide;
    if (validColorV2(input.cloth)) {
      var raw = input.cloth.slice();
      spec.cloth.raw = raw; spec.cloth.base = cssV2(raw);
      spec.cloth.dark = cssV2(shadeV2(raw,-.12)); spec.cloth.deep = cssV2(shadeV2(raw,-.22));
      spec.cloth.light = cssV2(shadeV2(raw,.11));
    }
    var kind = typeof options.kind === 'string' ? options.kind : '';
    var record = figureKindRecord(kind);
    if (record && record.layer === FIGURE_KIND_LAYERS[1]) {
      spec.cloth.figureKind = kind;
      spec.cloth.kind = record.fallback;
    } else if (record && FIGURE_WARDROBE_LAYERS.indexOf(record.layer) >= 0) {
      spec.layers = Object.assign({}, spec.layers || {});
      spec.layers[record.layer] = { kind:kind, raw:spec.cloth.raw.slice() };
    } else if (!record && knownShape('garment', kind)) {
      spec.cloth.kind = kind;
    }
    if (figurePoseRecord(options.pose)) {
      spec.pose = options.pose;
    }
    return { descriptor:descriptor, view:{ kind:record ? kind : '',
      pose:plainObjectV2(options.pose) ? options.pose : null } };
  }
  function previewLayer(canvas, descriptor, layer, view) {
    var ctx = canvas.getContext('2d'), figure = descriptor.frame === 'figure';
    var designW = 256, designH = figure ? 480 : 288;
    var scale = Math.min(canvas.width / designW, canvas.height / designH);
    var quality = { scale:scale, strokeFloor:1 / scale, bold:1, fine:true, grow:1, bottom:designH - 10 };
    var scaffold = analyticScaffold(descriptor), spec = descriptor.spec, f = scaffold.face;
    quality.bold = clampV2(96 / Math.max(8, (f.chinBottom - f.top) * scale), 1, 2);
    quality.fine = quality.bold < 1.6;
    quality.grow = 1 + (quality.bold - 1) * .38;
    quality.rich = quality.fine && (f.chinBottom - f.top) * scale >= 80;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate((canvas.width - designW * scale) / 2, (canvas.height - designH * scale) / 2);
    ctx.scale(scale, scale);
    descriptor.previewLayer = layer;
    try {
      if (layer === BUST_LAYERS[4]) paintNeck(ctx, f, spec, quality);
      else if (figure && layer === 'insets') paintFigureInsets(ctx, descriptor, quality);
      else if (figure && FB.portraitFigure) {
        FB.portraitFigure.paint(ctx, scaffold, descriptor, quality,
          { layer:layer, kind:view.kind, pose:view.pose });
      } else if (!figure && layer === BUST_LAYERS[1]) {
        paintBustBody(ctx, f, spec, descriptor, quality);
      } else if (!figure) {
        paintBustFigureLayers(ctx, f, spec, descriptor, quality,
          layer === BUST_LAYERS[0] ? layer : '', view);
      }
    } finally {
      ctx.restore();
    }
  }
  FB.portraitShapes.preview = function (canvas, options) {
    if (!canvas) return null;
    options = plainObjectV2(options) ? options : {};
    var built = previewDescriptor(options), descriptor = built.descriptor;
    var layer = typeof options.layer === 'string' && options.layer ? options.layer : 'stack';
    var layers = descriptor.frame === 'figure' && FB.portraitFigure ? FB.portraitFigure.layers : BUST_LAYERS;
    descriptor.previewView = built.view;
    if (layer === 'stack') {
      paintIllustration(canvas.getContext('2d'), descriptor, canvas.width, canvas.height);
    } else if (layers.indexOf(layer) >= 0) {
      previewLayer(canvas, descriptor, layer, built.view);
    } else {
      throw new Error('Unknown preview layer ' + layer);
    }
    return { frame:descriptor.frame, layer:layer, kind:built.view.kind };
  };
  /* ===== end shared setup ===== */
})();
