import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';

import { PokeApiService } from '../../core/services/poke-api.service';
import { BattleService } from '../../core/services/battle.service';
import { TypeEffectivenessService } from '../../core/services/type-effectiveness.service';
import { TeamEntry } from '../../core/models/battle-state.model';

interface ListItem { name: string; id: number; sprite: string; }

@Component({
  selector: 'app-pokemon-select',
  imports: [CommonModule, FormsModule],
  templateUrl: './pokemon-select.component.html',
  styleUrl: './pokemon-select.component.scss'
})
export class PokemonSelectComponent implements OnInit {
  private api         = inject(PokeApiService);
  private battle      = inject(BattleService);
  private typeService = inject(TypeEffectivenessService);
  private router      = inject(Router);

  // ── Browse list ───────────────────────────────────────────────────
  searchQuery      = signal('');
  list             = signal<ListItem[]>([]);
  isLoadingList    = signal(false);
  isSearching      = signal(false);
  error            = signal<string | null>(null);
  currentPage      = signal(0);

  // ── Preview (clicked from grid, not yet added to team) ────────────
  preview          = signal<TeamEntry | null>(null);
  isLoadingPreview = signal(false);

  // ── Player team (up to 6) ─────────────────────────────────────────
  playerTeam = signal<TeamEntry[]>([]);

  // ── CPU team (6 random, loaded on init) ──────────────────────────
  cpuTeam      = signal<TeamEntry[] | null>(null);
  isLoadingCpu = signal(false);

  // ── Random team loading ───────────────────────────────────────────
  isLoadingRandom = signal(false);

  private search$ = new Subject<string>();

  // ── Computed ──────────────────────────────────────────────────────
  teamFull  = computed(() => this.playerTeam().length >= 6);
  cpuLead   = computed(() => this.cpuTeam()?.[0] ?? null);
  canBattle = computed(() => this.playerTeam().length >= 1 && !!this.cpuTeam() && !this.isLoadingCpu());

  emptySlots = computed(() =>
    Array.from({ length: Math.max(0, 6 - this.playerTeam().length) }, (_, i) => i)
  );

  previewInTeam = computed(() => {
    const p = this.preview();
    return p ? this.playerTeam().some(e => e.pokemon.id === p.pokemon.id) : false;
  });

  yourAttackMatchups = computed(() => {
    const p = this.preview();
    const c = this.cpuLead();
    if (!p || !c) return [];
    return p.pokemon.types.map(type => {
      const mult = this.typeService.getMultiplier(type, c.pokemon.types);
      return { attackerType: type, multiplier: mult, ...this.multMeta(mult) };
    });
  });

  theirAttackMatchups = computed(() => {
    const p = this.preview();
    const c = this.cpuLead();
    if (!p || !c) return [];
    return c.pokemon.types.map(type => {
      const mult = this.typeService.getMultiplier(type, p.pokemon.types);
      return { attackerType: type, multiplier: mult, ...this.multMeta(mult) };
    });
  });

