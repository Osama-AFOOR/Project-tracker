require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const cloudinary = require("cloudinary").v2;

const User = require("./models/User");
const Task = require("./models/Task");
const Resource = require("./models/Resource");
const WorkRecord = require("./models/WorkRecord");
const UserActivity = require("./models/UserActivity");
const Owner = require("./models/Owner");
const inventoryRoutes = require("./inventoryRoutes");
const inventoryTransactionsPhase2 = require("./inventoryTransactionsPhase2");

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET
});
const app = express();
app.use(cors());
app.use(express.json());
const upload = multer({ dest: "uploads/" });

mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/projectlog")
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err));

async function auth(req, res, next) {
  const token = req.headers["authorization"];
  if (!token) return res.status(401).json({ error: "No token" });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("role");
    if (!user) return res.status(401).json({ error: "Account not found" });
    req.user = { id: String(user._id), role: user.role };
    next();
  } catch (err) { return res.status(401).json({ error: "Invalid token" }); }
}
function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Access denied" });
    }
    next();
  };
}
// Phase 2 routes precede Phase 1 inventory routes.
app.use("/inventory", inventoryTransactionsPhase2(auth, authorizeRoles));
app.use("/inventory", inventoryRoutes(auth, authorizeRoles));

const logActivity = (userId, action, details) => UserActivity.create({ userId, action, details });

// User creation is available ONLY to authenticated Admin users.
app.post("/signup", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const { username, password, role = "Viewer" } = req.body || {};
    const name = typeof username === "string" ? username.trim() : "";
    if (!name || typeof password !== "string" || !password) {
      return res.status(400).json({ error: "Username and password are required" });
    }
    if (!["Admin", "Approver", "Editor", "Viewer"].includes(role)) {
      return res.status(400).json({ error: "Invalid user role" });
    }
    if (await User.exists({ username: name })) {
      return res.status(409).json({ error: "Username already exists" });
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username: name, password: hashed, role });
    await logActivity(req.user.id, "signup", `Admin created user ${user.username} with role ${user.role}`);
    return res.status(201).json({ message: "User created successfully", user: { _id: user._id, username: user.username, role: user.role } });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Username already exists" });
    console.error("Signup error:", err);
    return res.status(500).json({ error: "Failed to create user" });
  }
});

app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ error: "Invalid credentials" });
    }
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET);
    await logActivity(user._id, "login", `User ${username} logged in`);
    return res.json({ token });
  } catch (err) { return res.status(500).json({ error: "Server error" }); }
});

// Inventory images use a separate authenticated endpoint; existing task photo uploads are unchanged.
const inventoryImageUpload = multer({ dest: 'uploads/', limits: { fileSize: 10 * 1024 * 1024 },
 fileFilter: (req,file,cb) => cb(null, ['image/jpeg','image/png','image/webp'].includes(file.mimetype)) });
