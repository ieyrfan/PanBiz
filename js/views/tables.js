/* PanBiz - Tables & Reservation View */
const TablesView = (function(){
  function render(c){
    c.innerHTML=`
      <div class="page-title">${U.t('Pengurusan Meja & Tempahan')}</div>
      <div class="grid cols-2">
        <div class="card">
          <div class="row" style="margin-bottom:10px"><b>Floor Plan</b><button class="btn sm" id="add-t">+ Meja</button></div>
          <div class="floor" id="floor"></div>
          <div class="flex" style="margin-top:12px;font-size:12px">
            <span class="tag active">Kosong</span><span class="tag inactive">Occupied</span><span class="tag low">Menunggu</span><span class="tag" style="background:rgba(74,163,255,.15);color:var(--blue)">Reserved</span>
          </div>
        </div>
        <div class="card">
          <div class="row" style="margin-bottom:10px"><b>Tempahan (Reservation)</b><button class="btn sm" id="add-r">+ Tempah</button></div>
          <table><thead><tr><th>Nama</th><th>Masa</th><th>Orang</th><th></th></tr></thead><tbody id="rtb"></tbody></table>
        </div>
      </div>`;
    drawFloor(c); drawRes(c);
    c.querySelector('#add-t').onclick=addTable;
    c.querySelector('#add-r').onclick=addRes;
  }
  function drawFloor(c){
    const f=c.querySelector('#floor');
    f.innerHTML=Store.db.tables.map(t=>{
      const cls=t.status==='free'?'t-free':t.status==='occupied'?'t-occ':t.status==='wait'?'t-wait':'t-res';
      const lbl=t.status==='free'?'Kosong':t.status==='occupied'?'Diduduki':t.status==='wait'?'Bayar':'Reserved';
      return `<div class="table-cell ${cls}" data-t="${t.id}"><div>${U.esc(t.name)}</div><small>${t.cap} org</small><small>${lbl}</small></div>`;
    }).join('');
    f.querySelectorAll('[data-t]').forEach(el=>el.onclick=()=>{
      const t=Store.db.tables.find(x=>x.id===el.dataset.t);
      U.modal('Meja '+t.name,`
        <div class="form-row"><div><label>Kapasiti</label><input id="cap" type="number" value="${t.cap}"></div><div><label>Status</label><select id="st">
          <option value="free" ${t.status==='free'?'selected':''}>Kosong</option>
          <option value="occupied" ${t.status==='occupied'?'selected':''}>Occupied</option>
          <option value="wait" ${t.status==='wait'?'selected':''}>Menunggu Bayar</option>
          <option value="reserved" ${t.status==='reserved'?'selected':''}>Reserved</option>
        </select></div></div>
        <button class="btn danger sm" id="del-t">Padam Meja</button>
      `,`<button class="btn" data-x>Tutup</button><button class="btn primary" data-s>Simpan</button>`);
      const m=document.querySelector('.modal');
      m.querySelector('#del-t').onclick=()=>{ U.confirm('Padam','Padam meja ini?',()=>{Store.db.tables=Store.db.tables.filter(x=>x.id!==t.id);Store.save();U.closeModal();drawFloor(c);}); };
      m.querySelector('[data-s]').onclick=()=>{ t.cap=+m.querySelector('#cap').value; t.status=m.querySelector('#st').value; Store.save(); U.closeModal(); drawFloor(c); };
      m.querySelector('[data-x]').onclick=()=>U.closeModal();
    });
  }
  function addTable(){
    const name='M'+(Store.db.tables.length+1);
    Store.db.tables.push({id:U.uid('T'),name,cap:2,status:'free'});
    Store.save(); App.go('tables');
  }
  function drawRes(c){
    const tb=c.querySelector('#rtb');
    const list=Store.db.reservations.sort((a,b)=>a.ts<b.ts?-1:1);
    tb.innerHTML=list.map(r=>`<tr><td>${U.esc(r.name)}<br><small class="muted">${U.esc(r.phone)}</small></td><td>${U.fmtDateTime(r.ts)}</td><td>${r.pax}</td><td><button class="btn sm danger" data-r="${r.id}">✕</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">Tiada tempahan</td></tr>';
    tb.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ U.confirm('Batal','Batal tempahan?',()=>{Store.db.reservations=Store.db.reservations.filter(x=>x.id!==b.dataset.r);Store.save();drawRes(c);}); });
  }
  function addRes(){
    U.modal('Tempah Meja',`
      <div class="form-row"><div><label>Nama</label><input id="r_name"></div><div><label>Telefon</label><input id="r_phone"></div></div>
      <div class="form-row"><div><label>Tarikh & Masa</label><input id="r_ts" type="datetime-local"></div><div><label>Bilangan Orang</label><input id="r_pax" type="number" value="2"></div></div>
    `,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-s]').onclick=()=>{
      const name=m.querySelector('#r_name').value; if(!name){U.toast('Nama wajib','err');return;}
      const ts=m.querySelector('#r_ts').value?new Date(m.querySelector('#r_ts').value).toISOString():Store.now().toISOString();
      Store.db.reservations.push({id:U.uid('R'),name,phone:m.querySelector('#r_phone').value,ts,pax:+m.querySelector('#r_pax').value||2});
      Store.save(); U.closeModal(); drawRes(document.getElementById('view-container')); U.toast('Ditempah','ok');
    };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }
  return { render };
})();
