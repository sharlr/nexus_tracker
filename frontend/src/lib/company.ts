// Which company a login page belongs to: from the address (demo.tr.nexusrajan.com, demo.localhost),
// otherwise from a "Company code" the user types (remembered on this browser).
import { useEffect, useState } from "react";
import { getTenantInfo } from "../services/api";

/** Company slug carried by the host name, or null for the bare domain / an IP address. */
export function hostCompany(hostname = window.location.hostname): string | null {
  if (hostname === "localhost" || /^[\d.]+$/.test(hostname) || hostname.includes(":")) return null;
  const parts = hostname.split(".");
  if (parts.length === 2 && parts[1] === "localhost") return parts[0];
  return parts.length >= 4 ? parts[0] : null; // <company>.tr.nexusrajan.com
}

export function useCompanyCode() {
  const fromHost = hostCompany();
  const [code, setCode] = useState(fromHost || localStorage.getItem("nt_company_code") || "");
  const [info, setInfo] = useState<any>(null);
  const slug = code.trim().toLowerCase();

  const lookup = (value = slug) => {
    if (!value) { setInfo(null); return; }
    localStorage.setItem("nt_slug", value);
    getTenantInfo()
      .then(r => { setInfo(r.data); localStorage.setItem("nt_company_code", value); })
      .catch(() => setInfo(null));
  };
  useEffect(() => { if (slug) lookup(slug); }, []);

  /** Call right before signing in so the API request carries this company. */
  const select = () => { localStorage.setItem("nt_slug", slug); localStorage.setItem("nt_company_code", slug); };

  return { fromHost: !!fromHost, code, setCode, slug, info, lookup, select };
}
