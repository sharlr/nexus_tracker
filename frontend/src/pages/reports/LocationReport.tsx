// NEXUS RAJAN TRACKER PRO — Current location snapshot
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { reportCurrentLocation } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { Badge, PageHeader } from "../../components/ui";
import { fmtDateTime, relTime } from "../../lib/format";
import { DataTable, ExportButtons, type ReportColumn } from "./ReportKit";

export default function LocationReport() {
  const { t } = useTranslation();
  const { matches } = useEmployeeFilter();
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { reportCurrentLocation().then(r => setRows(r.data)).catch(() => setRows([])); }, []);
  const shown = useMemo(() => rows.filter(r => matches(r.id)), [rows, matches]);

  const cols: ReportColumn<any>[] = [
    { label: "Employee", value: r => r.full_name, render: r => <b>{r.full_name}</b> },
    { label: "Shift", value: r => r.shift_active ? t("On shift") : t("Off"), render: r => r.shift_active ? <Badge tone="green">{t("On shift")}</Badge> : <Badge>{t("Off")}</Badge> },
    { label: "Last seen", value: r => fmtDateTime(r.recorded_at), render: r => <span title={fmtDateTime(r.recorded_at)}>{relTime(r.recorded_at)}</span> },
    { label: "Latitude", align: "right", value: r => r.latitude != null ? Number(r.latitude).toFixed(5) : "" },
    { label: "Longitude", align: "right", value: r => r.longitude != null ? Number(r.longitude).toFixed(5) : "" },
    { label: "Battery", align: "right", value: r => r.battery_level ?? "", render: r => r.battery_level != null ? <span className={r.battery_level <= 20 ? "font-semibold text-red-600" : ""}>{r.battery_level}%</span> : "—" },
    { label: "GPS", value: r => r.gps_enabled === false ? t("Off") : r.gps_enabled ? t("On") : "", render: r => r.gps_enabled === false ? <Badge tone="red">{t("Off")}</Badge> : r.gps_enabled ? <Badge tone="green">{t("On")}</Badge> : "—" },
    { label: "Network", value: r => r.network_type },
    { label: "Device", value: r => r.phone_model },
    { label: "Map", value: () => "", render: r => r.latitude != null ? <Link className="text-brand hover:underline" to={`/replay?emp=${r.id}`}>{t("Route")} →</Link> : "—" },
  ];

  return (
    <>
      <PageHeader title={t("Current Locations")}>
        <ExportButtons filename="current_locations.csv" rows={shown} columns={cols.filter(c => c.label !== "Map")} />
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={rows.length} />
      <DataTable rows={shown} rowKey={r => r.id} columns={cols} />
    </>
  );
}
