import { Component, inject, signal, effect, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';

import { BattleService } from '../../core/services/battle.service';
import { BattleAudioService } from '../../core/services/battle-audio.service';
import { HealthBarComponent } from './components/health-bar.component';
import { PokemonSpriteComponent } from './components/pokemon-sprite.component';
import { MoveButtonsComponent } from './components/move-buttons.component';
import { BattleLogComponent } from './components/battle-log.component';
import { BattleIntroComponent } from './components/battle-intro.component';

export interface DamageFloat {
  id: number;
  value: number;
  side: 'player' | 'cpu';
  cls: string; // 'dmg-super' | 'dmg-normal' | 'dmg-weak' | 'dmg-miss'
}

@Component({
  selector: 'app-battle',
  imports: [CommonModule, HealthBarComponent, PokemonSpriteComponent,
            MoveButtonsComponent, BattleLogComponent, BattleIntroComponent],
  templateUrl: './battle.component.html',
  styleUrl: './battle.component.scss'
})
export class BattleComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  readonly battle = inject(BattleService);
  private audio   = inject(BattleAudioService);

  isLoading      = signal(true);
  showIntro      = signal(false);
  isAnimating    = signal(false);
  playerShaking  = signal(false);
  cpuShaking     = signal(false);
  cpuThinking    = signal(false);
  screenFlash    = signal<'player-hit' | 'cpu-hit' | null>(null);
  isMuted        = signal(false);

  damageFloats   = signal<DamageFloat[]>([]);
  private floatId = 0;

  constructor() {
    effect(() => {
      const winner = this.battle.winner();
      if (winner) {
        this.audio.stopBattleTheme();
        setTimeout(() => {
          winner === 'player' ? this.audio.playVictory() : this.audio.playFaint();
        }, 300);
        setTimeout(() => this.router.navigate(['/result']), 2800);
      }
    });
  }

  ngOnInit(): void {
    const playerTeam = this.battle.pendingPlayerTeam();
    const cpuTeam    = this.battle.pendingCpuTeam();

    if (!playerTeam?.length || !cpuTeam?.length) { this.router.navigate(['/']); return; }

    this.battle.initBattle(playerTeam, cpuTeam);
    this.isLoading.set(false);
    this.showIntro.set(true);
    // Music starts when intro finishes (see onIntroDone)
  }

  ngOnDestroy(): void {
    this.audio.stopBattleTheme();
  }

  onIntroDone(): void {
    this.showIntro.set(false);
    this.audio.startBattleTheme();

    if (this.battle.phase() === 'cpu-turn') {
      this.triggerCpuTurn();
    }
  }

  // ── Player move ────────────────────────────────────────────────────
  onMoveSelected(index: number): void {
    if (this.isAnimating() || this.battle.phase() !== 'player-turn') return;

    this.isAnimating.set(true);
    const stateBefore = this.battle.cpu()!.currentHp;
    this.battle.playerUseMove(index);
    const stateAfter  = this.battle.cpu()!.currentHp;
    const damage = stateBefore - stateAfter;

    // Determine effectiveness from log
    const log = this.battle.log();
    const lastEntries = log.slice(-3);
    const isSuper    = lastEntries.some(e => e.type === 'effective');
    const isWeak     = lastEntries.some(e => e.type === 'notEffective');
    const isMiss     = damage === 0;

    // Sound
    if (isMiss) {
      /* no sound */
    } else if (isSuper) {
      this.audio.playHit(true);
    } else if (isWeak) {
      this.audio.playNotEffective();
    } else {
      this.audio.playHit(false);
    }

    // Visuals
    this.cpuShaking.set(true);
    this.screenFlash.set('cpu-hit');
    setTimeout(() => { this.cpuShaking.set(false); this.screenFlash.set(null); }, 450);

    // Floating damage number
    if (damage > 0) {
      this.spawnFloat(damage, 'cpu', isSuper ? 'dmg-super' : isWeak ? 'dmg-weak' : 'dmg-normal');
    } else if (isMiss) {
      this.spawnFloat(0, 'cpu', 'dmg-miss');
    }

    setTimeout(() => {
      this.isAnimating.set(false);
      if (this.battle.phase() === 'cpu-turn') this.triggerCpuTurn();
    }, 900);
  }

  // ── CPU turn ───────────────────────────────────────────────────────
  private triggerCpuTurn(): void {
    this.cpuThinking.set(true);
    setTimeout(() => {
      this.cpuThinking.set(false);
      const hpBefore = this.battle.player()!.currentHp;
      this.battle.cpuUseMove();
      const damage = hpBefore - this.battle.player()!.currentHp;

      const log = this.battle.log();
      const last = log.slice(-3);
      const isSuper = last.some(e => e.type === 'effective');
      const isWeak  = last.some(e => e.type === 'notEffective');

      if (damage > 0) {
        isSuper ? this.audio.playHit(true) : isWeak ? this.audio.playNotEffective() : this.audio.playHit(false);
        this.spawnFloat(damage, 'player', isSuper ? 'dmg-super' : isWeak ? 'dmg-weak' : 'dmg-normal');
      }

      this.playerShaking.set(true);
      this.screenFlash.set('player-hit');
      setTimeout(() => { this.playerShaking.set(false); this.screenFlash.set(null); }, 450);
    }, 1400);
  }

  // ── Floating damage ────────────────────────────────────────────────
  private spawnFloat(value: number, side: 'player' | 'cpu', cls: string): void {
    const id = ++this.floatId;
    this.damageFloats.update(f => [...f, { id, value, side, cls }]);
    setTimeout(() => {
      this.damageFloats.update(f => f.filter(x => x.id !== id));
    }, 1200);
  }

  // ── Player switch ──────────────────────────────────────────────────
  onSwitch(index: number): void {
    this.battle.playerSwitch(index);
    if (this.battle.phase() === 'cpu-turn') this.triggerCpuTurn();
  }

  // ── Misc ───────────────────────────────────────────────────────────
  onFlee(): void {
    this.audio.stopBattleTheme();
    this.battle.resetBattle();
    this.router.navigate(['/']);
  }

  onToggleMute(): void {
    const muted = this.audio.toggleMute();
    this.isMuted.set(muted);
  }

  formatName(name: string): string {
    return name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  }
}
