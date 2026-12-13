# Design

## Context

The menu uses manifest status for selection and the profile for completion markers. Existing DOM tests cover the selection rule. A level URL skips the very opening we need to prove.

## Goals / Non-Goals

Prove the full route in a private browser session and leave repeatable evidence for integration. Avoid a second campaign entry point, profile migration, or changes to shared game code.

## Decisions

- Start New Game with scratch storage on an unscoped private build. Exercise the shipped title and post-credits menus via Playwright.
- Observe progress with the existing debug scene and the DOM. Prefer input and observed state changes over time-based assumptions. Label assisted actions and isolated jump checks explicitly.
- Fail with diagnostics on a missing step. Never jump ahead after an error.
- The browser reached the freight entry hall with the lobby fire still the latest save. Level.update reports room entry using the camera, while gameHost checks scene presence using feet. A downward look can put the two on opposite sides of a threshold. Keep the room:entered match and once guard on freight_storage_enter. Drop its redundant presence check because the immediate initialization has no scene to cancel. Keep the bounds on the remaining freight scenes and avoid changing shared event semantics.

## Risks / Trade-offs

A passing assisted route can miss collision or timing defects. Report exactly where assistance was used. Each frozen build captures one revision, so rerun after room integration.
