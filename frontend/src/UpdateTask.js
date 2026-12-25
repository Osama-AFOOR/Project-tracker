// File: UpdateTask.js
import React, { useState, useEffect } from "react";

// ✅ Define API base URL from environment variable
const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

const uploadAttachment = async (file, token) => {
  const form = new FormData(); form.append("file", file);
  const response = await fetch(`${API_URL}/upload-attachment`, { method: "POST", headers: { Authorization: token }, body: form });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Unable to upload ${file.name}`);
  return data;
};
function UpdateTask({ taskId, token, onBack }) {
  const [task, setTask] = useState(null);
  const [formData, setFormData] = useState({});
      const [newImages, setNewImages] = useState([]);
    const [newAttachments, setNewAttachments] = useState([]);
  const [role, setRole] = useState("");

  useEffect(() => {
    const fetchTask = async () => {
      try {
        const res = await fetch(`${API_URL}/tasks/${taskId}`, {
          headers: { Authorization: token }
        });
        const data = await res.json();
        setTask(data);
        setFormData({ ...data });

        // decode role from token
        const payload = JSON.parse(atob(token.split(".")[1]));
        setRole(payload.role);
      } catch (err) {
        console.error("Error fetching task:", err);
      }
    };
    fetchTask();
  }, [taskId, token]);

  if (!task) return <p>Loading task...</p>;
  const currentUserId = (() => { try { return String(JSON.parse(atob(token.split(".")[1])).id || ""); } catch { return ""; } })();
  const ownTask = Boolean(currentUserId) && String(task.createdBy?._id || task.createdBy || "") === currentUserId;
  const canEdit = role === "Admin" || role === "Approver" || (role === "Editor" && ownTask);

  // ✅ Save updates
  const saveTask = async () => {
    if (!canEdit) { alert("Access denied"); return; }
    let payload = {};

    if (role === "Approver") {
      // Approvers can only update status
      payload = { status: formData.status };
    } else if (role === "Admin" || role === "Editor") {
      // Upload new images if any
      let imageUrls = Array.isArray(formData.imageUrl) ? [...formData.imageUrl] : [];
      for (let file of newImages) {
        const formDataUpload = new FormData();
        formDataUpload.append("image", file);
        const uploadRes = await fetch(`${API_URL}/upload`, {
          method: "POST",
          body: formDataUpload
        });
        const uploadData = await uploadRes.json();

        // ✅ Backend returns { url: "..." }
        if (uploadData.url) {
          imageUrls.push(uploadData.url);
        }
      }

              const attachments = [...(formData.attachments || [])];
        for (const file of newAttachments) attachments.push(await uploadAttachment(file, token));
        // Admin/Editor can update full fields
      payload = {
        title: formData.title,
        description: formData.description,
        status: formData.status,
                  imageUrl: imageUrls,
          attachments,
        responsible: formData.responsible,
        area: formData.area,
        floor: formData.floor,
        roomNo: formData.roomNo,
        isCritical: formData.isCritical || false // ✅ include critical flag
      };
    }

    try {
      const res = await fetch(`${API_URL}/admin/tasks/${task._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: token },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        alert("Error saving task: " + errData.error);
        return;
      }

      const updated = await res.json();
      setTask(updated);
      alert("Task updated successfully");
      onBack();
    } catch (err) {
      console.error("Error updating task:", err);
    }
  };

  // ✅ Delete image (only Admin/Editor)
  const deleteImage = (index) => {
    if (role !== "Admin" && role !== "Editor") return;
    setFormData({
      ...formData,
      imageUrl: formData.imageUrl.filter((_, i) => i !== index)
    });
  };

  if (!canEdit) return <div className="update-task"><p>You do not have permission to edit this task.</p><button onClick={onBack}>Back</button></div>;
  return (
    <div className="update-task">
      <h2>Edit Task</h2>

      {/* Viewer cannot edit */}
      {role === "Viewer" && (
        <p>You do not have permission to edit tasks.</p>
      )}

      {/* Approver: can only update status */}
      {role === "Approver" && (
        <>
          <label>Status:</label>
          <select
            value={formData.status || ""}
            onChange={e => setFormData({ ...formData, status: e.target.value })}
          >
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
            <option value="Canceled">Canceled</option>
          </select>
          <button onClick={saveTask}>Save Status</button>
          <button onClick={onBack}>Cancel</button>
        </>
      )}

      {/* Admin or Editor: full edit */}
      {(role === "Admin" || role === "Editor") && (
        <>
          <label>Title:</label>
          <input
            value={formData.title || ""}
            onChange={e => setFormData({ ...formData, title: e.target.value })}
          />

          <label>Description:</label>
          <textarea
            value={formData.description || ""}
            onChange={e => setFormData({ ...formData, description: e.target.value })}
          />

          <label>Status:</label>
          <select
            value={formData.status || ""}
            onChange={e => setFormData({ ...formData, status: e.target.value })}
          >
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
            <option value="Canceled">Canceled</option>
          </select>

          {/* ✅ Critical flag */}
          <label>
            <input
              type="checkbox"
              checked={formData.isCritical || false}
              onChange={e => setFormData({ ...formData, isCritical: e.target.checked })}
            />
            Critical Task
          </label>

          <h3>Images</h3>
          <div className="task-images">
            {formData.imageUrl?.map((img, i) => (
              <div key={i} style={{ display: "inline-block", position: "relative" }}>
                <img src={img} alt="task" style={{ maxWidth: "150px" }} />
                <button onClick={() => deleteImage(i)}>✖</button>
              </div>
            ))}
          </div>
          <input type="file" multiple onChange={e => setNewImages([...e.target.files])} />

                      <h3>Attachments</h3>
            {(formData.attachments || []).map((a, i) => <div key={a.publicId || i}>
              <a href={a.url} target="_blank" rel="noopener noreferrer">{a.name}</a>{" "}
              <button type="button" onClick={() => setFormData(prev => ({ ...prev, attachments: (prev.attachments || []).filter((_, j) => i !== j) }))}>Remove</button>
            </div>)}
            <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" multiple onChange={e => setNewAttachments(Array.from(e.target.files))} />
            <button onClick={saveTask}>Save Task</button>
          <button onClick={onBack}>Cancel</button>
        </>
      )}
    </div>
  );
}

export default UpdateTask;