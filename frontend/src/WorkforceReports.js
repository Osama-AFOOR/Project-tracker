import React, { useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const API_URL =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

const today = () => {
  const now = new Date();
  const local = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  );
  return local.toISOString().slice(0, 10);
};

const text = (value) => {
  if (value === null || value === undefined) return "";

  if (typeof value === "object") {
    return String(value.name || value._id || "");
  }

  return String(value);
};

const getId = (value) => {
  if (!value) return "";

  if (typeof value === "object") {
    return String(value._id || value.id || "");
  }

  return String(value);
};

const dateKey = (value) => {
  if (!value) return "";

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ""
    : date.toISOString().slice(0, 10);
};

const formatDate = (value) => {
  if (!value) return "";

  const parts = value.split("-");

  if (parts.length !== 3) return value;

  const [year, month, day] = parts;

  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  return `${day}-${months[Number(month) - 1] || month}-${year}`;
};

const safeFileName = (value) =>
  text(value).replace(/[\\/:*?"<>|]/g, "_");

const normalizePhotos = (photos) => {
  if (!photos) return [];

  let values = photos;

  if (typeof values === "string") {
    try {
      values = JSON.parse(values);
    } catch {
      values = values
        .replace(/^\s*\[/, "")
        .replace(/\]\s*$/, "")
        .split(",");
    }
  }

  if (!Array.isArray(values)) return [];

  return values
    .map((photo) => {
      if (typeof photo === "string") {
        return photo.trim().replace(/^["']|["']$/g, "");
      }

      return text(photo?.url || photo?.secure_url);
    })
    .filter((url) => /^https?:\/\//i.test(url));
};

const groupByDate = (rows) => {
  const grouped = {};

  [...rows]
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.time.localeCompare(b.time)
    )
    .forEach((row) => {
      if (!grouped[row.date]) grouped[row.date] = [];
      grouped[row.date].push(row);
    });

  return grouped;
};

const countStatus = (rows, status) =>
  rows.filter(
    (row) =>
      text(row.status).toLowerCase() === status.toLowerCase()
  ).length;

const uniqueCount = (rows, field) =>
  new Set(
    rows
      .map((row) => text(row[field]).trim())
      .filter(Boolean)
  ).size;

const RESOURCE_COLUMNS = [
  { key: "time", label: "Time" },
  { key: "activity", label: "Activity" },
  { key: "resourceNames", label: "Resources" },
  { key: "progress", label: "Progress" },
  { key: "discipline", label: "Discipline" },
  { key: "owner", label: "Owner" },
  { key: "status", label: "Status" },
  { key: "comments", label: "Comments" },
  { key: "photos", label: "Photos" }
];

const ACTIVITY_COLUMNS = [
  { key: "time", label: "Time" },
  { key: "activity", label: "Activity" },
  { key: "resourceNames", label: "Resources" },
  { key: "discipline", label: "Discipline" },
  { key: "owner", label: "Owner" },
  { key: "building", label: "Building" },
  { key: "area", label: "Area" },
  { key: "room", label: "Room" },
  { key: "status", label: "Status" },
  { key: "progress", label: "Progress" },
  { key: "comments", label: "Comments" },
  { key: "photos", label: "Photos" }
];

const displayValue = (row, key) => {
  if (key === "photos") {
    return `${row.photos.length} photo(s)`;
  }

  const value = text(row[key]);

  return key === "progress" && value !== ""
    ? `${value}%`
    : value;
};

const loadImage = (url) =>
  new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";

    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");

        const maxSize = 900;
        const scale = Math.min(
          1,
          maxSize / Math.max(image.width, image.height)
        );

        canvas.width = Math.max(
          1,
          Math.round(image.width * scale)
        );

        canvas.height = Math.max(
          1,
          Math.round(image.height * scale)
        );

        const context = canvas.getContext("2d");

        context.drawImage(
          image,
          0,
          0,
          canvas.width,
          canvas.height
        );

        resolve({
          data: canvas.toDataURL("image/jpeg", 0.75),
          width: canvas.width,
          height: canvas.height
        });
      } catch {
        resolve(null);
      }
    };

    image.onerror = () => resolve(null);

    image.src = url;
  });

