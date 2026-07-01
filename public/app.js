const STAGES = ["Sourced","Contacted","Screening","Interviewing","Offer","Hired","Rejected"];
const STAGE_COLORS = {
  Sourced:"#8A7D91", Contacted:"#6B3593", Screening:"#3D1852",
  Interviewing:"#1D7DDB", Offer:"#E0912A", Hired:"#0E9F8E", Rejected:"#C2456B"
};
const PILL_BG = {
  Sourced:"#F1EBF6", Contacted:"#F1EBF6", Screening:"#F1EBF6",
  Interviewing:"#E5EEFA", Offer:"#FBEEDD", Hired:"#E4F5F2", Rejected:"#F8E7EC"
};
const PILL_FG = {
  Sourced:"#5A5060", Contacted:"#6B3593", Screening:"#3D1852",
  Interviewing:"#1D7DDB", Offer:"#E0912A", Hired:"#0E9F8E", Rejected:"#C2456B"
};
const ROLE_STATUSES = ["Open","On Hold","Filled","Closed"];
const ROLE_STATUS_BG = {"Open":"#E4F5F2","On Hold":"#FBEEDD","Filled":"#F1EBF6","Closed":"#F0EDF2"};
const ROLE_STATUS_FG = {"Open":"#0E9F8E","On Hold":"#E0912A","Filled":"#6B3593","Closed":"#8A7D91"};

