import { Component, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-pokemon-sprite',
  imports: [CommonModule],
  template: `
    <div class="sprite-wrap" [class.is-player]="isPlayer()">
      <div class="sprite-glow" [class]="glowClass()"></div>
      <img
        class="sprite-img"
        [class.fainted]="isFainted()"
        [class.shake]="isShaking()"
        [src]="spriteUrl()"
        [alt]="name()"
      />
    </div>
  `,
  styles: [`
    .sprite-wrap {
      position: relative;
      display: flex;
      justify-content: center;
      align-items: flex-end;

      &.is-player .sprite-img { transform: scale(1.15); }
    }

    .sprite-glow {
      position: absolute;
      bottom: 0;
      width: 80%;
      height: 20px;
      border-radius: 50%;
      filter: blur(10px);
      opacity: 0.5;
      &.player-glow { background: var(--color-blue-light); }
      &.cpu-glow    { background: var(--color-red); }
    }

    .sprite-img {
      width: 140px;
      height: 140px;
      object-fit: contain;
      image-rendering: pixelated;
      transition: opacity 0.5s ease, transform 0.5s ease;
      position: relative;
      z-index: 1;

      &.fainted {
        opacity: 0;
        transform: translateY(30px) rotate(-15deg);
      }

      &.shake {
        animation: take-hit 0.4s ease;
      }
    }

    @keyframes take-hit {
      0%   { transform: translateX(0) brightness(1); }
      20%  { transform: translateX(-10px); filter: brightness(3) saturate(0); }
      40%  { transform: translateX(10px); filter: brightness(1); }
      60%  { transform: translateX(-6px); filter: brightness(2) saturate(0); }
      80%  { transform: translateX(6px); filter: brightness(1); }
      100% { transform: translateX(0); }
    }
  `]
})
export class PokemonSpriteComponent {
  spriteUrl  = input.required<string>();
  name       = input.required<string>();
  isPlayer   = input<boolean>(false);
  isFainted  = input<boolean>(false);
  isShaking  = input<boolean>(false);

  glowClass = computed(() => this.isPlayer() ? 'player-glow' : 'cpu-glow');
}