const downloadExcel = async ({
  title,
  filename,
  grouped,
  columns,
  details = []
}) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Report");

  const lastColumn = columns.length;

  sheet.mergeCells(1, 1, 1, lastColumn);

  const titleCell = sheet.getCell(1, 1);

  titleCell.value = title;
  titleCell.font = {
    bold: true,
    size: 16,
    color: { argb: "FFFFFFFF" }
  };

  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "17365D" }
  };

  titleCell.alignment = {
    horizontal: "center",
    vertical: "middle"
  };

  sheet.getRow(1).height = 30;
  sheet.addRow([]);

  details.forEach(([label, value]) => {
    const row = sheet.addRow([label, text(value)]);
    row.getCell(1).font = { bold: true };
  });

  sheet.addRow([]);

  const header = sheet.addRow(
    columns.map((column) => column.label)
  );

  header.font = {
    bold: true,
    color: { argb: "FFFFFFFF" }
  };

  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "4472C4" }
  };

  Object.entries(grouped).forEach(([date, rows]) => {
    const dateRow = sheet.addRow([formatDate(date)]);

    sheet.mergeCells(
      dateRow.number,
      1,
      dateRow.number,
      lastColumn
    );

    dateRow.font = {
      bold: true,
      color: { argb: "FFFFFFFF" }
    };

    dateRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "305496" }
    };

    rows.forEach((row) => {
      const excelRow = sheet.addRow(
        columns.map((column) => {
          if (column.key === "photos") {
            return `${row.photos.length} photo(s)`;
          }

          return displayValue(row, column.key);
        })
      );

      excelRow.alignment = {
        vertical: "top",
        wrapText: true
      };

      if (row.photos.length) {
        row.photos.forEach((url, index) => {
          const photoRow = sheet.addRow([]);

          const cell = photoRow.getCell(2);

          cell.value = {
            text: `Photo ${index + 1} - Open Image`,
            hyperlink: url,
            tooltip: url
          };

          cell.font = {
            color: { argb: "0563C1" },
            underline: true
          };
        });
      }
    });

    const totalRow = sheet.addRow([
      `Daily Activities: ${rows.length}`
    ]);

    totalRow.font = { bold: true };

    sheet.addRow([]);
  });

  if (!Object.keys(grouped).length) {
    sheet.addRow([
      "No activities found for the selected filters."
    ]);
  }

  sheet.columns.forEach((column, index) => {
    const key = columns[index]?.key;

    column.width =
      key === "activity" ||
      key === "comments" ||
      key === "resourceNames"
        ? 45
        : 22;
  });

  const buffer = await workbook.xlsx.writeBuffer();

  saveAs(
    new Blob([buffer], {
      type:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }),
    filename
  );
};

