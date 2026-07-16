/* PanBiz - Products / Menu View */
const ProductsView = (function(){
  function render(c){
    const cats = Store.db.categories;
    c.innerHTML = `
      <div class="page-title">${U.t('Pengurusan Produk / Menu')} <small>${Store.db.products.length} ${U.t('produk')}</small></div>
      <div class="toolbar">
        <input id="ps" placeholder="Cari produk...">
        <select id="pc"><option value="">Semua Kategori</option>${cats.map(x=>`<option value="${x.id}">${U.esc(x.name)}</option>`).join('')}</select>
        <button class="btn primary" id="add-p">+ Produk</button>
        <button class="btn" id="add-c">+ Kategori</button>
        <button class="btn" id="imp">Import CSV</button>
        <button class="btn" id="exp">Export CSV</button>
      </div>
      <div class="card" style="padding:0">
        <table>
          <thead><tr><th>PLU</th><th>Nama</th><th>Kategori</th><th>Harga</th><th>Kos</th><th>Boleh Dibuat</th><th>Status</th><th></th></tr></thead>
          <tbody id="ptbody"></tbody>
        </table>
      </div>`;
    drawRows(c);
    c.querySelector('#ps').oninput=()=>drawRows(c);
    c.querySelector('#pc').onchange=()=>drawRows(c);
    c.querySelector('#add-p').onclick=()=>editProd(c,null);
    c.querySelector('#add-c').onclick=()=>editCat(c,null);
    c.querySelector('#imp').onclick=importCsv;
    c.querySelector('#exp').onclick=exportCsv;
  }
  function drawRows(c){
    const q=(c.querySelector('#ps').value||'').toLowerCase();
    const cat=c.querySelector('#pc').value;
    const rows=Store.db.products.filter(p=>(!q||p.name.toLowerCase().includes(q)||p.plu.toLowerCase().includes(q))&&(!cat||p.cat===cat));
    c.querySelector('#ptbody').innerHTML=rows.map(p=>{
      const por=InventoryView.portions(p);
      const porCell = por===null?'<span class="muted">-</span>':(por<=0?'<span class="tag inactive">0</span>':('<span class="badge">'+por+'</span>'));
      return `<tr>
        <td>${U.esc(p.plu)}</td><td>${U.esc(p.name)}</td>
        <td>${U.catName(p.cat)}</td>
        <td>${U.money(p.price)}</td><td>${U.money(p.cost)}</td>
        <td>${porCell}</td>
        <td><span class="tag ${p.active?'active':'inactive'}">${p.active?'Aktif':'Tidak'}</span></td>
        <td><button class="btn sm" data-e="${p.id}">Edit</button> <button class="btn sm danger" data-d="${p.id}">Padam</button></td>
      </tr>`;
    }).join('')||'<tr><td colspan="8" class="empty">Tiada produk</td></tr>';
    c.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>editProd(c,b.dataset.e));
    c.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{
      U.confirm('Padam Produk','Padam produk ini?',()=>{ Store.db.products=Store.db.products.filter(p=>p.id!==b.dataset.d); Store.save(); drawRows(c); U.toast('Dipadam'); });
    });
  }
  function editProd(c,id){
    const p=id?Store.db.products.find(x=>x.id===id):{plu:'',name:'',cat:Store.db.categories[0].id,price:0,cost:0,active:true,desc:'',barcode:'',bom:[]};
    U.modal(id?'Edit Produk':'Tambah Produk',`
      <div class="form-row"><div><label>PLU / Kod</label><input id="f_plu" value="${U.esc(p.plu)}"></div><div><label>Nama</label><input id="f_name" value="${U.esc(p.name)}"></div></div>
      <div class="form-row"><div><label>Kategori</label><select id="f_cat">${Store.db.categories.map(x=>`<option value="${x.id}" ${x.id===p.cat?'selected':''}>${U.esc(x.name)}</option>`).join('')}</select></div><div><label>Barcode/SKU</label><input id="f_bar" value="${U.esc(p.barcode)}"></div></div>
      <div class="form-row"><div><label>Harga Jualan (RM)</label><input id="f_price" type="number" step="0.01" value="${p.price}"></div><div><label>Harga Kos (RM)</label><input id="f_cost" type="number" step="0.01" value="${p.cost}"></div></div>
      <div class="form-row full"><label>Penerangan</label><textarea id="f_desc" rows="2">${U.esc(p.desc)}</textarea></div>
      <div class="form-row full" style="align-items:center"><button type="button" class="btn sm" id="f_bom">📋 Edit Resepi (BOM)</button> <span class="muted" style="font-size:12px">${(p.bom||[]).length} bahan</span></div>
      <div class="form-row full"><label><input type="checkbox" id="f_act" ${p.active?'checked':''}> Aktif (dijual)</label></div>
    `,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{
      const data={ plu:m.querySelector('#f_plu').value, name:m.querySelector('#f_name').value, cat:m.querySelector('#f_cat').value,
        barcode:m.querySelector('#f_bar').value, price:parseFloat(m.querySelector('#f_price').value)||0, cost:parseFloat(m.querySelector('#f_cost').value)||0,
        desc:m.querySelector('#f_desc').value, active:m.querySelector('#f_act').checked, bom:p.bom||[] };
      if(!data.name){ U.toast('Nama wajib','err'); return; }
      if(id){ Object.assign(p,data); } else { data.id=U.uid('P'); Store.db.products.push(data); }
      Store.save(); U.closeModal(); drawRows(c); U.toast('Disimpan','ok');
    };
    m.querySelector('#f_bom').onclick=()=>editBom(c, id||p.id);
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  function editBom(c,prodId){
    const p=Store.db.products.find(x=>x.id===prodId); if(!p) return;
    if(!p.bom) p.bom=[];
    const ingOpts=Store.db.ingredients.map(i=>`<option value="${i.id}">${U.esc(i.name)} (${i.unit})</option>`).join('');
    const rowsHtml=p.bom.map(b=>`<div class="bom-row" style="display:flex;gap:8px;margin-bottom:8px;align-items:center">
        <select class="bom-ing" style="flex:1">${Store.db.ingredients.map(i=>`<option value="${i.id}" ${i.id===b.ing?'selected':''}>${U.esc(i.name)}</option>`).join('')}</select>
        <input class="bom-qty" type="number" step="0.01" value="${b.qty}" style="width:90px" placeholder="kuantiti">
        <button class="btn sm danger bom-del">✕</button></div>`).join('');
    U.modal('Resepi: '+p.name,`
      <p class="muted" style="font-size:12px;margin-bottom:10px">Setiap 1 unit ${U.esc(p.name)} perlukan:</p>
      <div id="bom-list">${rowsHtml}</div>
      <button class="btn sm" id="bom-add" style="margin-top:6px">+ Tambah Bahan</button>
    `,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('#bom-add').onclick=()=>{
      const list=m.querySelector('#bom-list');
      const d=document.createElement('div'); d.className='bom-row'; d.style.cssText='display:flex;gap:8px;margin-bottom:8px;align-items:center';
      d.innerHTML=`<select class="bom-ing" style="flex:1">${ingOpts}</select><input class="bom-qty" type="number" step="0.01" value="1" style="width:90px" placeholder="kuantiti"><button class="btn sm danger bom-del">✕</button>`;
      list.appendChild(d); d.querySelector('.bom-del').onclick=()=>d.remove();
    };
    m.querySelectorAll('.bom-del').forEach(b=>b.onclick=()=>b.closest('.bom-row').remove());
    m.querySelector('[data-s]').onclick=()=>{
      const bom=[]; m.querySelectorAll('.bom-row').forEach(r=>{ const ing=r.querySelector('.bom-ing').value; const qty=parseFloat(r.querySelector('.bom-qty').value)||0; if(ing&&qty>0) bom.push({ing,qty}); });
      p.bom=bom; Store.save(); U.closeModal(); App.go('products'); U.toast('Resepi disimpan','ok');
    };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  function editCat(c,id){
    const cat=id?Store.db.categories.find(x=>x.id===id):{name:'',parent:''};
    U.modal('Kategori',`
      <div class="form-row full"><label>Nama</label><input id="c_name" value="${U.esc(cat.name)}"></div>
      <div class="form-row full"><label>Kategori Induk (kosong = utama)</label><select id="c_par"><option value="">- Tiada -</option>${Store.db.categories.filter(x=>!x.parent).map(x=>`<option value="${x.id}" ${x.id===cat.parent?'selected':''}>${U.esc(x.name)}</option>`).join('')}</select></div>
    `,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{
      const name=m.querySelector('#c_name').value; if(!name){U.toast('Nama wajib','err');return;}
      const data={name,parent:m.querySelector('#c_par').value||null};
      if(id){Object.assign(cat,data);} else {data.id=U.uid('CAT');Store.db.categories.push(data);}
      Store.save(); U.closeModal(); U.toast('Disimpan','ok'); App.go('products');
    };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  function importCsv(){
    U.modal('Import CSV','<p class="muted">Format: nama,plu,kategori,harga,kos</p><textarea id="csv" rows="6" placeholder="Nasi Lemak,A001,Makanan,7.5,3.2"></textarea>',`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Import</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{
      const lines=document.getElementById('csv').value.trim().split('\n');
      let n=0;
      lines.forEach(l=>{ const f=l.split(','); if(f.length<5)return;
        const cat=Store.db.categories.find(c=>c.name.toLowerCase()===f[2].toLowerCase().trim());
        Store.db.products.push({id:U.uid('P'),plu:f[1].trim(),name:f[0].trim(),cat:cat?cat.id:Store.db.categories[0].id,price:+f[3],cost:+f[4],active:true,desc:'',barcode:'',bom:[]}); n++;
      });
      Store.save(); U.closeModal(); U.toast(n+' produk diimport','ok'); App.go('products');
    };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  function exportCsv(){
    const lines=Store.db.products.map(p=>[p.name,p.plu,U.catName(p.cat),p.price,p.cost,(p.bom||[]).length].join(','));
    const blob=new Blob([['nama,plu,kategori,harga,kos,bil_bahan'].concat(lines).join('\n')],{type:'text/csv'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='panbiz_produk.csv'; a.click();
    U.toast('Dieksport');
  }
  return { render };
})();
