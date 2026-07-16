/* PanBiz - Settings View */
const SettingsView = (function(){
  function render(c){
    const s=Store.db.store, st=Store.db.settings;
    c.innerHTML=`
      <div class="page-title">${U.t('Tetapan Sistem')}</div>
      <div class="grid cols-2">
        <div class="card">
          <h3 style="margin-bottom:12px">Maklumat Kedai</h3>
          <div class="form-row"><div><label>Nama Kedai</label><input id="s_name" value="${U.esc(s.name)}"></div><div><label>Telefon</label><input id="s_phone" value="${U.esc(s.phone)}"></div></div>
          <div class="form-row full"><label>Alamat</label><input id="s_addr" value="${U.esc(s.address)}"></div>
          <button class="btn primary" id="save-s">Simpan</button>
        </div>
        <div class="card">
          <h3 style="margin-bottom:12px">Cukai & Mata Wang</h3>
          <div class="form-row"><div><label>Nama Cukai</label><input id="s_taxn" value="${U.esc(s.taxName)}"></div><div><label>Kadar (%)</label><input id="s_taxr" type="number" step="0.1" value="${s.taxRate}"></div></div>
          <div class="form-row"><div><label>Simbol</label><input id="s_sym" value="${U.esc(s.currencySym)}"></div><div><label>Loyalty (mata/RM)</label><input id="s_lr" type="number" step="0.1" value="${st.loyaltyRate}"></div></div>
          <div class="form-row full"><label>Footer Resit</label><input id="s_foot" value="${U.esc(st.receiptFooter)}"></div>
        </div>
      </div>
      <div class="card">
        <h3 style="margin-bottom:12px">${U.t('Paparan & Bahasa')}</h3>
        <div class="form-row">
          <div><label>Bahasa / Language</label>
            <select id="s_lang"><option value="ms" ${st.lang==='ms'?'selected':''}>Bahasa Melayu</option><option value="en" ${st.lang==='en'?'selected':''}>English</option></select>
          </div>
          <div><label>Tema / Theme</label>
            <select id="s_theme"><option value="light" ${(st.theme||'light')==='light'?'selected':''}>Cerah / Light</option><option value="dark" ${st.theme==='dark'?'selected':''}>Gelap / Dark</option></select>
          </div>
        </div>
        <button class="btn primary" id="save-d">${U.t('Simpan')}</button>
      </div>
        <div class="flex">
          <button class="btn" id="bk">Backup (Export JSON)</button>
          <button class="btn" id="rs">Reset Semua Data</button>
        </div>
        <p class="muted" style="margin-top:10px;font-size:12px">Versi 1.0 · Lesen: Demo · Data disimpan di pelayar ini (localStorage).</p>
      </div>`;
    c.querySelector('#save-s').onclick=()=>{
      s.name=c.querySelector('#s_name').value; s.phone=c.querySelector('#s_phone').value; s.address=c.querySelector('#s_addr').value;
      s.taxName=c.querySelector('#s_taxn').value; s.taxRate=+c.querySelector('#s_taxr').value||0; s.currencySym=c.querySelector('#s_sym').value;
      st.loyaltyRate=+c.querySelector('#s_lr').value||1; st.receiptFooter=c.querySelector('#s_foot').value;
      Store.save(); U.toast('Disimpan','ok'); App.refreshTop();
    };
    c.querySelector('#save-d').onclick=()=>{
      st.lang=c.querySelector('#s_lang').value; st.theme=c.querySelector('#s_theme').value;
      Store.save(); App.applyTheme(); App.applyLang(); U.toast('Disimpan','ok'); App.go('settings');
    };
    c.querySelector('#bk').onclick=()=>{ const blob=new Blob([JSON.stringify(Store.db,null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='panbiz_backup.json'; a.click(); };
    c.querySelector('#rs').onclick=()=>{ U.confirm('Reset','Semua data akan dipadam & kembali ke demo. Terus?',()=>{ Store.reset(); U.closeModal(); App.go('settings'); U.toast('Data direset'); }); };
  }
  return { render };
})();
