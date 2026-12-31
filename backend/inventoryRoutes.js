// Mount after your existing auth middleware: app.use('/inventory', inventoryRoutes(auth, authorizeRoles));
const express = require('express');
const Item = require('./models/InventoryItem');
const Location = require('./models/InventoryLocation');
const Party = require('./models/ExternalParty');
const Settings = require('./models/InventorySettings');
const Balance = require('./models/InventoryBalance');
const Unit = require('./models/InventoryUnit');
const Transaction = require('./models/InventoryTransaction');
const allowed = (obj, keys) => Object.fromEntries(keys.filter(k => obj[k] !== undefined).map(k => [k, obj[k]]));
const mediaUrl = value => typeof value === 'string' && /^https:\/\/res\.cloudinary\.com\//.test(value);
const validMedia = body => {
 if (body.photos !== undefined && (!Array.isArray(body.photos) || body.photos.length > 30 || !body.photos.every(x => x && mediaUrl(x.url)))) return false;
 if (body.attachments !== undefined && (!Array.isArray(body.attachments) || body.attachments.length > 30 || !body.attachments.every(x => x && mediaUrl(x.url) && typeof x.name === 'string' && x.name.length <= 255))) return false;
 return true;
};
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
module.exports = function inventoryRoutes(auth, authorizeRoles) {
 const router = express.Router();
 router.use(auth);
 router.get('/items', asyncRoute(async (req, res) => res.json(await Item.find({ active: true }).sort({ name: 1 }))));
 router.get('/locations', asyncRoute(async (req, res) => res.json(await Location.find({ active: true }).sort({ name: 1 }))));
 router.get('/parties', asyncRoute(async (req, res) => res.json(await Party.find({ active: true }).sort({ name: 1 }))));
 router.get('/balances', asyncRoute(async (req, res) => res.json(await Balance.find().populate('item', 'partNumber name category').populate('location', 'name'))));
 router.get('/units', asyncRoute(async (req, res) => res.json(await Unit.find().populate('item', 'partNumber name').populate('location', 'name'))));
 router.get('/settings', asyncRoute(async (req, res) => res.json(await Settings.findOne({ key: 'default' }) || new Settings())));
 router.get('/transactions', asyncRoute(async (req, res) => res.json(await Transaction.find().sort({ createdAt: -1 }).limit(200).populate('item', 'partNumber name'))));
 router.post('/items', authorizeRoles('Admin', 'Editor'), asyncRoute(async (req, res) => {
  if (!validMedia(req.body)) return res.status(400).json({ error: 'Invalid inventory media' });
  const data = allowed(req.body, ['partNumber','name','category','description','manufacturer','model','unit','minimumStock','reorderQuantity','tracking','assetReference','machineReference','activityReference','photoUrl','photos','attachments','warrantyProvider','warrantyStartDate','warrantyExpiryDate']);
  res.status(201).json(await Item.create({ ...data, createdBy: req.user.id }));
 }));
 router.put('/items/:id', authorizeRoles('Admin', 'Editor'), asyncRoute(async (req, res) => {
  if (!validMedia(req.body)) return res.status(400).json({ error: 'Invalid inventory media' });
  const data = allowed(req.body, ['name','description','manufacturer','model','unit','minimumStock','reorderQuantity','assetReference','machineReference','activityReference','photoUrl','photos','attachments','warrantyProvider','warrantyStartDate','warrantyExpiryDate']);
  const item = await Item.findByIdAndUpdate(req.params.id, { $set: data }, { new: true, runValidators: true });
  if (!item) return res.status(404).json({ error: 'Item not found' });
  res.json(item);
 }));
 router.post('/locations', authorizeRoles('Admin'), asyncRoute(async (req, res) => res.status(201).json(await Location.create(allowed(req.body, ['name','building','area','description'])))));
 router.post('/parties', authorizeRoles('Admin'), asyncRoute(async (req, res) => res.status(201).json(await Party.create(allowed(req.body, ['name','type','contactPerson','email','phone','notes'])))));
 router.put('/locations/:id', authorizeRoles('Admin'), asyncRoute(async (req, res) => {
  const result = await Location.findByIdAndUpdate(req.params.id, { $set: allowed(req.body, ['name','building','area','description','active']) }, { new: true, runValidators: true });
  if (!result) return res.status(404).json({ error: 'Location not found' }); res.json(result);
 }));
 router.put('/parties/:id', authorizeRoles('Admin'), asyncRoute(async (req, res) => {
  const result = await Party.findByIdAndUpdate(req.params.id, { $set: allowed(req.body, ['name','type','contactPerson','email','phone','notes','active']) }, { new: true, runValidators: true });
  if (!result) return res.status(404).json({ error: 'Party not found' }); res.json(result);
 }));
 router.put('/settings', authorizeRoles('Admin'), asyncRoute(async (req, res) => res.json(await Settings.findOneAndUpdate({ key: 'default' }, { $set: allowed(req.body, ['requireIssueApproval','requireReceiptApproval','requireTransferApproval','requireAdjustmentApproval']) }, { upsert: true, new: true, runValidators: true }))));
 // Transaction posting is intentionally not enabled in Phase 1. No endpoint can directly change stock.
 router.post('/transactions', authorizeRoles('Admin', 'Editor'), asyncRoute(async (req, res) => {
  const data = allowed(req.body, ['item','type','issueMode','quantity','sourceLocation','destinationLocation','issuerType','issuerUser','issuerExternalParty','recipient','expectedReturnDate','workforceRecordId','activityId','assetReference','machineReference','notes']);
  if (!data.issuerType || (data.issuerType === 'Internal' && !data.issuerUser) || (data.issuerType === 'External' && !data.issuerExternalParty)) return res.status(400).json({ error: 'Select a valid issuer' });
  if (data.type === 'Issue' && !['Temporary','Permanent'].includes(data.issueMode)) return res.status(400).json({ error: 'Select temporary or permanent issue' });
  if (data.type === 'Issue' && !data.sourceLocation) return res.status(400).json({ error: 'Source location required' });
  if (data.type === 'Transfer' && (!data.sourceLocation || !data.destinationLocation || String(data.sourceLocation) === String(data.destinationLocation))) return res.status(400).json({ error: 'Select different source and destination locations' });
  const transaction = await Transaction.create({ ...data, requestedBy: req.user.id, status: 'Draft' });
  res.status(201).json(transaction);
 }));
 router.use((err, req, res, next) => { if (err.name === 'ValidationError' || err.code === 11000 || err.name === 'CastError') return res.status(400).json({ error: err.message }); console.error(err); res.status(500).json({ error: 'Inventory request failed' }); });
 return router;
};
