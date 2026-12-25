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
      safeRecords.findIndex(
    r =>
      r._id === record._id
  );

  const safeRecords = Array.isArray(records) ? records : [];
  const previousRecord =
  currentIndex > 0
          ? safeRecords[
        currentIndex - 1
      ]
    : null;

const nextRecord =
  currentIndex <
      safeRecords.length - 1
          ? safeRecords[
        currentIndex + 1
      ]
    : null;
  return (
          <div style={{ padding: "clamp(12px, 3vw, 24px)", maxWidth: 1100, margin: "0 auto" }}>
        <style>{`
          .wr-detail-nav { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:20px; }
          .wr-detail-nav button { min-height:44px; padding:10px 16px; border-radius:8px; cursor:pointer; }
          .wr-detail-nav button:disabled { opacity:.45; cursor:not-allowed; }
          @media(max-width:520px) { .wr-detail-nav button { flex:1; } .wr-detail-count { width:100%; text-align:center; order:-1; } }
        `}</style>

              <button type="button" onClick={onBack}>
                  ← Back to History
      </button>
  <div className="wr-detail-nav">
  <button
          type="button"
      disabled={!previousRecord}
    onClick={() =>
      onSelectRecord(
        previousRecord
      )
    }
  >
    ◀ Previous
  </button>

      <div className="wr-detail-count">
      Record {currentIndex >= 0 ? currentIndex + 1 : 0}
    {" / "}
              {safeRecords.length}
  </div>

  <button
          type="button"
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