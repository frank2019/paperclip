import { useSyncExternalStore } from "react";
import i18n, { type BackendModule, type LanguageDetectorModule, type TOptions } from "i18next";
import { initReactI18next } from "react-i18next";
import { useTranslation as useReactI18nextTranslation } from "react-i18next";
import {
  DEFAULT_UI_LOCALE,
  normalizeUiLocale,
  type UiLocale,
  SUPPORTED_UI_LOCALES,
} from "@paperclipai/shared";
import { convertDetectedUiLocale } from "./lib/locale-detection";
import { i18nextResources } from "./i18n/locales";

export const LOCALE_STORAGE_KEY = "paperclip.locale";

function resolveDetectionOrder() {
  if (typeof document === "undefined") {
    return ["querystring", "localStorage", "htmlTag"] as const;
  }

  return document.documentElement.dataset.uiLocaleSource === "request"
    ? ["querystring", "localStorage", "htmlTag", "navigator"] as const
    : ["querystring", "localStorage", "htmlTag"] as const;
}

function readSupportedLocale(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  return convertDetectedUiLocale(value);
}

function readQueryLocale(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return readSupportedLocale(new URLSearchParams(window.location.search).get("lng"));
}

function readStoredLocale(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return readSupportedLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return undefined;
  }
}

function readHtmlLocale(): string | undefined {
  if (typeof document === "undefined") return undefined;
  return readSupportedLocale(document.documentElement.lang);
}

function readNavigatorLocale(): string | undefined {
  if (typeof navigator === "undefined") return undefined;
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const language of languages) {
    const detected = readSupportedLocale(language);
    if (detected) return detected;
  }
  return undefined;
}

const localeBackend: BackendModule = {
  type: "backend",
  init() {},
  read(language, namespace, callback) {
    if (namespace !== "common") {
      callback(null, {});
      return;
    }
    void fetch(`/locales/${encodeURIComponent(language)}/common.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Failed to load locale ${language}: ${response.status}`);
        return response.json() as Promise<Record<string, string>>;
      })
      .then((data) => callback(null, data))
      .catch((error: unknown) => callback(error instanceof Error ? error : new Error(String(error)), null));
  },
};

const localeDetector: LanguageDetectorModule = {
  type: "languageDetector",
  detect() {
    const readers: Record<string, () => string | undefined> = {
      querystring: readQueryLocale,
      localStorage: readStoredLocale,
      htmlTag: readHtmlLocale,
      navigator: readNavigatorLocale,
    };
    for (const source of resolveDetectionOrder()) {
      const detected = readers[source]?.();
      if (detected) return detected;
    }
    return undefined;
  },
  cacheUserLanguage(language) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, normalizeUiLocale(language));
    } catch {
      // Storage can be unavailable in private or restricted browsing contexts.
    }
  },
};

function applyDocumentLanguage(language: string) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = normalizeUiLocale(language);
}

if (!i18n.isInitialized) {
  void i18n
    .use(localeBackend)
    .use(localeDetector)
    .use(initReactI18next)
    .init({
      fallbackLng: "en",
      supportedLngs: [...SUPPORTED_UI_LOCALES],
      load: "currentOnly",
      defaultNS: "common",
      ns: ["common"],
      keySeparator: false,
      nsSeparator: false,
      returnNull: false,
      interpolation: {
        escapeValue: false,
      },
    });
}

// Upstream owns a small set of startup-copy resources under `src/i18n/`.
// Keep them in their own namespace so they augment, rather than reinitialize
// or replace, the server-loaded `common` catalog.
for (const [locale, resources] of Object.entries(i18nextResources)) {
  const translation = resources?.translation;
  if (translation && typeof translation === "object") {
    i18n.addResourceBundle(locale, "translation", translation, true, true);
  }
}

applyDocumentLanguage(i18n.resolvedLanguage ?? i18n.language ?? DEFAULT_UI_LOCALE);

let localeRevision = 0;
const localeListeners = new Set<() => void>();

function notifyLocaleChange() {
  localeRevision += 1;
  for (const listener of localeListeners) listener();
}

i18n.on("languageChanged", (language: string) => {
  applyDocumentLanguage(language);
  notifyLocaleChange();
});
i18n.on("loaded", notifyLocaleChange);
i18n.on("initialized", notifyLocaleChange);

export function getCurrentLocale(): UiLocale {
  return normalizeUiLocale(i18n.resolvedLanguage ?? i18n.language);
}

export function getLocaleRevision(): string {
  return `${getCurrentLocale()}#${localeRevision}`;
}

function getLocaleSnapshot(): string {
  return getLocaleRevision();
}

function subscribeToLocaleChange(onStoreChange: () => void) {
  localeListeners.add(onStoreChange);
  return () => {
    localeListeners.delete(onStoreChange);
  };
}

export function useUiLocale(): UiLocale {
  const snapshot = useSyncExternalStore(subscribeToLocaleChange, getLocaleSnapshot, getLocaleSnapshot);
  return normalizeUiLocale(snapshot.slice(0, snapshot.lastIndexOf("#")));
}

export function translateInstant(
  key: string,
  options?: Record<string, string | number | boolean | null | undefined>,
): string {
  return i18n.t(key, options);
}

/** Compatibility surface for upstream imports from `@/i18n`. */
export function t(key: string, options: TOptions = {}): string {
  return i18n.t(key, { ns: "translation", keySeparator: ".", ...options });
}

export const useTranslation = useReactI18nextTranslation;
export { i18n };

export default i18n;
