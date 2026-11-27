// Employee directory (cached for every page) + the unified employee filter shared across pages
import { useEffect } from "react";
import { create } from "zustand";
import { listEmployees } from "../services/api";

export type Employee = {
  id: number; email: string; full_name: string; role: string; phone?: string;
  department?: string; branch?: string; territory?: string; designation?: string;
  is_active: boolean; supervisor_id?: number | null; supervisor_name?: string;
  manager_name?: string; created_at?: string; language?: string;
  feat_gps?: boolean; feat_visits?: boolean; feat_tasks?: boolean; feat_geofence?: boolean; gender?: string | null;
};

export type EmpFilter = { employeeId: string; branch: string; department: string; territory: string };
const EMPTY: EmpFilter = { employeeId: "", branch: "", department: "", territory: "" };

type State = {
  employees: Employee[];
  loaded: boolean;
  filter: EmpFilter;
  load: (force?: boolean) => Promise<void>;
  setFilter: (f: Partial<EmpFilter>) => void;
  clearFilter: () => void;
};

let inflight: Promise<void> | null = null;

export const useDirectory = create<State>((set, get) => ({
  employees: [], loaded: false, filter: EMPTY,
  load: async (force) => {
    if (get().loaded && !force) return;
    if (!inflight || force) {
      inflight = listEmployees()
        .then(r => set({ employees: r.data, loaded: true }))
        .catch(() => set({ loaded: true }))
        .finally(() => { inflight = null; });
    }
    return inflight ?? undefined;
  },
  setFilter: (f) => set({ filter: { ...get().filter, ...f } }),
  clearFilter: () => set({ filter: EMPTY }),
}));

/** Loads the directory once and returns the filter helpers. */
export function useEmployeeFilter() {
  const { employees, filter, load, setFilter, clearFilter, loaded } = useDirectory();
  useEffect(() => { load(); }, []);
  const byId = new Map(employees.map(e => [e.id, e]));
  const active = Object.values(filter).some(Boolean);
  const matchEmployee = (e?: Partial<Employee> & { id?: number }) => {
    if (!active) return true;
    if (!e) return false;
    if (filter.employeeId && String(e.id) !== filter.employeeId) return false;
    if (filter.branch && e.branch !== filter.branch) return false;
    if (filter.department && e.department !== filter.department) return false;
    if (filter.territory && e.territory !== filter.territory) return false;
    return true;
  };
  /** Match any row that carries an employee id (employee_id or id). */
  const matches = (employeeId?: number | null) => matchEmployee(employeeId != null ? byId.get(employeeId) ?? { id: employeeId } : undefined);
  return { employees, byId, filter, setFilter, clearFilter, active, matches, matchEmployee, loaded, reload: () => load(true) };
}
