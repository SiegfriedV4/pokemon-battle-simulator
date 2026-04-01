import { Injectable, signal, computed, inject } from '@angular/core';
import { BattleState, BattlePhase, Fighter, BattleLogEntry, TeamEntry } from '../models/battle-state.model';
import { Pokemon } from '../models/pokemon.model';
import { Move } from '../models/move.model';
import { TypeEffectivenessService } from './type-effectiveness.service';

const EMPTY_STATE: BattleState = {
  playerTeam: [], cpuTeam: [],
  activePlayerIndex: 0, activeCpuIndex: 0,
  phase: 'idle', turn: 0, log: [], winner: null,
};

@Injectable({ providedIn: 'root' })
export class BattleService {
  private typeService = inject(TypeEffectivenessService);

  private _state = signal<BattleState>({ ...EMPTY_STATE });

  readonly state  = this._state.asReadonly();
  readonly phase  = computed(() => this._state().phase);
  readonly log    = computed(() => this._state().log);
  readonly winner = computed(() => this._state().winner);

  /** Active player fighter */
  readonly player = computed(() => {
    const s = this._state();
    return s.playerTeam[s.activePlayerIndex] ?? null;
  });

  /** Active CPU fighter */
  readonly cpu = computed(() => {
    const s = this._state();
    return s.cpuTeam[s.activeCpuIndex] ?? null;
  });

  readonly playerTeam = computed(() => this._state().playerTeam);
  readonly cpuTeam    = computed(() => this._state().cpuTeam);
  readonly activePlayerIndex = computed(() => this._state().activePlayerIndex);
  readonly activeCpuIndex    = computed(() => this._state().activeCpuIndex);

  // ── Pending teams (passed from team-builder → battle) ─────────────
  private _pendingPlayerTeam = signal<TeamEntry[] | null>(null);
  private _pendingCpuTeam    = signal<TeamEntry[] | null>(null);

  readonly pendingPlayerTeam = this._pendingPlayerTeam.asReadonly();
  readonly pendingCpuTeam    = this._pendingCpuTeam.asReadonly();

  // Keep these for backwards compat with result + rematch
  readonly pendingPlayer = computed(() => {
    const t = this._pendingPlayerTeam();
    return t ? t[0] : null;
  });

  setPendingTeams(playerTeam: TeamEntry[], cpuTeam: TeamEntry[]): void {
    this._pendingPlayerTeam.set(playerTeam);
    this._pendingCpuTeam.set(cpuTeam);
  }

  // ── Init ──────────────────────────────────────────────────────────
  initBattle(playerTeam: TeamEntry[], cpuTeam: TeamEntry[]): void {
    const pFighters = playerTeam.map(e => this.buildFighter(e.pokemon, e.moves));
    const cFighters = cpuTeam.map(e => this.buildFighter(e.pokemon, e.moves));

    const firstPhase: BattlePhase =
      pFighters[0].pokemon.stats.speed >= cFighters[0].pokemon.stats.speed
        ? 'player-turn' : 'cpu-turn';

    this._state.set({
      playerTeam: pFighters,
      cpuTeam:    cFighters,
      activePlayerIndex: 0,
      activeCpuIndex:    0,
      phase:  firstPhase,
      turn:   1,
      log: [
        { message: `Go, ${this.fmt(pFighters[0].pokemon.name)}!`,   type: 'system' },
        { message: `Foe ${this.fmt(cFighters[0].pokemon.name)} appeared!`, type: 'system' },
      ],
      winner: null,
    });
  }

  // ── Player move ───────────────────────────────────────────────────
  playerUseMove(moveIndex: number): void {
    const s = this._state();
    const player = s.playerTeam[s.activePlayerIndex];
    const cpu    = s.cpuTeam[s.activeCpuIndex];
    if (s.phase !== 'player-turn' || !player || !cpu) return;

    const move = player.moves[moveIndex];
    if (!move || move.pp <= 0) return;

    this._state.update(st => ({ ...st, phase: 'animating' }));

    const { damage, multiplier } = this.calcDamage(player, cpu, move);
    const newCpuHp   = Math.max(0, cpu.currentHp - damage);
    const cpuFainted = newCpuHp === 0;

    const log: BattleLogEntry[] = [
      { message: `${this.fmt(player.pokemon.name)} used ${move.displayName}!`, type: 'player' },
    ];
    const eff = this.typeService.getEffectivenessLabel(multiplier);
    if (eff) log.push({ message: eff, type: multiplier > 1 ? 'effective' : 'notEffective' });

    this._state.update(st => {
      const newCpuTeam = st.cpuTeam.map((f, i) =>
        i === st.activeCpuIndex
          ? { ...f, currentHp: newCpuHp, isFainted: cpuFainted }
          : f
      );
      const newPlayerTeam = st.playerTeam.map((f, i) =>
        i === st.activePlayerIndex
          ? { ...f, moves: this.decrementPp(f.moves, moveIndex) }
          : f
      );

      if (cpuFainted) {
        log.push({ message: `${this.fmt(cpu.pokemon.name)} fainted!`, type: 'system' });
        const nextCpu = this.nextAlive(newCpuTeam, st.activeCpuIndex);
        if (nextCpu === -1) {
          return { ...st, playerTeam: newPlayerTeam, cpuTeam: newCpuTeam, log: [...st.log, ...log], phase: 'battle-over', winner: 'player' };
        }
        log.push({ message: `Foe sent out ${this.fmt(newCpuTeam[nextCpu].pokemon.name)}!`, type: 'system' });
        return { ...st, playerTeam: newPlayerTeam, cpuTeam: newCpuTeam, activeCpuIndex: nextCpu, log: [...st.log, ...log], phase: 'cpu-turn' };
      }
      return { ...st, playerTeam: newPlayerTeam, cpuTeam: newCpuTeam, log: [...st.log, ...log], phase: 'cpu-turn' };
    });
  }

