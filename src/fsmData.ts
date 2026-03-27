export interface FsmState {
  id: number;
  name: string;
  col: number;
  row: number;
}

export const FSM_STATES: FsmState[] = [
  // INIT
  { id: 0, name: "ZeroTorque", col: 0, row: 0 },
  { id: 1, name: "Damp", col: 0, row: 1 },
  // POZY
  { id: 2, name: "Squat", col: 1, row: 0 },
  { id: 3, name: "Sit", col: 1, row: 1 },
  { id: 4, name: "StandUp", col: 1, row: 2 },
  // AKTYWNE
  { id: 501, name: "Walk", col: 2, row: 0 },
  { id: 503, name: "Dancing", col: 2, row: 1 },
  { id: 802, name: "Expert", col: 2, row: 2 },
  { id: 812, name: "Climbing", col: 2, row: 3 },
];

export const FSM_EDGES: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 4],
  [4, 3],
  [3, 4],
  [2, 4],
  [4, 501],
  [4, 503],
  [4, 802],
  [4, 812],
  [501, 802],
  [802, 501],
  [501, 812],
  [812, 501],
  [501, 503],
  [802, 503],
  [503, 501],
  [503, 802],
  [802, 812],
  [812, 802],
  [501, 2],
  [501, 3],
  [802, 3],
  // Emergency → Damp
  [2, 1],
  [3, 1],
  [4, 1],
  [501, 1],
  [503, 1],
  [802, 1],
  [812, 1],
];

const adjacency = new Map<number, Set<number>>();
for (const s of FSM_STATES) adjacency.set(s.id, new Set());
for (const [from, to] of FSM_EDGES) adjacency.get(from)?.add(to);

export function reachableFrom(id: number): Set<number> {
  return adjacency.get(id) ?? new Set();
}

export function isBidirectional(a: number, b: number): boolean {
  return (adjacency.get(a)?.has(b) ?? false) && (adjacency.get(b)?.has(a) ?? false);
}

// Stany ukryte domyslnie (rzadko uzywane)
export const HIDDEN_STATE_IDS = new Set([2, 3, 503, 812]); // Squat, Sit, Dancing, Climbing

const stateMap = new Map(FSM_STATES.map((s) => [s.id, s]));
export function getState(id: number): FsmState | undefined {
  return stateMap.get(id);
}
