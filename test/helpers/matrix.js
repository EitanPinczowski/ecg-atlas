// E5 device / settings matrix. MATRIX=1 → everything; otherwise a small Chromium smoke subset.
'use strict';
const MATRIX = !!process.env.MATRIX;

const phone = (w, h, s) => ({ viewport: { width: w, height: h }, deviceScaleFactor: s, hasTouch: true, isMobile: true });
const tablet = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const desk = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
const DEVICES = {
  'iPhone SE': phone(375, 667, 2), 'iPhone 14': phone(390, 844, 3), 'iPhone 15 Pro Max': phone(430, 932, 3), 'Pixel 7': phone(412, 915, 2.625),
  'iPad mini': tablet(744, 1133), 'iPad mini landscape': tablet(1133, 744), 'iPad 10': tablet(820, 1180), 'iPad 10 landscape': tablet(1180, 820),
  'iPad Pro 12.9': tablet(1024, 1366), 'iPad Pro 12.9 landscape': tablet(1366, 1024), 'laptop 1366': desk(1366, 768), 'desktop 1920': desk(1920, 1080)
};
const ENGINES = MATRIX ? (process.env.ENGINE ? [process.env.ENGINE] : ['chromium', 'webkit', 'firefox']) : ['chromium'];
const NAMES = MATRIX ? Object.keys(DEVICES) : ['iPhone SE', 'laptop 1366'];
const SETTINGS = [];
for (const lang of ['he', 'en']) for (const ts of MATRIX ? [0, 1, 2] : [0, 2]) for (const theme of MATRIX ? ['light', 'dark'] : ['light']) for (const reducedMotion of MATRIX ? ['no-preference', 'reduce'] : ['no-preference']) SETTINGS.push({ lang, ts, theme, reducedMotion });

// context options for one engine (Firefox has no isMobile)
function contextOptions(engine, device, s) {
  const o = Object.assign({}, DEVICES[device], { reducedMotion: s.reducedMotion, colorScheme: s.theme });
  if (engine === 'firefox') delete o.isMobile;
  return o;
}
// addInitScript body: preset the app's own settings
const preset = s => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', JSON.stringify(s.lang)); localStorage.setItem('ecg.ts', String(s.ts)); localStorage.setItem('ecg.theme', JSON.stringify(s.theme)); } catch (e) { /* blocked */ } };

module.exports = { MATRIX, DEVICES, ENGINES, NAMES, SETTINGS, contextOptions, preset };
