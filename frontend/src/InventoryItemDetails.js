import React, { useState } from 'react';
const panel = { background:'#fff',borderRadius:12,padding:18,boxShadow:'0 2px 10px #10243a15' };
const btn = { padding:'11px 16px',border:0,borderRadius:8,background:'#17436c',color:'#fff',cursor:'pointer',minHeight:44 };
const value = v => v === null || v === undefined || v === '' ? 'Not specified' : String(v);
const date = v => v ? new Date(v).toLocaleDateString() : 'Not specified';
export default function InventoryItemDetails({ item, items = [], balances = [], transactions = [], locations = [], onSelectItem, onBack }) {
 const [photoIndex,setPhotoIndex] = useState(-1);
 if (!item) return <p>No inventory item selected.</p>;
 const currentIndex = items.findIndex(x => String(x._id) === String(item._id));
 const previous = currentIndex > 0 ? items[currentIndex-1] : null;
 const next = currentIndex >= 0 && currentIndex < items.length-1 ? items[currentIndex+1] : null;
 const photos = item.photos?.length ? item.photos : item.photoUrl ? [{url:item.photoUrl}] : [];
 const byLocation = balances.filter(b => String(b.item?._id || b.item) === String(item._id));
 const movements = transactions.filter(t => String(t.item?._id || t.item) === String(item._id));
 const total = byLocation.reduce((n,b) => n+Number(b.quantity||0),0);
 const reserved = byLocation.reduce((n,b) => n+Number(b.reserved||0),0);
 const row = (label,v) => <div style={{padding:'9px 0',borderBottom:'1px solid #e2e8f0'}}><strong>{label}: </strong>{value(v)}</div>;
 return <div style={{display:'grid',gap:18,padding:'clamp(12px,3vw,24px)',background:'#f3f6fa',color:'#17324d'}}>
  <div style={{display:'flex',flexWrap:'wrap',gap:10,alignItems:'center',justifyContent:'space-between'}}>
   <button type="button" style={btn} onClick={onBack}>Back to Inventory Register</button>
   <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
    <button type="button" style={btn} disabled={!previous} onClick={()=>{setPhotoIndex(-1);onSelectItem(previous);window.scrollTo(0,0);}}>Previous</button>
    <strong>Item {currentIndex+1} / {items.length}</strong>
    <button type="button" style={btn} disabled={!next} onClick={()=>{setPhotoIndex(-1);onSelectItem(next);window.scrollTo(0,0);}}>Next</button>
   </div>
  </div>
  <section style={panel}><h2>{item.name}</h2><p>{item.partNumber} | {item.category}</p>
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:16}}>
    <div>{row('Description',item.description)}{row('Manufacturer',item.manufacturer)}{row('Model',item.model)}{row('Unit',item.unit)}{row('Tracking',item.tracking)}</div>
    <div>{row('Minimum Stock',item.minimumStock)}{row('Reorder Quantity',item.reorderQuantity)}{row('Asset Reference',item.assetReference)}{row('Machine Reference',item.machineReference)}{row('Activity Reference',item.activityReference)}</div>
   </div>
  </section>
  <section style={panel}><h3>Photos</h3>{photos.length ? <div style={{display:'flex',flexWrap:'wrap',gap:10}}>{photos.map((p,i)=><button type="button" key={i} onClick={()=>setPhotoIndex(i)} style={{padding:0,border:'none',background:'transparent',cursor:'pointer'}}><img src={p.url} alt={`${item.name} ${i+1}`} style={{width:125,height:110,objectFit:'cover',borderRadius:8}}/></button>)}</div>:<p>No photos attached.</p>}</section>
  <section style={panel}><h3>Documents & Attachments</h3>{item.attachments?.length ? <ul>{item.attachments.map((a,i)=><li key={i} style={{marginBottom:10}}><a href={a.url} target="_blank" rel="noopener noreferrer">{a.name || `Document ${i+1}`}</a> ({a.documentType || 'Document'})</li>)}</ul>:<p>No documents attached.</p>}</section>
  <section style={panel}><h3>Warranty</h3>{row('Provider',item.warrantyProvider)}{row('Start Date',date(item.warrantyStartDate))}{row('Expiry Date',date(item.warrantyExpiryDate))}</section>
  <section style={panel}><h3>Stock by Location</h3><p><strong>Total: {total}</strong> | Reserved: {reserved} | Available: {Math.max(0,total-reserved)}</p>
   <div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}><thead><tr><th>Location</th><th>Quantity</th><th>Reserved</th><th>Available</th></tr></thead><tbody>{byLocation.map((b,i)=><tr key={b._id||i}><td>{b.location?.name || locations.find(l=>l._id===b.location)?.name || 'Unknown'}</td><td>{b.quantity||0}</td><td>{b.reserved||0}</td><td>{Math.max(0,Number(b.quantity||0)-Number(b.reserved||0))}</td></tr>)}</tbody></table></div>{!byLocation.length&&<p>No posted stock at any location.</p>}
  </section>
  <section style={panel}><h3>Transaction History</h3><div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left',borderSpacing:'0 12px'}}><thead><tr>{['Date','Type','Mode','Quantity','From','To','Status'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{movements.map(t=><tr key={t._id}><td>{date(t.createdAt)}</td><td>{t.type}</td><td>{t.issueMode||'-'}</td><td>{t.quantity}</td><td>{locations.find(l=>l._id===String(t.sourceLocation?._id||t.sourceLocation))?.name||'-'}</td><td>{locations.find(l=>l._id===String(t.destinationLocation?._id||t.destinationLocation))?.name||'-'}</td><td>{t.status}</td></tr>)}</tbody></table></div>{!movements.length&&<p>No transactions found.</p>}</section>
  {photoIndex>=0&&<div role="dialog" aria-label="Item photo" onClick={()=>setPhotoIndex(-1)} style={{position:'fixed',inset:0,zIndex:1000,background:'#000d',display:'grid',placeItems:'center',padding:20}}><button type="button" style={{...btn,position:'absolute',top:16,right:16}} onClick={()=>setPhotoIndex(-1)}>Close</button><img src={photos[photoIndex]?.url} alt="Enlarged item" style={{maxWidth:'95%',maxHeight:'85vh',objectFit:'contain'}}/></div>}
 </div>;
}
