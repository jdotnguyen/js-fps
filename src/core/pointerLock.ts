export function requestNativePointerLock(target: HTMLElement): void {
  // On Windows, even a headless Chromium window can confine the desktop cursor.
  if (navigator.platform === 'Win32' && (navigator.webdriver || navigator.userAgent.includes('HeadlessChrome/'))) return;

  // Browsers can reject on a sandboxed page or immediately after the user presses Escape.
  try {
    void Promise.resolve(target.requestPointerLock?.()).catch(() => undefined);
  } catch {
    // Older browsers can throw synchronously.
  }
}
