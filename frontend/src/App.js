import React, { useCallback, useEffect, useRef, useState } from "react";
import { jwtDecode } from "jwt-decode";
import Login from "./Login";
import AddTask from "./AddTask";
import TaskDetails from "./TaskDetails";
import UpdateTask from "./UpdateTask";
import AdministrationCenter from "./AdministrationCenter";
import InventoryManagement from "./InventoryManagement";
import InventoryTransactions from "./InventoryTransactions";
import WorkforceTracker from "./WorkforceTracker";
import WorkforceManagement from "./WorkforceManagement";
import WorkRecordHistory from "./WorkRecordHistory";
import WorkRecordDetails from "./WorkRecordDetails";
import WorkforceReports from "./WorkforceReports";
import LandingPage from "./LandingPage";
import ProjectDashboard from "./ProjectDashboard";
import "./App.css";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [role, setRole] = useState("");
  const [tasks, setTasks] = useState([]);
  const [currentPage, setCurrentPage] = useState("landing");
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [editingWorkRecord, setEditingWorkRecord] = useState(null);
  const [selectedWorkRecord, setSelectedWorkRecord] = useState(null);
  const [workRecords, setWorkRecords] = useState([]);
  const [workforceFormKey, setWorkforceFormKey] = useState(0);
    const historyScrollRef = useRef(0);
  const historyWasOpenedRef = useRef(false);
  const dashboardScrollRef = useRef(0);
  const dashboardWasOpenedRef = useRef(false);

  const loadAllTasks = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(`${API_URL}/tasks`, {
        headers: { Authorization: token }
      });
      if (!response.ok) throw new Error("Unable to load tasks");
      const data = await response.json();
      setTasks(Array.isArray(data) ? data : []);
    } catch (error) { console.error("Error fetching tasks:", error); }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    try { setRole(jwtDecode(token).role || ""); }
    catch (error) { console.error("Token decode error:", error); setRole(""); }
    loadAllTasks();
    setCurrentPage("landing");
  }, [token, loadAllTasks]);

  const canCreate = ["Admin", "Editor"].includes(role);
  const navigate = (page) => {
    if (["addTask", "workforce"].includes(page) && !canCreate) {
      window.alert("You do not have permission to create records."); return;
    }
    if (page === "adminPanel" && role !== "Admin") return;
    if (page === "workforce") {
      setEditingWorkRecord(null);
      setWorkforceFormKey((value) => value + 1);
    }
    if (page !== "dashboard" && page !== "updateTask") setSelectedTaskId(null);
          if (page === "workHistory") historyWasOpenedRef.current = true;
      if (page === "dashboard") {
      setSelectedTaskId(null);
      dashboardWasOpenedRef.current = true;
    }
    setCurrentPage(page);
  };
  const viewTask = (id) => {
    dashboardScrollRef.current = window.scrollY;
    setSelectedTaskId(id);
  };
  const backToDashboard = () => {
    setSelectedTaskId(null);
    setCurrentPage("dashboard");
    loadAllTasks();
    // The dashboard remains mounted while TaskDetails is open.
    // Restore the exact scroll offset after the details view disappears.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: dashboardScrollRef.current, behavior: "instant" });
      });
    });
  };
      const viewWorkRecord = (record, visibleRecords) => {
      historyScrollRef.current = window.scrollY;
      setWorkRecords(Array.isArray(visibleRecords) ? visibleRecords : []);
      setSelectedWorkRecord(record);
      setCurrentPage("workRecordDetails");
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    const backToWorkHistory = () => {
      historyWasOpenedRef.current = true;
      setCurrentPage("workHistory");
      requestAnimationFrame(() => requestAnimationFrame(() => {
        window.scrollTo({ top: historyScrollRef.current, behavior: "instant" });
      }));
    };
    const editWorkRecord = (record) => {
    let userId = "";
    try { userId = String(jwtDecode(token).id || ""); } catch {}
    const creator = String(record.createdBy?._id || record.createdBy || "");
    if (!(role === "Admin" || (role === "Editor" && userId && creator === userId))) {
      window.alert("You can only edit workforce logs you created."); return;
    }
    setEditingWorkRecord(record);
    setWorkforceFormKey((value) => value + 1);
    setCurrentPage("workforce");
  };
  const logout = () => {
    localStorage.removeItem("token");
    setToken(""); setRole(""); setTasks([]);
    setSelectedTaskId(null); setEditingWorkRecord(null);
    setSelectedWorkRecord(null); setWorkRecords([]);
          historyScrollRef.current = 0;
      historyWasOpenedRef.current = false;
      dashboardScrollRef.current = 0;
    dashboardWasOpenedRef.current = false;
    setCurrentPage("landing");
  };

  return (
    <div className="app-container" style={{ minHeight: "100vh", background: "#f6f8fc", display: "flex", flexDirection: "column" }}>
      <style>{`
        .pl-shell-nav { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding:12px clamp(16px,2.5vw,32px); background:#10243d; color:#fff; }
        .pl-brand { font-size:16px; font-weight:800; letter-spacing:-.3px; color:white; }
        .pl-nav-links { display:flex; align-items:center; flex-wrap:wrap; gap:7px; }
        .pl-shell-nav button { font:inherit; font-size:13px; font-weight:650; border:1px solid transparent; border-radius:9px; background:transparent; color:#e2e8f0; padding:10px 13px; cursor:pointer; }
        .pl-shell-nav button:hover,.pl-shell-nav button:focus-visible { background:#233c5a; color:white; }
        .pl-shell-nav button:focus-visible { outline:2px solid #93c5fd; outline-offset:2px; }
        .pl-shell-nav button.pl-active { background:#285a96; color:white; }
        .pl-shell-nav .pl-logout { border-color:#53677d; }
        .pl-app-main { width:100%; flex:1; min-width:0; }
        .pl-footer { text-align:center; color:#64748b; padding:20px 12px; font-size:12px; border-top:1px solid #e2e8f0; }
        @media(max-width:600px) { .pl-shell-nav { align-items:flex-start; } .pl-nav-links { width:100%; } .pl-shell-nav button { padding:9px 10px; } }
      `}</style>
      {!token ? <main className="pl-app-main"><Login setToken={setToken} /></main> : <>
        <nav className="pl-shell-nav" aria-label="Main navigation">
          <div className="pl-brand">Project Log</div>
          <div className="pl-nav-links">
            <button type="button" className={currentPage === "landing" ? "pl-active" : ""} onClick={() => navigate("landing")}>Home</button>
            <button type="button" className={currentPage === "dashboard" ? "pl-active" : ""} onClick={() => navigate("dashboard")}>Project Dashboard</button>
            {canCreate && <button type="button" className={currentPage === "addTask" ? "pl-active" : ""} onClick={() => navigate("addTask")}>Add Task</button>}
            <button type="button" className={currentPage === "workforceManagement" ? "pl-active" : ""} onClick={() => navigate("workforceManagement")}>Workforce Dashboard</button>
            {canCreate && <button type="button" className={currentPage === "workforce" ? "pl-active" : ""} onClick={() => navigate("workforce")}>New Work Log</button>}
            <button type="button" className={currentPage === "inventory" ? "pl-active" : ""} onClick={() => navigate("inventory")}>Inventory</button>
              <button type="button" className={currentPage === "inventoryTransactions" ? "pl-active" : ""} onClick={() => navigate("inventoryTransactions")}>Stock Transactions</button>
              {role === "Admin" && <button type="button" onClick={() => navigate("adminPanel")}>Admin Panel</button>}
            <button type="button" className="pl-logout" onClick={logout}>Logout</button>
          </div>
        </nav>
        <main className="pl-app-main">
          {currentPage === "landing" && <LandingPage token={token} setCurrentPage={navigate} />}

          {/* Keep ProjectDashboard mounted while a task is being viewed.
              This preserves its search, sort, date filters, and task list. */}
          {(currentPage === "dashboard" || dashboardWasOpenedRef.current) && (
            <div style={{ display: currentPage === "dashboard" && !selectedTaskId ? "block" : "none" }}>
              <ProjectDashboard
                token={token}
                tasks={tasks}
                loadAllTasks={loadAllTasks}
                onViewTask={viewTask}
              />
            </div>
          )}
          {currentPage === "dashboard" && selectedTaskId && (
            <TaskDetails taskId={selectedTaskId} onBack={backToDashboard} setCurrentPage={navigate} />
          )}
          {currentPage === "addTask" && canCreate && (
            <AddTask token={token} onTaskAdded={(newTask) => {
              if (newTask) setTasks((previous) => [...previous, newTask]);
              loadAllTasks();
              navigate("dashboard");
            }} />
          )}
          {currentPage === "workforce" && canCreate && <WorkforceTracker key={workforceFormKey} token={token} editRecord={editingWorkRecord} />}
          {currentPage === "workforceManagement" && <WorkforceManagement token={token} role={role} setCurrentPage={navigate} />}
                      {(currentPage === "workHistory" || historyWasOpenedRef.current) && (
              <div style={{ display: currentPage === "workHistory" ? "block" : "none" }}>
                <WorkRecordHistory
                  token={token}
                  role={role}
                  setWorkRecords={setWorkRecords}
                  onViewRecord={viewWorkRecord}
                  onEditRecord={editWorkRecord}
                  onBackToDashboard={() => navigate("workforceManagement")}
                />
              </div>
            )}
{currentPage === "workforceReports" && <WorkforceReports token={token} />}
          {currentPage === "inventory" && <InventoryManagement token={token} role={role} onBack={() => navigate("landing")} />}
            {currentPage === "inventoryTransactions" && <InventoryTransactions token={token} role={role} />}
            {currentPage === "adminPanel" && role === "Admin" && <AdministrationCenter token={token} />}
          {currentPage === "workRecordDetails" && (
            <WorkRecordDetails
              record={selectedWorkRecord}
              records={workRecords}
              onSelectRecord={setSelectedWorkRecord}
                              onBack={backToWorkHistory}
            />
          )}
          {currentPage === "updateTask" && role !== "Viewer" && selectedTaskId && (
            <UpdateTask taskId={selectedTaskId} token={token} onBack={backToDashboard} />
          )}
        </main>
      </>}
      <footer className="pl-footer">© {new Date().getFullYear()} Project Log Dashboard. All rights reserved.</footer>
    </div>
  );
}
