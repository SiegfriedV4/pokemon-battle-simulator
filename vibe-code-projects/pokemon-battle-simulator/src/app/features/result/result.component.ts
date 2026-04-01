import { Component, inject, computed } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { BattleService } from '../../core/services/battle.service';

@Component({
  selector: 'app-result',
  imports: [CommonModule],
  templateUrl: './result.component.html',
  styleUrl: './result.component.scss'
})
export class ResultComponent {
  private router = inject(Router);
  readonly battle = inject(BattleService);

  isWin    = computed(() => this.battle.winner() === 'player');
  player   = computed(() => this.battle.player());
  cpu      = computed(() => this.battle.cpu());

  onPlayAgain(): void {
    this.battle.resetBattle();
    this.router.navigate(['/']);
  }

  onRematch(): void {
    const playerTeam = this.battle.pendingPlayerTeam();
    const cpuTeam    = this.battle.pendingCpuTeam();
    if (!playerTeam?.length || !cpuTeam?.length) { this.router.navigate(['/']); return; }
    this.battle.resetBattle();
    this.battle.setPendingTeams(playerTeam, cpuTeam);
    this.router.navigate(['/battle']);
  }

  formatName(name: string): string {
    return name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  }

  hpPercent(current: number, max: number): number {
    return Math.round((current / max) * 100);
  }
}
