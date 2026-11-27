import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import fr from "./fr.json";
import it from "./it.json";

// Keys are the English text itself (t("Live Map")), so English needs no dictionary and a missing
// translation falls back to readable English. Separators are off because sentences contain "." and ":".
i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fr: { translation: fr }, it: { translation: it } },
  lng: localStorage.getItem("nt_lang") || "en",
  fallbackLng: "en",
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
});

const syncHtmlLang = (lng: string) => { document.documentElement.lang = lng; };
syncHtmlLang(i18n.language);
i18n.on("languageChanged", lng => { syncHtmlLang(lng); localStorage.setItem("nt_lang", lng); });

export default i18n;
