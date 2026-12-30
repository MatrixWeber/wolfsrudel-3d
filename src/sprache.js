import { NAMEN_RU, TEXTE } from './texte.js';

export const SPRACHEN = { en: 'English', de: 'Deutsch', es: 'Español', ru: 'Русский' };
const SPALTE = { en: 0, es: 1, ru: 2 };
const SPEICHER = 'wolfsrudel-sprache';

let sprache = 'en';
const verlinkt = new URLSearchParams(globalThis.location?.search).get('lang');
try {
    const gemerkt = localStorage.getItem(SPEICHER);
    if (Object.hasOwn(SPRACHEN, gemerkt)) sprache = gemerkt;
} catch { /* gesperrter Speicher: dann eben Englisch */ }
if (Object.hasOwn(SPRACHEN, verlinkt)) {
    sprache = verlinkt;
    try { localStorage.setItem(SPEICHER, verlinkt); } catch { /* ?lang= in der Adresse genügt */ }
}

export const aktuelleSprache = () => sprache;

export function setzeSprache(neu)
{
    sprache = neu;
    // Sonst gewinnt beim Neuladen wieder das alte ?lang= der Adresse.
    globalThis.history?.replaceState(null, '', `?lang=${neu}`);
    try { localStorage.setItem(SPEICHER, neu); } catch { /* gilt dann nur bis zum Neuladen */ }
}

/** Zahl mit Einheit in der richtigen Mehrzahl, `einheit` ist day, week, month oder year. */
export const dauer = (n, einheit) => n.toLocaleString(sprache, { style: 'unit', unit: einheit, unitDisplay: 'long' });

/** Name eines Wolfs, auf Russisch in kyrillischer Schrift. */
export const nenne = name => sprache === 'ru' ? name.replace(/^\p{L}+/u, n => NAMEN_RU[n] ?? n) : name;

const wert = v => typeof v !== 'string' ? v : v in TEXTE ? t(v) : nenne(v);

/**
 * Übersetzt einen deutschen Satz in die gewählte Sprache. Ein Satz mit Werten darf auch als Paar [satz, werte] kommen.
 * {name} wird ersetzt, [er|sie] richtet sich nach werte.geschlecht.
 */
export function t(satz, werte = {})
{
    if (Array.isArray(satz)) return t(...satz);
    return (TEXTE[satz]?.[SPALTE[sprache]] ?? satz)
        .replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, m, w) => werte.geschlecht === 'w' ? w : m)
        .replace(/\{(\w+)\}/g, (_, name) => wert(werte[name]));
}
