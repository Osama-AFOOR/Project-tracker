import React, { useMemo, useState } from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

ChartJS.register(ArcElement, Tooltip, Legend);
const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";
const blankFilters = () => ({ name: "", status: "", area: "", floor: "", roomNo: "" });
const safe = (value) => String(value ?? "");
const dateKey = (value) => value ? String(value).slice(0, 10) : "";
const imagesOf = (task) => {
  if (Array.isArray(task.imageUrl)) return task.imageUrl.filter(Boolean);
  if (Array.isArray(task.images)) return task.images.filter(Boolean);
  return task.imageUrl ? [task.imageUrl] : [];
};
const imageData = async (url) => {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (error) { console.warn("Image unavailable", error); return null; }
};
const imageFormat = (data) => /^data:image\/png/i.test(data) ? "PNG" : "JPEG";
const matches = (value, query) => !query || safe(value).toLowerCase().includes(query.trim().toLowerCase());

export default function ProjectDashboard({ token, tasks = [], loadAllTasks, onViewTask }) {
  const [filters, setFilters] = useState(blankFilters);
  const [appliedFilters, setAppliedFilters] = useState(blankFilters);
  const [searchResults, setSearchResults] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("critical");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // This is the single source for cards, chart, list, Excel, and PDF.
  // Search fields only take effect after the user clicks Search.
  const visibleTasks = useMemo(() => {
    const source = searchResults === null ? tasks : searchResults;
    const result = source.filter((task) => {
      const date = dateKey(task.addDate);
      return (!startDate || date >= startDate) && (!endDate || date <= endDate) &&
        matches(task.title, appliedFilters.name) &&
        matches(task.status, appliedFilters.status) &&
        matches(task.area, appliedFilters.area) &&
        matches(task.floor, appliedFilters.floor) &&
        matches(task.roomNo, appliedFilters.roomNo);
    });
    result.sort((a, b) => {
      if (sortBy === "date") return dateKey(b.addDate).localeCompare(dateKey(a.addDate));
      if (sortBy === "status") return safe(a.status).localeCompare(safe(b.status));
      if (sortBy === "critical") return Number(Boolean(b.isCritical)) - Number(Boolean(a.isCritical));
      return 0;
    });
    return result;
  }, [tasks, searchResults, appliedFilters, startDate, endDate, sortBy]);

  const stats = useMemo(() => ({
    total: visibleTasks.length,
    completed: visibleTasks.filter((task) => task.status === "Completed").length,
    progress: visibleTasks.filter((task) => task.status === "In Progress").length,
    open: visibleTasks.filter((task) => task.status === "Open").length,
    critical: visibleTasks.filter((task) => task.isCritical).length
  }), [visibleTasks]);
  const chartData = {
    labels: ["Completed", "In Progress", "Open"],
    datasets: [{ data: [stats.completed, stats.progress, stats.open],
      backgroundColor: ["#0d9488", "#f59e0b", "#ef4444"],
      borderColor: "#fff", borderWidth: 3, hoverOffset: 5 }]
  };
  const chartOptions = { responsive: true, maintainAspectRatio: false, cutout: "67%",
    plugins: { legend: { position: "bottom", labels: { usePointStyle: true, padding: 15, color: "#475569" } } } };
  const filterDetails = [
    ["Task Name", appliedFilters.name || "All"],
    ["Status", appliedFilters.status || "All"],
    ["Area", appliedFilters.area || "All"],
    ["Floor", appliedFilters.floor || "All"],
    ["Room", appliedFilters.roomNo || "All"],
    ["From Date", startDate || "All"],
    ["To Date", endDate || "All"]
  ];
  const summaryRows = [
    ["Total Tasks", stats.total], ["Completed", stats.completed],
    ["In Progress", stats.progress], ["Open", stats.open],
    ["Critical Tasks", stats.critical],
    ["Completion %", stats.total ? `${Math.round(stats.completed / stats.total * 100)}%` : "0%"]
  ];
  const updateFilter = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));
  const handleSearch = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value.trim()) params.append(key, value.trim());
      });
      const response = await fetch(`${API_URL}/tasks/search?${params.toString()}`, {
        headers: { Authorization: token }
      });
      if (!response.ok) throw new Error("Task search failed.");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Unexpected search response.");
      setSearchResults(data);
      setAppliedFilters({ ...filters });
    } catch (err) { setError(err.message || "Search failed."); }
    finally { setBusy(false); }
  };
  const handleReset = () => {
    setFilters(blankFilters()); setAppliedFilters(blankFilters());
    setSearchResults(null); setStartDate(""); setEndDate("");
    setSortBy("critical"); setError("");
    if (loadAllTasks) loadAllTasks();
  };

  const exportToExcel = async () => {
    if (!visibleTasks.length) { window.alert("No matching tasks to export."); return; }
    setBusy(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const summary = workbook.addWorksheet("Summary");
      summary.columns = [{ width: 35 }, { width: 25 }];
      summary.addRows([...summaryRows, ["Generated", new Date().toLocaleString()], ...filterDetails]);
      summary.getColumn(1).font = { bold: true };
      const sheet = workbook.addWorksheet("Task Report");
      sheet.columns = [
        ...Array.from({ length: 5 }, (_, i) => ({ header: `Image ${i + 1}`, width: 18 })),
        { header: "Title", key: "title", width: 30 },
        { header: "Description", key: "description", width: 45 },
        { header: "Status", key: "status", width: 18 },
        { header: "Critical", key: "critical", width: 13 },
        { header: "Responsible", key: "responsible", width: 24 },
        { header: "Area", key: "area", width: 18 },
        { header: "Floor", key: "floor", width: 16 },
        { header: "Room", key: "room", width: 16 },
        { header: "Date", key: "date", width: 18 }
      ];
      sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "17365D" } };
      for (const task of visibleTasks) {
        const row = sheet.addRow({
          title: task.title || "", description: task.description || "",
          status: task.status || "", critical: task.isCritical ? "Yes" : "No",
          responsible: task.responsible || "", area: task.area || "",
          floor: task.floor || "", room: task.roomNo || "", date: dateKey(task.addDate)
        });
        row.height = 70;
        const photos = imagesOf(task).slice(0, 5);
        for (let i = 0; i < photos.length; i++) {
          const data = await imageData(photos[i]);
          if (!data) continue;
          try {
            const id = workbook.addImage({ base64: data, extension: imageFormat(data) === "PNG" ? "png" : "jpeg" });
            sheet.addImage(id, { tl: { col: i, row: row.number - 1 }, ext: { width: 80, height: 80 } });
          } catch (err) { console.warn("Skipped unsupported image", err); }
        }
      }
      const critical = workbook.addWorksheet("Critical Tasks");
      critical.columns = [
        { header: "Title", key: "title", width: 30 },
        { header: "Description", key: "description", width: 40 },
        { header: "Status", key: "status", width: 16 },
        { header: "Responsible", key: "responsible", width: 22 },
        { header: "Area", key: "area", width: 18 },
        { header: "Room", key: "room", width: 16 }
      ];
      critical.getRow(1).font = { bold: true };
      visibleTasks.filter((task) => task.isCritical).forEach((task) => critical.addRow({
        title: task.title, description: task.description, status: task.status,
        responsible: task.responsible, area: task.area, room: task.roomNo
      }));
      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        `ProjectTracker_Filtered_${dateKey(new Date().toISOString())}.xlsx`);
    } catch (err) { console.error(err); window.alert("Excel export failed."); }
    finally { setBusy(false); }
  };

  const exportToPDF = async () => {
    if (!visibleTasks.length) { window.alert("No matching tasks to export."); return; }
    setBusy(true);
    try {
      const doc = new jsPDF("p", "mm", "a4");
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(21); doc.setTextColor(23, 54, 93);
      doc.text("PROJECT TRACKER REPORT", 15, 25);
      doc.setFontSize(10); doc.setTextColor(70);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 15, 35);
      doc.setFontSize(14); doc.text("Filtered Task Summary", 15, 50);
      autoTable(doc, {
        startY: 55, head: [["Metric / Filter", "Value"]],
        body: [...summaryRows, ...filterDetails],
        headStyles: { fillColor: [37, 99, 235] }
      });
      for (const task of visibleTasks) {
        doc.addPage();
        let y = 20;
        if (task.isCritical) {
          doc.setFillColor(220, 53, 69);
          doc.rect(0, 0, 210, 12, "F");
          doc.setTextColor(255); doc.setFontSize(11);
          doc.text("CRITICAL TASK", 10, 8);
        }
        doc.setFontSize(17); doc.setTextColor(23, 54, 93);
        const titleLines = doc.splitTextToSize(safe(task.title || "Untitled Task"), 180);
        if (y + titleLines.length * 8 > pageHeight - 20) { doc.addPage(); y = 20; }
        doc.text(titleLines, 15, y); y += titleLines.length * 8 + 6;
        doc.setFontSize(10); doc.setTextColor(50);
        const metadata = [
          ["Status", task.status], ["Responsible", task.responsible],
          ["Area", task.area], ["Floor", task.floor],
          ["Room No", task.roomNo], ["Date Added", dateKey(task.addDate)]
        ];
        for (const [label, value] of metadata) {
          const lines = doc.splitTextToSize(`${label}: ${safe(value)}`, 180);
          if (y + lines.length * 5 > pageHeight - 18) { doc.addPage(); y = 20; }
          doc.text(lines, 15, y); y += lines.length * 5 + 2;
        }
        if (y > pageHeight - 35) { doc.addPage(); y = 20; }
        y += 5; doc.setFontSize(14); doc.text("Description", 15, y); y += 8;
        doc.setFontSize(10);
        for (const line of doc.splitTextToSize(safe(task.description), 180)) {
          if (y > pageHeight - 17) { doc.addPage(); y = 20; }
          doc.text(line, 15, y); y += 5;
        }
        y += 10;
        if (y > pageHeight - 30) { doc.addPage(); y = 20; }
        doc.setFontSize(14); doc.text("Photos", 15, y); y += 9;
        const photos = imagesOf(task).slice(0, 5);
        if (!photos.length) { doc.setFontSize(10); doc.text("No photos", 15, y); continue; }
        let column = 0;
        for (const url of photos) {
          const data = await imageData(url);
          if (!data) continue;
          if (y + 60 > pageHeight - 15) { doc.addPage(); y = 20; column = 0; }
          try { doc.addImage(data, imageFormat(data), 15 + column * 90, y, 80, 60); }
          catch (err) { console.warn("Skipped unsupported PDF image", err); }
          column += 1;
          if (column === 2) { column = 0; y += 70; }
        }
      }
      doc.save(`ProjectTracker_Filtered_${dateKey(new Date().toISOString())}.pdf`);
    } catch (err) { console.error(err); window.alert("PDF export failed."); }
    finally { setBusy(false); }
  };

  const summary = [
    { label: "Total Tasks", value: stats.total, color: "#2563eb" },
    { label: "Completed", value: stats.completed, color: "#0d9488" },
    { label: "In Progress", value: stats.progress, color: "#d97706" },
    { label: "Open", value: stats.open, color: "#dc2626" },
    { label: "Critical", value: stats.critical, color: "#7c3aed" }
  ];
  return (
    <div className="pd-root">
      <style>{`
        .pd-root { padding:clamp(16px,2.5vw,32px); color:#0f172a; background:#f6f8fc; min-height:100%; }
        .pd-root * { box-sizing:border-box; }
        .pd-root .pd-heading { margin:0 0 7px; font-size:clamp(24px,3vw,32px); font-weight:800; letter-spacing:-.8px; }
        .pd-root .pd-sub { color:#64748b; margin:0 0 24px; font-size:14px; line-height:1.6; }
        .pd-root .pd-card { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:21px; box-shadow:0 4px 18px rgba(15,23,42,.035); min-width:0; }
        .pd-root .pd-stats { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:14px; }
        .pd-root .pd-stat-label { color:#64748b; font-size:13px; font-weight:650; }
        .pd-root .pd-stat-number { font-size:clamp(26px,3vw,38px); font-weight:800; margin-top:12px; }
        .pd-root .pd-top { display:grid; grid-template-columns:minmax(0,1.4fr) minmax(280px,1fr); gap:18px; margin-top:22px; }
        .pd-root .pd-chart { height:260px; position:relative; }
        .pd-root .pd-section-title { font-size:18px; font-weight:800; margin:0 0 18px; }
        .pd-root .pd-filters { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr)); gap:12px; }
        .pd-root label { display:block; color:#475569; font-size:13px; font-weight:650; }
        .pd-root input,.pd-root select { display:block; width:100%; min-width:0; margin-top:6px; border:1px solid #cbd5e1; border-radius:9px; padding:10px 11px; font:inherit; font-size:13px; color:#243247; background:#fff; }
        .pd-root button { font:inherit; cursor:pointer; border:0; border-radius:9px; padding:11px 16px; font-size:13px; font-weight:750; }
        .pd-root button:focus-visible,.pd-root input:focus-visible,.pd-root select:focus-visible { outline:3px solid #93c5fd; outline-offset:2px; }
        .pd-root button:disabled { opacity:.55; cursor:wait; }
        .pd-root .pd-primary { color:#fff; background:#245a91; }
        .pd-root .pd-secondary { color:#334155; background:#e9eef5; }
        .pd-root .pd-green { color:#fff; background:#18745b; }
        .pd-root .pd-toolbar { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-top:18px; }
        .pd-root .pd-task-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr)); gap:18px; }
        .pd-root .pd-task { overflow:hidden; padding:0; display:flex; flex-direction:column; }
        .pd-root .pd-task-image { height:180px; background:#eaf0f7; overflow:hidden; display:grid; place-items:center; color:#94a3b8; }
        .pd-root .pd-task-image img { width:100%; height:100%; object-fit:cover; }
        .pd-root .pd-task-body { padding:18px; display:flex; flex-direction:column; flex:1; }
        .pd-root .pd-meta { display:flex; flex-wrap:wrap; gap:8px; color:#64748b; font-size:12px; margin-bottom:10px; }
        .pd-root .pd-task-title { font-size:16px; font-weight:800; line-height:1.35; margin:0 0 10px; overflow-wrap:anywhere; }
        .pd-root .pd-desc { color:#64748b; font-size:13px; line-height:1.6; margin:0 0 16px; flex:1; overflow-wrap:anywhere; }
        .pd-root .pd-badge { display:inline-block; padding:5px 9px; border-radius:20px; font-size:11px; font-weight:750; background:#eaf0f7; color:#334155; }
        .pd-root .pd-empty { color:#94a3b8; text-align:center; padding:30px; }
        @media(max-width:1100px) { .pd-root .pd-stats { grid-template-columns:repeat(3,minmax(0,1fr)); } }
        @media(max-width:760px) { .pd-root .pd-top { grid-template-columns:1fr; } .pd-root .pd-stats { grid-template-columns:repeat(2,minmax(0,1fr)); } }
        @media(max-width:420px) { .pd-root .pd-card { padding:15px; } .pd-root .pd-stats { gap:10px; } }
      `}</style>
      <h1 className="pd-heading">Project Log Dashboard</h1>
      <p className="pd-sub">Monitor project tasks, prioritize critical items, and review progress.</p>
      <section className="pd-stats" aria-label="Task summary">
        {summary.map((item) => <div key={item.label} className="pd-card" style={{ borderTop: `3px solid ${item.color}` }}>
          <div className="pd-stat-label">{item.label}</div>
          <div className="pd-stat-number" style={{ color: item.color }}>{item.value}</div>
        </div>)}
      </section>
      <div className="pd-top">
        <section className="pd-card">
          <h2 className="pd-section-title">Date Range & Exports</h2>
          <div className="pd-filters">
            <label>From Date<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
            <label>To Date<input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
          </div>
          <p style={{ color: "#64748b", fontSize: 12 }}>Exports contain only the matching tasks currently shown in the dashboard.</p>
          <div className="pd-toolbar">
            <button type="button" className="pd-primary" disabled={busy} onClick={exportToExcel}>Export Excel</button>
            <button type="button" className="pd-green" disabled={busy} onClick={exportToPDF}>Export PDF</button>
            <button type="button" className="pd-secondary" onClick={handleReset}>Reset All</button>
          </div>
        </section>
        <section className="pd-card">
          <h2 className="pd-section-title">Task Status</h2>
          <div className="pd-chart">
            {stats.completed + stats.progress + stats.open > 0
              ? <Doughnut data={chartData} options={chartOptions} />
              : <div className="pd-empty">No task status data available.</div>}
          </div>
        </section>
      </div>
      <section className="pd-card" style={{ marginTop: 22, marginBottom: 24 }}>
        <h2 className="pd-section-title">Search & Filter Tasks</h2>
        <div className="pd-filters">
          <label>Task Name<input placeholder="Search task name" value={filters.name} onChange={(e) => updateFilter("name", e.target.value)} /></label>
          <label>Status<select value={filters.status} onChange={(e) => updateFilter("status", e.target.value)}>
            <option value="">All statuses</option>
            {["Open", "In Progress", "Completed", "On Hold", "Canceled"].map((status) => <option key={status} value={status}>{status}</option>)}
          </select></label>
          <label>Area<input placeholder="Area" value={filters.area} onChange={(e) => updateFilter("area", e.target.value)} /></label>
          <label>Floor<input placeholder="Floor" value={filters.floor} onChange={(e) => updateFilter("floor", e.target.value)} /></label>
          <label>Room No.<input placeholder="Room" value={filters.roomNo} onChange={(e) => updateFilter("roomNo", e.target.value)} /></label>
          <label>Sort By<select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="critical">Critical First</option><option value="date">Newest Date</option>
            <option value="status">Status</option><option value="default">Default</option>
          </select></label>
        </div>
        <div className="pd-toolbar">
          <button type="button" className="pd-primary" disabled={busy} onClick={handleSearch}>{busy ? "Working..." : "Search"}</button>
          <button type="button" className="pd-secondary" onClick={handleReset}>Reset Filters</button>
        </div>
        {searchResults !== null && <p role="status" style={{ color: "#18745b", fontSize: 13 }}>
          Search applied. {visibleTasks.length} matching task(s) will be exported.
        </p>}
        {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      </section>
      <section aria-label="Task list">
        <h2 className="pd-section-title">Tasks ({visibleTasks.length})</h2>
        {visibleTasks.length ? <div className="pd-task-grid">
          {visibleTasks.map((task, index) => {
            const photos = imagesOf(task);
            return <article className="pd-card pd-task" key={task._id || task.id || index} style={task.isCritical ? { borderColor: "#fca5a5" } : {}}>
              <div className="pd-task-image">{photos.length ? <img src={photos[0]} alt={task.title || "Task"} loading="lazy" /> : "No Image"}</div>
              <div className="pd-task-body">
                <div className="pd-meta"><span>{dateKey(task.addDate) || "No date"}</span><span>Room {task.roomNo || "N/A"}</span></div>
                <h3 className="pd-task-title">{task.title || "Untitled Task"}</h3>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 12 }}>
                  <span className="pd-badge">{task.status || "Unknown"}</span>
                  {task.isCritical && <span className="pd-badge" style={{ color: "#b91c1c", background: "#fef2f2" }}>Critical</span>}
                </div>
                <p className="pd-desc">{task.description || "No description provided."}</p>
                <button type="button" className="pd-primary" onClick={() => onViewTask(task._id || task.id)}>View Details</button>
              </div>
            </article>;
          })}
        </div> : <div className="pd-card pd-empty">No tasks match the selected filters.</div>}
      </section>
    </div>
  );
}
