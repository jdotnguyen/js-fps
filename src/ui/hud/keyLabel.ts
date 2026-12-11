/**
 * "KeyE" -> "E", "Mouse0" -> "LMB". Its own module so the title screen can name keys without loading the in-game HUD and its
 * visor into the startup bundle (startup-bundle spec).
 */
export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return { Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Space: 'Space' }[code] ?? code;
}
