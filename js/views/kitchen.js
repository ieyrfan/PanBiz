/* PanBiz - Kitchen Display System (KDS) */
const KitchenView = (function(){
  function render(c){
    c.innerHTML=`
      <div class="page-title">${U.t('Dapur (Kitchen Display)')} <small>${Store.db.kitchen.filter(k=>!k.done).length} ${U.t('pesanan aktif')}</small></div>
      <div class="kds-grid" id="kds"></div>`;
    draw(c);
  }
  function draw(c){
    const el=c.querySelector('#kds');
    const active=Store.db.kitchen.filter(k=>!k.done);
    if(!active.length){ el.innerHTML='<div class="empty">Tiada pesanan. Relax dulu chef! ☕</div>'; return; }
    el.innerHTML=active.map(k=>{
      const mins=Math.floor((Store.now()-new Date(k.ts))/60000);
      const cls=mins>=15?'crit':mins>=10?'warn':'';
      const lines=k.items.map(i=>`<div class="kds-line"><span>${i.qty}x ${U.esc(i.name)}</span>${i.note?`<span class="sp">${U.esc(i.note)}</span>`:''}</div>`).join('');
      return `<div class="kds-card ${cls}">
        <h4><span>${k.table?('Meja '+k.table):k.type}</span><span class="timer">${mins}m</span></h4>
        ${lines}
        <button data-done="${k.id}">✓ Tanda Selesai</button>
      </div>`;
    }).join('');
    el.querySelectorAll('[data-done]').forEach(b=>b.onclick=()=>{
      const k=Store.db.kitchen.find(x=>x.id===b.dataset.done); if(k)k.done=true; Store.save(); draw(c);
    });
  }
  return { render };
})();
