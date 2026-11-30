/**
 * Reads the speech out of a raw batch recording (`previews/vo-batches/`), 16-bit mono.
 *
 * gemini-3.8-flash-tts replies with a whole WAV file, ending in a `C2PA` content-credentials chunk, where the other
 * models reply with bare PCM. The generators wrap every reply in a WAV header, so such a recording is a WAV inside a
 * WAV: read as samples, its credentials are a loud 0.16 s burst of noise after the last word. Only the innermost
 * `data` chunk is speech. The recording on disk stays as it came (`vo-trace.ts` tells the models apart by its length).
 */
export function wavSpeech(wav: Buffer): { samples: Float32Array; sampleRate: number } {
  let off = 12;
  while (off + 8 <= wav.length) {
    const id = wav.toString('ascii', off, off + 4);
    const size = wav.readUInt32LE(off + 4);
    if (id === 'data') {
      const data = wav.subarray(off + 8, off + 8 + size);
      if (isWav(data)) return wavSpeech(data);
      const samples = new Float32Array(Math.floor(data.length / 2));
      for (let i = 0; i < samples.length; i++) samples[i] = data.readInt16LE(i * 2) / 32768;
      return { samples, sampleRate: wav.readUInt32LE(24) };
    }
    off += 8 + size + (size % 2);
  }
  throw new Error('no data chunk in the WAV');
}

function isWav(data: Buffer): boolean {
  return data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WAVE';
}
