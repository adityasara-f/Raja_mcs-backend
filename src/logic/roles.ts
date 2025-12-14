import type { Role } from '../types/game';

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function randomRoles(): Role[] {
  const roles: Role[] = ['Raja', 'Mantri', 'Chor', 'Sipahi'];
  return shuffleInPlace(roles);
}
