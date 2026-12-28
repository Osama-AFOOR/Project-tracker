import React, { useCallback, useEffect, useMemo, useState } from 'react';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const box = { background: '#fff', padding: 18, borderRadius: 12, boxShadow: '0 2px 10px #10243a15' };
const field = { padding: 10, border: '1px solid #cbd5e1', borderRadius: 7, minWidth: 0 };
const button = { ...field, background: '#17436c', color: '#fff', cursor: 'pointer' };
const empty = { partNumber: '', name: '', category: 'Spare Part', description: '', manufacturer: '', model: '', unit: 'Each', minimumStock: 0, reorderQuantity: 0, tracking: 'Quantity', assetReference: '', machineReference: '', activityReference: '' };

export default function InventoryManagement({ token, role, onBack }) {
  const [items, setItems] = useState([]);
  const [balances, setBalances] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const canEdit = ['Admin', 'Editor'].includes(role);
  const request = useCallback(async (path, options = {}) => {
    const res = await fetch(`${API}/inventory${path}`, { ...options, headers: { Authorization: token, ...(options.body ? { 'Content-Type': 'application/json' } : {}) } });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }, [token]);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([request('/items'), request('/balances'), request('/transactions')]);
      setItems(Array.isArray(a) ? a : []); setBalances(Array.isArray(b) ? b : []); setTransactions(Array.isArray(c) ? c : []); setError('');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [request]);
  useEffect(() => { refresh(); }, [refresh]);
  const filtered = useMemo(() => items.filter(i => `${i.partNumber} ${i.name} ${i.category}`.toLowerCase().includes(search.toLowerCase())), [items, search]);
  const stock = useMemo(() => {
    const totals = {};
    balances.forEach(b => { const id = b.item?._id || b.item; totals[id] = (totals[id] || 0) + Number(b.quantity || 0); });
    return totals;
  }, [balances]);
  const save = async e => {
    e.preventDefault();
    try {
      await request(editingId ? `/items/${editingId}` : '/items', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(form) });
      setForm(empty); setEditingId(null); await refresh(); setTab('register');
    } catch (e) { setError(e.message); }
  };
  const startEdit = item => { setForm({ ...empty, ...item }); setEditingId(item._id); setTab('register'); };
  return <div style={{ padding: 'clamp(12px,3vw,28px)', background: '#f3f6fa', color: '#17324d', minHeight: 400 }}>
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
      <h2>Spare Parts, Tools & Equipment</h2>
      {onBack && <button type="button" style={button} onClick={onBack}>Back</button>}
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
      {[['overview','Overview'],['register','Inventory Register'],['history','Transaction History']].map(([id,label]) => <button type="button" key={id} style={{ ...button, background: tab === id ? '#17436c' : '#64748b' }} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {error && <p role="alert" style={{ color: '#a21d2a' }}>{error}</p>}
    {loading ? <p>Loading inventory...</p> : <>
      {tab === 'overview' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 16 }}>
        <div style={box}><strong>Registered Items</strong><h2>{items.length}</h2></div>
        <div style={box}><strong>Spare Parts</strong><h2>{items.filter(i => i.category === 'Spare Part').length}</h2></div>
        <div style={box}><strong>Tools</strong><h2>{items.filter(i => i.category === 'Tool').length}</h2></div>
        <div style={box}><strong>Maintenance Equipment</strong><h2>{items.filter(i => i.category === 'Maintenance Equipment').length}</h2></div>
        <div style={box}><strong>Low Stock Items</strong><h2>{items.filter(i => (stock[i._id] || 0) < Number(i.minimumStock || 0)).length}</h2></div>
        <div style={box}><strong>Draft Transactions</strong><h2>{transactions.filter(t => t.status === 'Draft').length}</h2></div>
        <p style={{ gridColumn: '1/-1' }}>Stock posting and approvals will be activated in the transaction phase. Current balances are read-only.</p>
      </div>}
      {tab === 'register' && <div style={{ display: 'grid', gap: 20 }}>
        {canEdit && <form onSubmit={save} style={{ ...box, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
          <h3 style={{ gridColumn: '1/-1' }}>{editingId ? 'Edit Item' : 'Register New Item'}</h3>
          {[['partNumber','Part Number'],['name','Item Name'],['description','Description'],['manufacturer','Manufacturer'],['model','Model'],['unit','Unit'],['assetReference','Asset Reference (optional)'],['machineReference','Machine Reference (optional)'],['activityReference','Activity Reference (optional)']].map(([key,label]) => <label key={key} style={{ display: 'grid', gap: 5 }}>{label}<input style={field} required={['partNumber','name'].includes(key)} disabled={editingId && key === 'partNumber'} value={form[key] || ''} onChange={e => setForm({ ...form, [key]: e.target.value })}/></label>)}
          <label style={{ display: 'grid', gap: 5 }}>Category<select style={field} disabled={Boolean(editingId)} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{['Spare Part','Tool','Maintenance Equipment'].map(v => <option key={v}>{v}</option>)}</select></label>
          <label style={{ display: 'grid', gap: 5 }}>Tracking<select style={field} disabled={Boolean(editingId)} value={form.tracking} onChange={e => setForm({ ...form, tracking: e.target.value })}>{['Quantity','Individual'].map(v => <option key={v}>{v}</option>)}</select></label>
          {[['minimumStock','Minimum Stock'],['reorderQuantity','Reorder Quantity']].map(([key,label]) => <label key={key} style={{ display: 'grid', gap: 5 }}>{label}<input style={field} type="number" min="0" value={form[key]} onChange={e => setForm({ ...form, [key]: Number(e.target.value) })}/></label>)}
          <div style={{ gridColumn: '1/-1', display: 'flex', gap: 10 }}><button style={button} type="submit">{editingId ? 'Save Changes' : 'Add Item'}</button>{editingId && <button type="button" style={button} onClick={() => { setEditingId(null); setForm(empty); }}>Cancel</button>}</div>
        </form>}
        <section style={box}><h3>Inventory Register</h3><input aria-label="Search inventory" placeholder="Search part number, name or category" style={{ ...field, width: '100%', boxSizing: 'border-box', marginBottom: 14 }} value={search} onChange={e => setSearch(e.target.value)}/>
          <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}><thead><tr>{['Part Number','Name','Category','Tracking','Stock','Minimum','Actions'].map(x => <th key={x} style={{ padding: 10, borderBottom: '1px solid #cbd5e1' }}>{x}</th>)}</tr></thead><tbody>{filtered.map(i => <tr key={i._id}><td style={{ padding: 10 }}>{i.partNumber}</td><td>{i.name}</td><td>{i.category}</td><td>{i.tracking}</td><td>{stock[i._id] || 0}</td><td>{i.minimumStock || 0}</td><td>{canEdit && <button type="button" style={button} onClick={() => startEdit(i)}>Edit</button>}</td></tr>)}</tbody></table>{filtered.length === 0 && <p>No matching items.</p>}</div>
        </section>
      </div>}
      {tab === 'history' && <section style={box}><h3>Transaction History</h3><div style={{ overflowX: 'auto' }}><table style={{ width: '100%', textAlign: 'left' }}><thead><tr>{['Date','Item','Type','Issue Mode','Quantity','Status'].map(x => <th key={x}>{x}</th>)}</tr></thead><tbody>{transactions.map(t => <tr key={t._id}><td>{new Date(t.createdAt).toLocaleDateString()}</td><td>{t.item?.name || 'Unknown'}</td><td>{t.type}</td><td>{t.issueMode || '-'}</td><td>{t.quantity}</td><td>{t.status}</td></tr>)}</tbody></table></div>{transactions.length === 0 && <p>No transactions yet.</p>}</section>}
    </>}
  </div>;
}
