/** Raw shape returned by PokéAPI /move/{name} */
export interface MoveApiResponse {
  id: number;
  name: string;
  power: number | null;
  accuracy: number | null;
  pp: number;
  priority: number;
  damage_class: { name: 'physical' | 'special' | 'status' };
  type: { name: string };
}

/** Cleaned-up model used inside the app */
export interface Move {
  name: string;
  displayName: string; // formatted e.g. "Vine Whip"
  power: number;       // 0 if status move
  accuracy: number;    // 0–100
  pp: number;
  maxPp: number;
  type: string;
  damageClass: 'physical' | 'special' | 'status';
}
