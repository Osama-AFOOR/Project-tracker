// backend/models/WorkRecord.js

const mongoose = require("mongoose");

const activitySchema =
  new mongoose.Schema(
    {
      fromTime: {
        type: String,
        default: ""
      },

      toTime: {
        type: String,
        default: ""
      },
      activity: {
        type: String,
        required: true
      },

      discipline: {
        type: String,
        default: ""
      },
      resources: [
  {
    type:
      mongoose.Schema.Types.ObjectId,
    ref: "Resource"
  }
],

      progress: {
        type: Number,
        default: 0
      },

      status: {
        type: String,
        default: "Ongoing"
      },

      comments: {
        type: String,
        default: ""
      },

              attachments: [{ name: String, url: String, mimeType: String, size: Number, publicId: String }],
        photos: [
        {
          type: String
        }
      ]
    },
    {
      _id: true
    }
  );

const workRecordSchema =
  new mongoose.Schema(
    {
      date: {
        type: Date,
        required: true
      },

      owner: {
        type: String,
        required: true,
        trim: true
      },

      building: {
        type: String,
        required: true
      },

      area: {
        type: String,
        default: ""
      },

      floor: {
        type: String,
        default: ""
      },

      roomNo: {
        type: String,
        default: ""
      },

      taskTitle: {
        type: String,
        required: true
      },

      taskDescription: {
        type: String,
        default: ""
      },



      activities: [
        activitySchema
      ],

      createdBy: {
        type:
          mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    },
    {
      timestamps: true
    }
  );

module.exports =
  mongoose.model(
    "WorkRecord",
    workRecordSchema
  );