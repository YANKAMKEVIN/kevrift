/** Le héros pendant une image : commandes, esquive, coups, déplacement, lames orbitales. Sans DOM. */
import { TAU } from '../config.ts';
import { hyp, lerp } from './math.ts';
import { IN, T, etat, keys, pressed } from './state.ts';
import type { PadState } from './state.ts';
import { burst, ghost } from './effects.ts';
import { aimDir, attack, dash, doNova, hitEnemy, moveCircle, shoot } from './combat.ts';

/** Une image du héros vivant. (pdt : temps du héros, wdt : temps du monde, st : manette) */
export function updHero(pdt: number, wdt: number, st: PadState | null) {
  let mx = 0, my = 0;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1;
  if (st) { mx += st.lx; my += st.ly; }
  mx += T.x; my += T.y;
  const ml = hyp(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  if (ml > .1) etat.P.face = Math.atan2(my, mx);
  etat.P.aim = aimDir(st);
  if (IN.mode === 'mouse') etat.P.face = etat.P.aim;

  etat.P.atkCd -= pdt; etat.P.shotCd -= pdt; etat.P.comboT -= pdt; etat.P.inv -= pdt; etat.P.hurtT -= pdt;
  if (etat.P.shieldT > 0) etat.P.shieldT -= pdt;
  if (etat.P.dashCh < etat.S.dashMax) { etat.P.dashRe -= pdt; if (etat.P.dashRe <= 0) { etat.P.dashCh++; etat.P.dashRe = etat.P.dashCh < etat.S.dashMax ? etat.S.dashCd : 0; } }

  const wantAtk = keys.KeyJ || IN.mouse.l || T.atk || (st && st.atk);
  const wantShot = keys.KeyK || IN.mouse.r || T.shot || (st && st.shot);
  if (pressed.dash) dash(mx, my);
  if (pressed.nova) doNova();
  pressed.dash = pressed.nova = 0;
  if (wantAtk && etat.P.atkCd <= 0 && etat.P.dashT <= 0) attack();
  else if (wantShot && etat.P.shotCd <= 0 && etat.P.dashT <= 0) shoot();

  if (etat.P.dashT > 0) {
    etat.P.dashT -= pdt;
    etat.P.vx = etat.P.dx * 820; etat.P.vy = etat.P.dy * 820;
    ghost(etat.P.x, etat.P.y, etat.P.face, .22);
    if (etat.S.burn) { etat.P.trailT -= pdt; if (etat.P.trailT <= 0) { etat.P.trailT = .025; etat.fires.push({ x: etat.P.x, y: etat.P.y, t: 1.8, r: 18 }); } }
    if (etat.P.dashT <= 0) { etat.P.vx *= .3; etat.P.vy *= .3; }
  } else {
    const sp = etat.S.speed * (etat.P.atkCd > 0 ? .7 : 1);
    const a = Math.min(1, pdt * 14);
    etat.P.vx = lerp(etat.P.vx, mx * sp, a); etat.P.vy = lerp(etat.P.vy, my * sp, a);
    if (ml > .1) { etat.P.step += pdt * 10; }
  }
  moveCircle(etat.P, etat.P.vx * pdt, etat.P.vy * pdt);
  if (etat.S.orbit) updOrbit(pdt, wdt);
}
/** Lames orbitales : elles blessent les ennemis et détruisent les tirs qu'elles croisent. */
function updOrbit(pdt: number, wdt: number) {
  etat.P.orbA += pdt * 4.2;
  for (let i = 0; i < etat.S.orbit; i++) {
    const a = etat.P.orbA + i / etat.S.orbit * TAU, ox = etat.P.x + Math.cos(a) * 54, oy = etat.P.y + Math.sin(a) * 54;
    for (const e of etat.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      if (e.orbCd <= 0 && hyp(e.x - ox, e.y - oy) < e.r + 10) { e.orbCd = .35; hitEnemy(e, Math.round(etat.S.dmg * .55), e.x - etat.P.x, e.y - etat.P.y, { kb: 120, nova: 1, nochain: 1 }); }
    }
    for (const b of etat.bullets) if (!b.dead && hyp(b.x - ox, b.y - oy) < b.r + 9) { b.dead = true; burst(b.x, b.y, '#8fe9ff', 3, 100, .2); }
  }
  for (const e of etat.enemies) if (e.orbCd > 0) e.orbCd -= wdt;
}
