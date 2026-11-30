/** Une image de jeu : héros, projectiles, zones, salle terminée. Sans DOM : testé sous Node. */
import { BORDER, H, TAU, W, ZONES } from '../config.ts';
import { angDiff, clamp, compact, count, hyp, lerp, pick, R, rnd } from './math.ts';
import { etat, fx, game, music, scheduleEnd, sfx } from './state.ts';
import type { PadState } from './state.ts';
import { advance, enterPortal, roomCleared, solidAt } from './rooms.ts';
import { burst, dot, flare, flash, ring, shake, txt, updParts } from './effects.ts';
import { eShoot, explode, heal, hitEnemy, hurtPlayer, makeEnemy, spawnWave, updEnemy } from './combat.ts';
import { updHero } from './hero.ts';
import { bossDeath, updBoss } from './boss.ts';

/** Avance la simulation d'une image. (rdt : durée réelle de l'image (secondes), st : manette) */
export function update(rdt: number, st: PadState | null) {
  if (game.endT > 0) { game.endT -= rdt; if (game.endT <= 0) { game.endT = 0; fx.end(game.endWon); return; } }
  if (game.hitstop > 0) { game.hitstop -= rdt; updFx(rdt * .15); return; }
  if (game.slowT > 0) { game.slowT -= rdt; if (game.slowT <= 0) game.slow = 1; }
  const wdt = rdt * game.slow;          // temps du monde
  const pdt = etat.S.timeSlow && game.slow < 1 && !etat.P.dead ? rdt : wdt; // le héros échappe au ralenti
  if (!etat.P.dead && !game.trans) game.runT += rdt;

  // transition entre salles
  if (game.trans) {
    game.trans.t += rdt;
    if (game.trans.t > .45 && !game.trans.done) { game.trans.done = true; advance(game.trans.type); }
    if (game.trans.t > .9) game.trans = null;
    updFx(wdt);
    return;
  }

  if (!etat.P.dead) updHero(pdt, wdt, st);

  if (etat.room.type === 'combat' || etat.room.type === 'defi') updWaves(wdt);
  updRoom(rdt);
  updSpawners(wdt);
  updFoes(wdt, rdt);
  updBullets(wdt);
  updProjs(wdt);
  updFires(wdt);
  updZones(wdt);
  updVents(wdt);
  updPicks(wdt);
  updPortals(rdt);
  updFx(wdt);
}
/* Chaque étape de l'image est une petite fonction, appelée dans le même ordre qu'avant :
   le moteur JavaScript les optimise vite et une seule à la fois perd son optimisation
   (une grosse fonction unique restait longtemps non optimisée et allouait ~10 Ko par image). */
