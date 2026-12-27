// `src/i18n.ts` is the canonical i18next bootstrap. This barrel keeps
// existing `@/i18n` imports working while exposing the compatibility surface.
export { default, getCurrentLocale, getLocaleRevision, i18n, t, translateInstant, useTranslation, useUiLocale } from "../i18n";
