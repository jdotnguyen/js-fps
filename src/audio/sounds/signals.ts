const oneshot = (name: string): string => `assets/audio/ambience/oneshot-signals-${name}.mp3`;

export const samples = {
  signalsDeadButton: oneshot('dead-button'),
  signalsPowerUp: oneshot('power-up'),
  signalsHaleLock: oneshot('hale-lock'),
};
