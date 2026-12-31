const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
  serialNumber: { type: String, required: true, unique: true, trim: true },
  location: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryLocation' },
  condition: { type: String, enum: ['Good', 'Needs Repair', 'Damaged', 'Retired'], default: 'Good' },
  status: { type: String, enum: ['Available', 'Issued', 'Maintenance', 'Calibration', 'Lost', 'Retired'], default: 'Available' },
  assignedTo: String, expectedReturnDate: Date, lastInspectionDate: Date,
  nextCalibrationDate: Date, notes: String
}, { timestamps: true });
schema.index({ item: 1, location: 1 });
module.exports = mongoose.models.InventoryUnit || mongoose.model('InventoryUnit', schema);
