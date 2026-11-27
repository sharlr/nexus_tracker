// EN / FR / IT switch used on login pages, the admin sidebar and the customer portal
import { useTranslation } from "react-i18next";

export default function LanguageSwitch({ dark, className = "" }: { dark?: boolean; className?: string }) {
  const { t, i18n } = useTranslation();
  return (
    <div className={`flex gap-1 ${className}`} role="group" aria-label={t("Language")}>
      {["en", "fr", "it"].map(l => {
        const on = i18n.language === l;
        return (
          <button key={l} type="button" onClick={() => { localStorage.setItem("nt_lang_picked", "1"); i18n.changeLanguage(l); }} aria-pressed={on}
            className={`flex-1 rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${on
              ? (dark ? "bg-white text-brand" : "bg-brand text-white")
              : (dark ? "text-white/80 hover:text-white" : "text-muted hover:bg-canvas")}`}>
            {l}
          </button>
        );
      })}
    </div>
  );
}
