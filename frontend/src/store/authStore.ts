// NEXUS RAJAN TRACKER PRO — Global auth state
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState {
  token: string | null;
  role: string | null;
  fullName: string | null;
  slug: string | null;
  tenantName: string | null;
  tenantLogo: string | null;
  language: string;
  setAuth: (data: Partial<AuthState>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null, role: null, fullName: null,
      slug: null, tenantName: null, tenantLogo: null, language: "en",
      setAuth: (data) => {
        set(data);
        if (data.token) localStorage.setItem("nt_token", data.token);
        if (data.slug) localStorage.setItem("nt_slug", data.slug);
      },
      logout: () => {
        ["nt_auth", "nt_token", "nt_slug"].forEach(k => localStorage.removeItem(k)); // keep the language choice
        set({ token: null, role: null, fullName: null, slug: null, tenantName: null, tenantLogo: null });
      },
    }),
    { name: "nt_auth" }
  )
);
