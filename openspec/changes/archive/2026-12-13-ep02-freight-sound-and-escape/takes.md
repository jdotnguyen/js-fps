# Freight recording notes

The eight creature effects use the original ElevenLabs prompts in `scripts/creatures-generate.ts`. The seventeen industrial takes use `scripts/ambience-generate.ts`. The six Gemini performances use Josh’s Iapetus voice and Neil’s Fenrir voice. See the chapter dialogue, `scripts/lib/voReactionBatches.ts` and `scripts/vo-takes.json` for direction and take history. No movie clips, third-party recordings or new external credits were used.

Source measurements are from the delivered MP3s before playback gain, pitch, panning or distance. FFmpeg EBU R128 integrated loudness and true peak, followed by mean level after a 125 Hz two-pole low-pass. The low-band column is an absolute RMS reading. Very short attacks can have a low integrated reading. A positive reconstructed peak in an isolated file is a reason to check the mixed output.

| Registry or line | Seconds | LUFS | dBTP | Low dBFS | Audition and use |
| --- | ---: | ---: | ---: | ---: | --- |
| freightGlassIn | 01.52 | -15.6 | -4.3 | -49.3 | Dry nasal draw. Leave space for Josh’s startle. |
| freightGlassOut | 01.24 | -28.2 | -4.5 | -19.8 | Short low rasp. Slow the release for weight. |
| freightTaste | 00.72 | -18.8 | -4.6 | -30.1 | Two quick nose sounds from one take with different pitches. |
| freightThroat | 01.69 | -21.8 | -4.4 | -23.1 | Low flutter behind the intake, no wet loop. |
| freightListen | 01.17 | -24.8 | -4.5 | -16.5 | One muffled sniff at the start of stillness. |
| freightCoil | 00.60 | -21.9 | -4.4 | -41.5 | Sharp breath on gathering to move. Suppress duplicate triggers. |
| freightWithdraw | 01.46 | -24.7 | -4.5 | -17.4 | Quiet airy release. Rejected the first howling take. |
| freightLanding | 01.28 | -25.7 | -4.4 | -18.5 | Low body with a short tail at floor contact. |
| freightLift | 01.68 | -19.9 | -4.2 | -28.6 | Chain and teeth carry from the far console. |
| freightDescent | 01.64 | -22.1 | -5.0 | -46.3 | Short sliding steel. Separate it from the locking mechanism. |
| freightLock | 00.76 | -27.3 | -5.6 | -36.5 | Short paired metallic clacks. |
| freightBars | 02.32 | -31.5 | -6.2 | -36.0 | Hard leading hit and ringing decay. Reinforce the body with the load. |
| freightCable | 02.66 | -19.2 | -6.6 | -48.8 | High strained whine. Use a short low-pitched slice under the lurch. |
| freightLoad | 01.92 | -27.8 | -5.5 | -40.6 | Hollow drum of sheet steel. Also reinforces the gate. |
| freightClamp | 00.80 | -26.1 | -3.3 | -23.4 | Low stop with a sharp catch. |
| freightBuckle | 01.20 | -29.8 | -6.5 | -46.5 | Brief tear before the rack lands. |
| freightSettle | 02.34 | -28.6 | -8.0 | -61.5 | Light loose contacts after the main crash. |
| freightShelf | 00.91 | -21.9 | -4.3 | -50.4 | Close sympathetic rattle, rate limited. |
| freightShift | 02.48 | -14.6 | 0.4 | -14.5 | Deep groan with a strong low peak. Reduced in the hall. |
| freightDrop | 01.44 | -25.1 | -7.4 | -54.1 | Single bright distant clink, audible over walking. |
| freightStrain | 00.78 | -21.9 | -2.9 | -51.5 | Thin tension before the break. |
| freightHousing | 01.35 | -27.8 | -6.8 | -29.9 | Tonal metal ring. Pitch down under the crash. |
| freightVent | 00.72 | -21.3 | -1.7 | -31.0 | Fast pneumatic puff before release. |
| freightBin | 01.68 | -17.5 | -2.0 | -33.2 | Hollow and much louder than the latch. Thin the old crash. |
| freightStatic | 00.74 | -32.0 | -4.1 | -55.8 | Very short radio spit near the blood trail. |
| freightJoshSteady | 01.52 | -16.4 | -2.2 | -34.4 | Controlled breath as the emergency lights return. |
| freightJoshRun | 01.37 | -20.7 | -1.8 | -41.3 | Quick pant on the first exposed sprint. |
| freightJoshRelief | 02.45 | -16.5 | -1.7 | -31.3 | Longer trembling release. Back off so the bolts read. |
| freight_josh_recognize | 00.66 | -16.5 | -2.4 | -41.6 | Retook the clipped name and delayed it beyond the crash. |
| freight_josh_call | 00.58 | -16.4 | -4.6 | -25.0 | Quiet upward inflection. Stop on early interaction. |
| freight_sci_help_01 | 03.34 | -16.4 | 0.1 | -39.1 | Josh, a pause, then please. Keep the pause free of the idle loop. |
