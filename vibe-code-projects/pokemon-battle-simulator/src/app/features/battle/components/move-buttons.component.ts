import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Move } from '../../../core/models/move.model';

@Component({
  selector: 'app-move-buttons',
  imports: [CommonModule],
  template: `
    <div class="moves-wrap">
      @for (move of moves(); track move.name; let i = $index) {
        <button
          class="move-btn type-{{ move.type }}"
          [disabled]="disabled() || move.pp === 0"
          (click)="moveSelected.emit(i)"
          [title]="move.type + ' · ' + move.power + ' power · ' + move.pp + '/' + move.maxPp + ' PP'"
        >
          <span class="move-name">{{ move.displayName }}</span>
          <span class="move-meta">
            <span class="move-type-label">{{ move.type }}</span>
            <span class="move-pp" [class.pp-low]="move.pp <= 1">{{ move.pp }}/{{ move.maxPp }} PP</span>
          </span>
        </button>
      }
    </div>
  `,
  styles: [`
    .moves-wrap {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .move-btn {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      padding: 12px 14px;
      border-radius: var(--radius-md);
      border: 2px solid transparent;
      background: rgba(255,255,255,0.06);
      color: white;
      cursor: pointer;
      transition: all var(--transition-fast);
      text-align: left;
      font-family: inherit;

      &:hover:not(:disabled) {
        transform: translateY(-2px);
        border-color: rgba(255,255,255,0.3);
        box-shadow: 0 4px 16px rgba(0,0,0,0.4);
        background: rgba(255,255,255,0.12);
      }

      &:active:not(:disabled) { transform: translateY(0); }

      &:disabled {
        opacity: 0.35;
        cursor: not-allowed;
        transform: none;
      }

      // Type-tinted left border
      @each $type in (normal, fire, water, electric, grass, ice, fighting, poison, ground, flying, psychic, bug, rock, ghost, dragon, dark, steel, fairy) {
        &.type-#{$type} { border-left: 4px solid var(--type-#{$type}); }
      }
    }

    .move-name {
      font-size: 0.88rem;
      font-weight: 700;
      color: var(--color-text);
      line-height: 1.2;
    }

    .move-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
    }

    .move-type-label {
      font-size: 0.66rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--color-text-muted);
    }

    .move-pp {
      font-size: 0.66rem;
      color: var(--color-text-dim);
      margin-left: auto;
      font-family: monospace;

      &.pp-low { color: var(--color-hp-low); }
    }
  `]
})
export class MoveButtonsComponent {
  moves        = input.required<Move[]>();
  disabled     = input<boolean>(false);
  moveSelected = output<number>();
}
