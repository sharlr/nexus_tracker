// English text is the key (t("Check In")); fr.json / it.json translate it. Missing keys fall back to English.
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import fr from "./fr.json";

i18n.use(initReactI18next).init({
  compatibilityJSON: "v3",
  resources: { en: { translation: {} }, fr: { translation: fr }, it: { translation: {} } },
  lng: "fr",
  fallbackLng: "en",
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
});

export default i18n;
