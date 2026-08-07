import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import fr from "./fr.json";
import it from "./it.json";
i18n.use(initReactI18next).init({
  compatibilityJSON: "v3",
  resources: { en:{translation:en}, fr:{translation:fr}, it:{translation:it} },
  lng: "en", fallbackLng: "en", interpolation: { escapeValue: false }
});
export default i18n;