/** Vagues d'une salle de combat ou de défi : la suivante arrive quand la salle est vide. */
function updWaves(wdt: number) {
  if (!etat.room.cleared) {
    const alive = count(etat.enemies, e => !e.dead) + etat.spawners.length;
    if (alive === 0) {
      etat.room.waveT -= wdt;
      if (etat.room.waveT <= 0) {
        etat.room.wave++;
        if (etat.room.wave < etat.room.waves.length) { spawnWave(etat.room.waves[etat.room.wave]); etat.room.waveT = .7; music.target = 1; }
        else roomCleared();
      }
    }
  }
}
/** Salle purifiée (récompense), marchand, fontaine. */
function updRoom(rdt: number) {
  if (etat.room.cleared && !etat.room.rewarded) {
    etat.room.clearT += rdt;
    if (etat.room.clearT > 1.1) { etat.room.rewarded = true; fx.choice(); }
  }
  if (etat.room.type === 'shop' && etat.room.obj && !etat.room.obj.used) { etat.room.obj.t! += rdt; if (etat.room.obj.t! > .9 && hyp(etat.P.x - etat.room.obj.x, etat.P.y - etat.room.obj.y) < 70) { etat.room.obj.used = true; fx.shop(); } }
  if (etat.room.type === 'fountain' && etat.room.obj && !etat.room.obj.used && hyp(etat.P.x - etat.room.obj.x, etat.P.y - etat.room.obj.y) < 50) {
    etat.room.obj.used = true; heal(45); sfx.play('heal'); ring(etat.room.obj.x, etat.room.obj.y, '#6dffb0', 10, 140, .6, 6); burst(etat.room.obj.x, etat.room.obj.y, '#6dffb0', 30, 260, .8, 'shard');
  }
}
/** Apparitions : un ennemi naît à la fin de son compte à rebours. */
function updSpawners(wdt: number) {
  for (const s of etat.spawners) {
    s.t -= wdt;
    if (s.t <= 0) { const e = makeEnemy(s.type, s.x, s.y, s.elite); etat.enemies.push(e); burst(s.x, s.y, e.col, 14, 220, .4); ring(s.x, s.y, e.col, 4, 40, .3, 3); s.done = true; if (s.elite) { txt(s.x, s.y - 30, 'CHAMPION', '#ffd45a', true); shake(6); } }
  }
  compact(etat.spawners, s => !s.done);
}
/** Ennemis et Archonte, mort de l'Archonte, retrait des morts. */
function updFoes(wdt: number, rdt: number) {
  for (const e of etat.enemies) { if (e.dead) continue; if (e.type === 'boss') updBoss(wdt); else updEnemy(e, wdt); }
  if (etat.boss && etat.boss.hp <= 0 && !etat.boss.deathT) bossDeath();
  if (etat.boss && etat.boss.deathT > 0) updBossDeath(rdt);
  compact(etat.enemies, e => !e.dead || (e === etat.boss && etat.boss.deathT !== -1 && !etat.boss.dead));
  if (etat.boss && etat.boss.dead) compact(etat.enemies, e => e !== etat.boss);
}
const DEATH_COLS = ['#ffd45a', '#c77dff', '#ffffff'] as const;
/** Mise en scène de la mort de l'Archonte, puis victoire. */
function updBossDeath(rdt: number) {
  const b = etat.boss!;
  b.deathT -= rdt;
  if (R.f() < .5) { burst(b.x + rnd(-40, 40), b.y + rnd(-40, 40), pick(DEATH_COLS), 8, 300, .6, 'shard'); }
  if (R.f() < .12) { sfx.play('boom'); shake(8); ring(b.x + rnd(-30, 30), b.y + rnd(-30, 30), '#ffd45a', 10, 90, .4, 5); }
  if (b.deathT <= 0) {
    b.dead = true; flash('#ffffff', 1); shake(24); sfx.play('nova');
    burst(b.x, b.y, '#ffd45a', 80, 700, 1.4, 'shard'); burst(b.x, b.y, '#c77dff', 60, 500, 1.2, 'shard'); ring(b.x, b.y, '#ffffff', 20, 700, 1.2, 14);
    for (let i = 0; i < 60; i++) etat.picks.push({ k: 'shard', x: b.x, y: b.y, vx: rnd(-300, 300), vy: rnd(-300, 300), t: 0, mag: 1, dead: false });
    scheduleEnd(true, 2.2);
    b.deathT = -1;
  }
}
/** Tirs ennemis. */
function updBullets(wdt: number) {
  for (const b of etat.bullets) {
    b.x += b.vx * wdt; b.y += b.vy * wdt; b.life -= wdt;
    if (b.life <= 0 || solidAt(b.x, b.y, 2)) { b.dead = true; burst(b.x, b.y, b.col, 3, 90, .2); continue; }
    if (!etat.P.dead && hyp(b.x - etat.P.x, b.y - etat.P.y) < b.r + etat.P.r - 3) { if (hurtPlayer(b.dmg, b.x - b.vx, b.y - b.vy) || etat.P.inv > 0) { if (etat.P.dashT <= 0) b.dead = true; } }
  }
  compact(etat.bullets, b => !b.dead);
}
/** Runes et projectiles renvoyés par le héros. */
function updProjs(wdt: number) {
  for (const p of etat.projs) {
    if (etat.S.homing || p.refl) {
      let best = null, bd = 260;
      for (const e of etat.enemies) { if (e.dead || e.spawnT > 0 || p.hit.has(e)) continue; const d = hyp(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
      if (best && (etat.S.homing || p.refl)) {
        const a = Math.atan2(p.vy, p.vx), ta = Math.atan2(best.y - p.y, best.x - p.x), sp = hyp(p.vx, p.vy);
        const na = a + clamp(angDiff(a, ta), -7 * wdt, 7 * wdt) * (etat.S.homing ? 1 : .4);
        p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
      }
    }
    p.x += p.vx * wdt; p.y += p.vy * wdt; p.life -= wdt;
    if (R.f() < .6) dot(p.x, p.y, 0, .2, p.refl ? '#ffffff' : '#8fe9ff', p.r * .8);
    if (p.life <= 0 || solidAt(p.x, p.y, 2)) { p.dead = true; burst(p.x, p.y, '#8fe9ff', 5, 140, .2); continue; }
    for (const e of etat.enemies) {
      if (e.dead || e.spawnT > 0 || p.hit.has(e)) continue;
      if (hyp(e.x - p.x, e.y - p.y) < e.r + p.r) {
        p.hit.add(e); hitEnemy(e, p.dmg, p.vx, p.vy, { kb: 120, nova: 1.6 });
        if (p.pierce-- <= 0) { p.dead = true; break; }
      }
    }
  }
  compact(etat.projs, p => !p.dead);
}
/** Traînées de feu (Sillage Ardent). */
function updFires(wdt: number) {
  for (const f of etat.fires) {
    f.t -= wdt;
    for (const e of etat.enemies) if (!e.dead && e.spawnT <= 0 && hyp(e.x - f.x, e.y - f.y) < f.r + e.r) { e.burnCd = (e.burnCd || 0) - wdt; if (e.burnCd <= 0) { e.burnCd = .3; hitEnemy(e, Math.round(etat.S.dmg * .45), 0, 0, { kb: 0, nochain: 1, quiet: 1, nova: .3 }); } }
    if (R.f() < .3) dot(f.x + rnd(-10, 10), f.y + rnd(-10, 10), -40, .4, '#ff8a3d', 4);
  }
  compact(etat.fires, f => f.t > 0);
}
/** Zones à retardement : runes de Nova, éclats de l'Archonte. */
function updZones(wdt: number) {
  for (const z of etat.zones) {
    z.t -= wdt;
    if (z.t <= 0 && !z.done) {
      z.done = true;
      if (z.k === 'rune') explode(z.x, z.y, z.r, 0, z.dmg, '#8fe9ff', true);
      if (z.k === 'drop') { explode(z.x, z.y, z.r, 18, 0, '#ffd45a', true); for (let i = 0; i < 6; i++) eShoot(z.x, z.y, i / 6 * TAU + rnd(), 130, '#ffd45a', 5, 10); }
    }
  }
  compact(etat.zones, z => !z.done);
}
/** Évents qui éclatent en cycle. */
function updVents(wdt: number) {
  for (const v of etat.room.vents) {
    v.t += wdt; const c = v.t % 3.2;
    if (c > 2.5 && c - wdt <= 2.5) { sfx.play('boom'); burst(v.x, v.y, ZONES[etat.room.z].haz, 18, 260, .5); ring(v.x, v.y, ZONES[etat.room.z].haz, 6, v.r * 1.4, .3, 5); }
    if (c > 2.5 && c < 3.0) {
      if (hyp(etat.P.x - v.x, etat.P.y - v.y) < v.r + etat.P.r - 4) hurtPlayer(15, v.x, v.y);
      for (const e of etat.enemies) if (!e.dead && e.type !== 'boss' && hyp(e.x - v.x, e.y - v.y) < v.r + e.r) { e.ventCd = (e.ventCd || 0) - wdt; if (e.ventCd <= 0) { e.ventCd = .5; hitEnemy(e, 25, e.x - v.x, e.y - v.y, { nochain: 1, quiet: 1, fixed: 1, nova: 0 }); } }
    }
  }
}
/** Éclats et cœurs à ramasser. */
function updPicks(wdt: number) {
  for (const p of etat.picks) {
    p.t += wdt;
    const dx = etat.P.x - p.x, dy = etat.P.y - p.y, d = hyp(dx, dy) || 1;
    if (p.mag || d < 95 || etat.room.cleared) { p.mag = 1; const s = 520 + p.t * 200; p.vx = lerp(p.vx, dx / d * s, wdt * 6); p.vy = lerp(p.vy, dy / d * s, wdt * 6); }
    else { p.vx *= Math.pow(.02, wdt); p.vy *= Math.pow(.02, wdt); }
    p.x += p.vx * wdt; p.y += p.vy * wdt;
    p.x = clamp(p.x, BORDER + 6, W - BORDER - 6); p.y = clamp(p.y, BORDER + 6, H - BORDER - 6);
    if (d < etat.P.r + 10 && !etat.P.dead) {
      p.dead = true;
      if (p.k === 'shard') { game.shards++; sfx.play('pickup', 1 + (game.shards % 8) * .06); flare(etat.P.x, etat.P.y, '#3ff3e0', 18, .15); }
      else { heal(12); sfx.play('heal'); ring(etat.P.x, etat.P.y, '#6dffb0', 8, 40, .3, 3); }
    }
  }
  compact(etat.picks, p => !p.dead);
}
/** Portails vers la salle suivante. */
function updPortals(rdt: number) {
  for (const p of etat.portals) {
    p.t += rdt;
    if (p.t > .6 && !etat.P.dead && hyp(etat.P.x - p.x, etat.P.y - p.y) < 30 && !game.trans) enterPortal(p);
  }
}
function updFx(dt: number) {
  updParts(dt);
  for (const t of etat.texts) t.t += dt;
  compact(etat.texts, t => t.t < .8);
  for (const s of etat.slashes) s.t += dt;
  compact(etat.slashes, s => s.t < s.dur);
  for (const b of etat.bolts) b.life -= dt;
  compact(etat.bolts, b => b.life > 0);
  game.shake = Math.max(0, game.shake - dt * 60);
  game.flash = Math.max(0, game.flash - dt * 2.5);
  if (game.banner) { game.banner.life -= dt; if (game.banner.life <= 0) game.banner = null; }
}
