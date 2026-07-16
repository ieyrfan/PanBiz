/* PanBiz - Utilities */
const U = {
  money(n){ return (Store.db.store.currencySym||'RM') + ' ' + (Number(n)||0).toFixed(2); },
  num(n,d=2){ return (Number(n)||0).toFixed(d); },
  uid(p){ return Store.uid(p); },
  now(){ return Store.now(); },
  fmtDate(d){ d=new Date(d); return d.toLocaleDateString('ms-MY',{day:'2-digit',month:'short',year:'numeric'}); },
  fmtTime(d){ d=new Date(d); return d.toLocaleTimeString('ms-MY',{hour:'2-digit',minute:'2-digit'}); },
  fmtDateTime(d){ return U.fmtDate(d)+' '+U.fmtTime(d); },
  esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
  round(n){ const r=Store.db.settings.roundTo||0.05; return Math.round(n/r)*r; },
  toast(msg,type){
    const root=document.getElementById('toast-root');
    const el=document.createElement('div');
    el.className='toast '+(type||'');
    el.textContent=msg;
    root.appendChild(el);
    setTimeout(()=>{ el.style.opacity=0; setTimeout(()=>el.remove(),250); },2600);
  },
  modal(title, bodyHtml, footHtml){
    const root=document.getElementById('modal-root');
    root.innerHTML='';
    const bg=document.createElement('div');
    bg.className='modal-bg';
    bg.innerHTML=`<div class="modal"><div class="modal-head"><h3>${U.esc(title)}</h3><button class="x">&times;</button></div><div class="modal-body">${bodyHtml}</div>${footHtml?`<div class="modal-foot">${footHtml}</div>`:''}</div>`;
    root.appendChild(bg);
    bg.querySelector('.x').onclick=()=>U.closeModal();
    bg.onclick=(e)=>{ if(e.target===bg) U.closeModal(); };
    return bg.querySelector('.modal');
  },
  closeModal(){ document.getElementById('modal-root').innerHTML=''; },
  confirm(title,msg,onYes){
    const m=U.modal(title,`<p>${U.esc(msg)}</p>`,`<button class="btn" data-x>Batal</button><button class="btn danger" data-y>Ya</button>`);
    m.querySelector('[data-y]').onclick=()=>{ U.closeModal(); onYes(); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  },
  productById(id){ return Store.db.products.find(p=>p.id===id); },
  catById(id){ return Store.db.categories.find(c=>c.id===id); },
  catName(id){ const c=Store.db.categories.find(x=>x.id===id); return c?c.name:'-'; },
  subCats(parentId){ return Store.db.categories.filter(c=>c.parent===parentId); },
  t(s){ return I18n.t(s); },
  stockWarnings(){
    return Store.db.ingredients.filter(i=>i.stock<=i.minStock);
  },
};

