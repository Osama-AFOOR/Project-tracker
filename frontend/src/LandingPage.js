// File: src/LandingPage.js

import React, { useEffect, useState } from "react";

const API_URL =
  process.env.REACT_APP_API_URL ||
  "http://localhost:5000";

function LandingPage({ token, setCurrentPage }) {
  const [activities, setActivities] = useState([]);
  const [role, setRole] = useState("");
  const [activitiesError, setActivitiesError] = useState("");

  // ================================
  // DECODE USER ROLE
  // ================================

  useEffect(() => {
    if (!token) {
      setRole("");
      setActivities([]);
      return;
    }

    try {
      const payload = JSON.parse(
        atob(token.split(".")[1])
      );

      setRole(payload.role || "");
    } catch (err) {
      console.error("Error decoding token:", err);
      setRole("");
      setActivities([]);
    }
  }, [token]);

  // ================================
  // FETCH ADMIN ACTIVITIES
  // ================================

  useEffect(() => {
    if (!token || role !== "Admin") {
      setActivities([]);
      setActivitiesError("");
      return;
    }

    const controller = new AbortController();

    const fetchActivities = async () => {
      try {
        setActivitiesError("");

        const response = await fetch(
          `${API_URL}/activities/all`,
          {
            headers: {
              Authorization: token
            },
            signal: controller.signal
          }
        );

        if (!response.ok) {
          throw new Error(
            `Failed to load activities (${response.status})`
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error(
            "Invalid activities response from server"
          );
        }

        setActivities(data);

      } catch (err) {
        if (err.name === "AbortError") return;

        console.error(
          "Error fetching activities:",
          err
        );

        setActivities([]);
        setActivitiesError(
          "Unable to load recent activities."
        );
      }
    };

    fetchActivities();

    return () => controller.abort();

  }, [token, role]);

  // ================================
  // LANDING PAGE
  // ================================

  return (
    <div className="landing-container">

      <h1>Welcome to Project Tracker</h1>

      <div className="card-container">

        {/* CARD 1: PROJECT DASHBOARD */}

        <div
          className="card"
          onClick={() =>
            setCurrentPage("dashboard")
          }
        >
          <h2>CMC06 Dashboard</h2>

          <p>
            View and manage all tasks
          </p>
        </div>

        {/* CARD 2: WORKFORCE MANAGEMENT */}

        <div
          className="card"
          onClick={() =>
            setCurrentPage("workforceManagement")
          }
        >
          <h2>👷 Workforce Management</h2>

          <p>
            Tasks, workforce logs,
            history and reports
          </p>
        </div>

        {/* CARD 3: ADMIN ACTIVITIES */}

        {role === "Admin" && (
          <div className="card">

            <h2>
              🕒 Recent Activities (All Users)
            </h2>

            {activitiesError ? (

              <p style={{ color: "#b42318" }}>
                {activitiesError}
              </p>

            ) : activities.length === 0 ? (

              <p>No recent activity</p>

            ) : (

              <ul>

                {activities.map((a, i) => (

                  <li key={a._id || i}>

                    <strong>
                      {a.userId?.username ||
                        "Unknown User"}
                    </strong>

                    {" "}

                    (
                    {a.userId?.role ||
                      "Unknown Role"}
                    )

                    {" → "}

                    {a.action}

                    {" - "}

                    {a.details}

                    {" ("}

                    {a.timestamp
                      ? new Date(
                          a.timestamp
                        ).toLocaleString()
                      : "Unknown date"}

                    {")"}

                  </li>

                ))}

              </ul>

            )}

          </div>
        )}

      </div>

    </div>
  );
}

export default LandingPage;