// Tiny 3x5 pixel font so on-screen text stays crisp at any scale.
// Each glyph is 5 rows of 3 pixels, rows separated by "/".

const SRC = {
  A: '010/101/111/101/101', B: '110/101/110/101/110', C: '011/100/100/100/011',
  D: '110/101/101/101/110', E: '111/100/110/100/111', F: '111/100/110/100/100',
  G: '011/100/101/101/011', H: '101/101/111/101/101', I: '111/010/010/010/111',
  J: '001/001/001/101/010', K: '101/101/110/101/101', L: '100/100/100/100/111',
  M: '101/111/111/101/101', N: '111/101/101/101/101', O: '010/101/101/101/010',
  P: '110/101/110/100/100', Q: '010/101/101/110/011', R: '110/101/110/101/101',
  S: '011/100/010/001/110', T: '111/010/010/010/010', U: '101/101/101/101/111',
  V: '101/101/101/101/010', W: '101/101/111/111/101', X: '101/101/010/101/101',
  Y: '101/101/010/010/010', Z: '111/001/010/100/111',
  0: '111/101/101/101/111', 1: '010/110/010/010/111', 2: '110/001/010/100/111',
  3: '110/001/010/001/110', 4: '101/101/111/001/001', 5: '111/100/110/001/110',
  6: '011/100/111/101/111', 7: '111/001/010/010/010', 8: '111/101/111/101/111',
  9: '111/101/111/001/110',
  '.': '000/000/000/000/010', ',': '000/000/000/010/100', ':': '000/010/000/010/000',
  '!': '010/010/010/000/010', '?': '110/001/010/000/010', '-': '000/000/111/000/000',
  '+': '000/010/111/010/000', '/': '001/001/010/100/100', '(': '010/100/100/100/010',
  ')': '010/001/001/001/010', '[': '110/100/100/100/110', ']': '011/001/001/001/011',
  '>': '100/010/001/010/100', '<': '001/010/100/010/001', '=': '000/111/000/111/000',
  '#': '101/111/101/111/101', _: '000/000/000/000/111', "'": '010/010/000/000/000',
  '*': '000/101/010/101/000', '@': '111/101/111/100/111', ' ': '000/000/000/000/000',
};

const GLYPHS = {};
for (const [ch, s] of Object.entries(SRC)) {
  GLYPHS[ch] = s.split('/').map((row) => row.split('').map((c) => c === '1'));
}

export const CHAR_W = 4; // 3px glyph + 1px gap
export const CHAR_H = 5;

export function textWidth(text) {
  return Math.max(0, String(text).length * CHAR_W - 1);
}

function paint(ctx, text, x, y, color) {
  ctx.fillStyle = color;
  let cx = x;
  for (const raw of text) {
    const g = GLYPHS[raw] || GLYPHS['?'];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (g[r][c]) ctx.fillRect(cx + c, y + r, 1, 1);
      }
    }
    cx += CHAR_W;
  }
}

// Draws text with its top-left at (x, y). Optional 1px drop shadow.
export function drawText(ctx, text, x, y, color = '#fff', shadow = null) {
  const t = String(text).toUpperCase();
  x = Math.round(x);
  y = Math.round(y);
  if (shadow) paint(ctx, t, x + 1, y + 1, shadow);
  paint(ctx, t, x, y, color);
}

export function drawTextCentered(ctx, text, cx, y, color = '#fff', shadow = null) {
  drawText(ctx, text, cx - textWidth(String(text)) / 2, y, color, shadow);
}
