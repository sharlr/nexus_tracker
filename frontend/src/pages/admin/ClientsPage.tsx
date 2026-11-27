// NEXUS RAJAN TRACKER PRO — Client management (geofences, CRM import, customer portal accounts)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MapContainer, ZoomControl, TileLayer, Marker, Circle, useMapEvents } from "react-leaflet";
import L from "leaflet";
import toast from "react-hot-toast";
import { createClient, createPortalUser, importClients, listClients, listPortalUsers, setPortalUserActive, updateClient } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import { Badge, Empty, Field, Modal, PageHeader, Toggle } from "../../components/ui";
import { custCode, dayTime, errMsg } from "../../lib/format";
import { parseCSV } from "../../lib/export";

const pin = L.divIcon({ className: "", iconSize: [18, 18], iconAnchor: [9, 9],
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#F5A623;border:3px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)"></div>` });

function ClickToPlace({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: e => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) });
  return null;
}

function ClientForm({ client, onClose, onSaved }: { client?: any; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const [f, setF] = useState<any>({
    name: client?.name || "", address: client?.address || "", contact_person: client?.contact_person || "",
    phone: client?.phone || "", email: client?.email || "", notes: client?.notes || "",
    latitude: client?.latitude ?? "", longitude: client?.longitude ?? "", geofence_radius: client?.geofence_radius ?? 200,
  });
  const [users, setUsers] = useState<any[]>([]);
  const [nu, setNu] = useState({ full_name: "", email: "", password: "" });
  const [saving, setSaving] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const loadUsers = () => client && listPortalUsers(client.id).then(r => setUsers(r.data)).catch(() => {});
  useEffect(() => { loadUsers(); }, []);

  const hasPos = f.latitude !== "" && f.longitude !== "";
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const body: any = { ...f, latitude: hasPos ? Number(f.latitude) : null, longitude: hasPos ? Number(f.longitude) : null,
                        geofence_radius: Number(f.geofence_radius) || 200 };
    try {
      if (client) await updateClient(client.id, body); else await createClient(body);
      toast.success(client ? t("Client updated") : t("Client added"));
      onSaved(); onClose();
    } catch (err) { toast.error(errMsg(err, "Could not save client")); } finally { setSaving(false); }
  };

  const addUser = async () => {
    try {
      await createPortalUser(client.id, nu);
      toast.success(t("Portal access created for {{email}}", { email: nu.email }));
      setNu({ full_name: "", email: "", password: "" }); loadUsers(); onSaved();
    } catch (err) { toast.error(errMsg(err, "Could not create portal user")); }
  };

  return (
    <Modal wide title={client ? t("Edit {{name}}", { name: client.name }) : t("Add Client")} onClose={onClose}
      footer={<><button className="btn-outline" onClick={onClose}>{t("Cancel")}</button><button className="btn-primary" form="client-form" disabled={saving}>{saving ? t("Saving…") : t("Save")}</button></>}>
      <form id="client-form" onSubmit={save} className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label={t("Client name") + " *"}><input className="input" required value={f.name} onChange={set("name")} /></Field></div>
        <div className="col-span-2"><Field label={t("Address")}><input className="input" value={f.address} onChange={set("address")} /></Field></div>
        <Field label={t("Contact person")}><input className="input" value={f.contact_person} onChange={set("contact_person")} /></Field>
        <Field label={t("Phone")}><input className="input" value={f.phone} onChange={set("phone")} /></Field>
        <Field label={t("Email")}><input className="input" type="email" value={f.email} onChange={set("email")} /></Field>
        <Field label={t("Geofence radius (m)")}><input className="input" type="number" min={10} max={5000} value={f.geofence_radius} onChange={set("geofence_radius")} /></Field>
        <Field label={t("Latitude")}><input className="input" type="number" step="any" min={-90} max={90} value={f.latitude} onChange={set("latitude")} /></Field>
        <Field label={t("Longitude")}><input className="input" type="number" step="any" min={-180} max={180} value={f.longitude} onChange={set("longitude")} /></Field>
        <div className="col-span-2">
          <div className="mb-1 text-xs text-muted">{t("Click the map to set the client's location (geofence entry is detected automatically).")}</div>
          <div className="h-56 overflow-hidden rounded-md border border-line">
            <MapContainer zoomControl={false} center={hasPos ? [Number(f.latitude), Number(f.longitude)] : [11.5886, 43.1456]} zoom={hasPos ? 16 : 13} className="h-full w-full">
            <ZoomControl position="topleft" zoomInTitle={t("Zoom in")} zoomOutTitle={t("Zoom out")} />
              <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <ClickToPlace onPick={(latitude, longitude) => setF((p: any) => ({ ...p, latitude, longitude }))} />
              {hasPos && <>
                <Marker position={[Number(f.latitude), Number(f.longitude)]} icon={pin} />
                <Circle center={[Number(f.latitude), Number(f.longitude)]} radius={Number(f.geofence_radius) || 200} pathOptions={{ color: "#2490EF", weight: 1 }} />
              </>}
            </MapContainer>
          </div>
        </div>
        <div className="col-span-2"><Field label={t("Notes")}><textarea className="input" rows={2} value={f.notes} onChange={set("notes")} /></Field></div>
      </form>

      {client && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-2 text-xs font-semibold uppercase text-muted">{t("Customer portal access")}</div>
          {users.map(u => (
            <div key={u.id} className="flex items-center justify-between border-b border-[#EBEEF0] py-1.5 text-sm">
              <div><b>{u.full_name}</b> <span className="text-muted">{u.email}</span></div>
              <Toggle label={t("Portal access for {{email}}", { email: u.email })} checked={u.is_active}
                onChange={v => setPortalUserActive(u.id, v).then(loadUsers).catch(e => toast.error(errMsg(e)))} />
            </div>
          ))}
          {!users.length && <div className="text-sm text-muted">{t("No portal users yet.")}</div>}
          <div className="mt-2 grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
            <input className="input" placeholder={t("Full name")} value={nu.full_name} onChange={e => setNu({ ...nu, full_name: e.target.value })} />
            <input className="input" placeholder={t("Email")} type="email" value={nu.email} onChange={e => setNu({ ...nu, email: e.target.value })} />
            <input className="input" placeholder={t("Password (6+)")} type="password" autoComplete="new-password" value={nu.password} onChange={e => setNu({ ...nu, password: e.target.value })} />
            <button type="button" className="btn-outline" disabled={!nu.full_name || !nu.email || nu.password.length < 6} onClick={addUser}>{t("Add")}</button>
          </div>
          <div className="mt-1 text-[11px] text-muted">{t("Customers sign in at /portal/login on this company's address.")}</div>
        </div>
      )}
    </Modal>
  );
}

