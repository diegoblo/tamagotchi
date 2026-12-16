// Each press cancels itself when repeated. Track the remaining presses
// so hints follow the player's detours as well as the initial solution.
export const levels = [
  [4], [0, 8], [1, 5, 6], [0, 2, 6, 8],
  [0, 1, 4, 5, 7], [0, 2, 3, 4, 7, 8]
];

export function isLit(cell: number, remaining: ReadonlySet<number>) {
  let lit = true;
  for (const index of remaining) {
    const dx = Math.abs(cell % 3 - index % 3);
    const dy = Math.abs(Math.floor(cell / 3) - Math.floor(index / 3));
    if (dx + dy <= 1) lit = !lit;
  }
  return lit;
}
