import { GAME_W } from './config.js?v=mx5gra86';
import { drawTextCentered } from './font.js?v=mx5gra86';

const BAR_COLORS = { info: '#233a6e', ok: '#1b7a30', error: '#a32020' };

// Message bar shown across the top of the game (e.g. "COLLISION SAVED").
export class UI {
  constructor() {
    this.msg = null;
    this.show = null; // { pickup, item, warn, rank, sys }: false = hidden (set by main.js)
  }

  // cat = the kind of message (pickup / item / warn / rank / sys): OPTIONS -> GAMEPLAY can switch each kind off (this.show[cat] === false). Editor messages have no cat: always shown.
  say(text, kind = 'info', ms = 2200, cat = null) {
    if (cat && this.show && this.show[cat] === false) return;
    this.msg = { text, kind, until: performance.now() + ms };
  }

  draw(ctx) {
    if (!this.msg) return;
    if (performance.now() > this.msg.until) {
      this.msg = null;
      return;
    }
    ctx.fillStyle = BAR_COLORS[this.msg.kind] || BAR_COLORS.info;
    ctx.fillRect(0, 0, GAME_W, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 9, GAME_W, 1);
    drawTextCentered(ctx, this.msg.text, GAME_W / 2, 2, '#fff', '#000');
  }
}
