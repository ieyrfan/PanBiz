/* PanBiz - Customers (Basic CRM) View */
const CustomersView = (function(){
  function render(c){
    c.innerHTML=`
      <div class="page-title">${U.t('Pelanggan (CRM Asas)')}</div>
      <div class="toolbar"><input id="cs" placeholder="Cari nama / telefon..."><button class="btn primary" id="add-c">+ Pelanggan</button></div>
      <div class="card" style="padding:0"><table>
        <thead><tr><th>ID</th><th>Nama</th><th>Telefon</th><th>Belanja</th><th>Mata</th><th></th></tr></thead>
        <tbody id="ctb"></tbody></table></div>`;
    draw(c); c.querySelector('#cs').oninput=()=>draw(c); c.querySelector('#add-c').onclick=()=>edit(c,null);
  }
  function draw(c){
    const q=(c.querySelector('#cs').value||'').toLowerCase();
    const rows=Store.db.customers.filter(x=>(!q||x.name.toLowerCase().includes(q)||(x.phone||'').includes(q)));
    c.querySelector('#ctb').innerHTML=rows.map(cu=>`
      <tr><td>${cu.id}</td><td>${U.esc(cu.name)}</td><td>${U.esc(cu.phone)}</td><td>${U.money(cu.totalSpend)}</td><td><span class="badge">${cu.points}</span></td>
      <td><button class="btn sm" data-e="${cu.id}">Edit</button> <button class="btn sm" data-h="${cu.id}">Sejarah</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">Tiada pelanggan</td></tr>';
    c.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>edit(c,b.dataset.e));
    c.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>history(b.dataset.h));
  }
  function edit(c,id){
    const cu=id?Store.db.customers.find(x=>x.id===id):{name:'',phone:'',email:'',notes:''};
    U.modal('Pelanggan',`
      <div class="form-row"><div><label>Nama</label><input id="n" value="${U.esc(cu.name)}"></div><div><label>Telefon</label><input id="p" value="${U.esc(cu.phone)}"></div></div>
      <div class="form-row full"><label>Emel</label><input id="e" value="${U.esc(cu.email)}"></div>
      <div class="form-row full"><label>Nota</label><textarea id="nt" rows="2">${U.esc(cu.notes)}</textarea></div>
    `,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{ const data={name:m.querySelector('#n').value,phone:m.querySelector('#p').value,email:m.querySelector('#e').value,notes:m.querySelector('#nt').value};
      if(!data.name){U.toast('Nama wajib','err');return;}
      if(id)Object.assign(cu,data); else {data.id=U.uid('C');data.totalSpend=0;data.points=0;Store.db.customers.push(data);}
      Store.save();U.closeModal();draw(c);U.toast('Disimpan','ok'); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  function history(id){
    const cu=Store.db.customers.find(x=>x.id===id);
    const sales=Store.db.sales.filter(s=>s.custId===id);
    const rows=sales.slice(-10).reverse().map(s=>`<div class="stat-line"><span>${U.fmtDateTime(s.ts)}</span><span>${U.money(s.grand)}</span></div>`).join('')||'<p class="muted">Tiada transaksi</p>';
    U.modal('Sejarah: '+cu.name,`<div class="kpi" style="margin-bottom:12px"><div class="label">Jumlah Belanja</div><div class="value">${U.money(cu.totalSpend)}</div><div class="label">Mata: ${cu.points}</div></div>${rows}`);
    document.querySelector('.modal .x').onclick=()=>U.closeModal();
  }
  return { render };
})();
