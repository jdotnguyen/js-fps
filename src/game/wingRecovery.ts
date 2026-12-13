import type { RecoveredEye } from './commonsRecovery.ts';
import type { SaveData } from './save.ts';

// Manual saves from before the BS-03 lock can leave Josh in observation
// or between its new barrier and the door. Both exits would be locked.
export function recoverObservationEye(
  save: Pick<SaveData, 'level' | 'flags'> & { player: { position: readonly number[] } },
  roomAt: (x: number, y: number, z: number) => string | null,
  eyeHeight: number,
): RecoveredEye | null {
  if (save.level !== 'research_wing' || !save.flags['wing_batch47_done'] || save.flags['act_jay']) return null;
  const [x, y, z] = save.player.position as [number, number, number];
  const room = roomAt(x, y, z);
  const threshold = room === 'W2' && x > 89.15 && Math.abs(z - 52) < 1.55;
  if (room !== 'W5c' && !threshold) return null;
  return { position: [88, eyeHeight, 52], yaw: -Math.PI / 2, pitch: 0 };
}
