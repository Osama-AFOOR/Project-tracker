import React, { useEffect, useRef, useState } from "react";
import { jwtDecode } from "jwt-decode";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";
const STATUS_OPTIONS = ["Ongoing", "Completed", "Blocked"];
const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const idOf = (value) => String(value?._id || value || "");
const newActivity = () => ({
  fromTime: "", duration: 1, toTime: "", activity: "", discipline: "",
  resources: [], progress: 0, status: "Ongoing", comments: "", photos: [], attachments: []
});
const emptyRecord = () => ({
  date: localToday(), owner: "", building: "", area: "", floor: "", roomNo: "",
  taskTitle: "", taskDescription: "", resources: [], activities: [newActivity()]
});
const asDate = (value) => value ? String(value).slice(0, 10) : localToday();
const normalizeRecord = (source) => ({
  ...emptyRecord(), ...source,
  date: asDate(source.date),
  resources: Array.isArray(source.resources) ? source.resources : [],
  activities: Array.isArray(source.activities) && source.activities.length
    ? source.activities.map((a) => ({
        ...newActivity(), ...a,
        resources: Array.isArray(a.resources) ? a.resources : [],
                  photos: Array.isArray(a.photos) ? a.photos : [],
          attachments: Array.isArray(a.attachments) ? a.attachments : []
      }))
    : [newActivity()]
});
const endTime = (start, duration) => {
  if (!/^\d{2}:\d{2}$/.test(start || "")) return "";
  const [h, m] = start.split(":").map(Number);
  const minutes = (h * 60 + m + Math.round(Number(duration || 0) * 60)) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

export default function WorkforceTracker({ token, editRecord }) {
  const canWrite = (() => { try { return ["Admin", "Editor"].includes(jwtDecode(token).role); } catch { return false; } })();
  const [resources, setResources] = useState([]);
  const [owners, setOwners] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [record, setRecord] = useState(emptyRecord);
  const [formKey, setFormKey] = useState(0);
  const ignoredEditRef = useRef(null);
  const lastEditRef = useRef(null);

  const resetForm = () => {
    ignoredEditRef.current = editRecord || null;
    lastEditRef.current = editRecord || null;
    setEditingId(null);
    setRecord(emptyRecord());
    setFormKey((key) => key + 1);
  };

  useEffect(() => {
    let active = true;
    const load = async (endpoint, setter) => {
      try {
        const response = await fetch(`${API_BASE}/${endpoint}`, {
          headers: { Authorization: token }
        });
        if (!response.ok) throw new Error(`Unable to load ${endpoint}`);
        const data = await response.json();
        if (active) setter(Array.isArray(data) ? data : []);
      } catch (error) { console.error(error); }
    };
    load("resources", setResources);
    load("owners", setOwners);
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (!editRecord) {
      ignoredEditRef.current = null;
      lastEditRef.current = null;
      setEditingId(null);
      setRecord(emptyRecord());
      setFormKey((key) => key + 1);
      return;
    }
    if (editRecord === ignoredEditRef.current) return;
    if (editRecord === lastEditRef.current) return;
    lastEditRef.current = editRecord;
    setEditingId(idOf(editRecord));
    setRecord(normalizeRecord(editRecord));
    setFormKey((key) => key + 1);
  }, [editRecord]);

  const setField = (field, value) => setRecord((prev) => ({ ...prev, [field]: value }));
  const updateActivity = (index, field, value) => setRecord((prev) => ({
    ...prev,
    activities: prev.activities.map((a, i) => {
      if (i !== index) return a;
      const next = { ...a, [field]: value };
      if (field === "fromTime" || field === "duration") {
        next.toTime = endTime(next.fromTime, next.duration);
      }
      return next;
    })
  }));
  const toggleActivityResource = (index, resourceId) => setRecord((prev) => ({
    ...prev,
    activities: prev.activities.map((activity, i) => {
      if (i !== index) return activity;
      const list = activity.resources || [];
      const exists = list.some((item) => idOf(item) === resourceId);
      return {
        ...activity,
        resources: exists
          ? list.filter((item) => idOf(item) !== resourceId)
          : [...list, resourceId]
      };
    })
  }));
  const uploadImage = async (file) => {
    const formData = new FormData();
    formData.append("image", file);
    const response = await fetch(`${API_BASE}/upload`, { method: "POST", body: formData });
    if (!response.ok) throw new Error("Image upload failed");
    const data = await response.json();
    if (!data.url) throw new Error("Image URL missing");
    return data.url;
  };
  const uploadPhotos = async (index, files) => {
    if (!files.length) return;
    setUploading((prev) => ({ ...prev, [index]: true }));
    try {
      const urls = await Promise.all(files.map(uploadImage));
      setRecord((prev) => ({
        ...prev,
        activities: prev.activities.map((a, i) => i === index
          ? { ...a, photos: [...(a.photos || []), ...urls] }
          : a)
      }));
    } catch (error) {
      console.error(error);
      window.alert("Image upload failed. Please try again.");
    } finally {
      setUploading((prev) => ({ ...prev, [index]: false }));
    }
  };
      const uploadDocuments = async (index, files) => {
      if (!files.length) return;
      setUploading(prev => ({ ...prev, [`docs-${index}`]: true }));
      try {
        const uploaded = [];
        for (const file of files) {
          const form = new FormData(); form.append("file", file);
          const response = await fetch(`${API_BASE}/upload-attachment`, { method: "POST", headers: { Authorization: token }, body: form });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Attachment upload failed");
          uploaded.push(data);
        }
        setRecord(prev => ({ ...prev, activities: prev.activities.map((a, i) => i === index
          ? { ...a, attachments: [...(a.attachments || []), ...uploaded] } : a) }));
      } catch (error) { window.alert(error.message); }
      finally { setUploading(prev => ({ ...prev, [`docs-${index}`]: false })); }
    };
    const saveRecord = async () => {
    if (!canWrite) { window.alert("Access denied"); return; }
    if (saving || Object.values(uploading).some(Boolean)) return;
    setSaving(true);
    try {
      const payload = {
        date: record.date, owner: record.owner, building: record.building,
        area: record.area, floor: record.floor, roomNo: record.roomNo,
        taskTitle: record.taskTitle, taskDescription: record.taskDescription,
        resources: record.resources, activities: record.activities
      };
      const wasEditing = Boolean(editingId);
      const response = await fetch(
        wasEditing ? `${API_BASE}/work-records/${editingId}` : `${API_BASE}/work-records`,
        {
          method: wasEditing ? "PUT" : "POST",
          headers: { Authorization: token, "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to save record");
      window.alert(wasEditing ? "Work record updated successfully." : "Work record saved successfully.");
      resetForm();
    } catch (error) {
      console.error(error);
      window.alert(error.message || "Failed to save record");
    } finally { setSaving(false); }
  };

  const styles = {
    page: { padding: 20, background: "#f5f7fb", color: "#243247" },
    card: { background: "#fff", borderRadius: 12, padding: 24, boxShadow: "0 2px 10px rgba(0,0,0,.08)" },
    grid: { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))" },
    input: { width: "100%", padding: 10, border: "1px solid #cbd5e1", borderRadius: 7, boxSizing: "border-box", background: "white", color: "#243247" },
    button: { border: 0, borderRadius: 7, padding: "10px 16px", background: "#245a91", color: "white", cursor: "pointer" }
  };
  const field = (label, key, type = "text") => (
    <label style={{ display: "block", fontSize: 13, fontWeight: 600 }}>
      {label}
      <input type={type} value={record[key] || ""} onChange={(e) => setField(key, e.target.value)} style={{ ...styles.input, marginTop: 5 }} />
    </label>
  );
  if (!canWrite) return <div style={styles.page}>You do not have permission to create or edit workforce logs.</div>;
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ color: "#1a3c6e", margin: 0 }}>Workforce Tracker</h2>
            <p style={{ color: "#64748b", marginBottom: 0 }}>{editingId ? "Editing existing work record" : "Creating a new work record"}</p>
          </div>
          <button type="button" style={{ ...styles.button, background: "#18745b" }} onClick={resetForm} disabled={saving}>
            + New Work Record
          </button>
        </div>
        <div key={formKey}>
          <div style={{ ...styles.grid, marginTop: 24 }}>
            {field("Date", "date", "date")}
            <label style={{ fontSize: 13, fontWeight: 600 }}>Owner
              <select value={record.owner || ""} onChange={(e) => setField("owner", e.target.value)} style={{ ...styles.input, marginTop: 5 }}>
                <option value="">Select Owner</option>
                {owners.map((owner) => <option key={owner._id} value={owner.name}>{owner.name}</option>)}
              </select>
            </label>
            {field("Building", "building")}
            {field("Area", "area")}
            {field("Floor", "floor")}
            {field("Room No.", "roomNo")}
          </div>
          <div style={{ marginTop: 20 }}>
            {field("Task Title", "taskTitle")}
            <label style={{ display: "block", marginTop: 12, fontSize: 13, fontWeight: 600 }}>Task Description
              <textarea rows={4} value={record.taskDescription || ""} onChange={(e) => setField("taskDescription", e.target.value)} style={{ ...styles.input, marginTop: 5 }} />
            </label>
          </div>
          <h3 style={{ marginTop: 28 }}>Daily Activities</h3>
          {record.activities.map((activity, index) => (
            <div key={activity._id || index} style={{ border: "1px solid #dce3ed", borderRadius: 10, padding: 16, marginBottom: 16, background: "#fafcff" }}>
              <h4 style={{ marginTop: 0 }}>Activity #{index + 1}</h4>
              <div style={styles.grid}>
                <label>Start Time<input type="time" value={activity.fromTime || ""} onChange={(e) => updateActivity(index, "fromTime", e.target.value)} style={styles.input} /></label>
                <label>Duration (hrs)<input type="number" min="0.5" step="0.5" value={activity.duration ?? 1} onChange={(e) => updateActivity(index, "duration", Number(e.target.value))} style={styles.input} /></label>
                <label>End Time<input value={activity.toTime || ""} readOnly style={{ ...styles.input, background: "#eef2f7" }} /></label>
                <label>Activity<input value={activity.activity || ""} onChange={(e) => updateActivity(index, "activity", e.target.value)} style={styles.input} /></label>
                <label>Discipline<select value={activity.discipline || ""} onChange={(e) => updateActivity(index, "discipline", e.target.value)} style={styles.input}>
                  <option value="">Select Discipline</option>
                  <option value="Electrical">Electrical</option><option value="Mechanical">Mechanical</option><option value="Other">Other</option>
                </select></label>
                <label>Progress (%)<input type="number" min="0" max="100" value={activity.progress ?? 0} onChange={(e) => updateActivity(index, "progress", Number(e.target.value))} style={styles.input} /></label>
                <label>Status<select value={activity.status || "Ongoing"} onChange={(e) => updateActivity(index, "status", e.target.value)} style={styles.input}>
                  {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
                </select></label>
              </div>
              <label style={{ display: "block", marginTop: 12 }}>Comments
                <textarea rows={3} value={activity.comments || ""} onChange={(e) => updateActivity(index, "comments", e.target.value)} style={styles.input} />
              </label>
              <h4>Assigned Resources</h4>
              <div style={styles.grid}>
                {resources.map((resource) => {
                  const selected = (activity.resources || []).some((item) => idOf(item) === idOf(resource));
                  return <button key={resource._id} type="button" aria-pressed={selected} onClick={() => toggleActivityResource(index, idOf(resource))}
                    style={{ textAlign: "left", border: selected ? "2px solid #1976d2" : "1px solid #ddd", background: selected ? "#eaf3ff" : "#fff", borderRadius: 8, padding: 10, cursor: "pointer", color: "#243247" }}>
                    <strong>{resource.name}</strong><div>{resource.trade}</div><div>{resource.company}</div>
                  </button>;
                })}
              </div>
              <h4>Activity Photos</h4>
              <input type="file" accept="image/*" multiple disabled={Boolean(uploading[index])}
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  await uploadPhotos(index, files);
                }} />
              <p>{uploading[index] ? "Uploading photos..." : `${(activity.photos || []).length} photo(s) selected`}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                {(activity.photos || []).map((photo, photoIndex) => (
                  <div key={`${photo}-${photoIndex}`} style={{ position: "relative" }}>
                    <img src={photo} alt={`Activity ${index + 1} photo ${photoIndex + 1}`} style={{ width: 100, height: 100, objectFit: "cover", borderRadius: 8 }} />
                    <button type="button" aria-label={`Remove photo ${photoIndex + 1}`} onClick={() => updateActivity(index, "photos", (activity.photos || []).filter((_, i) => i !== photoIndex))}
                      style={{ position: "absolute", top: -8, right: -8, background: "#dc3545", color: "white", border: 0, borderRadius: "50%", width: 26, height: 26, cursor: "pointer" }}>×</button>
                  </div>
                ))}
              </div>
                              <h4>Activity Attachments</h4>
                <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" multiple disabled={Boolean(uploading[`docs-${index}`])}
                  onChange={async e => { const files = Array.from(e.target.files || []); e.target.value = ""; await uploadDocuments(index, files); }} />
                {uploading[`docs-${index}`] && <p>Uploading attachments...</p>}
                {(activity.attachments || []).map((a, j) => <div key={a.publicId || j}>
                  <a href={a.url} target="_blank" rel="noopener noreferrer">{a.name}</a>{" "}
                  <button type="button" onClick={() => updateActivity(index, "attachments", (activity.attachments || []).filter((_, k) => k !== j))}>Remove</button>
                </div>)}
                <button type="button" disabled={record.activities.length === 1} onClick={() => setRecord((prev) => ({ ...prev, activities: prev.activities.filter((_, i) => i !== index) }))}
                style={{ ...styles.button, marginTop: 16, background: "#b42332", opacity: record.activities.length === 1 ? 0.5 : 1 }}>Remove Activity</button>
            </div>
          ))}
          <button type="button" style={styles.button} onClick={() => setRecord((prev) => ({ ...prev, activities: [...prev.activities, newActivity()] }))}>+ Add Activity</button>
          <div style={{ marginTop: 24 }}>
            <button type="button" disabled={saving || Object.values(uploading).some(Boolean)} onClick={saveRecord} style={{ ...styles.button, padding: "12px 20px", fontSize: 15 }}>
              {saving ? "Saving..." : editingId ? "Update Work Record" : "Save Work Record"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
