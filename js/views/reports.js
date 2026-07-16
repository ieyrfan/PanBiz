/* PanBiz - Reports View */
const ReportsView = (function(){
  function todayStart(){ const d=new Date(); d.setHours(0,0,0,0); return d; }
  function range(start){
    return Store.db.sales.filter(s=>new Date(s.ts)>=start);
  }
  function render(c){
    const t=range(todayStart());
    const grand=t.reduce((s,x)=>s+x.grand,0);
    const sub=t.reduce((s,x)=>s+x.sub,0);
    const cost=t.reduce((s,x)=>s+x.items.reduce((a,i)=>a+((U.productById(i.id)||{cost:0}).cost||0)*i.qty,0),0);
    const tax=t.reduce((s,x)=>s+x.tax,0);
    const best=prodRank(t);
    c.innerHTML=`
      <div class="page-title">${U.t('Laporan & Analitik')}</div>
      <div class="grid cols-3" style="margin-bottom:16px">
        <div class="kpi"><div class="label">Jualan Hari Ini</div><div class="value">${U.money(grand)}</div></div>
        <div class="kpi"><div class="label">Transaksi</div><div class="value">${t.length}</div></div>
        <div class="kpi"><div class="label">Untung Kasar (anggaran)</div><div class="value" style="color:var(--green)">${U.money(grand-cost)}</div></div>
      </div>
      <div class="grid cols-2">
        <div class="card">
          <div class="row" style="margin-bottom:10px"><b>Jualan ikut Produk (Hari Ini)</b></div>
          ${best.length?best.slice(0,8).map(b=>`<div class="stat-line"><span>${U.esc(b.name)} <small class="muted">(${b.qty}x)</small></span><span>${U.money(b.amt)}</span></div>`).join(''):'<p class="muted">Tiada jualan lagi</p>'}
        </div>
        <div class="card">
          <div class="row" style="margin-bottom:10px"><b>Pecahan Kaedah Bayar</b></div>
          ${payMethod(t)}
          <hr style="border-color:var(--line);margin:10px 0">
          <div class="stat-line"><span>${Store.db.store.taxName} Dikutip</span><span>${U.money(tax)}</span></div>
          <div class="stat-line"><span>Jumlah Item</span><span>${t.reduce((s,x)=>s+x.items.reduce((a,i)=>a+i.qty,0),0)}</span></div>
        </div>
      </div>
      <div class="card">
        <div class="row" style="margin-bottom:10px"><b>Jualan 7 Hari Lepas</b></div>
        ${last7()}
      </div>
      <div class="toolbar">
        <button class="btn" id="exp-sale">Export Jualan (CSV)</button>
        <button class="btn danger" id="eod">Tutup Hari (EOD)</button>
      </div>`;
    c.querySelector('#exp-sale').onclick=exportSales;
    c.querySelector('#eod').onclick=eod;
  }
  function prodRank(t){
    const map={};
    t.forEach(s=>s.items.forEach(i=>{ map[i.id]=map[i.id]||{name:i.name,qty:0,amt:0}; map[i.id].qty+=i.qty; map[i.id].amt+=i.price*i.qty; }));
    return Object.values(map).sort((a,b)=>b.amt-a.amt);
  }
  function payMethod(t){
    const m={}; t.forEach(s=>s.pays.forEach(p=>m[p.method]=(m[p.method]||0)+p.amount));
    const name={cash:'Tunai',card:'Kad',ewallet:'E-Wallet',voucher:'Baucer'};
    return Object.keys(m).length?Object.keys(m).map(k=>`<div class="stat-line"><span>${name[k]||k}</span><span>${U.money(m[k])}</span></div>`).join(''):'<p class="muted">-</p>';
  }
  function last7(){
    let html='';
    for(let i=6;i>=0;i--){ const d=new Date(); d.setDate(d.getDate()-i); d.setHours(0,0,0,0);
      const next=new Date(d); next.setDate(d.getDate()+1);
      const amt=Store.db.sales.filter(s=>{const x=new Date(s.ts);return x>=d&&x<next;}).reduce((s,x)=>s+x.grand,0);
      html+=`<div class="stat-line"><span>${U.fmtDate(d)}</span><span>${U.money(amt)}</span></div>`;
    } return html;
  }
  function exportSales(){
    const lines=Store.db.sales.map(s=>[s.id,U.fmtDateTime(s.ts),s.orderType,s.table,s.items.length,s.sub,s.tax,s.grand,s.pays.map(p=>p.method+':'+p.amount).join('|')].join(','));
    const blob=new Blob([['id,tarikh,jenis,meja,item,sub,tax,grand,bayaran'].concat(lines).join('\n')],{type:'text/csv'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='panbiz_jualan.csv'; a.click();
  }
  function eod(){
    const t=range(todayStart());
    const grand=t.reduce((s,x)=>s+x.grand,0);
    const cash=t.reduce((s,x)=>s+x.pays.filter(p=>p.method==='cash').reduce((a,p)=>a+p.amount,0),0);
    const card=t.reduce((s,x)=>s+x.pays.filter(p=>p.method==='card').reduce((a,p)=>a+p.amount,0),0);
    const ew=t.reduce((s,x)=>s+x.pays.filter(p=>p.method==='ewallet').reduce((a,p)=>a+p.amount,0),0);
    U.modal('End of Day',`
      <div class="kpi" style="margin-bottom:12px"><div class="value" style="color:var(--green)">${U.money(grand)}</div><div class="label">Jumlah Jualan Hari Ini</div></div>
      <div class="stat-line"><span>Transaksi</span><span>${t.length}</span></div>
      <div class="stat-line"><span>Tunai</span><span>${U.money(cash)}</span></div>
      <div class="stat-line"><span>Kad</span><span>${U.money(card)}</span></div>
      <div class="stat-line"><span>E-Wallet</span><span>${U.money(ew)}</span></div>
      <div class="stat-line"><span>${Store.db.store.taxName}</span><span>${U.money(t.reduce((s,x)=>s+x.tax,0))}</span></div>
    `,`<button class="btn" data-x>Tutup</button><button class="btn green" data-c>Sah & EOD</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-c]').onclick=()=>{ Store.logAudit('EOD',U.money(grand)+' tx:'+t.length); Store.save(); U.closeModal(); U.toast('EOD selesai. Semua clear!','ok'); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  return { render };
})();
