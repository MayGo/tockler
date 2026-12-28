import type { ThingName } from './findings.types';

const BROWSERS =
    /^(google chrome|chrome|chromium|safari|firefox|firefox developer edition|arc|brave browser|brave|microsoft edge|msedge|edge|opera|vivaldi|zen|zen browser|orion|librewolf|duckduckgo)( (canary|beta|dev|nightly|technology preview))?$/i;
const EDITORS =
    /^(code|code - insiders|visual studio code|vscodium|cursor|windsurf|zed|webstorm|webstorm64|intellij idea|idea64|pycharm|pycharm64|phpstorm|phpstorm64|rider|rider64|goland|goland64|rubymine|clion|android studio|studio64|sublime text|sublime_text)$/i;

/** " - Google Chrome" and the like, which Windows and Linux put at the end of every title. */
const APP_ENDING =
    /(\s[-–—]\s(profile \d+|personal|work|guest))?\s[-–—]\s(google chrome|mozilla firefox|firefox|brave|microsoft\S? edge|chromium|opera|vivaldi|visual studio code|code - oss|cursor|vscodium|sublime text)$/i;
const SEPARATOR = /\s+[-–—|·•]\s+/;
const MARKS = /(\s*[🔊🔇🔴])+$/u;
/** Unread counts and "not saved" marks come and go on one and the same page. */
const COUNTER = /^(\(\d+\+?\)|\[\d+\+?\]|[●•*])\s*/;

/** The name of a results page, in the languages search engines are used in most. */
const SEARCH_PAGES = new Set(
    [
        'Google Search|Google otsing|Google-Suche|Recherche Google|Buscar con Google|Cerca con Google|Google zoeken',
        'Pesquisa Google|Pesquisa do Google|Google-haku|Google-søgning|Google-søk|Google Søk|Sök på Google',
        'Szukaj w Google|Vyhledávání Google|Google-keresés|Căutare Google|Google meklēšana|„Google“ paieška',
        'Поиск в Google|Пошук Google|Google Arama|Google 検索|Google 검색|Google 搜索|Google 搜尋|Penelusuran Google',
        'Bing|Search|Yahoo Search|Yahoo Search Results|Ecosia|Ecosia - Web|Brave Search|Startpage|Kagi Search|Qwant',
        'Google Search results',
    ]
        .join('|')
        .split('|')
        .map((name) => name.toLocaleLowerCase()),
);
const DUCK = /^(.+) at DuckDuckGo$/i;
const EMAIL = /\S@\S/;
const MAX_NAME = 60;

const fits = (name: string) => name.length > 1 && name.length <= MAX_NAME && !EMAIL.test(name);

/**
 * The site, search or project a window title names. A guess from how titles are commonly written: whether something is
 * a site shows only later, from how many different pages ended in its name.
 */
export function readTitle(app: string, title: string): (ThingName & { page: string }) | null {
    const isBrowser = BROWSERS.test(app);
    if (!isBrowser && !EDITORS.test(app)) {
        return null;
    }
    const text = title.replace(MARKS, '').replace(APP_ENDING, '').replace(MARKS, '').replace(COUNTER, '').trim();
    const duck = isBrowser ? DUCK.exec(text)?.[1] : undefined;
    if (duck && fits(duck)) {
        return { kind: 'search', name: duck.toLocaleLowerCase(), page: duck };
    }
    const parts = text.split(SEPARATOR);
    const last = parts[parts.length - 1]!.replace(/ \((Workspace|Git|Index)\)$/, '').trim();
    if (parts.length < 2) {
        return null;
    }
    const page = parts[0]!.trim();
    if (!isBrowser) {
        return fits(last) && !/\.\w{1,5}$/.test(last) ? { kind: 'project', name: last, page } : null;
    }
    if (SEARCH_PAGES.has(last.toLocaleLowerCase())) {
        const words = text.slice(0, text.lastIndexOf(last)).replace(/\s+[-–—|·•]\s+$/, '');
        const name = words.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
        return fits(name) ? { kind: 'search', name, page: name } : null;
    }
    return fits(last) ? { kind: 'site', name: last, page } : null;
}