app.post('/inventory/upload-photo', auth, authorizeRoles('Admin','Editor'), (req,res) => {
 inventoryImageUpload.single('image')(req,res,async err => {
  if (err) return res.status(400).json({ error: err.message });
  if (!req.file) return res.status(400).json({ error: 'Select a JPG, PNG or WEBP image' });
  try { const result = await cloudinary.uploader.upload(req.file.path, { folder: 'inventory-photos', resource_type: 'image' });
   return res.status(201).json({ url: result.secure_url, publicId: result.public_id });
  } catch(e) { console.error(e); return res.status(500).json({ error: 'Inventory photo upload failed' }); }
  finally { fs.unlink(req.file.path,()=>{}); }
 });
});
app.post("/upload", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No image supplied" });
    const result = await cloudinary.uploader.upload(req.file.path);
    fs.unlink(req.file.path, () => {});
    return res.json({ url: result.secure_url });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    console.error("Upload error:", err);
    return res.status(500).json({ error: "Upload failed", details: err.message });
  }
});

  // Separate document uploads from the existing photo endpoint.
  const allowedExtensions = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv"]);
  const allowedMime = {
    ".pdf": ["application/pdf"], ".doc": ["application/msword"],
    ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    ".xls": ["application/vnd.ms-excel"],
    ".xlsx": ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    ".ppt": ["application/vnd.ms-powerpoint"],
    ".pptx": ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
    ".txt": ["text/plain"], ".csv": ["text/csv", "application/csv", "application/vnd.ms-excel", "text/plain"]
  };
  const documentUpload = multer({
    dest: "uploads/", limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!allowedExtensions.has(ext) || !allowedMime[ext].includes(file.mimetype)) return cb(new Error("Unsupported attachment type"));
      cb(null, true);
    }
  });
  app.post("/upload-attachment", auth, authorizeRoles("Admin", "Editor"), (req, res) => {
    documentUpload.single("file")(req, res, async (err) => {
      if (err) return res.status(400).json({ error: err.message });
      if (!req.file) return res.status(400).json({ error: "No attachment supplied" });
      try {
        const ext = path.extname(req.file.originalname).toLowerCase();
        const result = await cloudinary.uploader.upload(req.file.path, {
          resource_type: "raw", folder: "project-attachments",
          public_id: `${Date.now()}-${require("crypto").randomBytes(8).toString("hex")}${ext}`
        });
        return res.status(201).json({ name: path.basename(req.file.originalname), url: result.secure_url,
          mimeType: req.file.mimetype, size: req.file.size, publicId: result.public_id });
      } catch (error) {
        console.error("Attachment upload error:", error);
        return res.status(500).json({ error: "Attachment upload failed" });
      } finally { fs.unlink(req.file.path, () => {}); }
    });
  });
  const validAttachments = (items) => Array.isArray(items) && items.length <= 30 && items.every(a =>
    a && typeof a.name === "string" && a.name.length <= 255 && typeof a.url === "string" &&
    a.url.startsWith("https://res.cloudinary.com/") && typeof a.publicId === "string" &&
    a.publicId.startsWith("project-attachments/") && Number.isFinite(a.size) && a.size <= 10485760 &&
    typeof a.mimeType === "string");
  const validActivityAttachments = (activities) => Array.isArray(activities) && activities.every(a =>
    a && (a.attachments === undefined || validAttachments(a.attachments)));
  app.post("/tasks", auth, authorizeRoles("Admin", "Editor"), async (req, res) => {
  try {
          if (req.body.attachments !== undefined && !validAttachments(req.body.attachments)) return res.status(400).json({ error: "Invalid attachments" });
      const task = await new Task({ ...req.body, createdBy: req.user.id }).save();
    await logActivity(req.user.id, "add-task", `Task "${task.title}" created`);
    return res.json(task);
  } catch (err) { return res.status(500).json({ error: "Failed to create task" }); }
});
app.get("/tasks", auth, async (req, res) => {
  try {
    const tasks = await Task.find();
    await logActivity(req.user.id, "view-tasks", "Viewed all tasks");
    return res.json(tasks);
  } catch (err) { return res.status(500).json({ error: "Failed to fetch tasks" }); }
});
app.get("/tasks/search", auth, async (req, res) => {
  try {
    const { name, status, area, floor, roomNo, isCritical } = req.query;
    const query = {};
    if (name) query.title = { $regex: name, $options: "i" };
    if (status) query.status = status;
    if (area) query.area = { $regex: area, $options: "i" };
    if (floor) query.floor = floor;
    if (roomNo) query.roomNo = roomNo;
    if (isCritical !== undefined) query.isCritical = isCritical === "true";
    const tasks = await Task.find(query);
    await logActivity(req.user.id, "search-tasks", "Performed task search");
    return res.json(tasks);
  } catch (err) { return res.status(500).json({ error: "Error searching tasks", details: err.message }); }
});
app.get("/tasks/:id", auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    await logActivity(req.user.id, "view-task", `Viewed task "${task.title}"`);
    return res.json(task);
  } catch (err) { return res.status(500).json({ error: "Error fetching task", details: err.message }); }
});
app.put("/admin/tasks/:id", auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    const allowedStatuses = ["Open", "In Progress", "Completed", "On Hold", "Canceled"];
    if (req.body.status && !allowedStatuses.includes(req.body.status)) return res.status(400).json({ error: "Invalid status value" });
    if (req.user.role === "Viewer") return res.status(403).json({ error: "Viewers cannot edit tasks" });
    if (req.user.role === "Editor" && String(task.createdBy) !== String(req.user.id)) {
      return res.status(403).json({ error: "Editors can only edit their own tasks" });
    }
    if (req.user.role === "Approver") {
      if (!req.body.status) return res.status(400).json({ error: "Status is required for Approver updates" });
      task.status = req.body.status;
      await task.save();
      await logActivity(req.user.id, "approve-task", `Approved status change for task "${task.title}"`);
      return res.json(task);
    }
    if (["Admin", "Editor"].includes(req.user.role)) {
              if (req.body.attachments !== undefined && !validAttachments(req.body.attachments)) return res.status(400).json({ error: "Invalid attachments" });
        ["title", "description", "status", "imageUrl", "responsible", "area", "floor", "roomNo", "isCritical", "attachments"]
        .forEach((field) => { if (req.body[field] !== undefined) task[field] = req.body[field]; });
      await task.save();
      await logActivity(req.user.id, "edit-task", `Edited task "${task.title}"`);
      return res.json(task);
    }
    return res.status(403).json({ error: "Unauthorized" });
  } catch (err) { return res.status(500).json({ error: "Error updating task", details: err.message }); }
});

