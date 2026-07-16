/* PanBiz - Inventory View (Stok Bahan Mentah + BOM) */
const InventoryView = (function(){
  function ing(id){ return Store.db.ingredients.find(x=>x.id===id); }

  // berapa banyak produk boleh dibuat dari stok bahan sekarang
  function portions(p){
    if(!p.bom || !p.bom.length) return null;
    let min=Infinity;
    for(const b of p.bom){
      const i=ing(b.ing); if(!i||i.stock<=0) return 0;
      min=Math.min(min, Math.floor(i.stock/b.qty));
    }
    return min===Infinity?0:min;
  }

  function render(c){
    const warns=Store.db.ingredients.filter(i=>i.stock<=i.minStock);
    c.innerHTML=`
      <div class="page-title">${U.t('Inventori & Stok Asas')}</div>
      ${warns.length?`<div class="card" style="border-color:var(--yellow)"><b style="color:var(--yellow-t)">⚠ Stok Rendah:</b> ${warns.map(w=>U.esc(w.name)+' ('+w.stock+' '+w.unit+')').join(', ')}</div>`:''}
      <div class="toolbar">
        <input id="is" placeholder="Cari bahan...">
        <button class="btn primary" id="add-i">+ Bahan</button>
        <button class="btn" id="add-st">+ Stok Masuk</button>
        <button class="btn" id="out">Stok Keluar</button>
        <button class="btn" id="adj">Pelarasan</button>
      </div>
      <div class="card" style="padding:0">
        <table>
          <thead><tr><th>Bahan</th><th>Unit</th><th>Stok</th><th>Min</th><th>Kos/Unit</th><th>Nilai</th><th>Status</th></tr></thead>
          <tbody id="itb"></tbody>
        </table>
      </div>
      <div class="card">
        <div class="row" style="margin-bottom:10px"><b>Resepi Produk (BOM) — stok terhasil dari bahan</b></div>
        <table>
          <thead><tr><th>Produk</th><th>Bahan (setiap 1 unit)</th><th>Boleh Dibuat</th></tr></thead>
          <tbody id="btb"></tbody>
        </table>
      </div>`;
    drawIng(c); drawBom(c);
    c.querySelector('#is').oninput=()=>drawIng(c);
    c.querySelector('#add-i').onclick=()=>editIng(c,null);
    c.querySelector('#add-st').onclick=stockIn;
    c.querySelector('#out').onclick=stockOut;
    c.querySelector('#adj').onclick=adjust;
  }

  function drawIng(c){
    const q=(c.querySelector('#is').value||'').toLowerCase();
    const rows=Store.db.ingredients.filter(i=>!q||i.name.toLowerCase().includes(q));
    c.querySelector('#itb').innerHTML=rows.map(i=>`
      <tr><td>${U.esc(i.name)}</td><td>${U.esc(i.unit)}</td><td class="${i.stock<=i.minStock?'tag low':''}">${i.stock}</td><td>${i.minStock}</td>
      <td class="num">${U.money(i.costPerUnit)}</td><td class="num">${U.money(i.costPerUnit*i.stock)}</td>
      <td>${i.stock<=0?'<span class="tag inactive">HABIS</span>':i.stock<=i.minStock?'<span class="tag low">RENDAH</span>':'<span class="tag active">OK</span>'}</td>
      <td><button class="btn sm" data-e="${i.id}">Edit</button></td></tr>`).join('');
    c.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>editIng(c,b.dataset.e));
  }

  function drawBom(c){
    c.querySelector('#btb').innerHTML=Store.db.products.map(p=>{
      const parts=(p.bom||[]).map(b=>{ const i=ing(b.ing); return i?`${i.name} ${b.qty}${i.unit}`:'?'; }).join(', ')||'-';
      const por=portions(p);
      const label= por===null?'<span class="muted">tiada resepi</span>':(por<=0?'<span class="tag inactive">0</span>':`<span class="badge">${por}</span>`);
      return `<tr><td>${U.esc(p.name)}</td><td class="muted" style="font-size:13px">${parts}</td><td>${label}</td></tr>`;
    }).join('');
  }

  function pickIng(){ return Store.db.ingredients.map(i=>`<option value="${i.id}">${U.esc(i.name)} (${i.stock} ${i.unit})</option>`).join(''); }
  function pickProd(){ return Store.db.products.map(p=>`<option value="${p.id}">${U.esc(p.name)}</option>`).join(''); }

  function editIng(c,id){
    const i=id?Store.db.ingredients.find(x=>x.id===id):{name:'',unit:'kg',stock:0,minStock:0,costPerUnit:0};
    U.modal('Bahan',`
      <div class="form-row"><div><label>Nama</label><input id="n" value="${U.esc(i.name)}"></div><div><label>Unit</label><input id="u" value="${U.esc(i.unit)}"></div></div>
      <div class="form-row"><div><label>Stok</label><input id="s" type="number" step="0.01" value="${i.stock}"></div><div><label>Paras Min</label><input id="m" type="number" step="0.01" value="${i.minStock}"></div></div>
      <div class="form-row full"><label>Kos seunit (RM)</label><input id="c" type="number" step="0.01" value="${i.costPerUnit}"></div>
    `,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{ const name=m.querySelector('#n').value; if(!name){U.toast('Nama wajib','err');return;}
      const data={name,unit:m.querySelector('#u').value,stock:+m.querySelector('#s').value||0,minStock:+m.querySelector('#m').value||0,costPerUnit:+m.querySelector('#c').value||0};
      if(id)Object.assign(i,data); else {data.id=U.uid('I');Store.db.ingredients.push(data);}
      Store.save();U.closeModal();drawIng(c);U.toast('Disimpan','ok'); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }

  function stockIn(){
    U.modal('Stok Masuk',`<div class="form-row full"><label>Bahan</label><select id="p">${pickIng()}</select></div>
      <div class="form-row"><div><label>Kuantiti</label><input id="q" type="number" step="0.01" value="1"></div><div><label>Kos seunit (RM, pilihan)</label><input id="c" type="number" step="0.01"></div></div>
      <div class="form-row full"><label>Pembekal</label><input id="sup"></div>`,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Masuk</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{ const i=ing(m.querySelector('#p').value); const q=+m.querySelector('#q').value||0; const cost=m.querySelector('#c').value;
      i.stock+=q; if(cost) i.costPerUnit=+cost; Store.logAudit('STOCK_IN',i.name+' +'+q); Store.save(); U.closeModal(); App.go('inventory'); U.toast('Stok dikemaskini','ok'); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  function stockOut(){
    U.modal('Stok Keluar',`<div class="form-row full"><label>Bahan</label><select id="p">${pickIng()}</select></div>
      <div class="form-row"><div><label>Kuantiti</label><input id="q" type="number" step="0.01" value="1"></div><div><label>Sebab</label><select id="rs"><option>Rosak</option><option>Tumpah</option><option>Luput</option><option>Lain</option></select></div></div>`,`<button class="btn" data-x>Batal</button><button class="btn danger" data-s>Keluarkan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{ const i=ing(m.querySelector('#p').value); const q=+m.querySelector('#q').value||0; i.stock=Math.max(0,i.stock-q); Store.logAudit('STOCK_OUT',i.name+' -'+q+' ('+m.querySelector('#rs').value+')'); Store.save(); U.closeModal(); App.go('inventory'); U.toast('Ditolak'); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  function adjust(){
    U.modal('Pelarasan Stok',`<div class="form-row full"><label>Bahan</label><select id="p">${pickIng()}</select></div>
      <div class="form-row full"><label>Stok Betul (selepas kiraan fizikal)</label><input id="q" type="number" step="0.01" value="0"></div>`,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{ const i=ing(m.querySelector('#p').value); const old=i.stock; i.stock=+m.querySelector('#q').value||0; Store.logAudit('STOCK_ADJ',i.name+' '+old+'→'+i.stock); Store.save(); U.closeModal(); App.go('inventory'); U.toast('Diselaraskan'); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }

  // deduct ingredients for a sold product qty; returns false if insufficient
  function consume(p, qty){
    if(!p.bom || !p.bom.length) return true;
    for(const b of p.bom){ const i=ing(b.ing); if(!i || i.stock < b.qty*qty) return false; }
    for(const b of p.bom){ const i=ing(b.ing); i.stock = Math.round((i.stock - b.qty*qty)*1000)/1000; }
    return true;
  }

  return { render, consume, portions };
})();
