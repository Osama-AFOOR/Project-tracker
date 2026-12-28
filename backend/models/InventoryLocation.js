const mongoose = require('mongoose');
const schema = new mongoose.Schema({ name: { type: String, required: true, unique: true, trim: true }, building: String, area: String, description: String, active: { type: Boolean, default: true } }, { timestamps: true });
module.exports = mongoose.models.InventoryLocation || mongoose.model('InventoryLocation', schema);
