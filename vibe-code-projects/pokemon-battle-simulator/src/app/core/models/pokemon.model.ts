export interface PokemonType {
  slot: number;
  type: { name: string; url: string };
}

export interface PokemonStat {
  base_stat: number;
  stat: { name: string };
}

export interface PokemonMoveRef {
  move: { name: string; url: string };
}

export interface PokemonSprites {
  front_default: string | null;
  back_default: string | null;
  other?: {
    'official-artwork'?: {
      front_default: string | null;
    };
  };
}

/** Raw shape returned by PokéAPI /pokemon/{id} */
export interface PokemonApiResponse {
  id: number;
  name: string;
  base_experience: number;
  sprites: PokemonSprites;
  stats: PokemonStat[];
  types: PokemonType[];
  moves: PokemonMoveRef[];
}

/** Cleaned-up model used inside the app */
export interface Pokemon {
  id: number;
  name: string;
  sprite: string;
  backSprite: string;
  officialArt: string;
  types: string[];
  stats: {
    hp: number;
    attack: number;
    defense: number;
    specialAttack: number;
    specialDefense: number;
    speed: number;
  };
  moveNames: string[]; // first 4 move names to fetch detail for
}
