import React from "react";

export default function WorkRecordDetails({
  record,
  records,
  onBack,
  onSelectRecord
}) {

  if (!record) {
    return <p>No record selected.</p>;
  }
const currentIndex =
  records.findIndex(
    r =>
      r._id === record._id
  );

const previousRecord =
  currentIndex > 0
    ? records[
        currentIndex - 1
      ]
    : null;

const nextRecord =
  currentIndex <
  records.length - 1
    ? records[
        currentIndex + 1
      ]
    : null;
  return (
    <div style={{ padding: "20px" }}>

      <button onClick={onBack}>
        ← Back
      </button>
<div
  style={{
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "center",
    marginBottom: "20px"
  }}
>
  <button
    disabled={!previousRecord}
    onClick={() =>
      onSelectRecord(
        previousRecord
      )
    }
  >
    ◀ Previous
  </button>

  <div>
    Record {currentIndex + 1}
    {" / "}
    {records.length}
  </div>

  <button
    disabled={!nextRecord}
    onClick={() =>
      onSelectRecord(
        nextRecord
      )
    }
  >
    Next ▶
  </button>
</div>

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
              <p>
  <strong>Comments:</strong>{" "}
  {activity.comments}
</p>

  <h4>Attachments</h4>
  {(activity.attachments || []).length === 0 ? <p>No attachments.</p> :
    activity.attachments.map((a, j) => <p key={a.publicId || j}>
      <a href={a.url} target="_blank" rel="noopener noreferrer">{a.name}</a>
    </p>)}
  {activity.photos?.length > 0 && (
  <>
    <p>
      <strong>Photos</strong>
    </p>

    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "10px"
      }}
    >
      {activity.photos.map(
        (
          photo,
          photoIndex
        ) => (
          <img
            key={photoIndex}
            src={photo}
            alt="Activity"
            style={{
              width: "120px",
              height: "120px",
              objectFit: "cover",
              borderRadius: "8px",
              cursor: "pointer"
            }}
            onClick={() =>
              window.open(
                photo,
                "_blank"
              )
            }
          />
        )
      )}
    </div>
  </>
)}

            </div>
          )
        )}

    </div>
  );
}