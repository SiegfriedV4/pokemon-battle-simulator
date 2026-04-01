import { Component, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-health-bar',
  imports: [CommonModule],
  template: `
    <div class="hb-wrap">
      <div class="hb-name-row">
        <span class="hb-name">{{ name() }}</span>
        <span class="hb-hp-text" [class]="hpClass()">
          {{ currentHp() }} / {{ maxHp() }}
        </span>
      </div>
      <div class="hb-track">
        <div
          class="hb-fill"
          [class]="hpClass()"
          [style.width.%]="hpPercent()"
        ></div>
      </div>
    </div>
  `,
  styles: [`
    .hb-wrap { width: 100%; }

    .hb-name-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 5px;
    }

    .hb-name {
      font-size: 0.95rem;
      font-weight: 800;
      color: var(--color-text);
      text-transform: capitalize;
    }

    .hb-hp-text {
      font-size: 0.75rem;
      font-weight: 700;
      font-family: monospace;
      &.high { color: var(--color-hp-high); }
      &.mid  { color: var(--color-hp-mid); }
      &.low  { color: var(--color-hp-low); }
    }

    .hb-track {
      height: 10px;
      background: rgba(255,255,255,0.08);
      border-radius: 999px;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,0.06);
    }

    .hb-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.6s ease, background-color 0.6s ease;

      &.high { background: var(--color-hp-high); box-shadow: 0 0 6px rgba(68,204,68,0.5); }
      &.mid  { background: var(--color-hp-mid);  box-shadow: 0 0 6px rgba(240,192,0,0.5); }
      &.low  { background: var(--color-hp-low);  box-shadow: 0 0 6px rgba(204,0,0,0.5); animation: pulse-bar 1s ease infinite; }
    }

    @keyframes pulse-bar {
      0%, 100% { opacity: 1; }
      50%       { opacity: 0.6; }
    }
  `]
})
export class HealthBarComponent {
  name      = input.required<string>();
  currentHp = input.required<number>();
  maxHp     = input.required<number>();

  hpPercent = computed(() => Math.max(0, Math.round((this.currentHp() / this.maxHp()) * 100)));

  hpClass = computed(() => {
    const pct = this.hpPercent();
    if (pct > 50) return 'high';
    if (pct > 20) return 'mid';
    return 'low';
  });
}