  // ── CPU move ──────────────────────────────────────────────────────
  cpuUseMove(): void {
    const s = this._state();
    const cpu    = s.cpuTeam[s.activeCpuIndex];
    const player = s.playerTeam[s.activePlayerIndex];
    if (s.phase !== 'cpu-turn' || !cpu || !player) return;

    const move      = this.cpuPickMove(cpu, player);
    const moveIndex = cpu.moves.indexOf(move);

    const { damage, multiplier } = this.calcDamage(cpu, player, move);
    const newPlayerHp   = Math.max(0, player.currentHp - damage);
    const playerFainted = newPlayerHp === 0;

    const log: BattleLogEntry[] = [
      { message: `${this.fmt(cpu.pokemon.name)} used ${move.displayName}!`, type: 'cpu' },
    ];
    const eff = this.typeService.getEffectivenessLabel(multiplier);
    if (eff) log.push({ message: eff, type: multiplier > 1 ? 'effective' : 'notEffective' });

    this._state.update(st => {
      const newCpuTeam = st.cpuTeam.map((f, i) =>
        i === st.activeCpuIndex ? { ...f, moves: this.decrementPp(f.moves, moveIndex) } : f
      );
      const newPlayerTeam = st.playerTeam.map((f, i) =>
        i === st.activePlayerIndex
          ? { ...f, currentHp: newPlayerHp, isFainted: playerFainted }
          : f
      );

      if (playerFainted) {
        log.push({ message: `${this.fmt(player.pokemon.name)} fainted!`, type: 'system' });
        const remaining = newPlayerTeam.filter(f => !f.isFainted).length;
        if (remaining === 0) {
          return { ...st, playerTeam: newPlayerTeam, cpuTeam: newCpuTeam, log: [...st.log, ...log], phase: 'battle-over', winner: 'cpu', turn: st.turn + 1 };
        }
        log.push({ message: 'Choose your next Pokémon!', type: 'system' });
        return { ...st, playerTeam: newPlayerTeam, cpuTeam: newCpuTeam, log: [...st.log, ...log], phase: 'player-switch', turn: st.turn + 1 };
      }
      return { ...st, playerTeam: newPlayerTeam, cpuTeam: newCpuTeam, log: [...st.log, ...log], phase: 'player-turn', turn: st.turn + 1 };
    });
  }

  // ── Player switches Pokémon ───────────────────────────────────────
  playerSwitch(index: number): void {
    const s = this._state();
    if (s.phase !== 'player-switch') return;
    if (s.playerTeam[index]?.isFainted) return;

    const name = this.fmt(s.playerTeam[index].pokemon.name);
    this._state.update(st => ({
      ...st,
      activePlayerIndex: index,
      phase: 'cpu-turn',
      log: [...st.log, { message: `Go, ${name}!`, type: 'system' }],
    }));
  }

  resetBattle(): void {
    this._state.set({ ...EMPTY_STATE });
    this._pendingCpuTeam.set(null);
  }

  resetAll(): void {
    this.resetBattle();
    this._pendingPlayerTeam.set(null);
  }

  // ── Private helpers ───────────────────────────────────────────────
  private buildFighter(pokemon: Pokemon, moves: Move[]): Fighter {
    return {
      pokemon,
      moves: moves.filter(m => m.power > 0 || m.damageClass !== 'status').slice(0, 4),
      currentHp: pokemon.stats.hp,
      maxHp:     pokemon.stats.hp,
      isFainted: false,
    };
  }

  private calcDamage(attacker: Fighter, defender: Fighter, move: Move): { damage: number; multiplier: number } {
    const level = 50;
    const atk = move.damageClass === 'special' ? attacker.pokemon.stats.specialAttack : attacker.pokemon.stats.attack;
    const def = move.damageClass === 'special' ? defender.pokemon.stats.specialDefense  : defender.pokemon.stats.defense;
    const base = Math.floor((((2 * level / 5 + 2) * Math.max(move.power, 1) * (atk / def)) / 50) + 2);
    const stab  = attacker.pokemon.types.includes(move.type) ? 1.5 : 1;
    const multiplier = this.typeService.getMultiplier(move.type, defender.pokemon.types);
    if (!( Math.random() * 100 <= move.accuracy)) return { damage: 0, multiplier: 1 };
    const random = 0.85 + Math.random() * 0.15;
    const raw = Math.max(1, Math.floor(base * stab * multiplier * random));
    return { damage: Math.min(raw, Math.floor(defender.maxHp * 0.55)), multiplier };
  }

  private cpuPickMove(cpu: Fighter, player: Fighter): Move {
    const available = cpu.moves.filter(m => m.pp > 0 && m.power > 0);
    if (!available.length) return cpu.moves[0];
    return available.reduce((best, move) => {
      const m = this.typeService.getMultiplier(move.type, player.pokemon.types);
      const b = this.typeService.getMultiplier(best.type, player.pokemon.types);
      return (move.power * m) > (best.power * b) ? move : best;
    });
  }

  private nextAlive(team: Fighter[], currentIndex: number): number {
    // Try after current first, then wrap around
    for (let i = currentIndex + 1; i < team.length; i++) {
      if (!team[i].isFainted) return i;
    }
    for (let i = 0; i < currentIndex; i++) {
      if (!team[i].isFainted) return i;
    }
    return -1;
  }

  private decrementPp(moves: Move[], index: number): Move[] {
    return moves.map((m, i) => i === index ? { ...m, pp: Math.max(0, m.pp - 1) } : m);
  }

  private fmt(name: string): string {
    return name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  }
}
