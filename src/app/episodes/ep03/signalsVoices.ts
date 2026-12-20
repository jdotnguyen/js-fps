import type { SessionHooks, SessionServices } from '../../episodeSession.ts';

/** A checkpoint can start with a line on the first frame, ahead of the idle VO decoder. */
export function wire(services: Pick<SessionServices, 'dialogue' | 'voicePlayer'>): SessionHooks {
  return {
    async preload() {
      const lines = services.dialogue.allLines().filter(line => /^(sig_|door_(giles|mina|okafor)_|topside_call_|relay_)/.test(line.id));
      await services.voicePlayer?.loadLines(lines, 3);
    },
  };
}
