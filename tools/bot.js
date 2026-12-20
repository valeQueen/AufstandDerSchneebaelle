// A simple player that runs inside the page. It is no genius on purpose: if it gets through, a child can.
(() => {
  const T = window.__t, { G, kid, pal, save, input, targets, ui, dbg, PLACES } = T, log = (window.__log = []); input.bot = { x: 0, z: 0 };
  const spies = [[-12.2, 29.8], [14.5, 1.5], [-33, 14]]; let n = 0, stuck = 0, side = 1, lx = 0, lz = 0, last = -1, hp = 0, downs = 0; let t0 = G.time;
  const to = (x, z, near = 0.3) => { const p = kid.p.pos, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < near) { input.bot.x = input.bot.z = 0; return d; } let vx = dx / d, vz = dz / d; if (stuck > 0) { stuck--; [vx, vz] = [-vz * side + vx * 0.2, vx * side + vz * 0.2]; } input.bot.x = vx; input.bot.z = vz; return d; };
  const nearest = () => [...targets].filter((t) => t.on()).sort((a, b) => a.pos.distanceTo(kid.p.pos) - b.pos.distanceTo(kid.p.pos))[0];
  window.__bot = setInterval(() => {
    n++; const p = kid.p.pos, s = save.step; if (s !== last) { log.push(`step ${s} after ${(G.time - t0).toFixed(0)} s`); last = s; }
    if (kid.hp <= 0 && hp > 0) { downs++; log.push(`down no. ${downs} in step ${s} at ${(G.time - t0).toFixed(0)} s`); } hp = kid.hp;
    if (!G.control) { input.bot.x = input.bot.z = 0; return; }
    if (n % 12 === 0) { if (Math.hypot(p.x - lx, p.z - lz) < 0.25 && Math.hypot(input.bot.x, input.bot.z) > 0.5 && !(s === 2 && kid.limit) && !kid.frozen) { stuck = 14; if (Math.random() < 0.4) side = -side; } lx = p.x; lz = p.z; }
    if (s === 0) to(pal.g.pos.x, pal.g.pos.z);
    else if (s === 1) { const q = nearest(); if (q) { to(q.pos.x, q.pos.z); if (n % 8 === 0) { kid.dir = { x: input.bot.x, z: input.bot.z }; input.push('throw'); } } else { const g = ui.goal.at, k = Math.floor(n / 260) % 3; if (g) to(g.x, g.z); else to(...spies[k]); } }
    else if (s === 2) { const b = dbg.ball; if (kid.limit && b) { const a = n / 30; to(b.P.x + Math.cos(a) * 0.5, b.P.z + Math.sin(a) * 0.5, 0.02); if (b.good) input.push('act'); } else { const g = ui.goal.at ?? PLACES.square; to(g.x, g.z + 1); } }
    else if (s === 3) { if (kid.limit) { const c = PLACES.fort; to(c.x + Math.sin(n / 40) * 6, c.z + 7.4); if (n % 7 === 0) { kid.dir = { x: 0, z: -1 }; input.push('throw'); } } else { const g = ui.goal.at; if (g) p.z > -8 && p.x > -14 ? (p.x > -2.8 ? to(-3.6, 8) : to(-4, -10)) : to(g.x, g.z); } }
    else if (s === 4) { if (kid.frozen) { const f = dbg.rival, c = PLACES.lake, m = pal.g.pos; if (!f) return; const cx = c.x - m.x, cz = c.z - m.z, e = Math.hypot(cx, cz), dx = f.g.pos.x - m.x, dz = f.g.pos.z - m.z, d = Math.hypot(dx, dz); const safe = e > 5.6; input.bot.x = safe ? cx / e : dx / d; input.bot.z = safe ? cz / e : dz / d; if (!safe && d < 4.2 && n % 10 === 0) input.push('throw'); } else { const g = ui.goal.at; if (g) to(g.x - 1, g.z); } }
    else if (s === 5) { if (Math.abs(p.x) < 8.5 && kid.hp && document.querySelector('.hearts').children.length) { input.bot.z = -0.8; input.bot.x = Math.sin(n / 22) * 0.9; const q = nearest(); if (q && q.pos.distanceTo(p) < 5 && Math.abs(q.pos.x - p.x) < 1.6) input.bot.x = q.pos.x > p.x ? -1 : 1; if (n % 8 === 0 && q) { kid.dir = { x: 0, z: -1 }; input.push('throw'); } } else { const g = ui.goal.at; if (g) to(Math.abs(p.x) > 2 && p.z > -20 ? 2 : g.x, Math.abs(p.x) > 2 && p.z > -20 ? -14 : g.z); } }
    else if (s === 6) { to(Math.sin(n / 24) * 8, 8 + Math.cos(n / 35) * 3); if (n % 7 === 0) { kid.dir = { x: 0, z: -1 }; input.push('throw'); } if (n % 20 === 0) input.push('act'); if (n % 45 === 0) input.push('dodge'); }
    else if (s === 8) { const g = ui.goal.at; if (g) to(g.x, g.z); else input.bot.x = input.bot.z = 0; }
  }, 1000 / 30 / 3);
})();
