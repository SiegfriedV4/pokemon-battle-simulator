import { Component, input, output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Pokemon } from '../../../core/models/pokemon.model';

type IntroPhase = 'flash' | 'wipe' | 'enter' | 'vs' | 'done';

@Component({
  selector: 'app-battle-intro',
  imports: [CommonModule],
  template: `
    <div class="intro-overlay" [class]="'phase-' + phase">

      <!-- Flash -->
      @if (phase === 'flash') {
        <div class="flash"></div>
      }

      <!-- Diagonal wipe bands -->
      @if (phase === 'wipe') {
        <div class="wipe-container">
          @for (i of bands; track i) {
            <div class="wipe-band" [style.animation-delay]="(i * 30) + 'ms'"></div>
          }
        </div>
      }

      <!-- VS screen -->
      @if (phase === 'vs' || phase === 'enter') {
        <div class="vs-screen">
          <div class="vs-side vs-player" [class.entered]="phase === 'enter'">
            <img class="vs-sprite" [src]="player().sprite" [alt]="player().name" />
            <span class="vs-name">{{ formatName(player().name) }}</span>
          </div>
          <div class="vs-middle">
            <span class="vs-text">VS</span>
          </div>
          <div class="vs-side vs-cpu" [class.entered]="phase === 'enter'">
            <img class="vs-sprite" [src]="cpu().sprite" [alt]="cpu().name" />
            <span class="vs-name">{{ formatName(cpu().name) }}</span>
          </div>
        </div>
      }

    </div>
  `,
  styles: [`
    .intro-overlay {
      position: fixed;
      inset: 0;
      z-index: 500;
      pointer-events: all;
    }

    /* ── Flash ── */
    .flash {
      position: absolute;
      inset: 0;
      background: white;
      animation: flash-out 0.35s ease forwards;
    }
    @keyframes flash-out {
      0%   { opacity: 1; }
      60%  { opacity: 1; }
      100% { opacity: 0; background: black; }
    }

    /* ── Wipe bands ── */
    .wipe-container {
      position: absolute;
      inset: 0;
      display: flex;
      gap: 0;
      background: black;
    }
    .wipe-band {
      flex: 1;
      background: white;
      transform-origin: top;
      animation: band-wipe 0.4s cubic-bezier(0.7,0,1,1) forwards;
    }
    @keyframes band-wipe {
      0%   { transform: scaleY(1); }
      100% { transform: scaleY(0); }
    }

    /* ── VS screen ── */
    .vs-screen {
      position: absolute;
      inset: 0;
      background: black;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 8%;
    }

    .vs-side {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      opacity: 0;
      transition: all 0.4s ease;

      &.entered { opacity: 1; transform: translateX(0) !important; }

      &.vs-player { transform: translateX(-80px); }
      &.vs-cpu    { transform: translateX(80px); }
    }

    .vs-sprite {
      width: 140px;
      height: 140px;
      object-fit: contain;
      image-rendering: pixelated;
      filter: drop-shadow(0 0 20px rgba(255,222,0,0.5));
    }

    .vs-name {
      font-size: 1.2rem;
      font-weight: 900;
      color: white;
      text-transform: capitalize;
      text-shadow: 0 2px 8px rgba(0,0,0,0.8);
      letter-spacing: 1px;
    }

    .vs-middle {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .vs-text {
      font-size: 4rem;
      font-weight: 900;
      color: var(--color-yellow);
      text-shadow:
        0 0 20px rgba(255,222,0,0.7),
        3px 3px 0 rgba(0,0,0,0.5);
      animation: vs-pulse 0.6s ease infinite alternate;
    }
    @keyframes vs-pulse {
      from { transform: scale(1);    text-shadow: 0 0 20px rgba(255,222,0,0.7), 3px 3px 0 rgba(0,0,0,0.5); }
      to   { transform: scale(1.08); text-shadow: 0 0 40px rgba(255,222,0,1),   3px 3px 0 rgba(0,0,0,0.5); }
    }

    /* Phase-level display */
    .phase-done { display: none; }
  `]
})
export class BattleIntroComponent implements OnInit {
  player    = input.required<Pokemon>();
  cpu       = input.required<Pokemon>();
  introDone = output<void>();

  phase: IntroPhase = 'flash';
  bands = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];

  ngOnInit(): void {
    // flash (350ms) → wipe (500ms) → vs enter (400ms) → hold (900ms) → done
    setTimeout(() => { this.phase = 'wipe'; },  350);
    setTimeout(() => { this.phase = 'vs'; },    870);
    setTimeout(() => { this.phase = 'enter'; }, 950);
    setTimeout(() => { this.phase = 'done'; this.introDone.emit(); }, 2600);
  }

  formatName(name: string): string {
    return name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  }
}
