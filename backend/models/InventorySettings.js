const mongoose = require('mongoose');
const schema = new mongoose.Schema({ key: { type: String, default: 'default', unique: true }, requireIssueApproval: { type: Boolean, default: true }, requireReceiptApproval: { type: Boolean, default: false }, requireTransferApproval: { type: Boolean, default: true }, requireAdjustmentApproval: { type: Boolean, default: true } }, { timestamps: true });
module.exports = mongoose.models.InventorySettings || mongoose.model('InventorySettings', schema);
