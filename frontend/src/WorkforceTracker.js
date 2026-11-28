//frontend/src/WorkforceTracker.js
import React, { useEffect, useState } from "react";
const API_BASE =
  process.env.REACT_APP_API_URL ||
  "http://localhost:5000";

const STATUS_OPTIONS = [
  "Ongoing",
  "Completed",
  "Blocked"
];


export default function WorkforceTracker({ token, editRecord }) {
  const [resources, setResources] = useState([]);
  const [owners, setOwners] = useState([]);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [record, setRecord] = useState({
    date: new Date()
      .toISOString()
      .split("T")[0],

    owner: "",

    building: "",
    area: "",
    floor: "",
    roomNo: "",

    taskTitle: "",
    taskDescription: "",

    resources: [],

    activities: [
      {
        fromTime: "",
        duration: 1,
        toTime: "",
        activity: "",
        discipline: "",
        progress: 0,
        status: "Ongoing",
        comments: "",
        photos: []
      }
    ]
  });

  useEffect(() => {
    loadResources();
    loadOwners();
  }, []);
useEffect(() => {

  if (!editRecord)
    return;

  setEditingId(
    editRecord._id
  );

  setRecord({
    ...editRecord
  });

}, [editRecord]);
  const loadResources = async () => {
    try {
      const res = await fetch(
        `${API_BASE}/resources`,
        {
          headers: {
            Authorization: token
          }
        }
      );

      const data = await res.json();

      setResources(
        Array.isArray(data)
          ? data
          : []
      );
    } catch (err) {
      console.error(err);
    }
  };

  const loadOwners = async () => {

  try {

    const res =
      await fetch(
        `${API_BASE}/owners`,
        {
          headers: {
            Authorization:
              token
          }
        }
      );

    const data =
      await res.json();

    setOwners(
      Array.isArray(data)
        ? data
        : []
    );

  } catch (err) {

    console.error(err);

  }

};

  const toggleResource = resourceId => {
    setRecord(prev => {

      const exists =
        prev.resources.includes(
          resourceId
        );

      return {
        ...prev,

        resources: exists
          ? prev.resources.filter(
              r => r !== resourceId
            )
          : [
              ...prev.resources,
              resourceId
            ]
      };
    });
  };

  const addActivity = () => {
    setRecord(prev => ({
      ...prev,

      activities: [
        ...prev.activities,
        {
          fromTime: "",
          duration: 1,
          toTime: "",
          activity: "",
          discipline: "",
          resources: [],
          progress: 0,
          status: "Ongoing",
          comments: "",
          photos: []
        }
      ]
    }));
  };

  const removeActivity = index => {

    if (
      record.activities.length === 1
    ) {
      return;
    }

    const updated = [
      ...record.activities
    ];

    updated.splice(index, 1);

    setRecord({
      ...record,
      activities: updated
    });
  };
  const calculateEndTime = (
    startTime,
    duration
  ) => {

    if (!startTime)
      return "";

    const [
      hours,
      minutes
    ] = startTime
      .split(":")
      .map(Number);

    const start =
      new Date();

    start.setHours(
      hours,
      minutes,
      0,
      0
    );

    start.setMinutes(
      start.getMinutes() +
        Number(duration || 0) *
          60
    );

    return `${String(
      start.getHours()
    ).padStart(2, "0")}:${String(
      start.getMinutes()
    ).padStart(2, "0")}`;
  };
  const updateActivity = (
    index,
    field,
    value
  ) => {

    const updated = [
      ...(record.activities || [])
    ];

    if (!updated[index]) {
      console.error(
        "Activity not found",
        index
      );
      return;
    }

    updated[index] = {
      ...updated[index],
      [field]: value
    };

    if (
      field === "fromTime" ||
      field === "duration"
    ) {
      updated[index].toTime =
        calculateEndTime(
          updated[index].fromTime,
          updated[index].duration
        );
    }

    setRecord(prev => ({
      ...prev,
      activities: updated
    }));

  };

      
const toggleActivityResource = (
  activityIndex,
  resourceId
) => {

  const updated = [
    ...record.activities
  ];

  const resources =
    updated[activityIndex]
      .resources || [];

  const exists =
    resources.some(
      r =>
        (r._id || r) ===
        resourceId
    );

  updated[
    activityIndex
  ].resources = exists
    ? resources.filter(
        r =>
          (r._id || r) !==
          resourceId
      )
    : [
        ...resources,
        resourceId
      ];

  setRecord({
    ...record,
    activities: updated
  });

};
  
  const uploadImage =
    async file => {

      const formData =
        new FormData();

      formData.append(
        "image",
        file
      );

      const response =
        await fetch(
          `${API_BASE}/upload`,
          {
            method: "POST",
            body: formData
          }
        );

      if (
        !response.ok
      ) {
        throw new Error(
          "Upload failed"
        );
      }

      const data =
        await response.json();

      if (!data.url) {
        throw new Error(
          "Image URL missing"
        );
      }

      return data.url;
  };
  const saveRecord = async () => {
    try {

      setSaving(true);

      const payload = {
        date: record.date,
        owner: record.owner,

        building:
          record.building,

        area:
          record.area,

        floor:
          record.floor,

        roomNo:
          record.roomNo,

        taskTitle:
          record.taskTitle,

        taskDescription:
          record.taskDescription,

        resources:
          record.resources,

        activities:
        record.activities
      };

        const url = editingId
          ? `${API_BASE}/work-records/${editingId}`
          : `${API_BASE}/work-records`;

        const method = editingId
          ? "PUT"
          : "POST";

        const res = await fetch(
          url,
          {
            method,

          headers: {
            Authorization:
              token,

            "Content-Type":
              "application/json"
          },

          body:
            JSON.stringify(
              payload
            )
        }
      );

      const data =
        await res.json();

      if (!res.ok) {
        throw new Error(
          data.error ||
            "Failed to save record"
        );
      }

        alert(
          editingId
            ? "Work record updated successfully."
            : "Work record saved successfully."
        );

        setEditingId(null);
        setRefreshKey(prev => prev + 1);

      setRecord({
        date: new Date()
          .toISOString()
          .split("T")[0],

        owner: "",

        building: "",
        area: "",
        floor: "",
        roomNo: "",

        taskTitle: "",
        taskDescription: "",

        resources: [],

        activities: [
          {
            fromTime: "",
            duration: 1,
            toTime: "",
            activity: "",
            discipline: "",
            resources: [],
            progress: 0,
            status: "Ongoing",
            comments: "",
            photos: []
          }
        ]
      });

    } catch (err) {

      console.error(err);

      alert(
        err.message ||
          "Failed to save record"
      );

    } finally {

      setSaving(false);

    }
  };

  return (
    <div
      style={{
        padding: "20px"
      }}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: "12px",
          padding: "25px",
          boxShadow:
            "0 2px 10px rgba(0,0,0,.1)"
        }}
      >
        <h2
          style={{
            color: "#1a3c6e",
            marginTop: 0
          }}
        >
          👷 Workforce Tracker
        </h2>

        {/* HEADER */}

        <div
          style={{
            display: "grid",
            gap: "12px",
            gridTemplateColumns:
              "repeat(auto-fit,minmax(220px,1fr))"
          }}
        >
          <input
            type="date"
            value={record.date}
            onChange={e =>
              setRecord({
                ...record,
                date:
                  e.target.value
              })
            }
          />

          <select
            value={record.owner}
            onChange={e =>
              setRecord({
                ...record,
                owner:
                  e.target.value
              })
            }
          >
            <option value="">
              Select Owner
            </option>

            {owners.map(owner => (
              <option
                key={owner._id}
                value={owner.name}
              >
                {owner.name}
              </option>
            ))}
          </select>

          <input
            placeholder="Building"
            value={
              record.building
            }
            onChange={e =>
              setRecord({
                ...record,
                building:
                  e.target.value
              })
            }
          />

          <input
            placeholder="Area"
            value={record.area}
            onChange={e =>
              setRecord({
                ...record,
                area:
                  e.target.value
              })
            }
          />

          <input
            placeholder="Floor"
            value={record.floor}
            onChange={e =>
              setRecord({
                ...record,
                floor:
                  e.target.value
              })
            }
          />

          <input
            placeholder="Room No."
            value={record.roomNo}
            onChange={e =>
              setRecord({
                ...record,
                roomNo:
                  e.target.value
              })
            }
          />
        </div>

        {/* TASK */}

        <div
          style={{
            marginTop: "20px"
          }}
        >
          <input
            style={{
              width: "100%",
              marginBottom:
                "10px"
            }}
            placeholder="Task Title"
            value={
              record.taskTitle
            }
            onChange={e =>
              setRecord({
                ...record,
                taskTitle:
                  e.target.value
              })
            }
          />

          <textarea
            rows={4}
            style={{
              width: "100%"
            }}
            placeholder="Task Description"
            value={
              record.taskDescription
            }
            onChange={e =>
              setRecord({
                ...record,
                taskDescription:
                  e.target.value
              })
            }
          />
        </div>

        {/* ACTIVITIES */}

        <div
          style={{
            marginTop: "25px"
          }}
        >
          <h3>
            Daily Activities
          </h3>

          {record.activities.map(
            (
              activity,
              index
            ) => (
              <div
                key={index}
                style={{
                  border:
                    "1px solid #ddd",

                  borderRadius:
                    "10px",

                  padding:
                    "15px",

                  marginBottom:
                    "15px",

                  background:
                    "#fafafa"
                }}
              >
                <h4>
                  Activity #
                  {index + 1}
                </h4>

                <div
                  style={{
                    display: "grid",
                    gap: "10px",
                    gridTemplateColumns:
                      "repeat(auto-fit,minmax(220px,1fr))"
                  }}
                >
                <input
                  type="time"
                  value={
                    activity.fromTime || ""
                  }
                  onChange={e =>
                    updateActivity(
                      index,
                      "fromTime",
                      e.target.value
                    )
                  }
                />
                <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    placeholder="Duration (hrs)"
                    value={
                      activity.duration || 1
                    }
                    onChange={e =>
                      updateActivity(
                        index,
                        "duration",
                        Number(
                          e.target.value
                        )
                      )
                    }
                  />
                  <input
                    value={
                      activity.toTime || ""
                    }
                    readOnly
                    placeholder="End Time"
                  />

                  <input
                    placeholder="Activity"
                    value={
                      activity.activity
                    }
                    onChange={e =>
                      updateActivity(
                        index,
                        "activity",
                        e.target.value
                      )
                    }
                  />

                  <select
                    value={
                      activity.discipline
                    }
                    onChange={e =>
                      updateActivity(
                        index,
                        "discipline",
                        e.target.value
                      )
                    }
                  >
                    <option value="">
                      Select Discipline
                    </option>

                    <option value="Electrical">
                      Electrical
                    </option>

                    <option value="Mechanical">
                      Mechanical
                    </option>

                    <option value="Other">
                      Other
                    </option>
                  </select>

                <div>
                  <label>Progress (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Progress %"
                    value={
                      activity.progress
                    }
                    onChange={e =>
                      updateActivity(
                        index,
                        "progress",
                        Number(
                          e.target.value
                        )
                      )
                    }
                  />
</div>
                  <select
                    value={
                      activity.status
                    }
                    onChange={e =>
                      updateActivity(
                        index,
                        "status",
                        e.target.value
                      )
                    }
                  >
                    {STATUS_OPTIONS.map(
                      option => (
                        <option
                          key={
                            option
                          }
                          value={
                            option
                          }
                        >
                          {option}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <textarea
                  rows={3}
                  style={{
                    width: "100%",
                    marginTop:
                      "10px"
                  }}
                  placeholder="Comments"
                  value={
                    activity.comments
                  }
                  onChange={e =>
                    updateActivity(
                      index,
                      "comments",
                      e.target.value
                    )
                  }
                />

                <div
                  style={{
                    marginTop: "15px"
                  }}
                >
                  <h4>
                    Assigned Resources
                  </h4>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit,minmax(220px,1fr))",
                      gap: "10px"
                    }}
                  >
                    {resources.map(resource => (

                      <div
                        key={resource._id}
                        onClick={() =>
                          toggleActivityResource(
                            index,
                            resource._id
                          )
                        }
                        style={{
                          cursor: "pointer",

                          border:
                            (activity.resources || [])
                              .some(
                                r =>
                                  (r._id || r) ===
                                  resource._id
                              )
                              ? "2px solid #1976d2"
                              : "1px solid #ddd",

                          background:
                              (
                                activity.resources || []
                              ).some(
                                r =>
                                  (r._id || r) ===
                                  resource._id
                              )
                              ? "#eaf3ff"
                              : "#fff",

                          padding: "10px",

                          borderRadius: "8px"
                        }}
                      >
                        <strong>
                          {resource.name}
                        </strong>

                        <div>
                          {resource.trade}
                        </div>

                        <div>
                          {resource.company}
                        </div>
                      </div>

                    ))}
                  </div>
                </div>

                <div
                  style={{
                    marginTop:
                      "10px"
                  }}
                >
                  <label>
                    Activity Photos
                  </label>

<input
  type="file"
  multiple
  onChange={async e => {

    const files =
      Array.from(
        e.target.files
      );

    try {

      const urls =
        await Promise.all(
          files.map(file =>
            uploadImage(file)
          )
        );

  updateActivity(
    index,
    "photos",
    [
      ...(activity.photos || []),
      ...urls
    ]
  );

    } catch (err) {

      console.error(err);

      alert(
        "Image upload failed"
      );

    }

  }}
/>


                  <div>
                    Selected:
                    {" "}
                    {
                      activity
                        .photos
                        .length
                    }
                    {" "}
                    file(s)
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "10px",
                      marginTop: "10px"
                    }}
                  >
                    {(activity.photos || []).map(
                      (photo, photoIndex) => (
                        <div
                          key={photoIndex}
                          style={{
                            position: "relative"
                          }}
                        >
                          <img
                            src={photo}
                            alt="Activity"
                            style={{
                              width: "100px",
                              height: "100px",
                              objectFit: "cover",
                              borderRadius: "8px"
                            }}
                          />

                          <button
                            type="button"
                            style={{
                              position: "absolute",
                              top: "-8px",
                              right: "-8px",
                              background: "#dc3545",
                              width: "25px",
                              height: "25px",
                              borderRadius: "50%",
                              padding: 0
                            }}
                            onClick={() => {

                              const updatedPhotos =
                                (
                                  activity.photos || []
                                ).filter(
                                  (_, i) =>
                                    i !== photoIndex
                                );

                              updateActivity(
                                index,
                                "photos",
                                updatedPhotos
                              );

                            }}
                          >
                            ×
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    removeActivity(
                      index
                    )
                  }
                  style={{
                    marginTop:
                      "10px",
                    background:
                      "#dc3545"
                  }}
                >
                  Remove Activity
                </button>
              </div>
            )
          )}

          <button
            type="button"
            onClick={addActivity}
          >
            + Add Activity
          </button>
        </div>

        {/* SAVE */}

        <div
          style={{
            marginTop: "25px"
          }}
        >
          <button
            disabled={saving}
            onClick={saveRecord}
            style={{
              padding:
                "12px 20px",
              fontSize:
                "15px"
            }}
          >
          {saving
            ? "Saving..."
            : editingId
            ? "Update Work Record"
            : "Save Work Record"}
          </button>

        </div>
      </div>
    </div> 
  );
}