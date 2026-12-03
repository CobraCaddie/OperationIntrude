// THE CARDBOARD BOX (equipment). Pictures: assets/sprites/player/cardboard/down.png (the original, 16x24, top-down)
// and right.png (20x19, from the side). UP is the down picture mirrored left to right, LEFT is the right picture mirrored.
// Everything here is centred on the player's x. Standing still, the box REPLACES the player and sits on his feet (guards do not
// see him). Walking, the box is lifted to his midsection and bobs with the steps, and only the bottom CARDBOARD.legs pixels of the
// walking player are drawn under it (guards DO see him).
import { VERSION } from './versions.js?v=mx86i6h2';
const art = {};
const artMoving = {}; // the same boxes without the black shadow line (the box is lifted off the ground while he walks)
const DARK = [52, 30, 14]; // NEW art: the darkest colour of the box is a dark brown, not pure black (like the player's palette has no pure black)
const turn = (img, flipX, flipY) => {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.translate(flipX ? img.width : 0, flipY ? img.height : 0);
  g.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  g.drawImage(img, 0, 0);
  return c;
};
// pure black -> dark brown (NEW art only)
const softenBlack = (cv) => {
  const g = cv.getContext('2d'), im = g.getImageData(0, 0, cv.width, cv.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 0) { d[i] = DARK[0]; d[i + 1] = DARK[1]; d[i + 2] = DARK[2]; }
  g.putImageData(im, 0, 0);
  return cv;
};
const copyOf = (cv) => turn(cv, false, false);
export async function loadCardboardArt(loadImageFile, keyOutPink) {
  const d = await loadImageFile('assets/sprites/player/cardboard/down.png');
  const r = await loadImageFile('assets/sprites/player/cardboard/right.png');
  const isNew = VERSION.art !== 'old';
  if (d) {
    art.down = keyOutPink(d, 'cardboard/down'); if (isNew) softenBlack(art.down);
    const m = copyOf(art.down); const g = m.getContext('2d');
    if (isNew) { g.clearRect(m.width - 1, 13, 1, m.height - 13); } // no thick shadow edge at the front (the bottom edge stays)
    art.up = turn(art.down, true, false); artMoving.down = m; artMoving.up = turn(m, true, false);
  }
  if (r) {
    art.right = keyOutPink(r, 'cardboard/right'); if (isNew) softenBlack(art.right);
    const m = copyOf(art.right); const g = m.getContext('2d');
    if (isNew) { g.clearRect(m.width - 1, 12, 1, 7); } // (7 rows: the last one is the lone pixel at the bottom front corner)
    art.left = turn(art.right, true, false); artMoving.right = m; artMoving.left = turn(m, true, false);
  }
}
export const cardboardPic = (dir, moving = false) => (moving ? artMoving[dir] : null) || art[dir] || null;
