// ---------------------------------------------------------------------------
// Room definitions (what is IN each room). Collision/warps are NOT here: those
// are drawn in the in-game editor and saved to data/collision/room_<id>.json.
//
// The game has rooms 1-9 (assets/maps/room_1.png ... room_9.png). Add a new room
// by dropping in room_10.png etc. and (optionally) listing it here.
//
//   start    where the player appears if this is the first room (feet position)
//   enemies  default guards for the room. Guards you place in the guard editor (G)
//            are saved to data/enemies/room_<id>.json and take over from this list.
//   items    (optional) pickups lying in the room: [{ id: 'rations', x: 120, y: 100 }, { id: 'ammo', x: 60, y: 90, count: 30 }]
//            ids: see PICKUPS in src/inventory.js; x,y = the spot on the floor (picture is centred on it)
//   (music and the transceiver call of a room are set in the in-game room editor, R: data/rooms/room_<id>.json)
// ---------------------------------------------------------------------------
export const START_ROOM = 1;

export const ROOMS = {
  1: { name: 'Room 1', start: [128, 150], enemies: [] },
  2: { name: 'Room 2', start: [128, 150], enemies: [] },
  3: { name: 'Room 3', start: [128, 150], enemies: [] },
  4: { name: 'Room 4', start: [128, 150], enemies: [] },
  5: { name: 'Room 5', start: [128, 150], enemies: [] },
  6: { name: 'Room 6', start: [128, 150], enemies: [] },
  7: { name: 'Room 7', start: [128, 150], enemies: [] },
  8: { name: 'Room 8', start: [128, 150], enemies: [] },
  9: { name: 'Room 9', start: [128, 150], enemies: [] },
};
// more normal rooms: 10 has its picture; 11 - 140 are ready to be filled (drop in room_<n>.png)
for (let n = 10; n <= 140; n++) ROOMS[n] = { name: `Room ${n}`, start: [128, 150], enemies: [] };
// truck rooms t1 - t30 (see src/truck.js)
for (let n = 1; n <= 30; n++) ROOMS[`t${n}`] = { name: `Truck ${n}`, start: [128, 120], enemies: [] };
// interior (I) rooms i1 - i20: blank to start with; each uses one of the 19 interior pictures (assets/maps/interior_<1-19>.png), picked in the room editor (R)
export const INTERIOR_COUNT = 20;
export const INTERIOR_DESIGNS = 19;
for (let n = 1; n <= INTERIOR_COUNT; n++) ROOMS[`i${n}`] = { name: `Interior ${n}`, start: [128, 150], enemies: [] };
// elevator rooms e1 - e4 (see src/elevator.js); e1 is the top and e2 the bottom screen of the first elevator
for (let n = 1; n <= 4; n++) ROOMS[`e${n}`] = { name: `Elevator ${n}`, start: [247, 120], enemies: [] };