let state = {
  candidates: [], roles: [], generalNotes: [],
  view: "dashboard", loaded: false,
  search: "", stageFilter: "All",
  openDetail: null, editingCandidate: null, editingRole: null,
  currentUser: null,
};

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 401) { window.location.href = '/login'; throw new Error('Not authenticated'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

async function loadData(){
  try {
    const me = await api('/auth/me');
    state.currentUser = me;
    const boot = await api('/api/bootstrap');
    state.candidates = boot.candidates;
    state.roles = boot.roles;
    state.generalNotes = boot.generalNotes;
  } catch (e) {
    console.error(e);
    return;
  }
  state.loaded = true;
  render();
}

function uid(){ return Math.random().toString(36).slice(2,10); }
function fmtDate(d){ return d ? new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : '—'; }
function roleById(id){ return state.roles.find(r=>r.id===id); }
function setView(v){ state.view = v; state.openDetail=null; render(); }

function render(){
  const app = document.getElementById('app');
  if(!state.loaded){ app.innerHTML = '<div class="loading-screen">Loading Hlx Talent CRM…</div>'; return; }

  app.innerHTML = `
    <div class="sidebar">
      <div class="brand">
        <img class="brand-logo" src="/img/hlx-logo-web.png" alt="Hlx">
        <div class="brand-sub">Talent CRM</div>
      </div>
      ${navItem('dashboard','Dashboard')}
      ${navItem('roles','Open Roles')}
      ${navItem('candidates','Candidates')}
      ${navItem('notes','Notes')}
      <div class="sidebar-foot">
        <div class="sidebar-user">${esc(state.currentUser?.name || '')}</div>
        <button class="logout-link" data-action="logout">Log out</button>
      </div>
    </div>
    <div class="main">
      ${state.view==='dashboard' ? renderDashboard() : ''}
      ${state.view==='roles' ? renderRoles() : ''}
      ${state.view==='candidates' ? renderCandidates() : ''}
      ${state.view==='notes' ? renderNotesPage() : ''}
    </div>
    ${state.editingCandidate!==null ? renderCandidateModal() : ''}
    ${state.editingRole!==null ? renderRoleModal() : ''}
    ${state.openDetail ? renderDrawer() : ''}
  `;
  attachHandlers();
}

function navItem(key,label){
  return `<div class="nav-item ${state.view===key?'active':''}" data-nav="${key}"><span class="nav-dot"></span>${label}</div>`;
}

function renderDashboard(){
  const total = state.candidates.length;
  const hired = state.candidates.filter(c=>c.stage==='Hired').length;
  const active = state.candidates.filter(c=>!['Hired','Rejected'].includes(c.stage)).length;
  const openRoles = state.roles.filter(r=>r.status==='Open').length;

  const maxCount = Math.max(1, ...STAGES.map(s=>state.candidates.filter(c=>c.stage===s).length));
  const recent = [...state.candidates].sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).slice(0,6);
  const rolesList = [...state.roles].sort((a,b)=>new Date(b.openedDate||0)-new Date(a.openedDate||0)).slice(0,6);

  return `
    <div class="topbar">
      <div><h1 class="page-title">Dashboard</h1><div class="page-sub">Internal hiring pipeline overview</div></div>
    </div>
    <div class="stat-row">
      <div class="stat-card"><div class="stat-num">${openRoles}</div><div class="stat-label">Open roles</div></div>
      <div class="stat-card"><div class="stat-num">${total}</div><div class="stat-label">Total candidates</div></div>
      <div class="stat-card"><div class="stat-num">${active}</div><div class="stat-label">Active in pipeline</div></div>
      <div class="stat-card"><div class="stat-num">${hired}</div><div class="stat-label">Hired</div></div>
    </div>
    <div class="funnel-card">
      <div class="funnel-title">Pipeline by stage</div>
      ${STAGES.map(s=>{
        const n = state.candidates.filter(c=>c.stage===s).length;
        const pct = Math.max(4, Math.round((n/maxCount)*100));
        return `<div class="funnel-row">
          <div class="funnel-label">${s}</div>
          <div class="funnel-track"><div class="funnel-fill" style="width:${n?pct:0}%;background:${STAGE_COLORS[s]}"></div></div>
          <div class="funnel-count">${n}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="two-col">
      <div class="panel">
        <div class="panel-title">Recently updated candidates</div>
        ${recent.length ? recent.map(c=>`
          <div class="feed-item">
            <div class="feed-name">${esc(c.name)}</div>
            <div class="feed-meta">${esc(roleById(c.roleId)?.title||'No role linked')} · ${c.stage} · ${fmtDate(c.updatedAt)}</div>
          </div>`).join('') : '<div class="feed-meta">No candidates yet.</div>'}
      </div>
      <div class="panel">
        <div class="panel-title">Open roles</div>
        ${rolesList.length ? rolesList.map(r=>{
          const n = state.candidates.filter(c=>c.roleId===r.id && !['Hired','Rejected'].includes(c.stage)).length;
          return `<div class="feed-item">
            <div class="feed-name">${esc(r.title)}</div>
            <div class="feed-meta">${esc(r.department||'—')} · ${r.status} · ${n} active candidate${n===1?'':'s'}</div>
          </div>`;
        }).join('') : '<div class="feed-meta">No roles added yet.</div>'}
      </div>
    </div>
  `;
}

function renderRoles(){
  const roles = [...state.roles].sort((a,b)=>new Date(b.openedDate||0)-new Date(a.openedDate||0));
  return `
    <div class="topbar">
      <div><h1 class="page-title">Open Roles</h1><div class="page-sub">${state.roles.length} requisitions</div></div>
      <button class="btn btn-primary" data-action="new-role">+ Add role</button>
    </div>
    ${roles.length ? `
    <table>
      <thead><tr><th>Role</th><th>Department</th><th>Hiring manager</th><th>Status</th><th>Headcount</th><th>Candidates</th><th>Opened</th></tr></thead>
      <tbody>
        ${roles.map(r=>{
          const n = state.candidates.filter(c=>c.roleId===r.id).length;
          return `<tr data-open-role="${r.id}">
            <td><div class="name-cell">${esc(r.title)}</div></td>
            <td>${esc(r.department||'—')}</td>
            <td>${esc(r.hiringManager||'—')}</td>
            <td><span class="pill" style="background:${ROLE_STATUS_BG[r.status]};color:${ROLE_STATUS_FG[r.status]}">${r.status}</span></td>
            <td>${r.headcount||1}</td>
            <td>${n}</td>
            <td class="sub-cell">${r.openedDate ? fmtDate(r.openedDate) : '—'}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>` : `<div class="empty-state"><div class="display">No roles added yet</div>Add your first open role to start linking candidates to it.</div>`}
  `;
}

function renderCandidates(){
  let list = state.candidates.filter(c=>{
    const roleTitle = roleById(c.roleId)?.title || '';
    const matchesSearch = !state.search || (c.name+roleTitle+(c.location||'')).toLowerCase().includes(state.search.toLowerCase());
    const matchesStage = state.stageFilter==='All' || c.stage===state.stageFilter;
    return matchesSearch && matchesStage;
  }).sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));

  return `
    <div class="topbar">
      <div><h1 class="page-title">Candidates</h1><div class="page-sub">${state.candidates.length} total</div></div>
      <button class="btn btn-primary" data-action="new-candidate">+ Add candidate</button>
    </div>
    <div class="toolbar">
      <input class="search-input" placeholder="Search name, role, location…" id="candidateSearch" value="${esc(state.search)}">
      <select class="filter" id="stageFilter">
        <option ${state.stageFilter==='All'?'selected':''}>All</option>
        ${STAGES.map(s=>`<option ${state.stageFilter===s?'selected':''}>${s}</option>`).join('')}
      </select>
    </div>
    ${list.length ? `
    <table>
      <thead><tr><th>Candidate</th><th>Role</th><th>Department</th><th>Stage</th><th>Updated</th></tr></thead>
      <tbody>
        ${list.map(c=>{
          const r = roleById(c.roleId);
          return `<tr data-open="${c.id}">
            <td><div class="name-cell">${esc(c.name)}</div><div class="sub-cell">${esc(c.location||'')}</div></td>
            <td>${esc(r?.title||'—')}</td>
            <td>${esc(r?.department||'—')}</td>
            <td><span class="pill" style="background:${PILL_BG[c.stage]};color:${PILL_FG[c.stage]}">${c.stage}</span></td>
            <td class="sub-cell">${fmtDate(c.updatedAt)}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>` : `<div class="empty-state"><div class="display">No candidates match yet</div>Add your first candidate to start tracking the pipeline.</div>`}
  `;
}

function renderNotesPage(){
  const notes = [...state.generalNotes].sort((a,b)=>new Date(b.date)-new Date(a.date));
  return `
    <div class="topbar">
      <div><h1 class="page-title">Notes</h1><div class="page-sub">General notes not tied to a specific candidate</div></div>
    </div>
    <div class="panel" style="margin-bottom:20px;">
      <div class="add-note">
        <textarea id="newGeneralNoteText" placeholder="Jot down a reminder, process note, meeting takeaway…"></textarea>
        <button class="btn btn-primary" data-action="add-general-note">Add note</button>
      </div>
    </div>
    ${notes.length ? notes.map(n=>`
      <div class="note-item" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
        <div>
          <div class="note-date">${fmtDate(n.date)}</div>
          <div>${esc(n.text)}</div>
        </div>
        <button class="btn btn-ghost" data-action="delete-general-note" data-id="${n.id}" style="flex-shrink:0;padding:5px 10px;font-size:12px;">Delete</button>
      </div>`).join('') : `<div class="empty-state"><div class="display">No notes yet</div>Add your first note above.</div>`}
  `;
}

function renderRoleModal(){
  const editing = state.editingRole;
  const r = editing==='new' ? {title:'',department:'',hiringManager:'',status:'Open',headcount:1,openedDate:new Date().toISOString().slice(0,10)} : state.roles.find(x=>x.id===editing);
  return `
  <div class="overlay" data-close="modal">
    <div class="modal">
      <h3>${editing==='new'?'Add role':'Edit role'}</h3>
      <div class="modal-sub">Internal requisition details</div>
      ${state.formError ? `<div class="form-error">${esc(state.formError)}</div>` : ''}
      <div class="field"><label>Role title</label><input id="rf_title" value="${esc(r.title)}"></div>
      <div class="field-row">
        <div class="field"><label>Department</label><input id="rf_dept" value="${esc(r.department||'')}"></div>
        <div class="field"><label>Hiring manager</label><input id="rf_hm" value="${esc(r.hiringManager||'')}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Status</label>
          <select id="rf_status">${ROLE_STATUSES.map(s=>`<option ${r.status===s?'selected':''}>${s}</option>`).join('')}</select>
        </div>
        <div class="field"><label>Headcount</label><input id="rf_headcount" type="number" min="1" value="${r.headcount||1}"></div>
      </div>
      <div class="field"><label>Opened date</label><input id="rf_opened" type="date" value="${(r.openedDate||'').slice(0,10)}"></div>
      <div class="modal-actions">
        ${editing!=='new' ? `<button class="btn btn-danger" data-action="delete-role" data-id="${r.id}" style="margin-right:auto;">Delete</button>` : ''}
        <button class="btn btn-ghost" data-close="modal">Cancel</button>
        <button class="btn btn-primary" data-action="save-role" data-id="${editing==='new'?'':r.id}">Save</button>
      </div>
    </div>
  </div>`;
}

function renderCandidateModal(){
  const editing = state.editingCandidate;
  const c = editing==='new' ? {name:'',email:'',phone:'',roleId:'',location:'',source:'',stage:'Sourced'} : state.candidates.find(x=>x.id===editing);
  return `
  <div class="overlay" data-close="modal">
    <div class="modal">
      <h3>${editing==='new'?'Add candidate':'Edit candidate'}</h3>
      <div class="modal-sub">Core details for the pipeline record</div>
      ${state.formError ? `<div class="form-error">${esc(state.formError)}</div>` : ''}
      <div class="field"><label>Full name</label><input id="f_name" value="${esc(c.name)}"></div>
      <div class="field-row">
        <div class="field"><label>Email</label><input id="f_email" value="${esc(c.email||'')}"></div>
        <div class="field"><label>Phone</label><input id="f_phone" value="${esc(c.phone||'')}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Role applying for</label>
          <select id="f_role"><option value="">— Not linked —</option>${state.roles.map(r=>`<option value="${r.id}" ${c.roleId===r.id?'selected':''}>${esc(r.title)}</option>`).join('')}</select>
        </div>
        <div class="field"><label>Location</label><input id="f_loc" value="${esc(c.location||'')}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Source</label><input id="f_source" value="${esc(c.source||'')}" placeholder="LinkedIn, referral…"></div>
        <div class="field"><label>Stage</label>
          <select id="f_stage">${STAGES.map(s=>`<option ${c.stage===s?'selected':''}>${s}</option>`).join('')}</select>
        </div>
      </div>
      <div class="modal-actions">
        ${editing!=='new' ? `<button class="btn btn-danger" data-action="delete-candidate" data-id="${c.id}" style="margin-right:auto;">Delete</button>` : ''}
        <button class="btn btn-ghost" data-close="modal">Cancel</button>
        <button class="btn btn-primary" data-action="save-candidate" data-id="${editing==='new'?'':c.id}">Save</button>
      </div>
    </div>
  </div>`;
}

function renderDrawer(){
  const c = state.candidates.find(x=>x.id===state.openDetail);
  if(!c) return '';
  const r = roleById(c.roleId);
  const notes = (c.notes||[]).slice().sort((a,b)=>new Date(b.date)-new Date(a.date));
  return `
  <div class="drawer-overlay" data-close="drawer"></div>
  <div class="drawer">
    <button class="drawer-close" data-close="drawer">✕</button>
    <h2>${esc(c.name)}</h2>
    <div class="role">${esc(r?.title||'No role linked')} ${r?.department?('· '+esc(r.department)):''}</div>
    <div class="drawer-meta">
      <div class="meta-item"><div class="meta-label">Email</div><div class="meta-val">${esc(c.email||'—')}</div></div>
      <div class="meta-item"><div class="meta-label">Phone</div><div class="meta-val">${esc(c.phone||'—')}</div></div>
      <div class="meta-item"><div class="meta-label">Hiring manager</div><div class="meta-val">${esc(r?.hiringManager||'—')}</div></div>
      <div class="meta-item"><div class="meta-label">Location</div><div class="meta-val">${esc(c.location||'—')}</div></div>
      <div class="meta-item"><div class="meta-label">Source</div><div class="meta-val">${esc(c.source||'—')}</div></div>
      <div class="meta-item"><div class="meta-label">Added</div><div class="meta-val">${fmtDate(c.createdAt)}</div></div>
    </div>
    <div class="field stage-select">
      <label>Stage</label>
      <select id="drawer_stage" data-id="${c.id}">${STAGES.map(s=>`<option ${c.stage===s?'selected':''}>${s}</option>`).join('')}</select>
    </div>
    <button class="btn btn-ghost" data-action="edit-candidate" data-id="${c.id}" style="margin-bottom:18px;">Edit details</button>
    <div class="panel-title">Activity &amp; notes</div>
    <div class="add-note">
      <textarea id="newNoteText" placeholder="Log a call, email, or update…"></textarea>
      <button class="btn btn-primary" data-action="add-note" data-id="${c.id}">Add note</button>
    </div>
    ${notes.length ? notes.map(n=>`
      <div class="note-item">
        <div class="note-date">${fmtDate(n.date)}</div>
        <div>${esc(n.text)}</div>
      </div>`).join('') : '<div class="feed-meta">No notes yet.</div>'}
  </div>`;
}

function esc(s){ return (s||'').toString().replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

function attachHandlers(){
  document.querySelectorAll('[data-nav]').forEach(el=>el.onclick=()=>setView(el.dataset.nav));

  const logoutBtn = document.querySelector('[data-action="logout"]');
  if(logoutBtn) logoutBtn.onclick = async ()=>{
    await api('/auth/logout', { method:'POST' }).catch(()=>{});
    window.location.href = '/login';
  };

  const searchEl = document.getElementById('candidateSearch');
  if(searchEl) searchEl.oninput = (e)=>{ state.search = e.target.value; render(); const el=document.getElementById('candidateSearch'); el.focus(); el.selectionStart = el.value.length; };
  const stageFilterEl = document.getElementById('stageFilter');
  if(stageFilterEl) stageFilterEl.onchange = (e)=>{ state.stageFilter = e.target.value; render(); };

  document.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>{ state.openDetail = el.dataset.open; render(); });
  document.querySelectorAll('[data-open-role]').forEach(el=>el.onclick=()=>{ state.editingRole = el.dataset.openRole; state.formError=null; render(); });

  const newCandBtn = document.querySelector('[data-action="new-candidate"]');
  if(newCandBtn) newCandBtn.onclick = ()=>{ state.editingCandidate='new'; state.formError=null; render(); };
  const newRoleBtn = document.querySelector('[data-action="new-role"]');
  if(newRoleBtn) newRoleBtn.onclick = ()=>{ state.editingRole='new'; state.formError=null; render(); };

  document.querySelectorAll('[data-close="modal"]').forEach(el=>el.onclick=(e)=>{ if(e.target===el || el.tagName==='BUTTON'){ state.editingCandidate=null; state.editingRole=null; state.formError=null; render(); }});
  document.querySelectorAll('[data-close="drawer"]').forEach(el=>el.onclick=()=>{ state.openDetail=null; render(); });

  const saveCandBtn = document.querySelector('[data-action="save-candidate"]');
  if(saveCandBtn) saveCandBtn.onclick = async ()=>{
    const id = saveCandBtn.dataset.id;
    const data = {
      name: document.getElementById('f_name').value.trim(),
      email: document.getElementById('f_email').value.trim(),
      phone: document.getElementById('f_phone').value.trim(),
      roleId: document.getElementById('f_role').value,
      location: document.getElementById('f_loc').value.trim(),
      source: document.getElementById('f_source').value.trim(),
      stage: document.getElementById('f_stage').value,
    };
    try {
      if(id){
        const updated = await api(`/api/candidates/${id}`, { method:'PUT', body: JSON.stringify(data) });
        const idx = state.candidates.findIndex(c=>c.id===id);
        state.candidates[idx] = {...state.candidates[idx], ...updated};
      } else {
        const created = await api('/api/candidates', { method:'POST', body: JSON.stringify(data) });
        state.candidates.push(created);
      }
      state.editingCandidate = null;
      state.formError = null;
      render();
    } catch(e){ state.formError = e.message; render(); }
  };

  const delCandBtn = document.querySelector('[data-action="delete-candidate"]');
  if(delCandBtn) delCandBtn.onclick = async ()=>{
    if(!confirm('Delete this candidate? This cannot be undone.')) return;
    await api(`/api/candidates/${delCandBtn.dataset.id}`, { method:'DELETE' });
    state.candidates = state.candidates.filter(c=>c.id!==delCandBtn.dataset.id);
    state.editingCandidate = null;
    render();
  };

  const saveRoleBtn = document.querySelector('[data-action="save-role"]');
  if(saveRoleBtn) saveRoleBtn.onclick = async ()=>{
    const id = saveRoleBtn.dataset.id;
    const data = {
      title: document.getElementById('rf_title').value.trim(),
      department: document.getElementById('rf_dept').value.trim(),
      hiringManager: document.getElementById('rf_hm').value.trim(),
      status: document.getElementById('rf_status').value,
      headcount: parseInt(document.getElementById('rf_headcount').value) || 1,
      openedDate: document.getElementById('rf_opened').value,
    };
    try {
      if(id){
        const updated = await api(`/api/roles/${id}`, { method:'PUT', body: JSON.stringify(data) });
        const idx = state.roles.findIndex(r=>r.id===id);
        state.roles[idx] = updated;
      } else {
        const created = await api('/api/roles', { method:'POST', body: JSON.stringify(data) });
        state.roles.push(created);
      }
      state.editingRole = null;
      state.formError = null;
      render();
    } catch(e){ state.formError = e.message; render(); }
  };

  const delRoleBtn = document.querySelector('[data-action="delete-role"]');
  if(delRoleBtn) delRoleBtn.onclick = async ()=>{
    if(!confirm('Delete this role? Linked candidates will keep their history but show as unlinked.')) return;
    await api(`/api/roles/${delRoleBtn.dataset.id}`, { method:'DELETE' });
    state.roles = state.roles.filter(r=>r.id!==delRoleBtn.dataset.id);
    state.candidates.forEach(c=>{ if(c.roleId===delRoleBtn.dataset.id) c.roleId = null; });
    state.editingRole = null;
    render();
  };

  const editFromDrawer = document.querySelector('[data-action="edit-candidate"]');
  if(editFromDrawer) editFromDrawer.onclick = ()=>{ state.editingCandidate = editFromDrawer.dataset.id; state.formError=null; render(); };

  const drawerStage = document.getElementById('drawer_stage');
  if(drawerStage) drawerStage.onchange = async (e)=>{
    const id = drawerStage.dataset.id;
    const updated = await api(`/api/candidates/${id}/stage`, { method:'PATCH', body: JSON.stringify({ stage: e.target.value }) });
    const idx = state.candidates.findIndex(c=>c.id===id);
    state.candidates[idx].stage = updated.stage;
    state.candidates[idx].updatedAt = updated.updatedAt;
    render();
  };

  const addNoteBtn = document.querySelector('[data-action="add-note"]');
  if(addNoteBtn) addNoteBtn.onclick = async ()=>{
    const text = document.getElementById('newNoteText').value.trim();
    if(!text) return;
    const id = addNoteBtn.dataset.id;
    const note = await api(`/api/candidates/${id}/notes`, { method:'POST', body: JSON.stringify({ text }) });
    const idx = state.candidates.findIndex(c=>c.id===id);
    if(!state.candidates[idx].notes) state.candidates[idx].notes = [];
    state.candidates[idx].notes.push(note);
    state.candidates[idx].updatedAt = note.date;
    render();
  };

  const addGeneralNoteBtn = document.querySelector('[data-action="add-general-note"]');
  if(addGeneralNoteBtn) addGeneralNoteBtn.onclick = async ()=>{
    const text = document.getElementById('newGeneralNoteText').value.trim();
    if(!text) return;
    const note = await api('/api/general-notes', { method:'POST', body: JSON.stringify({ text }) });
    state.generalNotes.push(note);
    render();
  };

  document.querySelectorAll('[data-action="delete-general-note"]').forEach(btn=>{
    btn.onclick = async ()=>{
      await api(`/api/general-notes/${btn.dataset.id}`, { method:'DELETE' });
      state.generalNotes = state.generalNotes.filter(n=>n.id!==btn.dataset.id);
      render();
    };
  });
}

loadData();
