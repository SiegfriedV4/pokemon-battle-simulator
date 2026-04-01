import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/pokemon-select/pokemon-select.component').then(m => m.PokemonSelectComponent),
  },
  {
    path: 'battle',
    loadComponent: () =>
      import('./features/battle/battle.component').then(m => m.BattleComponent),
  },
  {
    path: 'result',
    loadComponent: () =>
      import('./features/result/result.component').then(m => m.ResultComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
