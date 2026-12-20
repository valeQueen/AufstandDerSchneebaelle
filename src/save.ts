// Saved game and settings. itch.io may block storage inside its frame, then the game simply forgets.
import type { Deco } from './snowguy';

export interface Look { jacket: number; hat: number; hair: number; skin: number }
export interface Save {
  step: number; name: string; look: Look; deco: Deco; stars: number[];
  lang: 'de' | 'en'; music: number; sfx: number;
}
const KEY = 'snowball-uprising-1';
export const save: Save = {
  step: 0, name: 'Kulli', look: { jacket: 0, hat: 1, hair: 0, skin: 0 },
  deco: { hat: 0, nose: 0, eyes: 0, scarf: 0, arms: 0, buttons: 0 }, stars: [],
  lang: (navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en', music: 0.6, sfx: 0.8,
};
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* no storage */ }
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* no storage */ } };
/** A short note that survives one reload ("continue right away"). */
export const note = {
  set(v: string) { try { sessionStorage.setItem(KEY, v); } catch { /* no storage */ } },
  take() { try { const v = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); return v; } catch { return null; } },
};
/** Text in both languages, side by side in the code. */
export const t = (de: string, en: string) => (save.lang === 'de' ? de : en).replaceAll('{name}', save.name);
