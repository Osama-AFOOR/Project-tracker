const mongoose = require('mongoose');
const schema = new mongoose.Schema({
 item: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
 type: { type: String, enum: ['Receipt','Issue','Return','Transfer','Adjustment'], required: true },
 issueMode: { type: String, enum: ['Temporary','Permanent',null], default: null },
 quantity: { type: Number, required: true, min: 0.000001 },
 sourceLocation: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryLocation' },
 destinationLocation: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryLocation' },
 adjustmentDirection: { type: String, enum: ['Increase','Decrease',null], default: null },
 originalIssue: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryTransaction' },
 returnedQuantity: { type: Number, default: 0, min: 0 },
 issuerType: { type: String, enum: ['Internal','External'], required: true },
 issuerUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
 issuerExternalParty: { type: mongoose.Schema.Types.ObjectId, ref: 'ExternalParty' },
 recipient: String, expectedReturnDate: Date, actualReturnDate: Date,
 workforceRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkRecord' }, activityId: String,
 assetReference: String, machineReference: String, notes: String,
 status: { type: String, enum: ['Draft','Pending','Approved','Rejected','Posted','Reversed'], default: 'Draft' },
 requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
 approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, approvedAt: Date, postedAt: Date,
 reversalOf: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryTransaction' }
}, { timestamps: true });
module.exports = mongoose.models.InventoryTransaction || mongoose.model('InventoryTransaction', schema);
