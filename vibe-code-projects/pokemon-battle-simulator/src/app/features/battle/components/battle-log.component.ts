import { Component, input, effect, ElementRef, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BattleLogEntry } from '../../../core/models/battle-state.model';

@Component({
  selector: 'app-battle-log',
  imports: [CommonModule],
  template: `
    <div class="log-wrap" #logWrap>
      @for (entry of log(); track $index) {
        <div class="log-entry log-{{ entry.type }}">
          <span class="log-prefix">{{ prefix(entry.type) }}</span>
          {{ entry.message }}
        </div>
      }
    </div>
  `,
  styles: [`
    .log-wrap {
      height: 120px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 10px 12px;
      background: rgba(0,0,0,0.3);
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      scroll-behavior: smooth;

      &::-webkit-scrollbar { width: 4px; }
      &::-webkit-scrollbar-thumb { background: var(--color-border-light); border-radius: 999px; }
    }

    .log-entry {
      font-size: 0.82rem;
      line-height: 1.4;
      padding: 2px 0;
      animation: log-in 200ms ease forwards;

      &.log-player      { color: var(--color-blue-light); }
      &.log-cpu         { color: #ff9999; }
      &.log-system      { color: var(--color-text-muted); }
      &.log-effective   { color: var(--color-yellow); font-weight: 700; }
      &.log-notEffective{ color: var(--color-text-dim); font-style: italic; }
    }

    .log-prefix { margin-right: 4px; }

    @keyframes log-in {
      from { opacity: 0; transform: translateX(-6px); }
      to   { opacity: 1; transform: translateX(0); }
    }
  `]
})
export class BattleLogComponent {
  log    = input.required<BattleLogEntry[]>();
  logWrap = viewChild<ElementRef>('logWrap');

  constructor() {
    // Scroll to bottom whenever log changes
    effect(() => {
      this.log(); // track
      setTimeout(() => {
        const el = this.logWrap()?.nativeElement;
        if (el) el.scrollTop = el.scrollHeight;
      }, 50);
    });
  }

  prefix(type: string): string {
    const map: Record<string, string> = {
      player: '▶',
      cpu: '◀',
      system: '★',
      effective: '⚡',
      notEffective: '▽',
    };
    return map[type] ?? '';
  }
}
