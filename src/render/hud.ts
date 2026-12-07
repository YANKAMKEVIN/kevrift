/** Interface dessinée sur la toile, taillée dans la géode : prismes de vie et de nova, gemmes d'esquive, éclats,
 * salles de la plongée, prisme du boss, bannières en éclat de roche, transition. */
import { H, ROMAN, W, ZONES } from '../config.ts';
import { clamp, lerp } from '../sim/math.ts';
import { etat, game } from '../sim/state.ts';
import { ctx } from './canvas.ts';
import { AMETHYSTE, GANGUE, GANGUE_CLAIRE, TURQUOISE, VIF, eclat, entailles, gemme, hexa, plaque, prisme } from './gemmes.ts';

/* Textes du HUD gardés d'une image à l'autre (refaits seulement quand leur valeur change). */
let hpKey = -1, hpText = '', hpMax = '', hpW = 0, labelKey = '', label = '', labelW = 0, shardKey = -1, shardText = '';
/* Chiffres en Chakra Petch (lisibles d'un coup d'œil), noms en Syne, le lettrage du jeu. */
const F_CHIFFRE = "700 19px 'Chakra Petch',sans-serif", F_NOM = "800 12px Syne,sans-serif", F_PETIT = "700 12px 'Chakra Petch'", F_TEXTE = "700 13px 'Chakra Petch'";

