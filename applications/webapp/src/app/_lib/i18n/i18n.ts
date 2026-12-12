/* istanbul ignore file */

import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import HttpBackend from "i18next-http-backend";
import { initReactI18next } from "react-i18next";

i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    supportedLngs: ["en", "pt"],
    fallbackLng: "en",
    load: "languageOnly",
    lowerCaseLng: true,
    backend: {
      loadPath: "/locales/{{lng}}/{{ns}}.json",
    },
    detection: {
      order: ["navigator"],
    },
    interpolation: {
      escapeValue: false,
    },
  });

// Screen readers pick the voice from the page language, so keep it in sync with the translation in use
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

export default i18n;
