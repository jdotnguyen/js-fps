import type { SampleName } from '../audio/sounds.ts';

// Include the approaches. A locked door can open and start the next script in the same tick.
const opening = ['doorPressureClose', 'doorPressureOpen', 'doorUnlocked', 'squadPistolShot',
  'powerDown', 'conservatoryBreakerTrip', 'propCartKnock', 'stalkerSnarl'] as const;
const separation = ['floodDoorSlam', 'doorPound', 'doorPry', 'intercomStatic'] as const;
const drive = ['generatorPhase1', 'generatorPhase2', 'pumpRoom', 'powerBayHum', 'generatorHum', 'conservatoryBreakerThrow', 'conservatoryBreakerTrip', 'doorDenied', 'doorUnlocked',
  'signalsPowerUp', 'waterSplashBody', 'waterRumble', 'winchClunk', 'batteryLeverLock'] as const;
const mina = ['juggernautStep', 'r16MonsterRoarBlackout'] as const;
const lift = ['footPlate', 'wingRadioBlip', 'conservatoryShaftBang', 'signalsHaleLock', 'railCreak', 'doorUnlocked'] as const;

export function upperSamples(room: string, flags: Readonly<Record<string, unknown>>, combat: readonly SampleName[]): SampleName[] {
  const cues: SampleName[] = ['metalKnock', 'signalsDeadButton', 'relayClick'];
  if (/^U(R|0[1-5])/.test(room)) cues.push(...opening);
  if (!flags.ud_lift_power && room !== 'U18' && room !== 'U17') {
    cues.push(...combat, 'rifleShot', 'jointSnap', 'ribCrush', 'tissueShift', 'chokedBreath');
  }
  if (/^U(0[4-9]|10|11|12)/.test(room)) cues.push(...separation);
  if (/^U(11|12|13)/.test(room)) cues.push('skullRoar', 'stalkerSnarl');
  if (/^U(1[2-6]|2|09)/.test(room)) cues.push(...drive, ...mina);
  if (flags.ud_lift_power || /^U1[5-8]/.test(room)) cues.push(...lift);
  return cues;
}
