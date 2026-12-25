//frontend/src/WorkRecordHistory.js
import React, { useEffect, useMemo, useState } from "react";
import { jwtDecode } from "jwt-decode";
const API_BASE =
  process.env.REACT_APP_API_URL ||
  "http://localhost:5000";

export default function WorkRecordHistory({
  token,
  role,
  refreshKey = 0,
  onEditRecord,
  onViewRecord,
      setWorkRecords,
    onBackToDashboard
  }) {
  const currentUserId = (() => { try { return String(jwtDecode(token).id || ""); } catch { return ""; } })();
  const canEditRecord = record => role === "Admin" || (
    role === "Editor" && Boolean(currentUserId) &&
    String(record.createdBy?._id || record.createdBy || "") === currentUserId
  );
  const [records, setRecords] =
    useState([]);

  const [loading, setLoading] =
    useState(false);


  const [search, setSearch] =
    useState({
      owner: "",
      building: "",
      taskTitle: ""
    });

  useEffect(() => {
    loadRecords();
  }, [refreshKey]);

  const loadRecords =
    async () => {

      try {

        setLoading(true);

        const res =
          await fetch(
            `${API_BASE}/work-records`,
            {
              headers: {
                Authorization:
                  token
              }
            }
          );

        const data =
          await res.json();
          console.log("WORK RECORDS:", data);
            const recordsData =
              Array.isArray(data)
                ? data
                : [];

            setRecords(recordsData);

            if (setWorkRecords) {
              setWorkRecords(
                recordsData
              );
            }
                      if (
                        typeof window.setWorkRecords ===
                        "function"
                      ) {
                        window.setWorkRecords(data);
                      }

      } catch (err) {
  console.error(
    "History load error:",
    err
  );
} finally {

        setLoading(false);

      }
    };

  const deleteRecord =
    async id => {

      const confirmed =
        window.confirm(
          "Delete this work record?"
        );

      if (!confirmed)
        return;

      try {

        const res =
          await fetch(
            `${API_BASE}/work-records/${id}`,
            {
              method:
                "DELETE",

              headers: {
                Authorization:
                  token
              }
            }
          );

        if (!res.ok) {
          throw new Error(
            "Delete failed"
          );
        }

        await loadRecords();

      } catch (err) {

        console.error(err);

        alert(
          "Delete failed"
        );

      }
    };

  const filteredRecords =
    useMemo(() => {

      return records.filter(
        record => {

          const ownerMatch =
            search.owner === ""
              ? true
              : (
                  record.owner ||
                  ""
                )
                  .toLowerCase()
                  .includes(
                    search.owner.toLowerCase()
                  );

          const buildingMatch =
            search.building === ""
              ? true
              : (
                  record.building ||
                  ""
                )
                  .toLowerCase()
                  .includes(
                    search.building.toLowerCase()
                  );

          const titleMatch =
            search.taskTitle ===
            ""
              ? true
              : (
                  record.taskTitle ||
                  ""
                )
                  .toLowerCase()
                  .includes(
                    search.taskTitle.toLowerCase()
                  );

          return (
            ownerMatch &&
            buildingMatch &&
            titleMatch
          );
        }
      );

    }, [
      records,
      search
    ]);

  const stats =
    useMemo(() => {

      return {

        totalRecords:
          records.length,

        todayRecords:
          records.filter(
            r =>
              r.date &&
              new Date(
                r.date
              )
                .toISOString()
                .split("T")[0] ===
              new Date()
                .toISOString()
                .split("T")[0]
          ).length,

        buildings:
          new Set(
            records.map(
              r =>
                r.building
            )
          ).size,

        assignedResources:
          records.reduce(
            (sum, r) =>
              sum +
              (
                r.resources
                  ?.length || 0
              ),
            0
          )
      };

    }, [records]);

  const cardStyle = {
    background: "#fff",
    borderRadius: "12px",
    padding: "18px",
    boxShadow:
      "0 2px 8px rgba(0,0,0,.08)",
    textAlign:
      "center"
  };

  return (
    <div
      style={{
        marginTop: "30px"
      }}
    >
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 18 }}>
          <button type="button" onClick={onBackToDashboard} style={{ padding: "10px 16px", borderRadius: 8, cursor: "pointer" }}>
            Back to Workforce Dashboard
          </button>
          <h2 style={{ margin: 0 }}>Workforce History</h2>
        </div>

      <div
        style={{
          display: "grid",
          gap: "15px",
          gridTemplateColumns:
            "repeat(auto-fit,minmax(180px,1fr))"
        }}
      >
        <div style={cardStyle}>
          <h4>
            Total Records
          </h4>
          <h2>
            {
              stats.totalRecords
            }
          </h2>
        </div>

        <div style={cardStyle}>
          <h4>
            Today's Records
          </h4>
          <h2>
            {
              stats.todayRecords
            }
          </h2>
        </div>

        <div style={cardStyle}>
          <h4>
            Buildings
          </h4>
          <h2>
            {
              stats.buildings
            }
          </h2>
        </div>

        <div style={cardStyle}>
          <h4>
            Resources
          </h4>
          <h2>
            {
              stats.assignedResources
            }
          </h2>
        </div>
      </div>

      <div
        style={{
          marginTop: "25px",
          background:
            "#fff",
          padding: "20px",
          borderRadius:
            "12px"
        }}
      >
        <h3>
          Search Records
        </h3>

        <div
          style={{
            display: "grid",
            gap: "10px",
            gridTemplateColumns:
              "repeat(auto-fit,minmax(220px,1fr))"
          }}
        >
          <input
            placeholder="Owner"
            value={
              search.owner
            }
            onChange={e =>
              setSearch({
                ...search,
                owner:
                  e.target.value
              })
            }
          />

          <input
            placeholder="Building"
            value={
              search.building
            }
            onChange={e =>
              setSearch({
                ...search,
                building:
                  e.target.value
              })
            }
          />

          <input
            placeholder="Task Title"
            value={
              search.taskTitle
            }
            onChange={e =>
              setSearch({
                ...search,
                taskTitle:
                  e.target.value
              })
            }
          />
        </div>
      </div>

      <div
        style={{
          marginTop: "25px",
          background:
            "#fff",
          padding: "20px",
          borderRadius:
            "12px"
        }}
      >
        <h3>
          Work Record History
        </h3>

        {loading ? (
          <p>
            Loading...
          </p>
        ) : (
          Array.isArray(filteredRecords) &&
            filteredRecords.map(
            record => (
              <div
                key={
                  record._id
                }
                style={{
                  border:
                    "1px solid #ddd",
                  borderRadius:
                    "10px",
                  padding:
                    "15px",
                  marginBottom:
                    "12px"
                }}
              >
                <h4>
                  {
                    record.taskTitle
                  }
                </h4>

                <p>
                  👤 Owner:
                  {" "}
                  {
                    record.owner
                  }
                </p>

                <p>
                  🏢 Building:
                  {" "}
                  {
                    record.building
                  }
                </p>

                <p>
                  📅
                  {" "}
                  {
                    record.date
                      ? new Date(
                          record.date
                        )
                          .toISOString()
                          .split("T")[0]
                      : ""
                  }
                </p>

                <div
                  style={{
                    display:
                      "flex",
                    gap:
                      "10px"
                  }}
                >
                <button
                  onClick={() =>
                    onViewRecord &&
                    onViewRecord(record, filteredRecords)
                  }
                >
                  View
                </button>

                {canEditRecord(record) && (
                  <button onClick={() => onEditRecord && onEditRecord(record)}>Edit</button>
                )}

                  {role ===
                    "Admin" && (
                    <button
                      style={{
                        background:
                          "#dc3545",
                        color:
                          "#fff"
                      }}
                      onClick={() =>
                        deleteRecord(
                          record._id
                        )
                      }
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            )
          )
        )}
      </div>

      
    </div>
  );
}