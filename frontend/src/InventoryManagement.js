import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import InventoryItemDetails from './InventoryItemDetails';
const API = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const box = { background: '#fff', padding: 18, borderRadius: 12, boxShadow: '0 2px 10px #10243a15' };
const field = { padding: 10, border: '1px solid #cbd5e1', borderRadius: 7, minWidth: 0 };
const button = { ...field, background: '#17436c', color: '#fff', cursor: 'pointer' };
const empty = { partNumber: '', name: '', category: 'Spare Part', description: '', manufacturer: '', model: '', unit: 'Each', minimumStock: 0, reorderQuantity: 0, tracking: 'Quantity', assetReference: '', machineReference: '', activityReference: '' };
export default function InventoryManagement({ token, role, onBack }) {
 const [items,setItems] = useState([]), [balances,setBalances] = useState([]), [transactions,setTransactions] = useState([]), [locations,setLocations] = useState([]);
 const [form,setForm] = useState(empty), [editingId,setEditingId] = useState(null), [tab,setTab] = useState('overview'), [search,setSearch] = useState(''), [error,setError] = useState(''), [message,setMessage] = useState(''), [loading,setLoading] = useState(true), [busy,setBusy] = useState(false);
 const [opening,setOpening] = useState({ location: '', quantity: '' });
 const [photoFiles,setPhotoFiles] = useState([]), [documentFiles,setDocumentFiles] = useState([]);
 const [lightbox,setLightbox] = useState('');
 const [selectedItemId,setSelectedItemId] = useState(null);
 const returnScroll = useRef(0);
 const uploadMedia = async (file, isPhoto) => {
  const formData = new FormData(); formData.append(isPhoto ? 'image' : 'file',file);
  const response = await fetch(`${API}${isPhoto ? '/inventory/upload-photo' : '/upload-attachment'}`, { method:'POST', headers:{Authorization:token}, body:formData });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || `Upload failed: ${file.name}`);
  return data;
 };
 const canEdit = ['Admin','Editor'].includes(role);
 let currentUserId = '';
 try { currentUserId = String(JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).id || ''); } catch(e) {}
 const request = useCallback(async (path, options = {}) => {
  const res = await fetch(`${API}/inventory${path}`, { ...options, headers: { Authorization: token, ...(options.body ? { 'Content-Type': 'application/json' } : {}) } });
  const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`); return data;
 },[token]);
 const refresh = useCallback(async () => {
  setLoading(true);
  try { const [a,b,c,d] = await Promise.all([request('/items'),request('/balances'),request('/transactions'),request('/locations')]);
   setItems(Array.isArray(a)?a:[]); setBalances(Array.isArray(b)?b:[]); setTransactions(Array.isArray(c)?c:[]); setLocations(Array.isArray(d)?d:[]); setError('');
  } catch(e) { setError(e.message); } finally { setLoading(false); }
 },[request]);
 useEffect(() => { refresh(); },[refresh]);
 const filtered = useMemo(() => items.filter(i => `${i.partNumber} ${i.name} ${i.category}`.toLowerCase().includes(search.toLowerCase())),[items,search]);
 const stock = useMemo(() => { const totals = {}; balances.forEach(b => { const id = b.item?._id || b.item; totals[id] = (totals[id] || 0) + Number(b.quantity || 0); }); return totals; },[balances]);
 const save = async e => {
  e.preventDefault(); if (busy) return; setBusy(true); setError(''); setMessage('');
  try {
   const photos = [...(form.photos || [])];
   const attachments = [...(form.attachments || [])];
   for (const file of photoFiles) photos.push(await uploadMedia(file,true));
   for (const file of documentFiles) attachments.push({ ...(await uploadMedia(file,false)), documentType:'Other', uploadedAt:new Date().toISOString() });
   const payload = { ...form, photos, attachments, photoUrl: photos[0]?.url || '' };
   const item = await request(editingId ? `/items/${editingId}` : '/items', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
   const qty = Number(opening.quantity);
   if (opening.quantity !== '' && qty > 0) {
    try {
     if (!opening.location) throw new Error('Select a storage location for opening stock');
     await request('/transactions/submit', { method:'POST', body: JSON.stringify({ type:'Receipt', openingStock: true, item: item._id, quantity: qty, destinationLocation: opening.location, issuerType:'Internal', issuerUser: currentUserId, notes: `Opening stock for ${item.partNumber}` }) });
     setMessage('Item saved. Opening-stock receipt submitted. Check approval status in Stock Transactions.');
    } catch(err) { setMessage('Item saved, but opening-stock receipt was not created. Use Stock Transactions > Receipt.'); setError(err.message); }
   } else setMessage('Item saved successfully.');
   setForm(empty); setEditingId(null); setPhotoFiles([]); setDocumentFiles([]); setOpening({location:'',quantity:''}); await refresh(); setTab('register');
  } catch(err) { setError(err.message); } finally { setBusy(false); }
 };
 const startEdit = item => { setForm({...empty,...item}); setEditingId(item._id); setOpening({location:'',quantity:''}); setPhotoFiles([]); setDocumentFiles([]); setTab('register'); };
 const openDetails = id => { returnScroll.current = window.scrollY; setSelectedItemId(id); window.scrollTo(0,0); };
 const backFromDetails = () => { setSelectedItemId(null); requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo({top:returnScroll.current,behavior:'instant'}))); };
 const selectedItem = items.find(i=>i._id===selectedItemId);
 const breakdown = itemId => balances.filter(b => String(b.item?._id || b.item) === String(itemId));
 return <><div style={{display:selectedItemId?'none':'block',padding:'clamp(12px,3vw,28px)',background:'#f3f6fa',color:'#17324d',minHeight:400}}>
  <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center',justifyContent:'space-between'}}><h2>Spare Parts, Tools & Equipment</h2>{onBack && <button type="button" style={button} onClick={onBack}>Back</button>}</div>
  <div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:20}}>{[['overview','Overview'],['register','Inventory Register'],['history','Transaction History']].map(([id,label])=><button type="button" key={id} style={{...button,background:tab===id?'#17436c':'#64748b'}} onClick={()=>setTab(id)}>{label}</button>)}</div>
  {lightbox && <div role="dialog" aria-label="Photo preview" onClick={()=>setLightbox('')} style={{position:'fixed',inset:0,background:'#000c',zIndex:1000,display:'grid',placeItems:'center',padding:20}}><button type="button" onClick={()=>setLightbox('')} style={{position:'absolute',top:20,right:20}}>Close</button><img src={lightbox} alt="Full size inventory item" style={{maxWidth:'95%',maxHeight:'85vh',objectFit:'contain'}}/></div>}
  {error && <p role="alert" style={{color:'#a21d2a'}}>{error}</p>}{message && <p role="status" style={{color:'#047857'}}>{message}</p>}
  {loading ? <p>Loading inventory...</p> : <>
   {tab==='overview' && <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:16}}>
    {[['Registered Items',items.length],['Spare Parts',items.filter(i=>i.category==='Spare Part').length],['Tools',items.filter(i=>i.category==='Tool').length],['Maintenance Equipment',items.filter(i=>i.category==='Maintenance Equipment').length],['Low Stock Items',items.filter(i=>(stock[i._id]||0)<Number(i.minimumStock||0)).length],['Pending Transactions',transactions.filter(t=>t.status==='Pending').length]].map(([label,value])=><div key={label} style={box}><strong>{label}</strong><h2>{value}</h2></div>)}
    <p style={{gridColumn:'1/-1'}}>Quantities reflect posted transactions only. Pending receipts do not increase available stock.</p>
   </div>}
   {tab==='register' && <div style={{display:'grid',gap:20}}>
    {canEdit && <form onSubmit={save} style={{...box,display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:10}}>
     <h3 style={{gridColumn:'1/-1'}}>{editingId?'Edit Item':'Register New Item'}</h3>
     {[['partNumber','Part Number'],['name','Item Name'],['description','Description'],['manufacturer','Manufacturer'],['model','Model'],['unit','Unit'],['assetReference','Asset Reference (optional)'],['machineReference','Machine Reference (optional)'],['activityReference','Activity Reference (optional)']].map(([key,label])=><label key={key} style={{display:'grid',gap:5}}>{label}<input style={field} required={['partNumber','name'].includes(key)} disabled={Boolean(editingId&&key==='partNumber')} value={form[key]||''} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
     <label style={{display:'grid',gap:5}}>Category<select style={field} disabled={Boolean(editingId)} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Spare Part','Tool','Maintenance Equipment'].map(v=><option key={v}>{v}</option>)}</select></label>
     <label style={{display:'grid',gap:5}}>Tracking<select style={field} disabled={Boolean(editingId)} value={form.tracking} onChange={e=>setForm({...form,tracking:e.target.value})}>{['Quantity','Individual'].map(v=><option key={v}>{v}</option>)}</select></label>
     {[['minimumStock','Minimum Stock'],['reorderQuantity','Reorder Quantity']].map(([key,label])=><label key={key} style={{display:'grid',gap:5}}>{label}<input style={field} type="number" min="0" value={form[key]} onChange={e=>setForm({...form,[key]:Number(e.target.value)})}/></label>)}
     <section style={{gridColumn:'1/-1',borderTop:'1px solid #cbd5e1',paddingTop:12}}>
        <h4>Item Photos</h4>
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>setPhotoFiles(Array.from(e.target.files||[]))}/>
        <div style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:10}}>{(form.photos||[]).map((x,i)=><div key={i}><img src={x.url} alt={`Item ${i+1}`} onClick={()=>setLightbox(x.url)} style={{width:85,height:85,objectFit:'cover',cursor:'pointer'}}/><br/><button type="button" onClick={()=>setForm(f=>({...f,photos:f.photos.filter((_,j)=>j!==i)}))}>Remove</button></div>)}</div>
        <h4>Datasheets, Warranties & Other Documents</h4>
        <input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" onChange={e=>setDocumentFiles(Array.from(e.target.files||[]))}/>
        {(form.attachments||[]).map((x,i)=><div key={i} style={{marginTop:8}}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.name}</a>{' '}<select value={x.documentType||'Other'} onChange={e=>setForm(f=>({...f,attachments:f.attachments.map((a,j)=>j===i?{...a,documentType:e.target.value}:a)}))}>{['Datasheet','Warranty','Manual','Inspection','Calibration','Other'].map(v=><option key={v}>{v}</option>)}</select>{' '}<button type="button" onClick={()=>setForm(f=>({...f,attachments:f.attachments.filter((_,j)=>j!==i)}))}>Remove</button></div>)}
        <div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:14}}>{[['warrantyProvider','Warranty Provider'],['warrantyStartDate','Warranty Start'],['warrantyExpiryDate','Warranty Expiry']].map(([key,label])=><label key={key}>{label}<br/><input style={field} type={key==='warrantyProvider'?'text':'date'} value={form[key] ? (key==='warrantyProvider'?form[key]:String(form[key]).slice(0,10)) : ''} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}</div>
       </section>
       <div style={{gridColumn:'1/-1',borderTop:'1px solid #cbd5e1',paddingTop:12}}><h4>Optional Opening Stock</h4><p>Select a location and quantity. The stock will be received through the approval workflow.</p></div>
     <label style={{display:'grid',gap:5}}>Storage Location<select style={field} value={opening.location} onChange={e=>setOpening({...opening,location:e.target.value})}><option value="">Select location</option>{locations.map(l=><option key={l._id} value={l._id}>{l.name}</option>)}</select></label>
     <label style={{display:'grid',gap:5}}>Opening Quantity<input style={field} type="number" min="0" step="any" value={opening.quantity} onChange={e=>setOpening({...opening,quantity:e.target.value})}/></label>
     <div style={{gridColumn:'1/-1',display:'flex',gap:10}}><button style={button} disabled={busy} type="submit">{editingId?'Save Changes':'Add Item'}</button>{editingId&&<button type="button" style={button} onClick={()=>{setEditingId(null);setForm(empty);setOpening({location:'',quantity:''});}}>Cancel</button>}</div>
    </form>}
    <section style={box}><h3>Inventory Register</h3><input aria-label="Search inventory" placeholder="Search part number, name or category" style={{...field,width:'100%',boxSizing:'border-box',marginBottom:14}} value={search} onChange={e=>setSearch(e.target.value)}/>
     <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',textAlign:'left'}}><thead><tr>{['Part Number','Name','Category','Tracking','Total Stock','Minimum','Actions'].map(x=><th key={x} style={{padding:10,borderBottom:'1px solid #cbd5e1'}}>{x}</th>)}</tr></thead><tbody>{filtered.map(i=><React.Fragment key={i._id}><tr><td style={{padding:10}}>{(i.photos?.[0]?.url||i.photoUrl)&&<img src={i.photos?.[0]?.url||i.photoUrl} alt={i.name} onClick={()=>setLightbox(i.photos?.[0]?.url||i.photoUrl)} style={{width:48,height:48,objectFit:'cover',cursor:'pointer',verticalAlign:'middle',marginRight:8}}/>}{i.partNumber}</td><td>{i.name}</td><td>{i.category}</td><td>{i.tracking}</td><td>{stock[i._id]||0}</td><td>{i.minimumStock||0}</td><td><button type="button" style={button} onClick={()=>openDetails(i._id)}>View Details</button>{' '}{canEdit&&<button type="button" style={button} onClick={()=>startEdit(i)}>Edit</button>}</td></tr><tr><td colSpan="7" style={{padding:'0 10px 14px',borderBottom:'1px solid #e2e8f0'}}><strong>Locations:</strong> {breakdown(i._id).length?breakdown(i._id).map(b=><span key={b._id} style={{display:'inline-block',margin:'5px 12px 0 0'}}>{b.location?.name||locations.find(l=>l._id===b.location)?.name||'Unknown'}: {b.quantity||0} available, {b.reserved||0} reserved</span>):'No posted stock at any location'}</td></tr><tr><td colSpan="7" style={{padding:10}}>{(i.photos||[]).map((x,j)=><img key={j} src={x.url} alt={`${i.name} ${j+1}`} onClick={()=>setLightbox(x.url)} style={{width:52,height:52,objectFit:'cover',marginRight:6,cursor:'pointer'}}/>)} {(i.attachments||[]).map((x,j)=><span key={j} style={{marginRight:12}}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.name}</a> ({x.documentType||'Document'})</span>)}</td></tr></React.Fragment>)}</tbody></table>{filtered.length===0&&<p>No matching items.</p>}</div>
    </section>
   </div>}
   {tab==='history' && <section style={box}><h3>Transaction History</h3><div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}><thead><tr>{['Date','Item','Type','Issue Mode','Quantity','Status'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{transactions.map(t=><tr key={t._id}><td>{new Date(t.createdAt).toLocaleDateString()}</td><td>{t.item?.name||'Unknown'}</td><td>{t.type}</td><td>{t.issueMode||'-'}</td><td>{t.quantity}</td><td>{t.status}</td></tr>)}</tbody></table></div>{transactions.length===0&&<p>No transactions yet.</p>}</section>}
  </>}
 </div>
 {selectedItemId && <InventoryItemDetails item={selectedItem} items={filtered} balances={balances} transactions={transactions} locations={locations} onSelectItem={item=>setSelectedItemId(item._id)} onBack={backFromDetails}/>}
 </>;
}