  // ── Lifecycle ─────────────────────────────────────────────────────
  ngOnInit(): void {
    this.loadList(0);
    this.loadCpuTeam();

    this.search$.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(query => {
        if (!query.trim()) { this.isSearching.set(false); return of(null); }
        this.isSearching.set(true);
        this.error.set(null);
        return this.api.getPokemonWithMoves(query.trim().toLowerCase()).pipe(
          catchError(() => {
            this.error.set(`"${query}" not found — try a name like "pikachu" or a number like "25"`);
            this.isSearching.set(false);
            return of(null);
          })
        );
      })
    ).subscribe(entry => {
      this.isSearching.set(false);
      if (entry) this.preview.set(entry);
    });
  }

  // ── CPU team ──────────────────────────────────────────────────────
  loadCpuTeam(): void {
    this.isLoadingCpu.set(true);
    this.cpuTeam.set(null);
    this.api.getRandomTeam(6).subscribe({
      next: team => { this.cpuTeam.set(team); this.isLoadingCpu.set(false); },
      error: () => this.isLoadingCpu.set(false),
    });
  }

  // ── Browse list ───────────────────────────────────────────────────
  loadList(page: number): void {
    this.isLoadingList.set(true);
    this.api.getPokemonList(20, page * 20).subscribe({
      next: items => { this.list.set(items); this.currentPage.set(page); this.isLoadingList.set(false); },
      error: () => this.isLoadingList.set(false),
    });
  }

  prevPage(): void { if (this.currentPage() > 0) this.loadList(this.currentPage() - 1); }
  nextPage(): void { this.loadList(this.currentPage() + 1); }

  // ── Search ────────────────────────────────────────────────────────
  onSearchInput(value: string): void {
    this.searchQuery.set(value);
    if (!value.trim()) { this.error.set(null); return; }
    this.search$.next(value);
  }

  onSearchSubmit(): void {
    const q = this.searchQuery().trim();
    if (q) this.search$.next(q);
  }

  onListItemClick(item: ListItem): void {
    this.error.set(null);
    this.isLoadingPreview.set(true);
    this.api.getPokemonWithMoves(item.id).subscribe({
      next: entry => { this.isLoadingPreview.set(false); this.preview.set(entry); },
      error: () => this.isLoadingPreview.set(false),
    });
  }

  onRandom(): void {
    this.error.set(null);
    this.isLoadingPreview.set(true);
    const id = Math.floor(Math.random() * 905) + 1;
    this.api.getPokemonWithMoves(id).subscribe({
      next: entry => { this.isLoadingPreview.set(false); this.preview.set(entry); },
      error: () => this.isLoadingPreview.set(false),
    });
  }

  // ── Team management ───────────────────────────────────────────────
  onAddToTeam(): void {
    const p = this.preview();
    if (!p || this.teamFull() || this.previewInTeam()) return;
    this.playerTeam.update(team => [...team, p]);
  }

  onRemoveFromTeam(index: number): void {
    this.playerTeam.update(team => team.filter((_, i) => i !== index));
  }

  // ── Start Battle ──────────────────────────────────────────────────
  onBattle(): void {
    const cpu = this.cpuTeam();
    if (!this.canBattle() || !cpu) return;
    this.battle.setPendingTeams(this.playerTeam(), cpu);
    this.router.navigate(['/battle']);
  }

  /** Fill remaining team slots with random Pokémon */
  onRandomizeTeam(): void {
    const needed = 6 - this.playerTeam().length;
    if (needed <= 0 || this.isLoadingRandom()) return;
    this.isLoadingRandom.set(true);
    this.api.getRandomTeam(needed).subscribe({
      next: entries => {
        this.playerTeam.update(team => {
          const existingIds = new Set(team.map(e => e.pokemon.id));
          const fresh = entries.filter(e => !existingIds.has(e.pokemon.id));
          return [...team, ...fresh].slice(0, 6);
        });
        this.isLoadingRandom.set(false);
      },
      error: () => this.isLoadingRandom.set(false),
    });
  }

  /** Generate a full random team for both sides and battle immediately */
  onQuickBattle(): void {
    const cpu = this.cpuTeam();
    if (!cpu || this.isLoadingRandom() || this.isLoadingCpu()) return;
    this.isLoadingRandom.set(true);
    this.api.getRandomTeam(6).subscribe({
      next: playerTeam => {
        this.isLoadingRandom.set(false);
        this.battle.setPendingTeams(playerTeam, cpu);
        this.router.navigate(['/battle']);
      },
      error: () => this.isLoadingRandom.set(false),
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────
  formatName(name: string): string {
    return name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  }

  getStatBar(value: number): number { return Math.round((value / 255) * 100); }

  getStatColour(value: number): string {
    if (value >= 100) return '#44cc44';
    if (value >= 60)  return '#f0c000';
    return '#cc4444';
  }

  isInTeam(item: ListItem): boolean {
    return this.playerTeam().some(e => e.pokemon.id === item.id);
  }

  isPreviewing(item: ListItem): boolean { return this.preview()?.pokemon.id === item.id; }

  multLabel(mult: number): string {
    if (mult === 0)  return 'Immune';
    if (mult >= 4)   return '4× Super effective';
    if (mult >= 2)   return '2× Super effective';
    if (mult === 1)  return 'Normal';
    if (mult >= 0.5) return '½× Not very effective';
    return '¼× Barely effective';
  }

  private multMeta(mult: number): { label: string; icon: string } {
    return { label: this.multLabel(mult), icon: this.multIcon(mult) };
  }

  multIcon(mult: number): string {
    if (mult === 0) return '🚫';
    if (mult >= 2)  return '⚡';
    if (mult === 1) return '▸';
    return '▽';
  }

  multClass(mult: number): string {
    if (mult === 0) return 'immune';
    if (mult >= 2)  return 'super';
    if (mult < 1)   return 'weak';
    return 'normal';
  }
}
