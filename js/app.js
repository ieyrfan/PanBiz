/* PanBiz - App Controller */
const App = (function(){
  const VIEWS = {
    pos:{ label:'Jualan', fn:PosView.render },
    products:{ label:'Produk', fn:ProductsView.render, roles:['owner','cashier'] },
    tables:{ label:'Meja', fn:TablesView.render, roles:['owner','cashier'] },
    customers:{ label:'Pelanggan', fn:CustomersView.render, roles:['owner','cashier'] },
    inventory:{ label:'Stok', fn:InventoryView.render, roles:['owner'] },
    reports:{ label:'Laporan', fn:ReportsView.render, roles:['owner'] },
    staff:{ label:'Staf', fn:StaffView.render, roles:['owner'] },
    settings:{ label:'Tetapan', fn:SettingsView.render, roles:['owner'] },
    kitchen:{ label:'Dapur', fn:KitchenView.render, roles:['owner','chef','cashier'] },
  };
  let current='pos';

  function applyTheme(){ const dark=(Store.db.settings.theme||'light')==='dark'; document.body.classList.toggle('dark',dark); const b=document.getElementById('theme-btn'); if(b) b.textContent=dark?'☀️':'🌙'; }
  function applyLang(){ const b=document.getElementById('lang-btn'); if(b) b.textContent=(Store.db.settings.lang||'ms')==='ms'?'BM':'EN'; }
  function toggleTheme(){ Store.db.settings.theme=(Store.db.settings.theme==='dark')?'light':'dark'; Store.save(); applyTheme(); }
  function toggleLang(){ Store.db.settings.lang=(Store.db.settings.lang==='ms')?'en':'ms'; Store.save(); applyLang(); buildNav(); if(current==='pos') go('pos'); else refreshView(); }
  function refreshView(){ const c=document.getElementById('view-container'); c.innerHTML=''; VIEWS[current].fn(c); }

  function login(){
    const id=document.getElementById('login-id').value.trim().toUpperCase();
    const pin=document.getElementById('login-pin').value;
    const msg=document.getElementById('login-msg');

    // Try API login first
    Api.checkHealth().then(ok=>{
      if(ok){
        Api.login(id, pin).then(user=>{
          window.PanBizUser={ id:user.staffCode, name:user.fullName, role:user.role, phone:'' };
          Store.syncFromApi().then(()=>{
            enterApp();
            msg.textContent='';
          }).catch(()=>enterApp());
        }).catch(err=>{
          localLogin(id, pin, msg);
        });
      } else {
        localLogin(id, pin, msg);
      }
    }).catch(()=>localLogin(id, pin, msg));
  }

  function localLogin(id, pin, msg){
    const st=Store.db.staff.find(s=>s.id===id && s.pin===pin);
    if(!st){ msg.className='msg err'; msg.textContent='ID atau PIN salah.'; return; }
    window.PanBizUser=st;
    Store.logAudit('LOGIN', st.id);
    enterApp();
    msg.textContent='';
  }

  function enterApp(){
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('main-screen').classList.add('active');
    refreshTop(); buildNav(); go('pos');
    updateNetStatus(true);
  }

  function logout(){
    Store.logAudit('LOGOUT', (window.PanBizUser||{}).id||'');
    Api.logout();
    window.PanBizUser=null;
    document.getElementById('main-screen').classList.remove('active');
    document.getElementById('login-screen').classList.add('active');
    document.getElementById('login-pin').value='';
    document.getElementById('login-id').focus();
    updateNetStatus(false);
  }
  function refreshTop(){
    const u=window.PanBizUser;
    document.getElementById('store-name-top').textContent=Store.db.store.name;
    document.getElementById('user-chip').textContent=u?u.id:'';
  }
  function buildNav(){
    const u=window.PanBizUser; if(!u) return;
    const nav=document.getElementById('main-nav');
    nav.innerHTML=Object.keys(VIEWS).filter(k=>{
      const v=VIEWS[k]; return !v.roles || v.roles.includes(u.role);
    }).map(k=>`<button data-v="${k}" class="${k===current?'active':''}">${U.esc(U.t(VIEWS[k].label))}</button>`).join('');
    nav.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>go(b.dataset.v));
  }
  function go(view){
    const u=window.PanBizUser;
    const v=VIEWS[view];
    if(!v || (v.roles && u && !v.roles.includes(u.role))){ U.toast('Tiada akses','err'); return; }
    current=view;
    document.querySelectorAll('#main-nav button').forEach(b=>b.classList.toggle('active',b.dataset.v===view));
    const c=document.getElementById('view-container');
    c.innerHTML='';
    v.fn(c);
  }
  function startClock(){
    setInterval(()=>{ const e=document.getElementById('clock'); if(e)e.textContent=U.fmtTime(Store.now()); },1000);
  }
  function startNet(){
    const upd=()=>{ const on=navigator.onLine; const d=document.getElementById('net-dot'); const t=document.getElementById('net-txt');
      if(d)d.classList.toggle('off',!on); if(t)t.textContent=on?'ONLINE':'OFFLINE'; };
    window.addEventListener('online',upd); window.addEventListener('offline',upd); upd();
  }

  function updateNetStatus(apiAvailable){
    const d=document.getElementById('net-dot'); const t=document.getElementById('net-txt');
    if(d) d.classList.toggle('off', !apiAvailable);
    if(t) t.textContent = apiAvailable ? 'ONLINE' : 'OFFLINE (LOCAL)';
  }

  function init(){
    Store.load();
    applyTheme(); applyLang();
    document.getElementById('login-btn').onclick=login;
    document.getElementById('login-pin').addEventListener('keydown',e=>{ if(e.key==='Enter')login(); });
    document.getElementById('login-id').addEventListener('keydown',e=>{ if(e.key==='Enter')document.getElementById('login-pin').focus(); });
    document.getElementById('logout-btn').onclick=logout;
    document.getElementById('theme-btn').onclick=toggleTheme;
    document.getElementById('lang-btn').onclick=toggleLang;
    startClock();
    startNet();
    document.getElementById('login-id').focus();
    setInterval(()=>{ if(current==='kitchen' && document.getElementById('main-screen').classList.contains('active')) go('kitchen'); },30000);

    // Check API availability
    Api.checkHealth().then(ok=>{
      if(ok) console.log('PanBiz API detected');
      else console.log('Running in offline mode (localStorage)');
    });
  }

  return { init, go, refreshTop, applyTheme, applyLang };
})();

document.addEventListener('DOMContentLoaded', App.init);
