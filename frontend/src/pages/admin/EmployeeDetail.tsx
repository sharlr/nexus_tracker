// NEXUS RAJAN TRACKER PRO — EmployeeDetail
// Employee profile + duty schedule button + live status
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import api from "../../services/api";

export default function EmployeeDetail() {
  const { t } = useTranslation();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Employee profile + duty schedule button + live status
    setLoading(false);
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">{t("employeedetail")}</h1>
      <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
        <div className="text-gray-400 text-sm">
          <strong>EmployeeDetail</strong> — Employee profile + duty schedule button + live status
        </div>
        <div className="text-xs text-gray-300 mt-2">
          Full implementation connects to /api/v1/* endpoints
        </div>
      </div>
      <p className="text-center text-gray-400 text-xs mt-6">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
    </div>
  );
}
