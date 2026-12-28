import React, { useCallback, useEffect, useState } from "react";
import ResourceManagement from "./ResourceManagement";
import InventoryAdministration from "./InventoryAdministration";

const API_BASE = process.env.REACT_APP_API_URL || "https://project-tracker-production-1803.up.railway.app";
const ROLES = ["Admin", "Approver", "Editor", "Viewer"];
const blankUser = () => ({ username: "", password: "", role: "Viewer" });

export default function AdministrationCenter({ token }) {
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [comments, setComments] = useState([]);
  const [resources, setResources] = useState([]);
  const [owners, setOwners] = useState([]);
  const [newOwner, setNewOwner] = useState("");
  const [newUser, setNewUser] = useState(blankUser);
  const [editTask, setEditTask] = useState(null);
  const [editComment, setEditComment] = useState(null);
  const [activeTab, setActiveTab] = useState("users");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Authorization: token,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || data.message || `Request failed (${response.status})`);
    return data;
  }, [token]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [userData, taskData, commentData, resourceData, ownerData] = await Promise.all([
        request("/admin/users"), request("/admin/tasks"), request("/admin/comments"),
        request("/resources"), request("/owners")
      ]);
      setUsers(Array.isArray(userData) ? userData : []);
      setTasks(Array.isArray(taskData) ? taskData : []);
      setComments(Array.isArray(commentData) ? commentData : []);
      setResources(Array.isArray(resourceData) ? resourceData : []);
      setOwners(Array.isArray(ownerData) ? ownerData : []);
    } catch (err) { console.error(err); setError(err.message); }
    finally { setLoading(false); }
  }, [request]);

  useEffect(() => { loadData(); }, [loadData]);

  const runAction = async (action, success) => {
    if (saving) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await action();
      setNotice(success);
      await loadData();
    } catch (err) { console.error(err); setError(err.message); }
    finally { setSaving(false); }
  };

  const addUser = async () => {
    if (!newUser.username.trim() || !newUser.password) {
      setError("Username and password are required.");
      return;
    }
    await runAction(async () => {
      // The Admin JWT is sent by request(), and the backend verifies the role.
      await request("/signup", { method: "POST", body: JSON.stringify(newUser) });
      setNewUser(blankUser());
    }, "User created successfully.");
  };
  const changeUserRole = async (id, role) => {
    await runAction(() => request(`/admin/users/${id}/role`, {
      method: "PUT", body: JSON.stringify({ role })
    }), "User role updated.");
  };
  const deleteUser = async (id) => {
    if (!window.confirm("Delete user?")) return;
    await runAction(() => request(`/admin/users/${id}`, { method: "DELETE" }), "User deleted.");
  };
  const updateTask = async () => {
    if (!editTask) return;
    await runAction(async () => {
      await request(`/admin/tasks/${editTask._id}`, { method: "PUT", body: JSON.stringify(editTask) });
      setEditTask(null);
    }, "Task updated.");
  };
  const deleteTask = async (id) => {
    if (!window.confirm("Delete task?")) return;
    await runAction(() => request(`/admin/tasks/${id}`, { method: "DELETE" }), "Task deleted.");
  };
  const updateComment = async () => {
    if (!editComment) return;
    await runAction(async () => {
      await request(`/tasks/${editComment.taskId}/comments/${editComment._id}`, {
        method: "PUT", body: JSON.stringify({ text: editComment.text, images: editComment.images })
      });
      setEditComment(null);
    }, "Comment updated.");
  };
  const deleteComment = async (taskId, commentId) => {
    if (!window.confirm("Delete comment?")) return;
    await runAction(() => request(`/admin/comments/${taskId}/${commentId}`, { method: "DELETE" }), "Comment deleted.");
  };
  const addOwner = async () => {
    if (!newOwner.trim()) return;
    await runAction(async () => {
      await request("/owners", { method: "POST", body: JSON.stringify({ name: newOwner.trim() }) });
      setNewOwner("");
    }, "Owner added.");
  };
  const deleteOwner = async (id) => {
    if (!window.confirm("Delete Owner?")) return;
    await runAction(() => request(`/owners/${id}`, { method: "DELETE" }), "Owner deleted.");
  };

  const styles = {
    page: { padding: "clamp(16px, 2.5vw, 32px)", background: "#f6f8fc", minHeight: "100%", color: "#243247" },
    grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,190px),1fr))", gap: 14 },
    card: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 20, boxShadow: "0 3px 14px rgba(15,23,42,.04)" },
    input: { padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: 8, minWidth: 0, width: "100%", boxSizing: "border-box" },
    button: { border: 0, borderRadius: 8, padding: "10px 14px", background: "#245a91", color: "#fff", fontWeight: 700, cursor: "pointer" },
    secondary: { border: "1px solid #cbd5e1", borderRadius: 8, padding: "9px 13px", background: "#fff", color: "#334155", cursor: "pointer" },
    table: { width: "100%", borderCollapse: "collapse", textAlign: "left" },
    cell: { padding: 12, borderBottom: "1px solid #e2e8f0", verticalAlign: "middle" }
  };
  const stats = [
    ["Users", users.length], ["Tasks", tasks.length], ["Comments", comments.length],
    ["Resources", resources.length], ["Owners", owners.length],
    ["Critical", tasks.filter((task) => task.isCritical).length]
  ];
  const tabs = ["users", "resources", "owners", "inventory", "tasks", "comments", "reports"];
  const tableWrap = { overflowX: "auto", width: "100%" };
  const actionRow = { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" };

  return (
    <div style={styles.page}>
      <h1 style={{ margin: "0 0 8px", color: "#17365d" }}>Administration Center</h1>
      <p style={{ color: "#64748b", marginBottom: 24 }}>Manage users, project tasks, resources, and owners.</p>
      {error && <div role="alert" style={{ ...styles.card, color: "#b91c1c", marginBottom: 15 }}>{error}</div>}
      {notice && <div role="status" style={{ ...styles.card, color: "#047857", marginBottom: 15 }}>{notice}</div>}
      {loading ? <div style={styles.card}>Loading Administration Center...</div> : <>
        <div style={styles.grid}>
          {stats.map(([label, count]) => <div key={label} style={styles.card}>
            <div style={{ color: "#64748b", fontSize: 13, fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: 30, color: "#17365d", fontWeight: 800, marginTop: 8 }}>{count}</div>
          </div>)}
        </div>
        <div role="tablist" aria-label="Administration sections" style={{ ...actionRow, margin: "25px 0 18px" }}>
          {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab}
            style={activeTab === tab ? styles.button : styles.secondary} onClick={() => { setActiveTab(tab); setError(""); setNotice(""); }}>
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>)}
        </div>
        {activeTab === "users" && <section style={styles.card}>
          <h2>User Management</h2>
          <div style={{ ...styles.grid, marginBottom: 20 }}>
            <label>Username<input style={styles.input} value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} /></label>
            <label>Password<input style={styles.input} type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} /></label>
            <label>Role<select style={styles.input} value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
              {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
            </select></label>
            <div style={{ alignSelf: "end" }}><button type="button" disabled={saving} style={styles.button} onClick={addUser}>Add User</button></div>
          </div>
          <div style={tableWrap}><table style={styles.table}>
            <thead><tr><th style={styles.cell}>Username</th><th style={styles.cell}>Role</th><th style={styles.cell}>Change Role</th><th style={styles.cell}>Delete</th></tr></thead>
            <tbody>{users.map((user) => <tr key={user._id}>
              <td style={styles.cell}>{user.username}</td><td style={styles.cell}>{user.role}</td>
              <td style={styles.cell}><select disabled={saving} style={styles.input} value={user.role} onChange={(e) => changeUserRole(user._id, e.target.value)}>
                {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
              </select></td>
              <td style={styles.cell}><button type="button" disabled={saving} style={{ ...styles.button, background: "#b42332" }} onClick={() => deleteUser(user._id)}>Delete</button></td>
            </tr>)}</tbody>
          </table></div>
        </section>}
        {activeTab === "resources" && <ResourceManagement token={token} />}
          {activeTab === "inventory" && <section style={styles.card}><InventoryAdministration token={token} /></section>}
        {activeTab === "owners" && <section style={styles.card}>
          <h2>Owner Management</h2>
          <div style={{ ...actionRow, marginBottom: 18 }}>
            <input style={{ ...styles.input, maxWidth: 300 }} placeholder="Owner Name" value={newOwner} onChange={(e) => setNewOwner(e.target.value)} />
            <button type="button" disabled={saving} style={styles.button} onClick={addOwner}>Add Owner</button>
          </div>
          <div style={tableWrap}><table style={styles.table}><thead><tr><th style={styles.cell}>Name</th><th style={styles.cell}>Delete</th></tr></thead>
            <tbody>{owners.map((owner) => <tr key={owner._id}><td style={styles.cell}>{owner.name}</td>
              <td style={styles.cell}><button type="button" disabled={saving} style={{ ...styles.button, background: "#b42332" }} onClick={() => deleteOwner(owner._id)}>Delete</button></td>
            </tr>)}</tbody></table></div>
        </section>}
        {activeTab === "tasks" && <section style={styles.card}>
          <h2>Tasks</h2>
          {tasks.map((task) => <div key={task._id} style={{ ...styles.card, marginBottom: 12 }}>
            {editTask?._id === task._id ? <div style={actionRow}>
              <input style={{ ...styles.input, maxWidth: 300 }} value={editTask.title || ""} onChange={(e) => setEditTask({ ...editTask, title: e.target.value })} />
              <select style={{ ...styles.input, maxWidth: 180 }} value={editTask.status || "Open"} onChange={(e) => setEditTask({ ...editTask, status: e.target.value })}>
                {["Open", "In Progress", "Completed", "On Hold", "Canceled"].map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              <button type="button" disabled={saving} style={styles.button} onClick={updateTask}>Save</button>
              <button type="button" style={styles.secondary} onClick={() => setEditTask(null)}>Cancel</button>
            </div> : <div style={actionRow}>
              <strong style={{ flex: 1 }}>{task.title}</strong><span>{task.status}</span>
              <button type="button" style={styles.secondary} onClick={() => setEditTask(task)}>Edit</button>
              <button type="button" disabled={saving} style={{ ...styles.button, background: "#b42332" }} onClick={() => deleteTask(task._id)}>Delete</button>
            </div>}
          </div>)}
        </section>}
        {activeTab === "comments" && <section style={styles.card}>
          <h2>Comments</h2>
          {comments.map((comment) => <div key={comment._id} style={{ ...styles.card, marginBottom: 12 }}>
            {editComment?._id === comment._id ? <div style={actionRow}>
              <input style={{ ...styles.input, maxWidth: 500 }} value={editComment.text || ""} onChange={(e) => setEditComment({ ...editComment, text: e.target.value })} />
              <button type="button" disabled={saving} style={styles.button} onClick={updateComment}>Save</button>
              <button type="button" style={styles.secondary} onClick={() => setEditComment(null)}>Cancel</button>
            </div> : <div style={actionRow}>
              <p style={{ flex: 1, margin: 0 }}>{comment.text}</p>
              <button type="button" style={styles.secondary} onClick={() => setEditComment(comment)}>Edit</button>
              <button type="button" disabled={saving} style={{ ...styles.button, background: "#b42332" }} onClick={() => deleteComment(comment.taskId, comment._id)}>Delete</button>
            </div>}
          </div>)}
        </section>}
        {activeTab === "reports" && <section style={styles.card}>
          <h2>Workforce Reports</h2>
          <div style={styles.grid}>{[
            "Resource Utilization", "Trade Utilization", "Building Utilization",
            "Workforce Productivity", "Excel Reports", "PDF Reports"
          ].map((label) => <div key={label} style={{ ...styles.card, background: "#f8fafc", fontWeight: 700 }}>{label}</div>)}</div>
        </section>}
      </>}
    </div>
  );
}
