import React, { useEffect, useMemo, useState } from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend);

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";
const ownerColors = ["#2563eb", "#0d9488", "#f59e0b", "#8b5cf6", "#e87979", "#0891b2", "#84cc16", "#ec4899"];
const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const dateKey = (date) => date ? String(date).slice(0, 10) : "";
const resourceId = (resource) => String(resource?._id || resource || "");

export default function WorkforceManagement({ setCurrentPage, token, role }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const loadWorkRecords = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`${API_URL}/work-records`, {
          headers: { Authorization: token }
        });
        if (!response.ok) throw new Error("Unable to load workforce records.");
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Unexpected response from the server.");
        if (active) setRecords(data);
      } catch (err) {
        console.error("Error loading workforce records:", err);
        if (active) setError(err.message || "Unable to load dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadWorkRecords();
    return () => { active = false; };
  }, [token, refreshKey]);

  const stats = useMemo(() => {
    const ownerCounts = {};
    const statusCounts = { Completed: 0, Ongoing: 0, Blocked: 0 };
    const resourceIds = new Set();
    let activityCount = 0;
    records.forEach((record) => {
      const owner = typeof record.owner === "string" ? record.owner.trim() : record.owner?.name || "Unassigned";
      ownerCounts[owner || "Unassigned"] = (ownerCounts[owner || "Unassigned"] || 0) + 1;
      (record.activities || []).forEach((activity) => {
        activityCount += 1;
        (activity.resources || []).forEach((resource) => {
          const id = resourceId(resource);
          if (id) resourceIds.add(id);
        });
        if (Object.prototype.hasOwnProperty.call(statusCounts, activity.status)) {
          statusCounts[activity.status] += 1;
        }
      });
    });
    return {
      totalRecords: records.length,
      todayRecords: records.filter((record) => dateKey(record.date) === localToday()).length,
      activityCount,
      resourceCount: resourceIds.size,
      ownerCounts,
      statusCounts
    };
  }, [records]);

  const ownerEntries = Object.entries(stats.ownerCounts).sort((a, b) => b[1] - a[1]);
  const ownerData = {
    labels: ownerEntries.map(([name]) => name),
    datasets: [{
      data: ownerEntries.map(([, count]) => count),
      backgroundColor: ownerEntries.map((_, i) => ownerColors[i % ownerColors.length]),
      borderWidth: 3,
      borderColor: "#ffffff",
      hoverOffset: 5
    }]
  };
  const statusData = {
    labels: ["Completed", "Ongoing", "Blocked"],
    datasets: [{
      data: [stats.statusCounts.Completed, stats.statusCounts.Ongoing, stats.statusCounts.Blocked],
      backgroundColor: ["#0d9488", "#3b82f6", "#ef4444"],
      borderWidth: 3,
      borderColor: "#ffffff",
      hoverOffset: 5
    }]
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "67%",
    plugins: {
      legend: {
        position: "bottom",
        labels: { color: "#475569", usePointStyle: true, pointStyle: "circle", padding: 15, boxWidth: 9, font: { size: 12 } }
      },
      tooltip: { backgroundColor: "#0f172a", padding: 12, cornerRadius: 8 }
    }
  };

  const kpis = [
    { label: "Total Logs", value: stats.totalRecords, accent: "#2563eb", tint: "#eff6ff", icon: "▤", detail: "All recorded work logs" },
    { label: "Today's Logs", value: stats.todayRecords, accent: "#0d9488", tint: "#ecfdf5", icon: "◷", detail: "Records dated today" },
    { label: "Activities", value: stats.activityCount, accent: "#7c3aed", tint: "#f5f3ff", icon: "☷", detail: "Logged activities" },
    { label: "Resources Used", value: stats.resourceCount, accent: "#d97706", tint: "#fffbeb", icon: "♙", detail: "Unique assigned resources" }
  ];
  const actions = [
    { title: "Workforce Log", description: "Create a new work record and assign activities, resources, and photos.", page: "workforce", label: "Create record", icon: "+", color: "#2563eb", tint: "#eff6ff" },
    { title: "Workforce History", description: "Review previous work records and open their full details.", page: "workHistory", label: "View history", icon: "▤", color: "#0d9488", tint: "#ecfdf5" },
    { title: "Workforce Reports", description: "Explore activity reports, resource tracking, and exports.", page: "workforceReports", label: "Open reports", icon: "▥", color: "#7c3aed", tint: "#f5f3ff" }
  ];
  const card = { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, boxShadow: "0 4px 18px rgba(15,23,42,.035)" };

  return (
    <div className="wm-dashboard">
      <style>{`
        .wm-dashboard { --wm-text:#0f172a; --wm-muted:#64748b; padding:clamp(16px,2.5vw,32px); background:#f6f8fc; color:var(--wm-text); min-height:100%; box-sizing:border-box; font-family:inherit; }
        .wm-dashboard * { box-sizing:border-box; }
        .wm-dashboard .wm-header { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; margin-bottom:28px; }
        .wm-dashboard .wm-eyebrow { color:#2563eb; font-size:12px; font-weight:800; letter-spacing:1.4px; text-transform:uppercase; margin:0 0 7px; }
        .wm-dashboard h1 { font-size:clamp(24px,3vw,32px); letter-spacing:-.8px; line-height:1.2; margin:0 0 9px; font-weight:800; }
        .wm-dashboard .wm-subtitle { color:var(--wm-muted); margin:0; font-size:14px; line-height:1.6; }
        .wm-dashboard .wm-refresh { border:1px solid #cbd5e1; border-radius:10px; background:white; color:#334155; padding:11px 16px; font:inherit; font-size:13px; font-weight:700; cursor:pointer; }
        .wm-dashboard .wm-refresh:hover { border-color:#2563eb; color:#1d4ed8; }
        .wm-dashboard .wm-refresh:focus-visible,.wm-dashboard .wm-action:focus-visible { outline:3px solid #93c5fd; outline-offset:3px; }
        .wm-dashboard .wm-kpis { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; }
        .wm-dashboard .wm-kpi { padding:21px; min-width:0; }
        .wm-dashboard .wm-kpi-top { display:flex; justify-content:space-between; gap:8px; align-items:center; }
        .wm-dashboard .wm-kpi-label { font-size:13px; color:#64748b; font-weight:650; }
        .wm-dashboard .wm-kpi-icon { width:39px; height:39px; border-radius:11px; display:grid; place-items:center; font-size:23px; font-weight:700; flex-shrink:0; }
        .wm-dashboard .wm-kpi-value { font-size:clamp(29px,3.5vw,39px); letter-spacing:-1.2px; font-weight:800; margin:13px 0 6px; line-height:1.1; }
        .wm-dashboard .wm-kpi-detail { font-size:12px; color:#94a3b8; margin:0; }
        .wm-dashboard .wm-section { margin-top:32px; }
        .wm-dashboard .wm-section-title { margin:0 0 17px; font-size:19px; font-weight:800; letter-spacing:-.35px; }
        .wm-dashboard .wm-charts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
        .wm-dashboard .wm-chart-card { padding:22px; min-width:0; }
        .wm-dashboard .wm-chart-title { font-size:16px; font-weight:750; margin:0 0 5px; }
        .wm-dashboard .wm-chart-desc { font-size:12px; color:#94a3b8; margin:0 0 14px; }
        .wm-dashboard .wm-chart-wrap { height:300px; width:100%; position:relative; }
        .wm-dashboard .wm-empty { height:100%; display:grid; place-items:center; text-align:center; color:#94a3b8; font-size:13px; }
        .wm-dashboard .wm-actions { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
        .wm-dashboard .wm-action { font:inherit; width:100%; min-width:0; text-align:left; padding:22px; display:flex; flex-direction:column; align-items:flex-start; gap:0; cursor:pointer; transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease; }
        .wm-dashboard .wm-action:hover { transform:translateY(-2px); box-shadow:0 10px 24px rgba(15,23,42,.08); border-color:#bfdbfe; }
        .wm-dashboard .wm-action-icon { display:grid; place-items:center; width:45px; height:45px; border-radius:12px; font-size:23px; font-weight:700; margin-bottom:19px; }
        .wm-dashboard .wm-action-title { font-size:17px; font-weight:800; margin:0 0 9px; color:#0f172a; }
        .wm-dashboard .wm-action-desc { font-size:13px; line-height:1.6; color:#64748b; margin:0 0 22px; flex:1; }
        .wm-dashboard .wm-action-link { font-size:13px; font-weight:800; }
        .wm-dashboard .wm-message { padding:24px; border-radius:14px; background:#fff; border:1px solid #e2e8f0; color:#64748b; }
        @media(max-width:1050px) { .wm-dashboard .wm-kpis { grid-template-columns:repeat(2,minmax(0,1fr)); } }
        @media(max-width:720px) { .wm-dashboard .wm-charts,.wm-dashboard .wm-actions { grid-template-columns:1fr; } .wm-dashboard .wm-chart-wrap { height:285px; } }
        @media(max-width:420px) { .wm-dashboard .wm-kpis { gap:10px; } .wm-dashboard .wm-kpi { padding:14px; } .wm-dashboard .wm-kpi-icon { width:32px;height:32px;font-size:19px; } .wm-dashboard .wm-kpi-detail { font-size:11px; } .wm-dashboard .wm-chart-card { padding:15px; } }
        @media(prefers-reduced-motion:reduce) { .wm-dashboard .wm-action { transition:none; } }
      `}</style>

      <header className="wm-header">
        <div>
          <p className="wm-eyebrow">Operations overview</p>
          <h1>Workforce Management</h1>
          <p className="wm-subtitle">Track daily workforce activity, monitor progress, and access your reports.</p>
        </div>
        <button type="button" className="wm-refresh" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh data"}
        </button>
      </header>

      {loading ? <div className="wm-message" role="status">Loading workforce dashboard...</div> : error ? (
        <div className="wm-message" role="alert" style={{ color: "#b91c1c", borderColor: "#fecaca" }}>{error}</div>
      ) : <>
        <section aria-label="Workforce summary" className="wm-kpis">
          {kpis.map((kpi) => <div key={kpi.label} className="wm-kpi" style={card}>
            <div className="wm-kpi-top">
              <span className="wm-kpi-label">{kpi.label}</span>
              <span aria-hidden="true" className="wm-kpi-icon" style={{ color: kpi.accent, background: kpi.tint }}>{kpi.icon}</span>
            </div>
            <div className="wm-kpi-value">{kpi.value.toLocaleString()}</div>
            <p className="wm-kpi-detail">{kpi.detail}</p>
          </div>)}
        </section>

        <section className="wm-section" aria-label="Workforce charts">
          <h2 className="wm-section-title">Workforce Insights</h2>
          <div className="wm-charts">
            <div className="wm-chart-card" style={card}>
              <h3 className="wm-chart-title">Owner Distribution</h3>
              <p className="wm-chart-desc">Work records grouped by owner</p>
              <div className="wm-chart-wrap">
                {ownerEntries.length ? <Doughnut data={ownerData} options={chartOptions} /> : <div className="wm-empty">No owner records available yet.</div>}
              </div>
            </div>
            <div className="wm-chart-card" style={card}>
              <h3 className="wm-chart-title">Activity Status</h3>
              <p className="wm-chart-desc">Progress across all logged activities</p>
              <div className="wm-chart-wrap">
                {stats.activityCount ? <Doughnut data={statusData} options={chartOptions} /> : <div className="wm-empty">No activities available yet.</div>}
              </div>
            </div>
          </div>
        </section>

        <section className="wm-section" aria-label="Quick actions">
          <h2 className="wm-section-title">Quick Actions</h2>
          <div className="wm-actions">
            {actions.filter(action => action.page !== "workforce" || ["Admin", "Editor"].includes(role)).map((action) => <button key={action.page} type="button" className="wm-action" style={card} onClick={() => setCurrentPage(action.page)}>
              <span className="wm-action-icon" aria-hidden="true" style={{ background: action.tint, color: action.color }}>{action.icon}</span>
              <span className="wm-action-title">{action.title}</span>
              <span className="wm-action-desc">{action.description}</span>
              <span className="wm-action-link" style={{ color: action.color }}>{action.label} →</span>
            </button>)}
          </div>
        </section>
      </>}
    </div>
  );
}