export default function ClientsPage() {
  const { t } = useTranslation();
  const role = useAuthStore(s => s.role);
  const canEdit = role === "admin" || role === "manager";
  const [clients, setClients] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => listClients({ include_inactive: showInactive }).then(r => setClients(r.data)).catch(() => {});
  useEffect(() => { load(); }, [showInactive]);
  const shown = useMemo(() => clients.filter(c => !q || `${c.name} ${c.address} ${c.contact_person} ${custCode(c.id)}`.toLowerCase().includes(q.toLowerCase())), [clients, q]);

  const onImport = async (file?: File) => {
    if (!file) return;
    const rows = parseCSV(await file.text()).map(r => ({
      name: r.name || r.client || r.customer_name || r.customer, address: r.address || undefined,
      contact_person: r.contact_person || r.contact || undefined, phone: r.phone || undefined, email: r.email || undefined,
      latitude: r.latitude || r.lat ? Number(r.latitude || r.lat) : undefined, longitude: r.longitude || r.lng || r.lon ? Number(r.longitude || r.lng || r.lon) : undefined,
      geofence_radius: r.geofence_radius ? Number(r.geofence_radius) : undefined, notes: r.notes || undefined,
    })).filter(r => r.name);
    if (fileRef.current) fileRef.current.value = "";
    if (!rows.length) return toast.error(t("No rows found. The CSV needs a header row with at least a 'name' column."));
    try {
      const r = await importClients(rows);
      toast.success(t("Imported {{created}} clients, skipped {{skipped}} duplicates", { created: r.data.created, skipped: r.data.skipped }));
      load();
    } catch (e) { toast.error(errMsg(e, "Import failed")); }
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Clients")}>
        <input className="input !w-52" placeholder={t("Search…")} aria-label={t("Search clients")} value={q} onChange={e => setQ(e.target.value)} />
        {canEdit && <>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => onImport(e.target.files?.[0])} />
          <button className="btn-outline" onClick={() => fileRef.current?.click()} title={t("CSV with columns: name, address, contact_person, phone, email, latitude, longitude, geofence_radius")}>{t("Import from CRM")}</button>
          <button className="btn-primary" onClick={() => setEdit({})}>+ {t("Add Client")}</button>
        </>}
      </PageHeader>
      <div className="flex-1 overflow-auto bg-white">
        <table className="w-full">
          <thead><tr>{["Client", "Customer ID", "Address", "Contact", "Geofence", "Last visit", "Open tasks", "Portal", "Status", ""].map(h => <th key={h} className="th">{h && t(h)}</th>)}</tr></thead>
          <tbody>
            {shown.map(c => (
              <tr key={c.id} className="hover:bg-canvas">
                <td className="td font-semibold">{c.name}</td>
                <td className="td text-brand">{custCode(c.id)}</td>
                <td className="td text-muted">{c.address || "—"}</td>
                <td className="td">{c.contact_person || "—"}</td>
                <td className="td">{c.latitude != null ? <Badge tone="green">{c.geofence_radius}m ✓</Badge> : <Badge tone="amber">{t("No GPS set")}</Badge>}</td>
                <td className="td whitespace-nowrap text-muted">{c.last_visit ? dayTime(c.last_visit) : t("Never")}</td>
                <td className="td text-center">{c.open_tasks || "—"}</td>
                <td className="td text-center">{c.portal_users ? <Badge tone="blue">{c.portal_users}</Badge> : "—"}</td>
                <td className="td">{c.is_active ? <Badge tone="green">{t("Active")}</Badge> : <Badge>{t("Inactive")}</Badge>}</td>
                <td className="td text-right">
                  {canEdit && <span className="flex justify-end gap-3">
                    <button className="text-brand hover:underline" onClick={() => setEdit(c)}>{t("Edit")}</button>
                    <button className="text-muted hover:underline" onClick={() => updateClient(c.id, { is_active: !c.is_active }).then(load).catch(e => toast.error(errMsg(e)))}>
                      {c.is_active ? t("Deactivate") : t("Activate")}</button>
                  </span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <Empty>{q ? t("No clients match your search.") : t("No clients yet.")}</Empty>}
        <label className="no-print flex items-center gap-1.5 px-6 py-3 text-xs text-muted">
          <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} /> {t("Show inactive clients")}
        </label>
      </div>
      {edit && <ClientForm client={edit.id ? edit : undefined} onClose={() => setEdit(null)} onSaved={load} />}
    </div>
  );
}
