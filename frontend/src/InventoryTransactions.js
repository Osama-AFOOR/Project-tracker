import React, { useCallback, useEffect, useState } from 'react';
const API = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const field = { padding:10,border:'1px solid #cbd5e1',borderRadius:8,minWidth:0,width:'100%',boxSizing:'border-box' };
const btn = { padding:'10px 14px',border:0,borderRadius:8,background:'#245a91',color:'white',cursor:'pointer' };
const blank = { type:'Receipt',item:'',quantity:1,issueMode:'Temporary',sourceLocation:'',destinationLocation:'',issuerType:'Internal',issuerUser:'',issuerExternalParty:'',recipient:'',expectedReturnDate:'',originalIssue:'',adjustmentDirection:'Increase',notes:'',workforceRecordId:'',activityId:'' };
export default function InventoryTransactions({ token, role }) {
 const [form,setForm] = useState(blank),[items,setItems] = useState([]),[locations,setLocations] = useState([]),[parties,setParties] = useState([]),[users,setUsers] = useState([]),[transactions,setTransactions] = useState([]),[balances,setBalances] = useState([]),[error,setError] = useState(''),[notice,setNotice] = useState(''),[busy,setBusy] = useState(false);
 let currentUserId = '';
 try { currentUserId = String(JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).id||''); } catch(e) {}
 const canSubmit = ['Admin','Editor'].includes(role), canApprove = ['Admin','Approver'].includes(role);
 const request = useCallback(async (path,method='GET',body) => {
  const res = await fetch(`${API}${path}`,{method,headers:{Authorization:token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data = await res.json().catch(()=>({})); if(!res.ok) throw new Error(data.error||`Request failed (${res.status})`); return data;
 },[token]);
 const refresh = useCallback(async () => {
  try { const [a,b,c,d,e] = await Promise.all([request('/inventory/items'),request('/inventory/locations'),request('/inventory/parties'),request('/inventory/transactions'),request('/inventory/balances')]);
   setItems(Array.isArray(a)?a:[]);setLocations(Array.isArray(b)?b:[]);setParties(Array.isArray(c)?c:[]);setTransactions(Array.isArray(d)?d:[]);setBalances(Array.isArray(e)?e:[]);
   if(role==='Admin'){const u=await request('/admin/users');setUsers(Array.isArray(u)?u:[]);}setError('');
  }catch(e){setError(e.message);}
 },[request,role]);
 useEffect(()=>{refresh();},[refresh]);
 const change=(key,value)=>setForm(f=>({...f,[key]:value}));
 const run=async fn=>{setBusy(true);setError('');setNotice('');try{await fn();await refresh();setNotice('Saved successfully');}catch(e){setError(e.message);}finally{setBusy(false);}};
 const submit=e=>{e.preventDefault();run(async()=>{await request('/inventory/transactions/submit','POST',{...form,issuerUser:form.issuerType==='Internal'?(form.issuerUser||currentUserId):undefined});setForm(blank);});};
 const action=(id,verb)=>{if(!window.confirm(`${verb} this transaction?`))return;run(()=>request(`/inventory/transactions/${id}/${verb.toLowerCase()}`,'POST'));};
 const src=['Issue','Transfer','Adjustment'].includes(form.type),dst=['Receipt','Return','Transfer'].includes(form.type);
 const label=(text,child)=><label style={{display:'grid',gap:5}}>{text}{child}</label>;
 const select=(key,options)=><select style={field} value={form[key]} onChange={e=>change(key,e.target.value)}><option value="">Select...</option>{options.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select>;
 const locationOptions=locations.map(x=>({value:x._id,label:x.name}));
 const sourceBalance=balances.find(b=>String(b.item?._id||b.item)===form.item&&String(b.location?._id||b.location)===form.sourceLocation);
 const available=Math.max(0,Number(sourceBalance?.quantity||0)-Number(sourceBalance?.reserved||0));
 const pending=transactions.filter(t=>t.status==='Pending'&&String(t.item?._id||t.item)===form.item&&String(t.sourceLocation?._id||t.sourceLocation)===form.sourceLocation&&['Issue','Transfer'].includes(t.type)).reduce((sum,t)=>sum+Number(t.quantity||0),0);
 const overStock=src&&form.item&&form.sourceLocation&&((form.type==='Issue'||form.type==='Transfer'||(form.type==='Adjustment'&&form.adjustmentDirection==='Decrease'))&&Number(form.quantity)>available);
 return <div style={{display:'grid',gap:18,padding:12,color:'#17324d'}}><h2>Stock Transactions & Approvals</h2>
  {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}{notice&&<p role="status" style={{color:'#047857'}}>{notice}</p>}
  {canSubmit&&<form onSubmit={submit} style={{background:'#fff',padding:18,borderRadius:12,display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>
   {label('Transaction Type',<select style={field} value={form.type} onChange={e=>change('type',e.target.value)}>{['Receipt','Issue','Return','Transfer',...(role==='Admin'?['Adjustment']:[])].map(x=><option key={x}>{x}</option>)}</select>)}
   {label('Inventory Item',select('item',items.map(x=>({value:x._id,label:`${x.partNumber} | ${x.name}`}))))}
   {label('Quantity',<input style={field} type="number" min="0.000001" step="any" required value={form.quantity} onChange={e=>change('quantity',e.target.value)}/>)}
   {src&&label('Source Location',select('sourceLocation',locationOptions))}{dst&&label('Destination Location',select('destinationLocation',locationOptions))}
   {src&&form.item&&form.sourceLocation&&<div style={{gridColumn:'1/-1',padding:12,background:'#eff6ff',borderRadius:8}}><strong>Available at selected location: {available}</strong><span style={{marginLeft:16}}>Pending issue/transfer requests: {pending}</span>{overStock&&<p style={{color:'#b42318',marginBottom:0}}>Requested quantity exceeds available stock. Receive stock before issuing.</p>}</div>}
   {form.type==='Issue'&&label('Issue Mode',<select style={field} value={form.issueMode} onChange={e=>change('issueMode',e.target.value)}><option>Temporary</option><option>Permanent</option></select>)}
   {form.type==='Issue'&&form.issueMode==='Temporary'&&label('Expected Return Date',<input style={field} type="date" required value={form.expectedReturnDate} onChange={e=>change('expectedReturnDate',e.target.value)}/>)}
   {form.type==='Return'&&label('Original Temporary Issue',select('originalIssue',transactions.filter(t=>t.type==='Issue'&&t.issueMode==='Temporary'&&t.status==='Posted'&&String(t.item?._id||t.item)===form.item&&Number(t.returnedQuantity||0)<Number(t.quantity)).map(t=>({value:t._id,label:`${new Date(t.createdAt).toLocaleDateString()} | ${t.quantity-(t.returnedQuantity||0)} outstanding`}))))}
   {form.type==='Adjustment'&&label('Adjustment Direction',<select style={field} value={form.adjustmentDirection} onChange={e=>change('adjustmentDirection',e.target.value)}><option>Increase</option><option>Decrease</option></select>)}
   {label('Issuer Type',<select style={field} value={form.issuerType} onChange={e=>change('issuerType',e.target.value)}><option>Internal</option><option>External</option></select>)}
   {form.issuerType==='External'?label('External Party',select('issuerExternalParty',parties.map(x=>({value:x._id,label:x.name})))):label('Internal Issuer',role==='Admin'?select('issuerUser',[{value:currentUserId,label:'My account'},...users.filter(u=>u._id!==currentUserId).map(u=>({value:u._id,label:u.username}))]):<input style={field} readOnly value="My account"/>)}
   {label('Recipient',<input style={field} value={form.recipient} onChange={e=>change('recipient',e.target.value)}/>)}
   {label('Workforce Record ID (optional)',<input style={field} value={form.workforceRecordId} onChange={e=>change('workforceRecordId',e.target.value)}/>)}
   {label('Activity ID (optional)',<input style={field} value={form.activityId} onChange={e=>change('activityId',e.target.value)}/>)}
   {label('Notes',<input style={field} value={form.notes} onChange={e=>change('notes',e.target.value)}/>)}
   <button style={btn} disabled={busy||Boolean(overStock)} type="submit">Submit Transaction</button>
  </form>}
  <section style={{background:'#fff',padding:18,borderRadius:12}}><h3>Transactions</h3><button style={btn} type="button" onClick={refresh}>Refresh</button><div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left',borderSpacing:'0 12px'}}><thead><tr>{['Date','Item','Type','Mode','Qty','Status','Actions'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{transactions.map(t=><tr key={t._id}><td>{new Date(t.createdAt).toLocaleDateString()}</td><td>{t.item?.name||'Unknown'}</td><td>{t.type}</td><td>{t.issueMode||'-'}</td><td>{t.quantity}</td><td>{t.status}</td><td>{canApprove&&t.status==='Pending'&&<div style={{display:'flex',gap:6}}><button style={btn} disabled={busy} onClick={()=>action(t._id,'Approve')}>Approve</button><button style={{...btn,background:'#b42318'}} disabled={busy} onClick={()=>action(t._id,'Reject')}>Reject</button></div>}</td></tr>)}</tbody></table></div></section>
 </div>;
}
