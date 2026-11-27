// Billing amounts are recorded in USD; format them for the UI language ("$1,234.00" / "1 234,00 $US")
import i18n from "../../i18n";

export const money = (v: number | string) =>
  Number(v || 0).toLocaleString(i18n.language === "fr" ? "fr-FR" : i18n.language === "it" ? "it-IT" : "en-US",
    { style: "currency", currency: "USD" });
