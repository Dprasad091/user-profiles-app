/*
UserProfilesApp.jsx
Single-file React app (default export) implementing the build spec:
- Fetches users from https://jsonplaceholder.typicode.com/users
- Shows DiceBear avatars per username with SVG initials fallback
- Loading, error + retry, search, sort, responsive grid, accessible modal

How to use:
1) Create a React project (Vite or CRA).
2) Drop this file in `src/` and import in index.js: `import App from './UserProfilesApp'`.
3) Run `npm start`.

This file injects minimal CSS at runtime so no external styles are required.
*/

import React, { useEffect, useState, useRef } from 'react';

// ---------- Utilities ----------
const API_USERS = 'https://jsonplaceholder.typicode.com/users';
const avatarUrl = (username) => `https://avatars.dicebear.com/v2/avataaars/${encodeURIComponent(username)}.svg?options[mood][]=happy`;

function initialsDataURI(name, size = 128) {
  const initials = (name || '').split(' ').map(s => s[0] || '').slice(0,2).join('').toUpperCase() || '?';
  const bg = ['#E0F2FE','#FEF3C7','#FEE2E2','#ECFCCB','#DDD6FE'][Math.abs(name?.length || 0) % 5];
  const svg = `<?xml version='1.0' encoding='utf-8'?>` +
    `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>` +
    `<rect width='100%' height='100%' fill='${bg}' rx='20'/>` +
    `<text x='50%' y='54%' font-family='Arial, Helvetica, sans-serif' font-size='48' text-anchor='middle' fill='#111' font-weight='600'>${initials}</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Simple cache in memory + sessionStorage
const CACHE_KEY = 'users_cache_v1';
async function fetchUsers() {
  const res = await fetch(API_USERS, {cache: 'no-store'});
  if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`);
  return res.json();
}

// ---------- Styles injected ----------
const injectedCSS = `
:root{--bg:#f7f8fb;--card:#fff;--muted:#6b7280;--accent:#0ea5e9}
*{box-sizing:border-box}
html,body,#root{height:100%}
body{margin:0;font-family:Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial;background:var(--bg);color:#0f172a}
.app-shell{max-width:1100px;margin:28px auto;padding:20px}
.header{display:flex;gap:12px;align-items:center;justify-content:space-between;margin-bottom:18px}
.title{font-weight:700;font-size:20px}
.controls{display:flex;gap:8px;align-items:center}
.input{padding:10px 12px;border-radius:10px;border:1px solid #e6e9ef;background:white;min-width:220px}
.select{padding:10px;border-radius:10px;border:1px solid #e6e9ef;background:white}
.grid{display:grid;grid-template-columns:repeat(1,1fr);gap:14px}
@media(min-width:640px){.grid{grid-template-columns:repeat(2,1fr)}}
@media(min-width:1000px){.grid{grid-template-columns:repeat(3,1fr)}}
.card{background:var(--card);border-radius:12px;padding:14px;display:flex;gap:12px;align-items:flex-start;box-shadow:0 6px 18px rgba(12,12,12,0.06);transition:transform .12s ease, box-shadow .12s ease}
.card:focus-within,.card:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(12,12,12,0.08)}
.avatar{width:64px;height:64px;border-radius:12px;flex-shrink:0;overflow:hidden;background:linear-gradient(180deg,#fff,#f3f4f6)}
.meta{flex:1}
.name{font-size:16px;font-weight:700}
.username{font-size:13px;color:var(--muted);margin-top:2px}
.row{display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14px}
.chip{font-size:12px;padding:6px 8px;border-radius:999px;background:#f1f5f9;color:#0f172a}
.actions{margin-left:auto}
.button{padding:8px 10px;border-radius:8px;border:0;background:var(--accent);color:white;cursor:pointer}
.loader{display:flex;align-items:center;gap:10px}
.center{display:flex;justify-content:center;align-items:center}
.error{background:#fee2e2;color:#991b1b;padding:12px;border-radius:10px}
.footer{margin-top:18px;color:var(--muted);font-size:13px}
.modal-backdrop{position:fixed;inset:0;background:rgba(2,6,23,0.45);display:flex;align-items:center;justify-content:center}
.modal{width:min(720px,95%);background:white;border-radius:12px;padding:18px;box-shadow:0 30px 80px rgba(12,12,12,0.25)}
.modal-header{display:flex;align-items:center;gap:12px}
.kv{margin-top:8px}
.small{font-size:13px;color:var(--muted)}
`;

