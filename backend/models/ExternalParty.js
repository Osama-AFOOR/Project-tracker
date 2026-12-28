const mongoose = require('mongoose');
const schema = new mongoose.Schema({ name: { type: String, required: true, unique: true, trim: true }, type: { type: String, enum: ['Supplier', 'Contractor', 'Service Provider', 'Other'], default: 'Other' }, contactPerson: String, email: String, phone: String, notes: String, active: { type: Boolean, default: true } }, { timestamps: true });
module.exports = mongoose.models.ExternalParty || mongoose.model('ExternalParty', schema);
