const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  partNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: ['Spare Part', 'Tool', 'Maintenance Equipment'], required: true },
  description: String, manufacturer: String, model: String, unit: { type: String, default: 'Each' },
  minimumStock: { type: Number, default: 0, min: 0 }, reorderQuantity: { type: Number, default: 0, min: 0 },
  tracking: { type: String, enum: ['Quantity', 'Individual'], default: 'Quantity' },
  assetReference: String, machineReference: String, activityReference: String,
  photoUrl: String, attachments: [{ name: String, url: String }],
  active: { type: Boolean, default: true }, createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });
module.exports = mongoose.models.InventoryItem || mongoose.model('InventoryItem', schema);
