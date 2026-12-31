// Inventory posting and approval workflow. Mount before inventoryRoutes.
const express = require('express');
const mongoose = require('mongoose');
const Item = require('./models/InventoryItem');
const Location = require('./models/InventoryLocation');
const Party = require('./models/ExternalParty');
const Settings = require('./models/InventorySettings');
const Balance = require('./models/InventoryBalance');
const Transaction = require('./models/InventoryTransaction');
const User = require('./models/User');
const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const bad = (status,message) => { const e = new Error(message); e.status = status; throw e; };
const types = ['Receipt','Issue','Return','Transfer','Adjustment'];
const objectId = x => mongoose.isValidObjectId(x);
module.exports = function inventoryTransactionsPhase2(auth, authorizeRoles) {
 const router = express.Router();
 router.use(auth);
 const approver = authorizeRoles('Admin','Approver');
 const submitter = authorizeRoles('Admin','Editor');
 async function apply(tx, session) {
   const qty = Number(tx.quantity);
   const adjust = async (locationId, delta) => {
     if (!locationId) bad(400,'A location is required');
     const query = { item: tx.item, location: locationId };
     if (delta > 0) {
       await Balance.updateOne(query, { $inc: { quantity: delta }, $setOnInsert: { reserved: 0 } }, { upsert: true, session });
     } else {
       const changed = await Balance.updateOne({ ...query, quantity: { $gte: -delta } }, { $inc: { quantity: delta } }, { session });
       if (changed.modifiedCount !== 1) bad(409,'Insufficient available stock at source location');
     }
   };
   if (tx.type === 'Return') {
     const original = await Transaction.findOneAndUpdate({ _id: tx.originalIssue, type: 'Issue', status: 'Posted', issueMode: 'Temporary', item: tx.item, $expr: { $lte: [{ $add: [{ $ifNull: ['$returnedQuantity', 0] }, qty] }, '$quantity'] } }, { $inc: { returnedQuantity: qty } }, { new: true, session });
     if (!original) bad(409,'Return exceeds outstanding issued quantity');
   }
   if (tx.type === 'Receipt' || tx.type === 'Return') await adjust(tx.destinationLocation, qty);
   if (tx.type === 'Issue') await adjust(tx.sourceLocation, -qty);
   if (tx.type === 'Transfer') { await adjust(tx.sourceLocation, -qty); await adjust(tx.destinationLocation, qty); }
   if (tx.type === 'Adjustment') await adjust(tx.sourceLocation, tx.adjustmentDirection === 'Decrease' ? -qty : qty);
 }
 const requiredApproval = (settings,type) => ({ Receipt: settings.requireReceiptApproval, Issue: settings.requireIssueApproval, Return: settings.requireReceiptApproval, Transfer: settings.requireTransferApproval, Adjustment: settings.requireAdjustmentApproval })[type];
 router.post('/transactions/submit', submitter, wrap(async (req,res) => {
   const b = req.body || {};
   if (!types.includes(b.type) || !objectId(b.item) || !Number.isFinite(Number(b.quantity)) || Number(b.quantity) <= 0 || Number(b.quantity) > 100000000) bad(400,'Invalid item, transaction type or quantity');
   if (!['Internal','External'].includes(b.issuerType)) bad(400,'Issuer type required');
   if (b.issuerType === 'Internal' && (!objectId(b.issuerUser) || !await User.exists({ _id: b.issuerUser }))) bad(400,'Select a valid internal issuer');
   if (b.issuerType === 'External' && (!objectId(b.issuerExternalParty) || !await Party.exists({ _id: b.issuerExternalParty, active: true }))) bad(400,'Select a valid external party');
   if (!await Item.exists({ _id: b.item, active: true })) bad(400,'Item not found');
   if (b.type === 'Issue' && !['Temporary','Permanent'].includes(b.issueMode)) bad(400,'Select temporary or permanent issue');
   if (b.type === 'Issue' && b.issueMode === 'Temporary' && (!b.expectedReturnDate || Number.isNaN(Date.parse(b.expectedReturnDate)))) bad(400,'Expected return date required');
   if (b.type === 'Adjustment' && req.user.role !== 'Admin') bad(403,'Only Admin can adjust stock');
   if (b.type === 'Adjustment' && !['Increase','Decrease'].includes(b.adjustmentDirection)) bad(400,'Select adjustment direction');
   // Opening stock is an ordinary receipt with a reference note, never a direct balance edit.
   if (b.openingStock && b.type !== 'Receipt') bad(400,'Opening stock must be a receipt');
   const srcNeeded = ['Issue','Transfer','Adjustment'].includes(b.type);
   const dstNeeded = ['Receipt','Return','Transfer'].includes(b.type);
   if (srcNeeded && !objectId(b.sourceLocation)) bad(400,'Source location required');
   if (dstNeeded && !objectId(b.destinationLocation)) bad(400,'Destination location required');
   if (b.type === 'Transfer' && String(b.sourceLocation) === String(b.destinationLocation)) bad(400,'Select different locations');
   for (const id of [srcNeeded && b.sourceLocation, dstNeeded && b.destinationLocation].filter(Boolean)) {
     if (!await Location.exists({ _id: id, active: true })) bad(400,'Location not found');
   }
   if (b.type === 'Return' && (!objectId(b.originalIssue) || !await Transaction.exists({ _id: b.originalIssue, type: 'Issue', status: 'Posted', issueMode: 'Temporary', item: b.item }))) bad(400,'Select a posted temporary issue to return');
   const settings = await Settings.findOne({ key: 'default' }) || new Settings();
   const needsApproval = Boolean(requiredApproval(settings,b.type));
   const data = {
     item: b.item, type: b.type, issueMode: b.type === 'Issue' ? b.issueMode : null,
     quantity: Number(b.quantity), sourceLocation: srcNeeded ? b.sourceLocation : undefined,
     destinationLocation: dstNeeded ? b.destinationLocation : undefined,
     issuerType: b.issuerType, issuerUser: b.issuerType === 'Internal' ? b.issuerUser : undefined,
     issuerExternalParty: b.issuerType === 'External' ? b.issuerExternalParty : undefined,
     recipient: String(b.recipient || '').slice(0,200),
     expectedReturnDate: b.type === 'Issue' && b.issueMode === 'Temporary' ? b.expectedReturnDate : undefined,
     adjustmentDirection: b.type === 'Adjustment' ? b.adjustmentDirection : undefined,
     originalIssue: b.type === 'Return' ? b.originalIssue : undefined,
     workforceRecordId: objectId(b.workforceRecordId) ? b.workforceRecordId : undefined,
     activityId: String(b.activityId || '').slice(0,100),
     assetReference: String(b.assetReference || '').slice(0,200), machineReference: String(b.machineReference || '').slice(0,200),
     notes: `${b.openingStock ? '[Opening Stock] ' : ''}${String(b.notes || '')}`.slice(0,1000), requestedBy: req.user.id
   };
   let result;
   const session = await mongoose.startSession();
   try {
     await session.withTransaction(async () => {
       const [created] = await Transaction.create([{ ...data, status: needsApproval ? 'Pending' : 'Draft' }], { session });
       if (!needsApproval) { await apply(created,session); created.status = 'Posted'; created.postedAt = new Date(); await created.save({ session }); }
       result = created;
     });
   } finally { await session.endSession(); }
   res.status(201).json(result);
 }));
 router.post('/transactions/:id/approve', approver, wrap(async (req,res) => {
   if (!objectId(req.params.id)) bad(400,'Invalid transaction');
   const session = await mongoose.startSession(); let result;
   try {
     await session.withTransaction(async () => {
       const tx = await Transaction.findOne({ _id: req.params.id, status: 'Pending' }).session(session);
       if (!tx) bad(409,'Transaction is not pending approval');
       if (String(tx.requestedBy) === String(req.user.id)) bad(403,'You cannot approve your own transaction');
       await apply(tx,session);
       tx.status = 'Posted'; tx.approvedBy = req.user.id; tx.approvedAt = new Date(); tx.postedAt = new Date();
       await tx.save({ session }); result = tx;
     });
   } finally { await session.endSession(); }
   res.json(result);
 }));
 router.post('/transactions/:id/reject', approver, wrap(async (req,res) => {
   const tx = await Transaction.findOneAndUpdate({ _id: req.params.id, status: 'Pending' }, { $set: { status: 'Rejected', approvedBy: req.user.id, approvedAt: new Date() } }, { new: true });
   if (!tx) bad(409,'Transaction is not pending approval'); res.json(tx);
 }));
 router.use((err,req,res,next) => {
   if (err.status) return res.status(err.status).json({ error: err.message });
   if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: err.message });
   console.error('Inventory transaction error:',err);
   res.status(500).json({ error: 'Transaction could not be completed. Check MongoDB transaction support.' });
 });
 return router;
};
