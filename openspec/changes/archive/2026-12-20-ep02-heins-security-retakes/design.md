# Design

## Context

The desk radio plays a recorded call over static and TAG FM 1. The next cue can interrupt a call that runs long.

## Goals / Non-Goals

Keep the question intelligible as Heins lowers her voice. Preserve the pause before "...Danny?" and the original sequence of shots and calls.

## Decisions

Record `secroom_heins_05` and `secroom_heins_02` separately with Heins's pinned Kore voice and General American accent. The old urgent direction asked for a loud combat callout. Use a conversational start for the hail and a shaken delivery for the credits. Shorten the pauses and lift the final question by 2.5 dB in the cut recipe so the radio hiss leaves the words clear.

## Risks / Trade-offs

The quieter delivery needs a check in the radio mix. The `jay_ending` playtest confirmed both calls finished and left about 1.6 seconds between the status question and "...Danny?".
