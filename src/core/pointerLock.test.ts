import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestNativePointerLock } from './pointerLock.ts';

for (const [name, platform, webdriver, userAgent, expected] of [
  ['Windows WebDriver', 'Win32', true, 'Chrome/150', 0],
  ['Windows headless Chromium', 'Win32', false, 'HeadlessChrome/150', 0],
  ['Windows player', 'Win32', false, 'Chrome/150', 1],
  ['isolated Linux automation', 'Linux x86_64', true, 'HeadlessChrome/150', 1],
] as const) {
  test(`pointer-lock requests from ${name}`, (t) => {
    t.mock.getter(globalThis, 'navigator', () => ({ platform, webdriver, userAgent }) as Navigator);
    const requestPointerLock = t.mock.fn(async () => {});
    requestNativePointerLock({ requestPointerLock } as unknown as HTMLElement);
    assert.equal(requestPointerLock.mock.callCount(), expected);
  });
}
