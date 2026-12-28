import React, { useCallback, useEffect, useState } from 'react';
const API = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const inputStyle = { padding: 10, border: '1px solid #cbd5e1', borderRadius: 8 };
const buttonStyle = { ...inputStyle, background: '#17436c', color: 'white', cursor: 'pointer' };
export default function InventoryAdministration({ token }) {
  const [locations, setLocations] = useState([]);
  const [parties, setParties] = useState([]);
  const [settings, setSettings] = useState({});
  const [location, setLocation] = useState({ name: '', building: '', area: '' });
  const [party, setParty] = useState({ name: '', type: 'Contractor', contactPerson: '', email: '', phone: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const request = useCallback(async (path, method = 'GET', body) => {
    const response = await fetch(`${API}/inventory${path}`, { method, headers: { Authorization: token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Request failed'); return data;
  }, [token]);
  const load = useCallback(async () => {
    try { const [a,b,c] = await Promise.all([request('/locations'), request('/parties'), request('/settings')]); setLocations(a); setParties(b); setSettings(c); setError(''); }
    catch (e) { setError(e.message); }
  }, [request]);
  useEffect(() => { load(); }, [load]);
  const submit = async (e, path, body, reset) => { e.preventDefault(); try { await request(path, 'POST', body); reset(); setMessage('Saved successfully'); await load(); } catch (e) { setError(e.message); } };
  const saveSettings = async () => { try { await request('/settings', 'PUT', settings); setMessage('Approval settings saved'); await load(); } catch (e) { setError(e.message); } };
  return <div style={{ display: 'grid', gap: 20, padding: 12 }}>
    <h3>Inventory Administration</h3>{error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}{message && <p role="status">{message}</p>}
    <section><h4>Storage Locations</h4><form onSubmit={e => submit(e, '/locations', location, () => setLocation({ name: '', building: '', area: '' }))} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{[['name','Location Name'],['building','Building'],['area','Area']].map(([k,l]) => <input key={k} aria-label={l} placeholder={l} required={k === 'name'} style={inputStyle} value={location[k]} onChange={e => setLocation({ ...location, [k]: e.target.value })}/>)}<button style={buttonStyle}>Add Location</button></form><ul>{locations.map(x => <li key={x._id}>{x.name}{x.building ? ` | ${x.building}` : ''}{x.area ? ` | ${x.area}` : ''}</li>)}</ul></section>
    <section><h4>External Parties</h4><form onSubmit={e => submit(e, '/parties', party, () => setParty({ name: '', type: 'Contractor', contactPerson: '', email: '', phone: '' }))} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><input style={inputStyle} aria-label="Party Name" required placeholder="Party Name" value={party.name} onChange={e => setParty({ ...party, name: e.target.value })}/><select style={inputStyle} value={party.type} onChange={e => setParty({ ...party, type: e.target.value })}>{['Supplier','Contractor','Service Provider','Other'].map(x => <option key={x}>{x}</option>)}</select>{[['contactPerson','Contact Person'],['email','Email'],['phone','Phone']].map(([k,l]) => <input key={k} style={inputStyle} aria-label={l} placeholder={l} value={party[k]} onChange={e => setParty({ ...party, [k]: e.target.value })}/>)}<button style={buttonStyle}>Add External Party</button></form><ul>{parties.map(x => <li key={x._id}>{x.name} ({x.type})</li>)}</ul></section>
    <section><h4>Approval Settings</h4><p>These settings are saved now. Stock posting and approvals will become active in Phase 2.</p>{[['requireIssueApproval','Require approval for issues'],['requireReceiptApproval','Require approval for receipts'],['requireTransferApproval','Require approval for transfers'],['requireAdjustmentApproval','Require approval for adjustments']].map(([k,l]) => <label key={k} style={{ display: 'block', margin: '10px 0' }}><input type="checkbox" checked={Boolean(settings[k])} onChange={e => setSettings({ ...settings, [k]: e.target.checked })}/> {l}</label>)}<button type="button" style={buttonStyle} onClick={saveSettings}>Save Approval Settings</button></section>
  </div>;
}