// ---------- Main App ----------
export default function App() {
  // state
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name_asc');
  const [selected, setSelected] = useState(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    // inject styles once
    if (!document.getElementById('userprofiles-styles')) {
      const s = document.createElement('style');
      s.id = 'userprofiles-styles';
      s.innerHTML = injectedCSS;
      document.head.appendChild(s);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) {
      try { const data = JSON.parse(cached); setUsers(data); setLoading(false); } catch(e){}
    }
    loadUsers(false);
    return () => { mountedRef.current = false };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadUsers(force = false) {
    setLoading(true); setError(null);
    try {
      if (!force) {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          setUsers(parsed);
          setLoading(false);
          return;
        }
      }
      const data = await fetchUsers();
      if (!mountedRef.current) return;
      setUsers(data);
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
      setLoading(false);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err.message || 'Failed to load');
      setLoading(false);
    }
  }

  // derived
  const filtered = users.filter(u => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (u.name||'').toLowerCase().includes(q) || (u.username||'').toLowerCase().includes(q) || (u.email||'').toLowerCase().includes(q);
  }).slice();

  filtered.sort((a,b) => {
    if (sort === 'name_asc') return a.name.localeCompare(b.name);
    if (sort === 'name_desc') return b.name.localeCompare(a.name);
    if (sort === 'city') return (a.address?.city||'').localeCompare(b.address?.city||'');
    return 0;
  });

  // handlers
  function onRetry() { loadUsers(true) }

  return (
    <div className="app-shell">
      <header className="header" aria-label="App header">
        <div>
          <div className="title">User Profiles</div>
          <div className="small">Minimal React SPA • Demo data</div>
        </div>

        <div className="controls">
          <input className="input" aria-label="Search users" placeholder="Search name, username, email..." value={query} onChange={e=>setQuery(e.target.value)} />
          <select className="select" aria-label="Sort" value={sort} onChange={e=>setSort(e.target.value)}>
            <option value="name_asc">Name ↑</option>
            <option value="name_desc">Name ↓</option>
            <option value="city">City</option>
          </select>
          <button className="button" onClick={()=>{ setQuery(''); setSort('name_asc'); }}>Reset</button>
        </div>
      </header>

      {loading && (
        <div className="center" style={{padding:36}} aria-busy="true">
          <div className="loader">
            <svg width="32" height="32" viewBox="0 0 50 50" aria-hidden>
              <circle cx="25" cy="25" r="20" fill="none" stroke="#0ea5e9" strokeWidth="5" strokeLinecap="round" strokeDasharray="31.4 31.4">
                <animateTransform attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="1s" repeatCount="indefinite" />
              </circle>
            </svg>
            <div>Loading users…</div>
          </div>
        </div>
      )}

      {!loading && error && (
        <div style={{marginBottom:12}}>
          <div className="error" role="alert">Error: {error}</div>
          <div style={{marginTop:10}}>
            <button className="button" onClick={onRetry}>Retry</button>
          </div>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="center" style={{padding:30}}>No users found for "{query}"</div>
      )}

      {!loading && !error && (
        <main>
          <section className="grid" aria-live="polite">
            {filtered.map(u => (
              <article key={u.id} className="card" tabIndex={0} aria-labelledby={`user-${u.id}-name`}>
                <div className="avatar" aria-hidden>
                  <img
                    src={avatarUrl(u.username)}
                    alt={`Avatar for ${u.name}`}
                    style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}
                    onError={(e)=>{ e.currentTarget.onerror=null; e.currentTarget.src = initialsDataURI(u.name); }}
                  />
                </div>
                <div className="meta">
                  <div id={`user-${u.id}-name`} className="name">{u.name}</div>
                  <div className="username">@{u.username}</div>
                  <div className="row">
                    <div style={{display:'flex',flexDirection:'column'}}>
                      <a href={`mailto:${u.email}`} className="small" aria-label={`Email ${u.email}`}>{u.email}</a>
                      <div className="small">{u.phone || '—'}</div>
                    </div>
                    <div style={{marginLeft:'12px'}} className="chip">{u.company?.name || '—'}</div>
                    <div style={{marginLeft:'8px'}} className="small">{u.address?.city || '—'}</div>
                  </div>
                </div>
                <div className="actions">
                  <button className="button" onClick={()=>setSelected(u)} aria-haspopup="dialog" aria-controls={`modal-${u.id}`}>View</button>
                </div>
              </article>
            ))}
          </section>

          <div className="footer">Data from jsonplaceholder.typicode.com • Avatars by DiceBear</div>
        </main>
      )}

      {selected && (
        <Modal user={selected} onClose={()=>setSelected(null)} />
      )}
    </div>
  );
}

// ---------- Modal component ----------
function Modal({ user, onClose }){
  const ref = useRef(null);
  useEffect(()=>{
    const prev = document.activeElement;
    ref.current?.focus?.();
    function onKey(e){ if (e.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKey);
    return ()=>{ window.removeEventListener('keydown', onKey); prev?.focus?.(); }
  },[onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Details for ${user.name}`}>
      <div className="modal">
        <div className="modal-header">
          <div className="avatar" style={{width:72,height:72}}>
            <img src={avatarUrl(user.username)} alt={`Avatar for ${user.name}`} style={{width:'100%',height:'100%',objectFit:'cover'}} onError={(e)=>{ e.currentTarget.onerror=null; e.currentTarget.src = initialsDataURI(user.name, 160); }} />
          </div>
          <div>
            <div style={{fontWeight:800,fontSize:18}}>{user.name}</div>
            <div className="small">@{user.username} • {user.company?.name}</div>
          </div>
          <div style={{marginLeft:'auto'}}>
            <button onClick={onClose} className="button" ref={ref}>Close</button>
          </div>
        </div>
        <div style={{marginTop:12}}>
          <div className="kv"><strong>Email:</strong> <a href={`mailto:${user.email}`}>{user.email}</a></div>
          <div className="kv"><strong>Phone:</strong> {user.phone}</div>
          <div className="kv"><strong>Website:</strong> <a href={`http://${user.website}`} target="_blank" rel="noreferrer">{user.website}</a></div>

          <h4 style={{marginTop:12}}>Address</h4>
          <div className="small">{user.address?.street || ''} {user.address?.suite || ''}</div>
          <div className="small">{user.address?.city || ''} • {user.address?.zipcode || ''}</div>

          <h4 style={{marginTop:12}}>Company</h4>
          <div className="small">{user.company?.name}</div>
          <div className="small">{user.company?.catchPhrase}</div>
        </div>
      </div>
    </div>
  );
}
