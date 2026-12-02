// The intro cutscene: it plays after a difficulty is picked, before the new game starts.
// A plane flies in from the right; four paratroopers drop from it. All the timings below come from the
// reference video (one "step" = 4 ticks = 1 pixel of plane movement) and can be changed here.
import { loadImage } from './assets.js?v=mx5g0ii5';
import { SIDE_PAD, GAME_W, GAME_H } from './config.js?v=mx5g0ii5';
import { VERSION } from './versions.js?v=mx5g0ii5';
import { EXTRA, treeBg } from './treeanim.js?v=mx5g0ii5';
import { sunsetBg } from './sunset.js?v=mx5g0ii5';
import { SW, updateWeather } from './snowweather.js?v=mx5g0ii5';
import { drawSnowWind } from './snowwind.js?v=mx5g0ii5';
import { drawIntroSnow } from './introsnow.js?v=mx5g0ii5';
import { drawIntroFall, drawIntroRain, springIntroPic } from './introseason.js?v=mx5g0ii5';

export const INTRO = {
  fadeIn: 30, // ticks of black screen before the scene (no sound)
  fadeOut: 30, // ticks of black screen after the scene (no sound); also after a skip
  sceneTicks: 568, // ticks between the fades
  planeX: 191, planeY: 1, // the plane's start position (x = left edge)
  planeStepTicks: 4, // the plane moves 1 pixel left every this many ticks
  planeFrameTicks: 4, // the plane changes frame every this many ticks (the video shows 4; the spec said 2: set 2 here if wanted)
  planeFirstFrame: 2, // 1 or 2: the frame shown on the first tick
  dropSteps: [22, 38, 54, 86], // plane steps (4 ticks each) at which the four objects are dropped
  dropDx: 30, // a drop appears this many pixels right of the plane's left edge
  dropY: 24, // top of a drop's first frame at its "dropSteps" time (when it is fully out from behind the plane)
  hiddenSteps: 14, // a drop really starts this many steps (= pixels higher) earlier, completely hidden behind the plane (the plane is drawn over it)
  fallStepTicks: 4, // a drop falls 1 pixel every this many ticks
  frame2Steps: 24, // steps after it appears, a drop changes to frame 2
  frame3Steps: 66, // ... and to frame 3
  yOffset: [0, -11, -19], // frame 2 and 3 are drawn this many pixels higher (their pictures are taller)
  sunset: true, // TEST: the new intro picture shows the sun setting (set false to go back to the plain picture)
  nsfTrack: 1, // NSF track played during the scene
  msxSong: 42, // the MSX song played instead when MUSIC is MSX
};

const CELLS = [{ x: 0, w: 18, h: 18 }, { x: 19, w: 18, h: 34 }, { x: 38, w: 18, h: 42 }]; // the 3 pictures in drop.png
let art = null;

// pink and the red guide box are see-through
function keyed(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const r = d.data[i], gr = d.data[i + 1], b = d.data[i + 2];
    if ((r === 255 && gr === 85 && b === 255) || (r === 170 && gr === 0 && b === 0)) d.data[i + 3] = 0;
  }
  g.putImageData(d, 0, 0);
  return c;
}

export async function loadIntroArt() {
  if (art) return art;
  const L = (p) => loadImage(`assets/intro/${p}.png`);
  const [bg, p1, p2, drop, bgSnow, nBg, nBgSnow, nP1, nP2, nDrop, bgFall, nBgFall] = await Promise.all(
    ['background', 'plane1', 'plane2', 'drop', 'snow/background', 'new/background', 'new/snow/background', 'new/plane1', 'new/plane2', 'new/drop', 'fall/background', 'new/fall/background'].map(L));
  art = {
    bg, bgSnow, nBg, nBgSnow, bgFall, nBgFall,
    planes: [p1 && keyed(p1), p2 && keyed(p2)], drop: drop && keyed(drop),
    nPlanes: [nP1 && keyed(nP1), nP2 && keyed(nP2)], nDrop: nDrop && keyed(nDrop),
  };
  return art;
}

export const introTicks = () => INTRO.fadeIn + INTRO.sceneTicks + INTRO.fadeOut;