app.post("/tasks/:id/comments", auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    const comment = { text: req.body.text, images: req.body.images || [], date: new Date() };
    task.comments.push(comment);
    await task.save();
    await logActivity(req.user.id, "add-comment", `Added comment to task "${task.title}"`);
    return res.status(201).json(task.comments[task.comments.length - 1]);
  } catch (err) { return res.status(500).json({ error: "Failed to add comment" }); }
});
app.put("/tasks/:taskId/comments/:commentId", auth, authorizeRoles("Admin", "Editor"), async (req, res) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    const comment = task.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    if (req.body.text !== undefined) comment.text = req.body.text;
    if (req.body.images !== undefined) comment.images = req.body.images;
    comment.date = new Date();
    await task.save();
    await logActivity(req.user.id, "edit-comment", `Edited comment on task "${task.title}"`);
    return res.json(comment);
  } catch (err) { return res.status(500).json({ error: "Failed to edit comment" }); }
});
app.delete("/tasks/:taskId/comments/:commentId", auth, authorizeRoles("Admin", "Editor"), async (req, res) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    const comment = task.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    comment.deleteOne();
    await task.save();
    await logActivity(req.user.id, "delete-comment", `Deleted comment from task "${task.title}"`);
    return res.json({ message: "Comment deleted" });
  } catch (err) { return res.status(500).json({ error: "Failed to delete comment" }); }
});

app.get("/admin/users", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const users = await User.find().select("-password");
    await logActivity(req.user.id, "view-users", "Admin viewed all users");
    return res.json(users);
  } catch (err) { return res.status(500).json({ error: "Failed to fetch users" }); }
});
app.put("/admin/users/:id/role", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    if (!["Admin", "Approver", "Editor", "Viewer"].includes(req.body.role)) return res.status(400).json({ error: "Invalid role" });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    user.role = req.body.role;
    await user.save();
    await logActivity(req.user.id, "change-role", `Changed role for user ${user.username}`);
    return res.json({ _id: user._id, username: user.username, role: user.role });
  } catch (err) { return res.status(500).json({ error: "Failed to change role" }); }
});
app.delete("/admin/users/:id", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    await logActivity(req.user.id, "delete-user", `Deleted user with ID ${req.params.id}`);
    return res.json({ message: "User deleted" });
  } catch (err) { return res.status(500).json({ error: "Failed to delete user" }); }
});
app.get("/admin/tasks", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const tasks = await Task.find();
    await logActivity(req.user.id, "view-tasks-admin", "Admin viewed all tasks");
    return res.json(tasks);
  } catch (err) { return res.status(500).json({ error: "Failed to fetch tasks" }); }
});
app.delete("/admin/tasks/:id", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    await Task.findByIdAndDelete(req.params.id);
    await logActivity(req.user.id, "delete-task", `Deleted task with ID ${req.params.id}`);
    return res.json({ message: "Task deleted" });
  } catch (err) { return res.status(500).json({ error: "Failed to delete task" }); }
});
app.get("/admin/comments", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const tasks = await Task.find();
    const comments = tasks.flatMap((task) => task.comments.map((comment) => ({ ...comment.toObject(), taskId: task._id })));
    await logActivity(req.user.id, "view-comments-admin", "Admin viewed all comments");
    return res.json(comments);
  } catch (err) { return res.status(500).json({ error: "Failed to fetch comments" }); }
});
app.delete("/admin/comments/:taskId/:commentId", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    const comment = task.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    comment.deleteOne();
    await task.save();
    await logActivity(req.user.id, "delete-comment-admin", `Admin deleted comment from task "${task.title}"`);
    return res.json({ message: "Comment deleted" });
  } catch (err) { return res.status(500).json({ error: "Failed to delete comment" }); }
});

app.get("/resources", auth, async (req, res) => {
  try { return res.json(await Resource.find().sort({ name: 1 })); }
  catch (err) { return res.status(500).json({ error: "Failed to fetch resources", details: err.message }); }
});
app.post("/resources", auth, authorizeRoles("Admin", "Editor"), async (req, res) => {
  try {
    const resource = await new Resource(req.body).save();
    await logActivity(req.user.id, "add-resource", `Added resource ${resource.name}`);
    return res.status(201).json(resource);
  } catch (err) { return res.status(500).json({ error: "Failed to create resource", details: err.message }); }
});
app.put("/resources/:id", auth, authorizeRoles("Admin", "Editor"), async (req, res) => {
  try {
    const resource = await Resource.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!resource) return res.status(404).json({ error: "Resource not found" });
    await logActivity(req.user.id, "edit-resource", `Updated resource ${resource.name}`);
    return res.json(resource);
  } catch (err) { return res.status(500).json({ error: "Failed to update resource", details: err.message }); }
});
app.delete("/resources/:id", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const resource = await Resource.findByIdAndDelete(req.params.id);
    if (!resource) return res.status(404).json({ error: "Resource not found" });
    await logActivity(req.user.id, "delete-resource", `Deleted resource ${resource.name}`);
    return res.json({ message: "Resource deleted" });
  } catch (err) { return res.status(500).json({ error: "Failed to delete resource", details: err.message }); }
});

