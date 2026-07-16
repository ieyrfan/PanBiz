/* PanBiz - Staff View */
const StaffView = (function(){
  function render(c){
    c.innerHTML=`
      <div class="page-title">${U.t('Pengurusan Staf')}</div>
      <div class="toolbar"><button class="btn primary" id="add-s">+ Staf</button></div>
      <div class="card" style="padding:0"><table>
        <thead><tr><th>ID</th><th>Nama</th><th>Peranan</th><th>Telefon</th><th>Akses</th><th></th></tr></thead>
        <tbody id="stb"></tbody></table></div>`;
    const roleLabel={owner:'Owner (Semua)',cashier:'Cashier (Jualan)',chef:'Chef (Dapur)'};
    const access={owner:'Penuh',cashier:'Jualan + Order',chef:'Kitchen Display'};
    c.querySelector('#stb').innerHTML=Store.db.staff.map(s=>`
      <tr><td>${s.id}</td><td>${U.esc(s.name)}</td><td><b>${roleLabel[s.role]||s.role}</b></td><td>${U.esc(s.phone)}</td><td>${access[s.role]||'-'}</td>
      <td><button class="btn sm" data-e="${s.id}">Edit</button></td></tr>`).join('');
    c.querySelector('#add-s').onclick=()=>edit(c,null);
    c.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>edit(c,b.dataset.e));
  }
  function edit(c,id){
    const s=id?Store.db.staff.find(x=>x.id===id):{name:'',pin:'',role:'cashier',phone:''};
    U.modal('Staf',`
      <div class="form-row"><div><label>ID Staf</label><input id="id" value="${U.esc(s.id)}"></div><div><label>Nama</label><input id="nm" value="${U.esc(s.name)}"></div></div>
      <div class="form-row"><div><label>PIN</label><input id="pin" value="${U.esc(s.pin)}"></div><div><label>Telefon</label><input id="ph" value="${U.esc(s.phone)}"></div></div>
      <div class="form-row full"><label>Peranan</label><select id="rl">
        <option value="owner" ${s.role==='owner'?'selected':''}>Owner</option>
        <option value="cashier" ${s.role==='cashier'?'selected':''}>Cashier</option>
        <option value="chef" ${s.role==='chef'?'selected':''}>Chef</option>
      </select></div>
    `,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{ const id=m.querySelector('#id').value; if(!id){U.toast('ID wajib','err');return;}
      const data={id,name:m.querySelector('#nm').value,pin:m.querySelector('#pin').value,role:m.querySelector('#rl').value,phone:m.querySelector('#ph').value};
      if(id)Object.assign(s,data); else Store.db.staff.push(data);
      Store.save();U.closeModal();render(c);U.toast('Disimpan','ok'); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  return { render };
})();
