import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, map, switchMap } from 'rxjs';
import { TeamEntry } from '../models/battle-state.model';
import { PokemonApiResponse, Pokemon } from '../models/pokemon.model';
import { MoveApiResponse, Move } from '../models/move.model';

const BASE_URL = 'https://pokeapi.co/api/v2';

@Injectable({ providedIn: 'root' })
export class PokeApiService {
  private http = inject(HttpClient);

  /** Fetch a single Pokémon by name or ID and map to our clean model */
  getPokemon(nameOrId: string | number): Observable<Pokemon> {
    return this.http
      .get<PokemonApiResponse>(`${BASE_URL}/pokemon/${nameOrId}`)
      .pipe(map(raw => this.mapPokemon(raw)));
  }

  /** Fetch a random Pokémon (from gen 1–8, IDs 1–905) */
  getRandomPokemon(): Observable<Pokemon> {
    const id = Math.floor(Math.random() * 905) + 1;
    return this.getPokemon(id);
  }

  /** Fetch a paginated list — returns lightweight items with extracted ID + sprite URL */
  getPokemonList(limit = 20, offset = 0): Observable<{ name: string; id: number; sprite: string }[]> {
    return this.http
      .get<{ results: { name: string; url: string }[] }>(`${BASE_URL}/pokemon?limit=${limit}&offset=${offset}`)
      .pipe(
        map(res => res.results.map(item => {
          const id = Number(item.url.split('/').filter(Boolean).pop());
          return {
            name: item.name,
            id,
            sprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
          };
        }))
      );
  }

  /** Fetch full move details for up to 4 moves */
  getMoves(moveNames: string[]): Observable<Move[]> {
    const requests = moveNames
      .slice(0, 4)
      .map(name => this.http.get<MoveApiResponse>(`${BASE_URL}/move/${name}`));
    return forkJoin(requests).pipe(
      map(rawMoves => rawMoves.map(raw => this.mapMove(raw)))
    );
  }

  /** Fetch N random Pokémon with their moves — used for CPU team building */
  getRandomTeam(size: number): Observable<TeamEntry[]> {
    const ids = Array.from({ length: size }, () => Math.floor(Math.random() * 905) + 1);
    return forkJoin(ids.map(id => this.getPokemonWithMoves(id)));
  }

  /** Fetch Pokémon + its moves together */
  getPokemonWithMoves(nameOrId: string | number): Observable<{ pokemon: Pokemon; moves: Move[] }> {
    return this.getPokemon(nameOrId).pipe(
      switchMap(pokemon => {
        // Filter to damaging moves only (power > 0), take first 4
        const damaging = pokemon.moveNames.filter((_, i) => i < 20); // fetch candidates
        return this.getMoves(damaging.slice(0, 4)).pipe(
          map(moves => ({ pokemon, moves }))
        );
      })
    );
  }

  // ── Private Mappers ───────────────────────────────────────────────

  private mapPokemon(raw: PokemonApiResponse): Pokemon {
    const statMap: Record<string, keyof Pokemon['stats']> = {
      'hp':              'hp',
      'attack':          'attack',
      'defense':         'defense',
      'special-attack':  'specialAttack',
      'special-defense': 'specialDefense',
      'speed':           'speed',
    };

    const stats: Pokemon['stats'] = {
      hp: 0, attack: 0, defense: 0,
      specialAttack: 0, specialDefense: 0, speed: 0,
    };

    for (const s of raw.stats) {
      const key = statMap[s.stat.name];
      if (key) stats[key] = s.base_stat;
    }

    return {
      id:         raw.id,
      name:       raw.name,
      sprite:     raw.sprites.front_default ?? '',
      backSprite:  raw.sprites.back_default ?? '',
      officialArt: raw.sprites.other?.['official-artwork']?.front_default ?? raw.sprites.front_default ?? '',
      types:      raw.types.map(t => t.type.name),
      stats,
      moveNames:  raw.moves.map(m => m.move.name),
    };
  }

  private mapMove(raw: MoveApiResponse): Move {
    return {
      name:        raw.name,
      displayName: raw.name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' '),
      power:       raw.power ?? 0,
      accuracy:    raw.accuracy ?? 100,
      pp:          raw.pp,
      maxPp:       raw.pp,
      type:        raw.type.name,
      damageClass: raw.damage_class.name,
    };
  }
}