export function drawHUD() {
  const Z = ZONES[etat.room.z];
  /* ----- haut gauche : vie, nova, esquives, sur une plaque de gangue ----- */
  const hx = 22, hy = 16, hw = 190;
  plaque(0, 0, hx + hw + 108, 0, hx + hw + 78, hy + 50, 0, hy + 58, .05);
  const part = clamp(etat.P.hp / etat.S.maxHp, 0, 1), bas = part <= .3;
  prisme(hx, hy, hw, 16, part, bas && Math.floor(game.t * 4) % 2 ? VIF : TURQUOISE);
  entailles(hx, hy, hw, 16, 25 / etat.S.maxHp);
  const hk = Math.ceil(etat.P.hp) * 4096 + etat.S.maxHp;
  ctx.textAlign = 'left'; ctx.font = F_CHIFFRE;
  // largeur mesurée seulement quand la valeur change : « / max » se range juste après, sans chevauchement
  if (hk !== hpKey) { hpKey = hk; hpText = String(Math.ceil(etat.P.hp)); hpMax = '/ ' + etat.S.maxHp; hpW = ctx.measureText(hpText).width; }
  ctx.fillStyle = bas ? '#eaa9f4' : '#eafcff';
  ctx.fillText(hpText, hx + hw + 9, hy + 15);
  ctx.font = F_PETIT; ctx.fillStyle = '#a9b8cb';
  ctx.fillText(hpMax, hx + hw + 13 + hpW, hy + 15);
  // nova : un prisme d'améthyste qui se charge
  const nr = clamp(etat.P.nova / 100, 0, 1), pret = nr >= 1;
  prisme(hx, hy + 24, hw * .62, 8, nr, pret && Math.floor(game.t * 6) % 2 ? VIF : AMETHYSTE);
  ctx.font = F_PETIT; ctx.fillStyle = pret ? '#f8dcfc' : '#c9a3d1';
  ctx.fillText(pret ? 'NOVA PRÊTE' : 'NOVA', hx + hw * .62 + 8, hy + 32);
  // esquives : une gemme par charge
  for (let i = 0; i < etat.S.dashMax; i++) {
    const x = hx + 6 + i * 15, y = hy + 44;
    if (i < etat.P.dashCh) gemme(x, y, 6, TURQUOISE); else eclat(x, y, 6, GANGUE_CLAIRE);
  }
  if (etat.S.shield) { ctx.fillStyle = etat.P.shieldT <= 0 ? '#86f2e7' : '#86f2e777'; ctx.font = F_PETIT; ctx.fillText(etat.P.shieldT <= 0 ? 'BOUCLIER' : 'BOUCLIER ' + Math.ceil(etat.P.shieldT) + ' s', hx + etat.S.dashMax * 15 + 8, hy + 48); }
  /* ----- haut droite : éclats ramassés et salles de la plongée ----- */
  const total = 12, pas = 14, px0 = W - 26 - (total - 1) * pas;
  plaque(W, 0, W, 62, px0 - 14, 56, px0 - 34, 0, .04);
  if (game.shards !== shardKey) { shardKey = game.shards; shardText = String(game.shards); }
  ctx.textAlign = 'right'; ctx.font = F_CHIFFRE; ctx.fillStyle = '#eafcff';
  ctx.fillText(shardText, W - 38, 27);
  gemme(W - 24, 20, 8, TURQUOISE);
  const done = etat.roomNum + (etat.room.cleared ? 1 : 0);
  for (let i = 0; i < total; i++) {
    const x = px0 + i * pas, y = 43, cur = i === etat.roomNum;
    const c = i < done ? ZONES[i < 4 ? 0 : i < 8 ? 1 : 2].acc : cur ? '#ffffff' : GANGUE_CLAIRE;
    if (i === total - 1) hexa(x, y, 6.5, c); else eclat(x, y, cur ? 6.5 : 5, c);
  }
  /* ----- nom de la strate : gravé sur un éclat de gangue, une gemme de la couleur de la strate devant ----- */
  ctx.textAlign = 'center'; ctx.font = F_NOM;
  const lk = etat.room.type === 'boss' ? 'boss' : Z.name;
  if (lk !== labelKey) { labelKey = lk; label = etat.room.type === 'boss' ? 'FOND DE LA FAILLE' : 'STRATE ' + ROMAN[etat.room.z] + ' · ' + Z.name; labelW = ctx.measureText(label).width; }
  if (!etat.boss) {
    const lg = labelW / 2 + 30;
    plaque(W / 2 - lg - 10, 0, W / 2 + lg + 10, 0, W / 2 + lg, 32, W / 2 - lg + 6, 34, .06);
    ctx.fillStyle = '#d5e0ec'; ctx.fillText(label, W / 2 + 8, 22);
    eclat(W / 2 - labelW / 2 - 8, 18, 5.5, Z.acc);
  }
  /* ----- le boss : un long prisme d'améthyste, entaillé aux tiers ----- */
  if (etat.boss && !etat.boss.dead) {
    const bw = 460, bx = W / 2 - bw / 2, by = H - 30;
    plaque(bx - 26, by - 22, bx + bw + 14, by - 22, bx + bw + 30, by + 18, bx - 12, by + 18, .03);
    ctx.font = F_NOM; ctx.fillStyle = '#eaa9f4'; ctx.fillText('L\'ARCHONTE FRACTURÉ', W / 2, by - 7);
    prisme(bx, by, bw, 10, Math.max(0, etat.boss.hp / etat.boss.maxHp), AMETHYSTE);
    entailles(bx, by, bw, 10, 1 / 3);
  }
  // indice de portail
  if (etat.portals.length && !game.trans && game.state === 'play') {
    ctx.font = F_TEXTE; ctx.fillStyle = '#ffffff' + (Math.floor(game.t * 2) % 2 ? 'cc' : '88');
    ctx.fillText(etat.portals.length > 1 ? 'Choisis ton chemin : entre dans un portail' : 'Entre dans le portail', W / 2, H - 48);
  }
  /* ----- bannière : un éclat de roche taillé en travers de l'écran, une arête de la couleur de la strate ----- */
  if (game.banner) {
    const b = game.banner, a = Math.min(1, b.life * 2, (2.6 - b.life) * 4);
    ctx.globalAlpha = a;
    const y = b.big ? H / 2 - 60 : 110, haut = y - 42, basY = y + (b.s ? 28 : 14), g = b.big ? 70 : 150;
    ctx.fillStyle = '#0b0e14e6';
    ctx.beginPath(); ctx.moveTo(g, haut + 26); ctx.lineTo(g + 34, haut); ctx.lineTo(W - g - 12, haut); ctx.lineTo(W - g, haut + 18); ctx.lineTo(W - g - 30, basY); ctx.lineTo(g + 16, basY); ctx.closePath(); ctx.fill();
    // facettes des deux bouts
    ctx.fillStyle = Z.acc;
    ctx.beginPath(); ctx.moveTo(g, haut + 26); ctx.lineTo(g + 34, haut); ctx.lineTo(g + 46, haut); ctx.lineTo(g + 16, basY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GANGUE;
    ctx.beginPath(); ctx.moveTo(W - g - 12, haut); ctx.lineTo(W - g, haut + 18); ctx.lineTo(W - g - 30, basY); ctx.lineTo(W - g - 44, basY); ctx.closePath(); ctx.fill();
    ctx.font = `800 ${b.big ? 34 : 28}px Syne,sans-serif`; ctx.fillStyle = '#ffffff';
    const sp = (1 - Math.min(1, (2.6 - b.life) * 2)) * 30;
    ctx.fillText(b.t, W / 2 + sp, y);
    if (b.s) { ctx.font = "500 15px 'Chakra Petch'"; ctx.fillStyle = Z.acc; ctx.fillText(b.s, W / 2 - sp, y + 19); }
    ctx.globalAlpha = 1;
  }
}
export function drawTrans() {
  const q = (game.trans ? game.trans.t : 0) / .9;
  const p = q < .5 ? q * 2 : (1 - q) * 2; // couvre puis découvre
  const e = p * p * (3 - 2 * p);
  ctx.fillStyle = '#0b0e14';
  const x = lerp(-300, W + 300, q < .5 ? e * .5 + 0 : 1 - e * .5);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  if (q < .5) { ctx.moveTo(-200, 0); ctx.lineTo(x + 200, 0); ctx.lineTo(x - 200, H); ctx.lineTo(-200, H); }
  else { ctx.moveTo(x + 200, 0); ctx.lineTo(W + 400, 0); ctx.lineTo(W + 400, H); ctx.lineTo(x - 200, H); }
  ctx.fill();
  const ex = q < .5 ? x : x;
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = '#35e0d0'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(ex + 200, 0); ctx.lineTo(ex - 200, H); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  // plein écran au milieu
  if (q > .38 && q < .62) { ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, W, H); }
}
