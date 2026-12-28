const mongoose = require('mongoose');
const schema = new mongoose.Schema({ item: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true }, location: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryLocation', required: true }, quantity: { type: Number, default: 0, min: 0 }, reserved: { type: Number, default: 0, min: 0 } }, { timestamps: true });
schema.index({ item: 1, location: 1 }, { unique: true });
module.exports = mongoose.models.InventoryBalance || mongoose.model('InventoryBalance', schema);