app.get("/owners", auth, async (req, res) => {
  try { return res.json(await Owner.find().sort({ name: 1 })); }
  catch (err) { return res.status(500).json({ error: "Failed to fetch owners", details: err.message }); }
});
app.post("/owners", auth, authorizeRoles("Admin"), async (req, res) => {
  try { return res.status(201).json(await new Owner({ name: req.body.name }).save()); }
  catch (err) { return res.status(500).json({ error: "Failed to create owner", details: err.message }); }
});
app.put("/owners/:id", auth, authorizeRoles("Admin"), async (req, res) => {
  try { return res.json(await Owner.findByIdAndUpdate(req.params.id, req.body, { new: true })); }
  catch (err) { return res.status(500).json({ error: "Failed to update owner", details: err.message }); }
});
app.delete("/owners/:id", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    await Owner.findByIdAndDelete(req.params.id);
    return res.json({ message: "Owner deleted" });
  } catch (err) { return res.status(500).json({ error: "Failed to delete owner", details: err.message }); }
});

app.get("/work-records", auth, async (req, res) => {
  try {
    const records = await WorkRecord.find()
      .populate({ path: "activities.resources", model: "Resource" })
      .populate("createdBy", "username")
      .sort({ date: -1 });
    return res.json(records);
  } catch (err) { return res.status(500).json({ error: "Failed to fetch work records", details: err.message }); }
});
app.post("/work-records", auth, authorizeRoles("Admin", "Editor"), async (req, res) => {
  try {
          if (!validActivityAttachments(req.body.activities)) return res.status(400).json({ error: "Invalid activity attachments" });
      const record = await new WorkRecord({ ...req.body, createdBy: req.user.id }).save();
    await logActivity(req.user.id, "add-work-record", `Created work record "${record.taskTitle}"`);
    return res.status(201).json(record);
  } catch (err) { return res.status(500).json({ error: "Failed to create work record", details: err.message }); }
});
app.put("/work-records/:id", auth, authorizeRoles("Admin", "Editor"), async (req, res) => {
  try {
    const record = await WorkRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ error: "Work record not found" });
    if (req.user.role === "Editor" && String(record.createdBy?._id || record.createdBy || "") !== String(req.user.id)) {
      return res.status(403).json({ error: "Editors can only edit workforce logs they created" });
    }
          if (req.body.activities !== undefined && !validActivityAttachments(req.body.activities)) return res.status(400).json({ error: "Invalid activity attachments" });
      ["date", "owner", "building", "area", "floor", "roomNo", "taskTitle", "taskDescription", "resources", "activities"]
      .forEach(field => { if (req.body[field] !== undefined) record[field] = req.body[field]; });
    await record.save();
    if (!record) return res.status(404).json({ error: "Work record not found" });
    await logActivity(req.user.id, "edit-work-record", `Updated work record "${record.taskTitle}"`);
    return res.json(record);
  } catch (err) { return res.status(500).json({ error: "Failed to update work record", details: err.message }); }
});
app.delete("/work-records/:id", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const record = await WorkRecord.findByIdAndDelete(req.params.id);
    if (!record) return res.status(404).json({ error: "Work record not found" });
    await logActivity(req.user.id, "delete-work-record", `Deleted work record "${record.taskTitle}"`);
    return res.json({ message: "Work record deleted" });
  } catch (err) { return res.status(500).json({ error: "Failed to delete work record", details: err.message }); }
});

app.get("/activities/recent", auth, async (req, res) => {
  try {
    return res.json(await UserActivity.find({ userId: req.user.id }).sort({ timestamp: -1 }).limit(10));
  } catch (err) { return res.status(500).json({ error: "Failed to fetch activities" }); }
});
app.get("/activities/all", auth, authorizeRoles("Admin"), async (req, res) => {
  try {
    const activities = await UserActivity.find({}).populate("userId", "username role").sort({ timestamp: -1 }).limit(50);
    await logActivity(req.user.id, "view-all-activities", "Admin viewed all user activities");
    return res.json(activities);
  } catch (err) { return res.status(500).json({ error: "Failed to fetch all activities" }); }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