const downloadPDF = async ({
  title,
  filename,
  grouped,
  columns,
  details = []
}) => {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4"
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 10;

  let currentY = 15;

  const ensureSpace = (height) => {
    if (currentY + height > pageHeight - 15) {
      doc.addPage();
      currentY = 15;
    }
  };

  doc.setFontSize(16);
  doc.setTextColor(23, 54, 93);
  doc.text(title, margin, currentY);

  currentY += 10;

  doc.setFontSize(9);
  doc.setTextColor(50);

  details.forEach(([label, value]) => {
    const line = `${label}: ${text(value)}`;

    const wrapped = doc.splitTextToSize(
      line,
      pageWidth - margin * 2
    );

    ensureSpace(wrapped.length * 5);

    doc.text(wrapped, margin, currentY);

    currentY += wrapped.length * 5;
  });

  currentY += 5;

  const entries = Object.entries(grouped);

  if (!entries.length) {
    doc.text(
      "No activities found for the selected filters.",
      margin,
      currentY
    );
  }

  for (const [date, rows] of entries) {
    ensureSpace(20);

    doc.setFillColor(48, 84, 150);

    doc.rect(
      margin,
      currentY,
      pageWidth - margin * 2,
      8,
      "F"
    );

    doc.setTextColor(255);
    doc.setFontSize(10);

    doc.text(
      formatDate(date),
      margin + 3,
      currentY + 5.5
    );

    doc.setTextColor(0);

    currentY += 10;

    const tableColumns = columns.filter(
      (column) => column.key !== "photos"
    );

    autoTable(doc, {
      startY: currentY,
      margin: {
        left: margin,
        right: margin
      },
      head: [
        tableColumns.map((column) => column.label)
      ],
      body: rows.map((row) =>
        tableColumns.map((column) =>
          displayValue(row, column.key)
        )
      ),
      theme: "grid",
      styles: {
        fontSize: tableColumns.length > 8 ? 6 : 8,
        cellPadding: 2,
        overflow: "linebreak",
        valign: "top"
      },
      headStyles: {
        fillColor: [68, 114, 196],
        textColor: 255
      },
      alternateRowStyles: {
        fillColor: [245, 248, 252]
      }
    });

    currentY =
      (doc.lastAutoTable?.finalY || currentY) + 8;

    // Photo appendix for every activity in the day.
    for (const row of rows) {
      if (!row.photos.length) continue;

      ensureSpace(20);

      doc.setFontSize(10);
      doc.setTextColor(23, 54, 93);

      const activityTitle = doc.splitTextToSize(
        `Photos: ${row.activity}`,
        pageWidth - margin * 2
      );

      ensureSpace(activityTitle.length * 5 + 5);

      doc.text(activityTitle, margin, currentY);

      currentY += activityTitle.length * 5 + 4;

      let imageX = margin;

      for (let index = 0; index < row.photos.length; index++) {
        const url = row.photos[index];

        const image = await loadImage(url);

        const boxWidth = 60;
        const boxHeight = 45;

        if (imageX + boxWidth > pageWidth - margin) {
          imageX = margin;
          currentY += boxHeight + 10;
        }

        ensureSpace(boxHeight + 8);

        if (image) {
          const ratio = Math.min(
            boxWidth / image.width,
            boxHeight / image.height
          );

          const width = image.width * ratio;
          const height = image.height * ratio;

          doc.addImage(
            image.data,
            "JPEG",
            imageX,
            currentY,
            width,
            height
          );
        } else {
          doc.setDrawColor(180);
          doc.rect(
            imageX,
            currentY,
            boxWidth,
            boxHeight
          );

          doc.setFontSize(8);
          doc.setTextColor(0);

          doc.text(
            "Open photo",
            imageX + 3,
            currentY + 10
          );
        }

        doc.link(
          imageX,
          currentY,
          boxWidth,
          boxHeight,
          { url }
        );

        doc.setFontSize(8);
        doc.setTextColor(50);

        doc.text(
          `Photo ${index + 1}`,
          imageX,
          currentY + boxHeight + 4
        );

        imageX += boxWidth + 6;
      }

      currentY += 55;
    }

    ensureSpace(10);

    doc.setFontSize(9);
    doc.setTextColor(0);

    doc.text(
      `Daily Activities: ${rows.length}`,
      margin,
      currentY
    );

    currentY += 12;
  }

  const pages = doc.getNumberOfPages();

  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);

    doc.setFontSize(8);
    doc.setTextColor(110);

    doc.text(
      `Page ${page} of ${pages}`,
      pageWidth - margin,
      pageHeight - 5,
      { align: "right" }
    );
  }

  doc.save(filename);
};

