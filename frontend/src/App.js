// File: App.js
import React, { useState, useEffect } from 'react';
import { jwtDecode } from "jwt-decode";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend
} from "chart.js";
import { Pie } from "react-chartjs-2";
import Login from './Login';
import AddTask from './AddTask';
import TaskDetails from './TaskDetails';
import UpdateTask from './UpdateTask';
//import AdminPanel from './AdminPanel';
import AdministrationCenter from "./AdministrationCenter";
import WorkforceTracker from "./WorkforceTracker";
import LandingPage from "./LandingPage";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import './App.css';
import WorkforceManagement from "./WorkforceManagement";

import WorkRecordHistory from "./WorkRecordHistory";
import WorkforceReports from "./WorkforceReports";
import WorkRecordDetails from "./WorkRecordDetails";
ChartJS.register(ArcElement, Tooltip, Legend);

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [role, setRole] = useState("");
  const [tasks, setTasks] = useState([]);
  const [currentPage, setCurrentPage] = useState("landing");
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [editingWorkRecord, setEditingWorkRecord] =
  useState(null);
  const [selectedWorkRecord,setSelectedWorkRecord] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [ workRecords,setWorkRecords] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    status: "",
    area: "",
    floor: "",
    roomNo: ""
  });

 const loadAllTasks = React.useCallback(() => {
  fetch(`${API_URL}/tasks`, {
    headers: { Authorization: token }
  })
    .then(res => res.json())
    .then(data => {
      let tasksArray = Array.isArray(data) ? data : [];
      // ✅ Default sort: critical first
      
      tasksArray.sort((a, b) => (b.isCritical === true) - (a.isCritical === true));
      setTasks(tasksArray);
    })
    .catch(err => console.error("Error fetching tasks:", err));
}, [token]);

  useEffect(() => {
    if (token) {
      try {
        const decoded = jwtDecode(token);
        setRole(decoded.role);
      } catch (err) {
        console.error("Token decode error:", err);
        setRole("");
      }
      loadAllTasks();
      setCurrentPage("landing");
    }
  }, [token, loadAllTasks]);

  const logout = () => {
    localStorage.removeItem("token");
    setToken("");
    setRole("");
    setTasks([]);
    setCurrentPage("landing");
    setSelectedTaskId(null);
  };

  const applyDateFilter = () => {
    let filtered = tasks;
    if (startDate) {
      filtered = filtered.filter(t => new Date(t.addDate) >= new Date(startDate));
    }
    if (endDate) {
      filtered = filtered.filter(t => new Date(t.addDate) <= new Date(endDate));
    }
    setTasks(filtered);
  };

  const handleSearch = async () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });

    const res = await fetch(`${API_URL}/tasks/search?${params.toString()}`, {
      headers: { Authorization: token }
    });
    const data = await res.json();
    setTasks(Array.isArray(data) ? data : []);
  };

  const handleReset = () => {
    setFilters({ name: "", status: "", area: "", floor: "", roomNo: "" });
    setStartDate("");
    setEndDate("");
    loadAllTasks();
  };
  const getBase64Image = async (url) => {
  try {
    const response = await fetch(url);

    if (!response.ok) return null;

    const blob = await response.blob();

    return await new Promise((resolve) => {
      const reader = new FileReader();

      reader.onloadend = () => {
        resolve(reader.result);
      };

      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Image conversion error:", error);
    return null;
  }
};

const exportToExcel = async () => {
  try {

    if (tasks.length === 0) {
      alert("No tasks available");
      return;
    }

    const workbook = new ExcelJS.Workbook();

    // =====================================
    // SHEET 1 - SUMMARY
    // =====================================

    const summarySheet =
      workbook.addWorksheet("Summary");

    summarySheet.columns = [
      { width: 35 },
      { width: 20 }
    ];

    summarySheet.addRows([
      ["Total Tasks", tasks.length],
      [
        "Completed",
        tasks.filter(
          t => t.status === "Completed"
        ).length
      ],
      [
        "In Progress",
        tasks.filter(
          t => t.status === "In Progress"
        ).length
      ],
      [
        "Open",
        tasks.filter(
          t => t.status === "Open"
        ).length
      ],
      [
        "Critical",
        tasks.filter(
          t => t.isCritical
        ).length
      ],
      [
        "Generated",
        new Date().toLocaleString()
      ]
    ]);

    summarySheet.getColumn(1).font = {
      bold: true
    };

    // =====================================
    // SHEET 2 - TASK REPORT
    // =====================================

    const taskSheet =
      workbook.addWorksheet(
        "Task Report"
      );

    taskSheet.columns = [
      {
        header: "Image 1",
        width: 18
      },
      {
        header: "Image 2",
        width: 18
      },
      {
        header: "Image 3",
        width: 18
      },
      {
        header: "Image 4",
        width: 18
      },
      {
        header: "Image 5",
        width: 18
      },

      {
        header: "Title",
        key: "title",
        width: 25
      },

      {
        header: "Description",
        key: "description",
        width: 40
      },

      {
        header: "Status",
        key: "status",
        width: 15
      },

      {
        header: "Critical",
        key: "critical",
        width: 12
      },

      {
        header: "Responsible",
        key: "responsible",
        width: 20
      },

      {
        header: "Area",
        key: "area",
        width: 15
      },

      {
        header: "Floor",
        key: "floor",
        width: 12
      },

      {
        header: "Room",
        key: "room",
        width: 12
      },

      {
        header: "Date",
        key: "date",
        width: 16
      }
    ];

    taskSheet.getRow(1).font = {
      bold: true
    };

    for (const task of tasks) {

      const imageList =
        Array.isArray(task.imageUrl)
          ? task.imageUrl
          : Array.isArray(task.images)
          ? task.images
          : task.imageUrl
          ? [task.imageUrl]
          : [];

      const row =
        taskSheet.addRow({
          title: task.title || "",
          description:
            task.description || "",
          status: task.status || "",
          critical:
            task.isCritical
              ? "Yes"
              : "No",
          responsible:
            task.responsible || "",
          area: task.area || "",
          floor: task.floor || "",
          room: task.roomNo || "",
          date: task.addDate
            ? new Date(
                task.addDate
              ).toLocaleDateString()
            : ""
        });

      row.height = 70;

      for (
        let i = 0;
        i < Math.min(
          imageList.length,
          5
        );
        i++
      ) {

        const imageData =
          await getBase64Image(
            imageList[i]
          );

        if (!imageData)
          continue;

        const extension =
          imageList[i]
            .toLowerCase()
            .includes(".png")
            ? "png"
            : "jpeg";

        const imageId =
          workbook.addImage({
            base64:
              imageData,
            extension
          });

        taskSheet.addImage(
          imageId,
          {
            tl: {
              col: i,
              row:
                row.number - 1
            },
            ext: {
              width: 80,
              height: 80
            }
          }
        );
      }
    }

    // =====================================
    // SHEET 3 - CRITICAL TASKS
    // =====================================

    const criticalSheet =
      workbook.addWorksheet(
        "Critical Tasks"
      );

    criticalSheet.columns = [
      {
        header: "Title",
        key: "title",
        width: 30
      },
      {
        header: "Description",
        key: "description",
        width: 40
      },
      {
        header: "Status",
        key: "status",
        width: 15
      },
      {
        header: "Responsible",
        key: "responsible",
        width: 20
      },
      {
        header: "Area",
        key: "area",
        width: 15
      },
      {
        header: "Room",
        key: "room",
        width: 12
      }
    ];

    criticalSheet.getRow(1).font = {
      bold: true
    };

    tasks
      .filter(
        task => task.isCritical
      )
      .forEach(task => {

        criticalSheet.addRow({
          title: task.title,
          description:
            task.description,
          status: task.status,
          responsible:
            task.responsible,
          area: task.area,
          room: task.roomNo
        });

      });

    const buffer =
      await workbook.xlsx.writeBuffer();

    saveAs(
      new Blob([buffer]),
      `ProjectTracker_${
        new Date()
          .toISOString()
          .split("T")[0]
      }.xlsx`
    );

  } catch (err) {

    console.error(err);

    alert(
      "Error generating report"
    );

  }
};

const exportToPDF = async () => {
  try {

    if (tasks.length === 0) {
      alert("No tasks available");
      return;
    }

    const doc = new jsPDF(
      "p",
      "mm",
      "a4"
    );

    // ==========================
    // PAGE 1 SUMMARY
    // ==========================

    const totalTasks =
      tasks.length;

    const completedTasks =
      tasks.filter(
        t => t.status === "Completed"
      ).length;

    const openTasks =
      tasks.filter(
        t => t.status === "Open"
      ).length;

    const inProgressTasks =
      tasks.filter(
        t => t.status === "In Progress"
      ).length;

    const criticalTasks =
      tasks.filter(
        t => t.isCritical
      ).length;

    doc.setFontSize(22);

    doc.text(
      "PROJECT TRACKER REPORT",
      15,
      25
    );

    doc.setFontSize(10);

    doc.text(
      `Generated: ${new Date().toLocaleString()}`,
      15,
      35
    );

    doc.setFontSize(14);

    doc.text(
      "Executive Summary",
      15,
      50
    );

    autoTable(doc, {
      startY: 55,
      head: [["Metric", "Value"]],
      body: [
        ["Total Tasks", totalTasks],
        ["Completed", completedTasks],
        ["In Progress", inProgressTasks],
        ["Open", openTasks],
        ["Critical Tasks", criticalTasks],
        [
          "Completion %",
          totalTasks
            ? `${Math.round(
                (completedTasks /
                  totalTasks) *
                  100
              )}%`
            : "0%"
        ]
      ]
    });

    // ==========================
    // TASK PAGES
    // ==========================

    for (const task of tasks) {

      doc.addPage();

      let y = 20;

      // Critical banner

      if (task.isCritical) {

        doc.setFillColor(
          220,
          53,
          69
        );

        doc.rect(
          0,
          0,
          210,
          12,
          "F"
        );

        doc.setTextColor(
          255,
          255,
          255
        );

        doc.setFontSize(12);

        doc.text(
          "⚠ CRITICAL TASK",
          10,
          8
        );

        doc.setTextColor(
          0,
          0,
          0
        );

        y = 20;
      }

      // Title

      doc.setFontSize(18);

      doc.text(
        task.title || "Untitled Task",
        15,
        y
      );

      y += 10;

      doc.setFontSize(10);

      doc.text(
        `Status: ${task.status || ""}`,
        15,
        y
      );

      y += 6;

      doc.text(
        `Responsible: ${task.responsible || ""}`,
        15,
        y
      );

      y += 6;

      doc.text(
        `Area: ${task.area || ""}`,
        15,
        y
      );

      y += 6;

      doc.text(
        `Floor: ${task.floor || ""}`,
        15,
        y
      );

      y += 6;

      doc.text(
        `Room No: ${task.roomNo || ""}`,
        15,
        y
      );

      y += 6;

      doc.text(
        `Date Added: ${
          task.addDate
            ? new Date(
                task.addDate
              ).toLocaleDateString()
            : ""
        }`,
        15,
        y
      );

      y += 12;

      doc.setFontSize(14);

      doc.text(
        "Description",
        15,
        y
      );

      y += 8;

      doc.setFontSize(10);

      const description =
        doc.splitTextToSize(
          task.description || "",
          180
        );

      doc.text(
        description,
        15,
        y
      );

      y +=
        description.length * 5 +
        10;

      // ==================
      // PHOTOS
      // ==================

      doc.setFontSize(14);

      doc.text(
        "Photos",
        15,
        y
      );

      y += 8;

      const images =
        Array.isArray(task.imageUrl)
          ? task.imageUrl
          : Array.isArray(task.images)
          ? task.images
          : task.imageUrl
          ? [task.imageUrl]
          : [];

      let imageX = 15;
      let imageY = y;

      for (
        let i = 0;
        i < Math.min(
          images.length,
          5
        );
        i++
      ) {

        const image =
          await getBase64Image(
            images[i]
          );

        if (!image) continue;

        doc.addImage(
          image,
          "JPEG",
          imageX,
          imageY,
          80,
          60
        );

        imageX += 90;

        if (imageX > 100) {
          imageX = 15;
          imageY += 70;
        }
      }
    }

    doc.save(
      `ProjectTracker_${
        new Date()
          .toISOString()
          .split("T")[0]
      }.pdf`
    );

  } catch (err) {

    console.error(err);

    alert(
      "PDF generation failed"
    );

  }
};
  const chartData = {
    labels: ["Completed", "In Progress", "Open"],
    datasets: [
      {
        data: [
          tasks.filter(t => t.status === "Completed").length,
          tasks.filter(t => t.status === "In Progress").length,
          tasks.filter(t => t.status === "Open").length
        ],
        backgroundColor: ["#4caf50", "#ff9800", "#f44336"]
      }
    ]
  };

  return (
    <div className="app-container">
      <h1>📋 Project Log Dashboard</h1>

      {!token ? (
        <Login setToken={setToken} />
      ) : (
        <>
          <nav className="top-bar">
            <button onClick={() => { setCurrentPage("landing"); setSelectedTaskId(null); }}>
              Home
            </button>
            <div className="dropdown">
  <button className="dropdown-btn">
    Dashboard ▾
  </button>

  <div className="dropdown-content">
    <button
      onClick={() => {
        setCurrentPage("dashboard");
        setSelectedTaskId(null);
      }}
    >
      Dashboard
    </button>

    <button
      onClick={() => {
        setCurrentPage("addTask");
        setSelectedTaskId(null);
      }}
    >
      Add Task
    </button>
  </div>
</div>

<div className="dropdown">
  <button className="dropdown-btn">
    Workforce ▾
  </button>

  <div className="dropdown-content">
    <button
      onClick={() => {
        setCurrentPage(
          "workforceManagement"
        );
      }}
    >
      Workforce Management
    </button>

    <button
      onClick={() => {
        setCurrentPage("workforce");
      }}
    >
      New Work Log
    </button>
  </div>
</div>
            
            {role === "Admin" && (
              <button onClick={() => setCurrentPage("adminPanel")}>
                Admin Panel
              </button>
            )}
            <button onClick={logout}>Logout</button>
          </nav>

          {currentPage === "landing" && (
            <LandingPage
              token={token}
              setCurrentPage={setCurrentPage}
            />
)}

          {currentPage === "dashboard" && !selectedTaskId && (
            <div>
              <div className="dashboard-top">
                <div className="dashboard-left">
                  <h2>Task Overview</h2>
                  <div className="summary-stats">
                    <p>Total Tasks: {tasks.length}</p>
                    <p>Finished: {tasks.filter(t => t.status === "Completed").length}</p>
                    <p>In Progress: {tasks.filter(t => t.status === "In Progress").length}</p>
                    <p>Not Started: {tasks.filter(t => t.status === "Open").length}</p>
                  </div>
                  <div className="date-filter">
                    <label>From: <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} /></label>
                    <label>To: <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} /></label>
                    <button onClick={applyDateFilter}>Apply</button>
                  </div>
                </div>
                <div className="dashboard-right">
                  <Pie data={chartData} options={{ maintainAspectRatio: false }} />
                </div>
              </div>
  <div className="export-container">
  <button
    className="export-btn"
    onClick={exportToExcel}
  >
    📊 Export Excel
  </button>
  <button
    className="export-btn"
    onClick={exportToPDF}
  >
    📄 Export PDF
  </button>
</div>
{/* ✅ Sorting Options */}
<div className="sort-container">
  <label>Sort by: </label>
  <select
    defaultValue="critical"   // ✅ default sorting is Critical First
    onChange={e => {
      const value = e.target.value;
      let sorted = [...tasks];
      if (value === "date") {
        sorted.sort((a, b) => new Date(b.addDate) - new Date(a.addDate));
      } else if (value === "status") {
        sorted.sort((a, b) => a.status.localeCompare(b.status));
      } else if (value === "critical") {
        sorted.sort((a, b) => (b.isCritical === true) - (a.isCritical === true));
      }
      setTasks(sorted);
    }}
  >
    <option value="critical">Critical First</option>
    <option value="date">Date</option>
    <option value="status">Status</option>
    <option value="">Default</option>
  </select>
</div>

{/* ✅ Search Container */}
<div className="search-container">
  <div className="search-fields">
    <input
      placeholder="Task name"
      value={filters.name}
      onChange={e => setFilters({ ...filters, name: e.target.value })}
    />
    <select
      value={filters.status}
      onChange={e => setFilters({ ...filters, status: e.target.value })}
    >
      <option value="">All statuses</option>
      <option value="Open">Open</option>
      <option value="In Progress">In Progress</option>
      <option value="Completed">Completed</option>
      <option value="On Hold">On Hold</option>
      <option value="Canceled">Canceled</option>
    </select>
    <input
      placeholder="Area"
      value={filters.area}
      onChange={e => setFilters({ ...filters, area: e.target.value })}
    />
    <input
      placeholder="Floor"
      value={filters.floor}
      onChange={e => setFilters({ ...filters, floor: e.target.value })}
    />
    <input
      placeholder="Room No."
      value={filters.roomNo}
      onChange={e => setFilters({ ...filters, roomNo: e.target.value })}
    />
  </div>

  <div className="search-actions">
    <button onClick={handleSearch}>Search</button>
    <button onClick={handleReset}>Reset</button>
  </div>
</div>

{/* ✅ Task List */}
<div className="task-list">
  {tasks.map(task => {
    const formattedDate = task.addDate
      ? new Date(task.addDate).toISOString().split("T")[0]
      : "";

    return (
      <div 
        key={task._id || task.id} 
        className={`task-card ${task.isCritical ? "critical" : ""}`}
      >
         {/* Image at top */}
        <div className="task-image">
          {Array.isArray(task.imageUrl) && task.imageUrl.length > 0 ? (
            <img src={task.imageUrl[0]} alt={task.title} />
          ) : Array.isArray(task.images) && task.images.length > 0 ? (
            <img src={task.images[0]} alt={task.title} />
          ) : task.imageUrl ? (
            <img src={task.imageUrl} alt={task.title} />
          ) : (
            <div className="placeholder">No Image</div>
          )}
        </div>


        {/* Info below */}
        <div className="task-info">
          <div className="task-meta">
            <span className="task-date">📅 {formattedDate}</span>
            <span className="task-room">Room {task.roomNo}</span>
          </div>

          <div className="task-header">
            <strong>{task.title}</strong>
            <span className={`status-badge ${task.status.toLowerCase().replace(" ", "-")}`}>
              {task.status}
            </span>
          </div>

          <p className="task-desc">{task.description}</p>

          {task.isCritical && <p className="critical-mark">⚠ Critical</p>}

          <button onClick={() => setSelectedTaskId(task._id)}>View</button>
        </div>
      </div>
    );
  })}
</div>

            </div>
          )}


          {/* ✅ TaskDetails when a task is selected */}
          {currentPage === "dashboard" && selectedTaskId && (
            <TaskDetails
              taskId={selectedTaskId}
              onBack={() => setSelectedTaskId(null)}
              setCurrentPage={setCurrentPage}
            />
          )}

          {/* ✅ AddTask */}
          {currentPage === "addTask" && (
            <AddTask 
              token={token} 
              onTaskAdded={(newTask) => {
                setTasks([...tasks, newTask]);
                setCurrentPage("dashboard");
              }} 
            />
          )}
          {/* ✅ Workforce managment */}
          {currentPage === "workforce" && (
            <WorkforceTracker
              token={token}
              editRecord={editingWorkRecord}
            />
          )}
           {/* ✅ Workforce managment */}
            {currentPage === "workforceManagement" && (
          <WorkforceManagement
          token={token}
            setCurrentPage={
              setCurrentPage
            }
          />
)}
          {/* ✅ Work force hisory */}
            {currentPage ===
              "workHistory" && (
            <WorkRecordHistory
              token={token}
              role={role}
              setWorkRecords={
                setWorkRecords
              }
              onViewRecord={record => {

                setSelectedWorkRecord(
                  record
                );

                setCurrentPage(
                  "workRecordDetails"
                );

              }}
              onEditRecord={record => {

                setEditingWorkRecord(
                  record
                );

                setCurrentPage(
                  "workforce"
                );

              }}
            />
            )}

          {/* ✅ Work force Report */}
            {currentPage ===
              "workforceReports" && (
              <WorkforceReports
                token={token}
              />
            )}
          {/* ✅ AdminPanel */}
          {currentPage === "adminPanel" && role === "Admin" && (
            <AdministrationCenter token={token} />
          )}
          
           {/* ✅ Work record details page */}
          {currentPage ===
            "workRecordDetails" && (

            <WorkRecordDetails
              record={
                selectedWorkRecord
              }

              records={workRecords}

              onSelectRecord={
                setSelectedWorkRecord
              }

              onBack={() =>
                setCurrentPage(
                  "workHistory"
                )
              }
            />

          )}
          {/* ✅ UpdateTask dedicated page */}
          {currentPage === "updateTask" && selectedTaskId && (
            <UpdateTask 
              taskId={selectedTaskId} 
              token={token} 
              onBack={() => setCurrentPage("dashboard")} 
            />
          )}
        </>
      )}
      
      <footer className="app-footer">
        <p>© {new Date().getFullYear()} Project Log Dashboard. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default App;
