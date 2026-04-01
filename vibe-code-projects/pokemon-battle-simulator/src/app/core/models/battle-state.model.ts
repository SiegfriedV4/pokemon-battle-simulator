import { Pokemon } from './pokemon.model';
import { Move } from './move.model';

export type BattlePhase =
  | 'idle'            // not started
  | 'player-turn'     // waiting for player to pick a move
  | 'cpu-turn'        // CPU is picking a move
  | 'animating'       // damage animation playing
  | 'player-switch'   // player's active Pokémon fainted — must pick next
  | 'battle-over';    // all of one side's team has fainted

export interface Fighter {
  pokemon: Pokemon;
  moves: Move[];
  currentHp: number;
  maxHp: number;
  isFainted: boolean;
}

export interface BattleLogEntry {
  message: string;
  type: 'player' | 'cpu' | 'system' | 'effective' | 'notEffective';
}

export interface BattleState {
  playerTeam: Fighter[];
  cpuTeam: Fighter[];
  activePlayerIndex: number;
  activeCpuIndex: number;
  phase: BattlePhase;
  turn: number;
  log: BattleLogEntry[];
  winner: 'player' | 'cpu' | null;
}

export interface TeamEntry {
  pokemon: Pokemon;
  moves: Move[];
}
