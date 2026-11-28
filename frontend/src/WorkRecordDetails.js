import React from "react";

export default function WorkRecordDetails({
  record,
  onBack
}) {

  if (!record) {
    return <p>No record selected.</p>;
  }

  return (
    <div style={{ padding: "20px" }}>

      <button onClick={onBack}>
        ← Back
      </button>

      <h2>
        {record.taskTitle}
      </h2>

      <p>
        <strong>Date:</strong>{" "}
        {new Date(
          record.date
        )
          .toISOString()
          .split("T")[0]}
      </p>

      <p>
        <strong>Owner:</strong>{" "}
        {record.owner}
      </p>

      <p>
        <strong>Building:</strong>{" "}
        {record.building}
      </p>

      <hr />

      {(record.activities || [])
        .map(
          (
            activity,
            index
          ) => (
            <div
              key={index}
              style={{
                border:
                  "1px solid #ddd",
                padding: "15px",
                marginBottom: "15px",
                borderRadius: "8px"
              }}
            >
              <h4>
                Activity #{index + 1}
              </h4>

              <p>
                <strong>Time:</strong>{" "}
                {activity.fromTime}
                {" → "}
                {activity.toTime}
              </p>

              <p>
                <strong>Activity:</strong>{" "}
                {activity.activity}
              </p>

              <p>
                <strong>Status:</strong>{" "}
                {activity.status}
              </p>

            </div>
          )
        )}

    </div>
  );
}