export const introShowing = (t, skipT) => skipT === undefined && t >= INTRO.fadeIn && t < INTRO.fadeIn + INTRO.sceneTicks; // false = the black screens before / after

// snow = MAP SKIN SNOW is on: a wintry picture and a light snowfall (src/snow.js)
export function drawIntro(ctx, t, skipT, snow = false, weather = false, skin = '') {
  const fall = skin === 'fall', spring = skin === 'spring';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, GAME_W + SIDE_PAD * 2, GAME_H);
  if (!art || !introShowing(t, skipT)) return; // black
  const st = Math.max(0, Math.min(INTRO.sceneTicks - 1, t - INTRO.fadeIn)); // scene time
  const ox = SIDE_PAD;
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, 0, GAME_W, GAME_H); ctx.clip();
  const nuRooms = VERSION.rooms === 'new', nuArt = VERSION.art === 'new'; // ROOMS NEW: the new background; SPRITES NEW: the new plane and paratroopers
  const bgPic = snow ? (nuRooms && art.nBgSnow) || art.bgSnow : fall ? (nuRooms && art.nBgFall) || art.bgFall || (nuRooms && art.nBg) || art.bg : (nuRooms && art.nBg) || art.bg;
  const planes = (nuArt && art.nPlanes[0] && art.nPlanes) || art.planes, dropPic = (nuArt && art.nDrop) || art.drop;
  const sunset = INTRO.sunset && !snow && !spring && nuRooms && !!art.nBg; // TEST: with the new picture the sun slowly sets and the sky darkens
  if (bgPic) {
    const animName = nuRooms && art.nBg ? 'intro_new' : 'intro';
    const wx = snow && weather; // SNOW WIND on: the snow trees sway in a mild wind, snow blows off them, and a fine snowfall of dots (src/introsnow.js)
    if (wx) updateWeather(t);
    const pic = spring ? springIntroPic(animName, bgPic, st, nuRooms && !!art.nBg) : snow ? (wx ? treeBg(animName, bgPic, st, true, 0.45, SW.dir) : bgPic) : treeBg(animName, bgPic, st, EXTRA.on); // EXTRA ANIM: the jungle sways (the snow trees only with SNOW WIND)
    ctx.drawImage(sunset ? sunsetBg(pic, bgPic, st / (INTRO.sceneTicks - 1)) : pic, ox, 0);
    if (wx) {
      const holder = bgPic.introHolder || (bgPic.introHolder = { id: 'intro', skin: 'snow', bg: bgPic, animName, noGround: true });
      ctx.save(); ctx.translate(ox, 0);
      drawSnowWind(ctx, { tickN: t, editor: false, mapSkin: 'snow', fixes: { snowfx: 'on' } }, holder);
      ctx.restore();
      drawIntroSnow(ctx, st, holder, ox);
    }
    if (fall) drawIntroFall(ctx, st, bgPic.width, bgPic.height, ox, nuRooms && !!art.nBg);
  }
  const step = Math.floor(st / INTRO.planeStepTicks);
  const px = INTRO.planeX - step;
  INTRO.dropSteps.forEach((ds) => {
    const age = step - ds; // steps since its dropSteps time (negative: still coming out from behind the plane)
    if (age < -INTRO.hiddenSteps || !dropPic) return;
    const f = age >= INTRO.frame3Steps ? 2 : age >= INTRO.frame2Steps ? 1 : 0;
    const c = CELLS[f];
    const x = INTRO.planeX - ds + INTRO.dropDx; // (it stays where it was dropped)
    const y = INTRO.dropY + Math.floor((st - ds * INTRO.planeStepTicks) / INTRO.fallStepTicks) + INTRO.yOffset[f];
    ctx.drawImage(dropPic, c.x, 0, c.w, c.h, ox + x, y, c.w, c.h);
  });
  const pf = (Math.floor(st / INTRO.planeFrameTicks) + (INTRO.planeFirstFrame - 1)) % 2;
  if (planes[pf]) ctx.drawImage(planes[pf], ox + px, INTRO.planeY);
  if (spring && bgPic) drawIntroRain(ctx, st, bgPic.width, bgPic.height, ox); // the rain falls in front of the plane and the paratroopers
  ctx.restore();
  // the transitions are plain black screens (no fade), like moving between rooms
}
