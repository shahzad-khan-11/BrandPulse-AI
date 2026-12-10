/**
 * In-memory application-load lifecycle guard for the BrandPulse AI cinematic public intro.
 * Resets naturally on every fresh tab, full reload, or direct URL open, while preventing
 * repeated playback during internal SPA navigation, theme toggles, filter updates, or API loads.
 */
let introPlayedForCurrentAppLoad = false;

export function hasPlayedPublicIntro(): boolean {
  return introPlayedForCurrentAppLoad;
}

export function markPublicIntroPlayed(): void {
  introPlayedForCurrentAppLoad = true;
}

export function prefersReducedMotionSync(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function clearIntroBootMask(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('bp-intro-boot');
  const isDark = root.classList.contains('dark');
  root.style.backgroundColor = isDark ? '#090D19' : '#F8F9FC';
}
