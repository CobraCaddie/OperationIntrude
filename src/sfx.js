// ---------------------------------------------------------------------------
// Sound effects: the game fires named events (world.sfx('punch')); each event can be given any track of
// the NSF in the M screen (data/music/all.json -> "sfx": { "punch": 22, ... }). An event with no track
// assigned is silent.
// ---------------------------------------------------------------------------
export const SFX_EVENTS = [
  ['punch', 'Punch swing'],
  ['guardHit', 'Guard is hit'],
  ['guardDie', 'Guard dies'],
  ['bossHit', 'Shotgun boss is hit (track 32)'],
  ['bossDie', 'Shotgun boss dies (track 55)'],
  ['shoot', 'Gun shot'],
  ['shootSilenced', 'Silenced shot'],
  ['guardShoot', 'Guard gunshot'],
  ['cameraSpot', 'Camera spots you'],
  ['minePlace', 'Mine laid'],
  ['mineBlast', 'Mine goes off'],
  ['explosivePlace', 'Explosive placed (none = the mine laid sound)'],
  ['explosiveBlast', 'Explosive goes off (none = the mine goes off sound)'],
  ['missileFire', 'Missile fired (its own sound: set a track here)'],
  ['missileBlast', 'Missile hits something and explodes (its own sound: set a track here)'],
  ['dogSense', 'Guard dogs sense you (wake up)'],
  ['dogChase', 'Guard dogs are chasing you'],
  ['hurt', 'Player is hurt'],
  ['waterSplash', 'You step into water (a built-in splash sound plays when this has no track of its own)'],
  ['deepWater', 'Deep water hurts you (no oxygen); with no track of its own the normal hurt sound plays'],
  ['electricShock', 'Electric floor shocks you (track 39; cuts itself off when it plays again)'],
  ['death', 'Player dies (plays as the game over music)'],
  ['pickup', 'Item picked up'],
  ['ration', 'Ration used'],
  ['door', 'Room change'],
  ['doorOpen', 'Door opens'],
  ['binoNone', 'Binoculars: no room that way'],
  ['menuMove', 'Menu cursor'],
  ['menuSelect', 'Menu select'],
  ['xcvrOpen', 'Transceiver opens'],
  ['page', 'Call page turns'],
  ['leafCrunch', 'Fall skin: leaves crunch under a foot (no track = silent)'],
];

// tracks used when the M screen has not assigned one to the event
export const SFX_DEFAULTS = { dogSense: 5, dogChase: 18, electricShock: 39, bossHit: 32, bossDie: 55 };

// events whose sound cuts its own earlier copy when it plays again
export const SFX_SELF_CUT = new Set(['electricShock']);

// an event with no track of its own plays the track of this one (so the explosive makes its sounds before you pick its own in the M screen)
export const SFX_FALLBACK = { explosivePlace: 'minePlace', explosiveBlast: 'mineBlast', deepWater: 'hurt' };

// events whose sound is cut after this many seconds (the track is longer than the effect wanted); the music is not touched
export const SFX_LIMITS = { dogSense: 1.167 };

// events that play on a channel of their own (the voice name in NsfAudio), so other sound effects do not cut them
export const SFX_CHANNEL = { dogSense: 'sense' };
