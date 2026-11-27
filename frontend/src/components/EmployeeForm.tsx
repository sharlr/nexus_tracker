// Add / edit employee modal (used by Employees and User Access)
import { useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { createEmployee, updateEmployee } from "../services/api";
import { useDirectory, type Employee } from "../store/directoryStore";
import { Field, Modal } from "./ui";
import { errMsg, roleLabel } from "../lib/format";

const ROLES = ["field_employee", "supervisor", "manager", "hr", "admin"];

export default function EmployeeForm({ employee, onClose, onSaved }: { employee?: Employee; onClose: () => void; onSaved?: (id: number) => void }) {
  const { t } = useTranslation();
  const { employees, load } = useDirectory();
  const editing = !!employee;
  const [f, setF] = useState<any>({
    full_name: employee?.full_name || "", email: employee?.email || "", role: employee?.role || "field_employee",
    phone: employee?.phone || "", department: employee?.department || "", branch: employee?.branch || "",
    territory: employee?.territory || "", designation: employee?.designation || "",
    supervisor_id: employee?.supervisor_id ?? "", language: employee?.language || "en", password: "", gender: employee?.gender || "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const supervisors = employees.filter(e => ["supervisor", "manager", "admin"].includes(e.role) && e.id !== employee?.id && e.is_active);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing && f.password.length < 6) return toast.error(t("Password must be at least 6 characters"));
    if (editing && f.password && f.password.length < 6) return toast.error(t("Password must be at least 6 characters"));
    setSaving(true);
    const body: any = { ...f, supervisor_id: f.supervisor_id === "" ? null : Number(f.supervisor_id) };
    for (const k of ["phone", "department", "branch", "territory", "designation", "gender"]) if (body[k] === "") body[k] = null;
    try {
      let id = employee?.id;
      if (editing) {
        delete body.email;
        if (!body.password) delete body.password;
        await updateEmployee(employee!.id, body);
      } else {
        id = (await createEmployee(body)).data.id;
        // create endpoint has no designation field; set it right after
        if (body.designation) await updateEmployee(id!, { designation: body.designation });
      }
      await load(true);
      toast.success(editing ? t("Employee updated") : t("Employee added"));
      onSaved?.(id!);
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Could not save employee"));
    } finally { setSaving(false); }
  };

  return (
    <Modal title={editing ? t("Edit {{name}}", { name: employee!.full_name }) : t("Add Employee")} onClose={onClose} wide
      footer={<>
        <button className="btn-outline" onClick={onClose} type="button">{t("Cancel")}</button>
        <button className="btn-primary" form="emp-form" disabled={saving}>{saving ? t("Saving…") : t("Save")}</button>
      </>}>
      <form id="emp-form" onSubmit={save} className="grid grid-cols-2 gap-3">
        <Field label={t("Full name") + " *"}><input className="input" required value={f.full_name} onChange={set("full_name")} /></Field>
        <Field label={t("Email") + " *"}><input className="input" type="email" required disabled={editing} value={f.email} onChange={set("email")} /></Field>
        <Field label={t("Role")}><select className="input" value={f.role} onChange={set("role")}>{ROLES.map(v => <option key={v} value={v}>{roleLabel(v)}</option>)}</select></Field>
        <Field label={t("Reports to")}><select className="input" value={f.supervisor_id} onChange={set("supervisor_id")}>
          <option value="">{t("— None —")}</option>{supervisors.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></Field>
        <Field label={t("Department")}><input className="input" value={f.department} onChange={set("department")} list="dl-dept" /></Field>
        <Field label={t("Branch")}><input className="input" value={f.branch} onChange={set("branch")} list="dl-branch" /></Field>
        <Field label={t("Territory")}><input className="input" value={f.territory} onChange={set("territory")} list="dl-terr" /></Field>
        <Field label={t("Designation")}><input className="input" value={f.designation} onChange={set("designation")} /></Field>
        <Field label={t("Phone")}><input className="input" value={f.phone} onChange={set("phone")} /></Field>
        <Field label={t("Gender")} hint={t("Used for the walker icon in Route Replay")}><select className="input" value={f.gender} onChange={set("gender")}>
          <option value="">{t("Not specified")}</option><option value="female">{t("Female")}</option><option value="male">{t("Male")}</option></select></Field>
        <Field label={t("Language")}><select className="input" value={f.language} onChange={set("language")}>
          <option value="en">English</option><option value="fr">Français</option><option value="it">Italiano</option></select></Field>
        <Field label={editing ? t("New password (leave blank to keep)") : t("Password") + " *"}>
          <input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set("password")} minLength={editing && !f.password ? 0 : 6} required={!editing} />
        </Field>
        {(["department", "branch", "territory"] as const).map(k => (
          <datalist key={k} id={`dl-${k === "department" ? "dept" : k === "branch" ? "branch" : "terr"}`}>
            {[...new Set(employees.map(e => e[k]).filter(Boolean))].map(v => <option key={v} value={v!} />)}
          </datalist>
        ))}
      </form>
    </Modal>
  );
}