export default function WorkforceReports({ token }) {
  const [resources, setResources] = useState([]);
  const [records, setRecords] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const [reportType, setReportType] = useState("daily");

  const [selectedDate, setSelectedDate] = useState(today());
  const [fromDate, setFromDate] = useState(today());
  const [toDate, setToDate] = useState(today());

  const [selectedResource, setSelectedResource] = useState("");

  const [ownerFilter, setOwnerFilter] = useState("");
  const [disciplineFilter, setDisciplineFilter] = useState("");
  const [buildingFilter, setBuildingFilter] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setError("");

      try {
        const [resourcesRes, recordsRes] = await Promise.all([
          fetch(`${API_URL}/resources`, {
            headers: { Authorization: token }
          }),
          fetch(`${API_URL}/work-records`, {
            headers: { Authorization: token }
          })
        ]);

        if (!resourcesRes.ok || !recordsRes.ok) {
          throw new Error("Unable to load workforce data.");
        }

        const [resourcesData, recordsData] = await Promise.all([
          resourcesRes.json(),
          recordsRes.json()
        ]);

        if (
          !Array.isArray(resourcesData) ||
          !Array.isArray(recordsData)
        ) {
          throw new Error(
            "Unexpected response from the server."
          );
        }

        if (!cancelled) {
          setResources(resourcesData);
          setRecords(recordsData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Failed to load reports."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const resourceMap = useMemo(() => {
    const map = {};

    resources.forEach((resource) => {
      map[getId(resource)] = text(resource.name);
    });

    return map;
  }, [resources]);

  const allActivities = useMemo(() => {
    const rows = [];

    records.forEach((record) => {
      const date = dateKey(record.date);

      (record.activities || []).forEach(
        (activity, index) => {
          const resourceIds = Array.isArray(activity.resources)
            ? activity.resources.map(getId)
            : [];

          const resourceNames = resourceIds
            .map((id) => resourceMap[id] || id)
            .filter(Boolean);

          rows.push({
            id:
              `${getId(record)}-${getId(activity) || index}`,
            date,
            time:
              `${text(activity.fromTime)} - ${text(activity.toTime)}`,
            activity: text(activity.activity),
            discipline: text(activity.discipline),
            owner: text(record.owner),
            building: text(record.building),
            area: text(record.area),
            room: text(record.roomNo),
            status: text(activity.status),
            progress: activity.progress ?? "",
            comments: text(activity.comments),
            resources: resourceIds,
            resourceNames: resourceNames.join(", "),
            photos: normalizePhotos(activity.photos)
          });
        }
      );
    });

    return rows;
  }, [records, resourceMap]);

  const resourceReportData = useMemo(() => {
    if (!selectedResource) return null;

    const resource = resources.find(
      (item) => getId(item) === selectedResource
    );

    if (!resource) return null;

    const rows = allActivities.filter((activity) => {
      const inRange =
        reportType === "daily"
          ? activity.date === selectedDate
          : activity.date >= fromDate &&
            activity.date <= toDate;

      const assigned = activity.resources.includes(
        selectedResource
      );

      return inRange && assigned;
    });

    return {
      resource,
      rows,
      groupedDays: groupByDate(rows),
      completed: countStatus(rows, "Completed"),
      ongoing: countStatus(rows, "Ongoing"),
      blocked: countStatus(rows, "Blocked")
    };
  }, [
    selectedResource,
    resources,
    allActivities,
    reportType,
    selectedDate,
    fromDate,
    toDate
  ]);

  const activityReportData = useMemo(() => {
    const matches = (value, filter) =>
      !filter ||
      text(value)
        .toLowerCase()
        .includes(filter.trim().toLowerCase());

    const filteredActivities = allActivities.filter(
      (activity) =>
        activity.date >= fromDate &&
        activity.date <= toDate &&
        matches(activity.owner, ownerFilter) &&
        matches(activity.discipline, disciplineFilter) &&
        matches(activity.building, buildingFilter) &&
        matches(activity.area, areaFilter) &&
        matches(activity.room, roomFilter)
    );

    return {
      filteredActivities,
      groupedActivities: groupByDate(filteredActivities),
      totalActivities: filteredActivities.length,
      totalOwners: uniqueCount(filteredActivities, "owner"),
      totalBuildings: uniqueCount(filteredActivities, "building"),
      totalDisciplines: uniqueCount(
        filteredActivities,
        "discipline"
      ),
      completed: countStatus(
        filteredActivities,
        "Completed"
      ),
      ongoing: countStatus(
        filteredActivities,
        "Ongoing"
      ),
      blocked: countStatus(
        filteredActivities,
        "Blocked"
      )
    };
  }, [
    allActivities,
    fromDate,
    toDate,
    ownerFilter,
    disciplineFilter,
    buildingFilter,
    areaFilter,
    roomFilter
  ]);

  const isActivityReport = reportType === "activities";

  const activeData = isActivityReport
    ? activityReportData
    : resourceReportData;

  const reportTitle =
    reportType === "daily"
      ? "DAILY ENGINEERING ACTIVITY TRACKER"
      : reportType === "period"
        ? "RESOURCE PERIOD REPORT"
        : "ACTIVITY REGISTER REPORT";

  const exportDetails = isActivityReport
    ? [
        ["From Date", fromDate],
        ["To Date", toDate],
        ["Owner", ownerFilter || "All"],
        ["Discipline", disciplineFilter || "All"],
        ["Building", buildingFilter || "All"],
        ["Area", areaFilter || "All"],
        ["Room", roomFilter || "All"]
      ]
    : [
        [
          reportType === "daily" ? "Date" : "From Date",
          reportType === "daily" ? selectedDate : fromDate
        ],
        ...(reportType === "period"
          ? [["To Date", toDate]]
          : []),
        [
          "Resource",
          resourceReportData?.resource?.name || ""
        ],
        [
          "Trade",
          resourceReportData?.resource?.trade || ""
        ],
        [
          "Company",
          resourceReportData?.resource?.company || ""
        ],
        [
          "Level",
          resourceReportData?.resource?.level || ""
        ]
      ];

  const getExportConfig = (extension) => ({
    title: reportTitle,
    filename:
      safeFileName(
        `${
          isActivityReport
            ? "ActivityRegister"
            : reportType === "period"
              ? "ResourcePeriod"
              : "DailyTracker"
        }_${
          isActivityReport
            ? `${fromDate}_${toDate}`
            : `${
                resourceReportData?.resource?.name ||
                "Resource"
              }_${
                reportType === "daily"
                  ? selectedDate
                  : `${fromDate}_${toDate}`
              }`
        }`
      ) + `.${extension}`,
    grouped: isActivityReport
      ? activityReportData.groupedActivities
      : resourceReportData.groupedDays,
    columns: isActivityReport
      ? ACTIVITY_COLUMNS
      : RESOURCE_COLUMNS,
    details: exportDetails
  });

  const exportToExcel = async () => {
    if (!activeData || exporting) return;

    setExporting(true);

    try {
      await downloadExcel(getExportConfig("xlsx"));
    } catch (err) {
      console.error(err);
      window.alert(
        "Excel export failed. Please try again."
      );
    } finally {
      setExporting(false);
    }
  };

  const exportToPDF = async () => {
    if (!activeData || exporting) return;

    setExporting(true);

    try {
      await downloadPDF(getExportConfig("pdf"));
    } catch (err) {
      console.error(err);
      window.alert(
        "PDF export failed. Please try again."
      );
    } finally {
      setExporting(false);
    }
  };

  const styles = {
    page: {
      padding: "20px",
      background: "#f5f7fb",
      minHeight: "100%",
      color: "#243247"
    },
    card: {
      background: "#fff",
      borderRadius: "12px",
      padding: "20px",
      marginBottom: "20px",
      boxShadow:
        "0 2px 8px rgba(0,0,0,.06)"
    },
    grid: {
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit,minmax(min(100%,220px),1fr))",
      gap: "15px"
    },
    field: {
      width: "100%",
      padding: "10px",
      border: "1px solid #cbd5e1",
      borderRadius: "7px",
      boxSizing: "border-box",
      background: "#fff",
      color: "#243247"
    },
    label: {
      display: "block",
      fontSize: "13px",
      fontWeight: 600,
      marginBottom: "6px"
    },
    button: {
      padding: "10px 16px",
      border: "none",
      borderRadius: "7px",
      background: "#245a91",
      color: "#fff",
      cursor: "pointer",
      fontWeight: 600
    },
    stat: {
      padding: "16px",
      background: "#f1f5fb",
      border: "1px solid #e2e8f0",
      borderRadius: "10px"
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: "13px"
    },
    cell: {
      padding: "10px",
      borderBottom: "1px solid #e2e8f0",
      textAlign: "left",
      verticalAlign: "top",
      overflowWrap: "anywhere"
    }
  };

  const renderField = (
    label,
    value,
    setter,
    type = "text"
  ) => (
    <div>
      <label style={styles.label}>{label}</label>

      <input
        type={type}
        value={value}
        onChange={(e) => setter(e.target.value)}
        style={styles.field}
      />
    </div>
  );

  const renderStats = (items) => (
    <div
      style={{
        ...styles.grid,
        marginTop: "22px"
      }}
    >
      {items.map(([label, value]) => (
        <div key={label} style={styles.stat}>
          <div
            style={{
              fontSize: "13px",
              color: "#64748b",
              fontWeight: 600
            }}
          >
            {label}
          </div>

          <div
            style={{
              fontSize: "28px",
              fontWeight: 700,
              color: "#17365d",
              marginTop: "8px"
            }}
          >
            {value}
          </div>
        </div>
      ))}
    </div>
  );

  const renderPhotos = (photos) => {
    if (!photos.length) {
      return (
        <span style={{ color: "#94a3b8" }}>
          No photos
        </span>
      );
    }

    return (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px",
          minWidth: "150px"
        }}
      >
        {photos.map((url, index) => (
          <a
            key={`${url}-${index}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={`Open Photo ${index + 1}`}
          >
            <img
              src={url}
              alt={`Activity photo ${index + 1}`}
              loading="lazy"
              style={{
                width: "65px",
                height: "65px",
                objectFit: "cover",
                borderRadius: "6px",
                border: "1px solid #cbd5e1"
              }}
            />
          </a>
        ))}
      </div>
    );
  };

  const renderGroupedTable = (grouped, columns) => {
    const entries = Object.entries(grouped);

    if (!entries.length) {
      return (
        <div
          style={{
            padding: "30px",
            textAlign: "center",
            background: "#f8fafc",
            borderRadius: "8px",
            color: "#64748b"
          }}
        >
          No activities found for the selected filters.
        </div>
      );
    }

    return entries.map(([date, activities]) => (
      <div
        key={date}
        style={{ marginBottom: "25px" }}
      >
        <div
          style={{
            background: "#305496",
            color: "#fff",
            padding: "12px",
            fontWeight: 700,
            borderRadius: "8px 8px 0 0"
          }}
        >
          {formatDate(date)}
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={styles.table}>
            <thead>
              <tr
                style={{
                  background: "#eaf0f8"
                }}
              >
                {columns.map((column) => (
                  <th
                    key={column.key}
                    style={{
                      ...styles.cell,
                      whiteSpace: "nowrap"
                    }}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {activities.map((row) => (
                <tr key={row.id}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      style={styles.cell}
                    >
                      {column.key === "photos"
                        ? renderPhotos(row.photos)
                        : displayValue(
                            row,
                            column.key
                          )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div
          style={{
            background: "#f1f5f9",
            padding: "12px",
            border: "1px solid #e2e8f0",
            borderRadius: "0 0 8px 8px",
            fontSize: "13px"
          }}
        >
          <strong>Daily Activities:</strong>{" "}
          {activities.length}
        </div>
      </div>
    ));
  };

  const invalidRange =
    reportType !== "daily" && fromDate > toDate;

  return (
    <div style={styles.page}>
      <h1
        style={{
          color: "#17365d",
          marginTop: 0
        }}
      >
        Workforce Reports
      </h1>

      <div style={styles.card}>
        <h2 style={{ marginTop: 0 }}>
          Report Configuration
        </h2>

        <div style={styles.grid}>
          <div>
            <label style={styles.label}>
              Report Type
            </label>

            <select
              value={reportType}
              onChange={(e) =>
                setReportType(e.target.value)
              }
              style={styles.field}
            >
              <option value="daily">
                Daily Report
              </option>

              <option value="period">
                Period Report
              </option>

              <option value="activities">
                Activity Register Report
              </option>
            </select>
          </div>

          {reportType === "daily" ? (
            renderField(
              "Date",
              selectedDate,
              setSelectedDate,
              "date"
            )
          ) : (
            <>
              {renderField(
                "From Date",
                fromDate,
                setFromDate,
                "date"
              )}

              {renderField(
                "To Date",
                toDate,
                setToDate,
                "date"
              )}
            </>
          )}

          {!isActivityReport && (
            <div>
              <label style={styles.label}>
                Resource
              </label>

              <select
                value={selectedResource}
                onChange={(e) =>
                  setSelectedResource(
                    e.target.value
                  )
                }
                style={styles.field}
              >
                <option value="">
                  Select Resource
                </option>

                {resources.map((resource) => (
                  <option
                    key={resource._id}
                    value={resource._id}
                  >
                    {resource.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isActivityReport && (
            <>
              {renderField(
                "Owner",
                ownerFilter,
                setOwnerFilter
              )}

              <div>
                <label style={styles.label}>
                  Discipline
                </label>

                <select
                  value={disciplineFilter}
                  onChange={(e) =>
                    setDisciplineFilter(
                      e.target.value
                    )
                  }
                  style={styles.field}
                >
                  <option value="">
                    All Disciplines
                  </option>

                  {[
                    ...new Set(
                      allActivities
                        .map(
                          (activity) =>
                            activity.discipline
                        )
                        .filter(Boolean)
                    )
                  ]
                    .sort()
                    .map((discipline) => (
                      <option
                        key={discipline}
                        value={discipline}
                      >
                        {discipline}
                      </option>
                    ))}
                </select>
              </div>

              {renderField(
                "Building",
                buildingFilter,
                setBuildingFilter
              )}

              {renderField(
                "Area",
                areaFilter,
                setAreaFilter
              )}

              {renderField(
                "Room",
                roomFilter,
                setRoomFilter
              )}
            </>
          )}
        </div>

        {invalidRange && (
          <p style={{ color: "#b91c1c" }}>
            From Date must be earlier than or equal
            to To Date.
          </p>
        )}

        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            marginTop: "20px"
          }}
        >
          <button
            type="button"
            onClick={exportToExcel}
            disabled={
              loading ||
              exporting ||
              invalidRange ||
              !activeData
            }
            style={{
              ...styles.button,
              opacity:
                loading ||
                exporting ||
                invalidRange ||
                !activeData
                  ? 0.5
                  : 1
            }}
          >
            {exporting
              ? "Exporting..."
              : "Export Excel"}
          </button>

          <button
            type="button"
            onClick={exportToPDF}
            disabled={
              loading ||
              exporting ||
              invalidRange ||
              !activeData
            }
            style={{
              ...styles.button,
              background: "#18745b",
              opacity:
                loading ||
                exporting ||
                invalidRange ||
                !activeData
                  ? 0.5
                  : 1
            }}
          >
            Export PDF
          </button>
        </div>
      </div>

      {loading && (
        <div style={styles.card}>
          Loading workforce data...
        </div>
      )}

      {error && (
        <div
          style={{
            ...styles.card,
            color: "#b91c1c"
          }}
        >
          {error}
        </div>
      )}

      {!loading &&
        !error &&
        !invalidRange &&
        !activeData && (
          <div style={styles.card}>
            Please select a resource to display
            the report.
          </div>
        )}

      {!loading &&
        !error &&
        !invalidRange &&
        activeData && (
          <div style={styles.card}>
            <h2
              style={{
                textAlign: "center",
                color: "#17365d",
                marginTop: 0
              }}
            >
              {reportTitle}
            </h2>

            {!isActivityReport && (
              <div
                style={{
                  ...styles.grid,
                  padding: "15px",
                  background: "#f8fafc",
                  borderRadius: "8px",
                  marginBottom: "20px"
                }}
              >
                <div>
                  <strong>Resource:</strong>{" "}
                  {resourceReportData.resource.name}
                </div>

                <div>
                  <strong>Trade:</strong>{" "}
                  {resourceReportData.resource.trade}
                </div>

                <div>
                  <strong>Company:</strong>{" "}
                  {resourceReportData.resource.company}
                </div>

                <div>
                  <strong>Level:</strong>{" "}
                  {resourceReportData.resource.level}
                </div>

                <div>
                  <strong>
                    {reportType === "daily"
                      ? "Date:"
                      : "Period:"}
                  </strong>{" "}
                  {reportType === "daily"
                    ? formatDate(selectedDate)
                    : `${formatDate(
                        fromDate
                      )} to ${formatDate(toDate)}`}
                </div>
              </div>
            )}

            {isActivityReport && (
              <p
                style={{
                  textAlign: "center",
                  color: "#64748b"
                }}
              >
                {formatDate(fromDate)} to{" "}
                {formatDate(toDate)}
              </p>
            )}

            {isActivityReport
              ? renderStats([
                  [
                    "Total Activities",
                    activityReportData.totalActivities
                  ],
                  [
                    "Owners",
                    activityReportData.totalOwners
                  ],
                  [
                    "Buildings",
                    activityReportData.totalBuildings
                  ],
                  [
                    "Disciplines",
                    activityReportData.totalDisciplines
                  ],
                  [
                    "Completed",
                    activityReportData.completed
                  ],
                  [
                    "Ongoing",
                    activityReportData.ongoing
                  ],
                  [
                    "Blocked",
                    activityReportData.blocked
                  ]
                ])
              : renderStats([
                  [
                    "Activities",
                    resourceReportData.rows.length
                  ],
                  [
                    "Completed",
                    resourceReportData.completed
                  ],
                  [
                    "Ongoing",
                    resourceReportData.ongoing
                  ],
                  [
                    "Blocked",
                    resourceReportData.blocked
                  ]
                ])}

            <div style={{ marginTop: "25px" }}>
              {isActivityReport
                ? renderGroupedTable(
                    activityReportData.groupedActivities,
                    ACTIVITY_COLUMNS
                  )
                : renderGroupedTable(
                    resourceReportData.groupedDays,
                    RESOURCE_COLUMNS
                  )}
            </div>
          </div>
        )}
    </div>
  );
}