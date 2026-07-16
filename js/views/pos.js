/* PanBiz - POS View (Jualan + Pembayaran) */
const PosView = (function(){
  let state = { cat:null, cart:[], orderType:'dine', table:'', custId:'', custName:'', address:'', holdId:null };

  function render(container){
    const t = U.t;
    const cats = Store.db.categories.filter(c=>!c.parent);
    const prods = Store.db.products.filter(p=>p.active && (!state.cat || p.cat===state.cat || isUnderCat(p.cat,state.cat)));
    const held = Store.db.orders.filter(o=>o.status==='held');

    container.innerHTML = `
      <div class="pos">
        <div class="pos-left">
          <div class="cat-rail">
            <button data-cat="" class="${!state.cat?'active':''}">${U.esc(t('SEMUA'))}</button>
            ${cats.map(c=>`<button data-cat="${c.id}" class="${state.cat===c.id?'active':''}">${U.esc(t(c.name))}</button>`).join('')}
          </div>
          <div class="pos-main">
            <input type="text" id="prod-search" class="prod-search" placeholder="${U.esc(t('Cari produk (nama / PLU / barcode)...'))}">
            <div class="prod-grid" id="prod-grid">
              ${prods.map(p=>prodCard(p)).join('')}
            </div>
          </div>
        </div>
        <div class="pos-right">
          <div class="order-head">
            <select id="order-type">
              <option value="dine" ${state.orderType==='dine'?'selected':''}>${U.esc(t('Makan Sini'))}</option>
              <option value="takeaway" ${state.orderType==='takeaway'?'selected':''}>${U.esc(t('Bungkus'))}</option>
              <option value="delivery" ${state.orderType==='delivery'?'selected':''}>${U.esc(t('Hantar'))}</option>
            </select>
            ${state.orderType==='dine'
              ? `<select id="order-table"><option value="">${U.esc(t('Meja'))} -</option>${Store.db.tables.map(tb=>`<option value="${tb.id}" ${state.table===tb.id?'selected':''}>${U.esc(tb.name)}</option>`).join('')}</select>`
              : state.orderType==='takeaway'
                ? `<input type="text" id="order-name" placeholder="${U.esc(t('Nama Pelanggan'))}" value="${U.esc(state.custName||'')}">`
                : `<input type="text" id="order-addr" placeholder="${U.esc(t('Alamat Penghantaran'))}" value="${U.esc(state.address||'')}">`}
            <input type="text" id="order-cust" placeholder="${U.esc(t('Pelanggan / No Tel'))}" value="${U.esc(state.custId)}">
          </div>
          <div class="cart" id="cart"></div>
          <div class="hold-list" id="hold-list">
            ${held.length? '<span class="muted" style="font-size:12px;align-self:center;font-weight:700">'+U.esc(t('TUNDA'))+':</span>'+held.map(h=>`<div class="hold-chip" data-hold="${h.id}"><b>${U.esc(h.tableName||h.custName||'Order')}</b> · ${h.items.length} item · ${U.money(h.total)}</div>`).join(''):''}
          </div>
          <div class="order-foot" id="order-foot"></div>
        </div>
      </div>
      <div class="status-bar">
        ${state.orderType==='dine'
          ? `<span class="sb-item"><span class="sb-label">${U.esc(t('MEJA:'))}</span><span class="sb-val">${state.table?U.esc(tableLabel()):'-'}</span></span>`
          : state.orderType==='takeaway'
            ? `<span class="sb-item"><span class="sb-label">${U.esc(t('NAMA:'))}</span><span class="sb-val">${state.custName?U.esc(state.custName):'-'}</span></span>`
            : `<span class="sb-item"><span class="sb-label">${U.esc(t('ALAMAT:'))}</span><span class="sb-val">${state.address?U.esc(state.address):'-'}</span></span>`}
        <span class="sb-item"><span class="sb-label">${U.esc(t('JENIS:'))}</span><span class="sb-val">${U.esc(t(state.orderType==='dine'?'Makan Sini':state.orderType==='takeaway'?'Bungkus':'Hantar').toUpperCase())}</span></span>
        <span class="sb-item"><span class="sb-label">${U.esc(t('PELANGGAN:'))}</span><span class="sb-val">${state.custId?U.esc(state.custId):'-'}</span></span>
        <span class="sb-item"><span class="sb-label">${U.esc(t('ITEM:'))}</span><span class="sb-val" id="sb-items">${state.cart.reduce((s,i)=>s+i.qty,0)}</span></span>
        <span class="sb-timer" id="sb-timer">⏱ 00:00</span>
      </div>`;

    state._startTs = state._startTs || Date.now();
    bind(container);
    renderCart();
    startTimer();
  }

  let _timerInt=null;
  function startTimer(){
    if(_timerInt) clearInterval(_timerInt);
    _timerInt=setInterval(()=>{
      const el=document.getElementById('sb-timer');
      if(!el) { clearInterval(_timerInt); return; }
      const s=Math.floor((Date.now()-(state._startTs||Date.now()))/1000);
      const mm=String(Math.floor(s/60)).padStart(2,'0'), ss=String(s%60).padStart(2,'0');
      el.textContent='⏱ '+mm+':'+ss;
    },1000);
  }

  function isUnderCat(pid, catId){
    const c = Store.db.categories.find(x=>x.id===pid);
    if(!c) return false;
    if(c.parent===catId) return true;
    return c.parent ? isUnderCat(c.parent, catId) : false;
  }

  function prodCard(p){
    const por = InventoryView.portions(p);
    const out = por!==null && por<=0;
    const low = por!==null && por>0 && por<=5;
    const stockTxt = por===null ? 'Tiada resepi' : (out?'Habis':(por+' boleh buat'));
    return `<div class="prod ${out?'out':''}" data-add="${p.id}">
      <div class="pname">${U.esc(p.name)}</div>
      <div class="pinfo">
        <span class="pprice num">${U.money(p.price)}</span>
        <span class="pstock" style="${low?'color:var(--yellow-t);font-weight:700':''}">${stockTxt}</span>
      </div>
    </div>`;
  }

  function bind(container){
    container.querySelectorAll('.cat-rail button').forEach(b=>{
      b.onclick=()=>{ state.cat=b.dataset.cat||null; render(container.closest('#view-container')); };
    });
    container.querySelectorAll('[data-add]').forEach(el=>{
      el.onclick=()=>addItem(el.dataset.add);
    });
    const search=container.querySelector('#prod-search');
    if(search){
      search.oninput=()=>{
        const q=search.value.trim().toLowerCase();
        container.querySelectorAll('#prod-grid .prod').forEach(el=>{
          const p=U.productById(el.dataset.add);
          const hit = !q || p.name.toLowerCase().includes(q) || (p.plu||'').toLowerCase().includes(q) || (p.barcode||'').toLowerCase().includes(q);
          el.style.display=hit?'':'none';
        });
      };
    }
    container.querySelector('#order-type').onchange=e=>{ state.orderType=e.target.value; if(state.orderType!=='dine'){ state.table=''; } render(container.closest('#view-container')); };
    const ot=container.querySelector('#order-table'); if(ot) ot.onchange=e=>state.table=e.target.value;
    const on=container.querySelector('#order-name'); if(on) on.oninput=e=>state.custName=e.target.value;
    const oa=container.querySelector('#order-addr'); if(oa) oa.oninput=e=>state.address=e.target.value;
    container.querySelector('#order-cust').oninput=e=>state.custId=e.target.value;

    container.querySelectorAll('[data-hold]').forEach(el=>{
      el.onclick=()=>resumeHold(el.dataset.hold);
    });
  }

  function addItem(id){
    const p=U.productById(id);
    if(!p){ return; }
    const future=(state.cart.find(i=>i.id===id&&!i.note)?.qty||0)+1;
    const por=InventoryView.portions(p);
    if(por!==null && por<future){ U.toast('Bahan tidak cukup!','err'); return; }
    const ex=state.cart.find(i=>i.id===id && !i.note);
    if(ex){ ex.qty++; }
    else { state.cart.push({id, name:p.name, price:p.price, qty:1, note:''}); }
    renderCart();
  }

  function renderCart(){
    const cart=document.getElementById('cart');
    const foot=document.getElementById('order-foot');
    const t=U.t;
    if(!cart) return;
    if(!state.cart.length){
      cart.innerHTML=`<div class="empty">${U.esc(t('Tiada item. Tekan produk untuk mula.'))}</div>`;
    } else {
      cart.innerHTML=state.cart.map((i,idx)=>`
        <div class="cart-item">
          <div class="ci-name">${U.esc(i.name)}${i.note?`<div class="ci-note">📝 ${U.esc(i.note)}</div>`:''}</div>
          <div class="qty"><button data-dec="${idx}">-</button><span>${i.qty}</span><button data-inc="${idx}">+</button></div>
          <div class="ci-price">${U.money(i.price*i.qty)}</div>
          <button class="ci-del" data-note="${idx}" title="Nota">📝</button>
          <button class="ci-del" data-rm="${idx}" title="Buang">✕</button>
        </div>`).join('');
      cart.querySelectorAll('[data-inc]').forEach(b=>b.onclick=()=>{state.cart[+b.dataset.inc].qty++; renderCart();});
      cart.querySelectorAll('[data-dec]').forEach(b=>b.onclick=()=>{const it=state.cart[+b.dataset.dec]; it.qty--; if(it.qty<=0)state.cart.splice(+b.dataset.dec,1); renderCart();});
      cart.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{state.cart.splice(+b.dataset.rm,1); renderCart();});
      cart.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>{
        const it=state.cart[+b.dataset.note];
        U.modal('Nota Khas',`<input id="nt" class="form-row full" style="width:100%" value="${U.esc(it.note)}" placeholder="Contoh: Kurang manis">`,`<button class="btn" data-x>Batal</button><button class="btn primary" data-s>Simpan</button>`);
        const m=document.querySelector('.modal');
        m.querySelector('[data-s]').onclick=()=>{ it.note=document.getElementById('nt').value; U.closeModal(); renderCart(); };
        m.querySelector('[data-x]').onclick=()=>U.closeModal();
      });
    }
    const sub=state.cart.reduce((s,i)=>s+i.price*i.qty,0);
    const taxRate=Store.db.store.taxRate/100;
    const tax=sub*taxRate;
    const grand=sub+tax;
    state._grand=grand; state._sub=sub; state._tax=tax;
    const items=state.cart.reduce((s,i)=>s+i.qty,0);
    const sbItems=document.getElementById('sb-items'); if(sbItems) sbItems.textContent=items;
    foot.innerHTML=`
      <div class="total-row"><span>${U.esc(t('Subtotal'))}</span><span class="num">${U.money(sub)}</span></div>
      <div class="total-row"><span>${Store.db.store.taxName} (${Store.db.store.taxRate}%)</span><span class="num">${U.money(tax)}</span></div>
      <div class="total-row grand"><span>${U.esc(t('JUMLAH'))}</span><span class="num">${U.money(grand)}</span></div>
      <div class="pay-actions">
        <button id="btn-hold">${U.esc(t('TUNDA'))}</button>
        <button id="btn-void">${U.esc(t('BATAL'))}</button>
        <button id="btn-pay">${U.esc(t('BAYAR'))}</button>
      </div>`;
    foot.querySelector('#btn-hold').onclick=hold;
    foot.querySelector('#btn-void').onclick=voidOrder;
    foot.querySelector('#btn-pay').onclick=pay;
  }

  function tableLabel(){ const t=Store.db.tables.find(x=>x.id===state.table); return t?t.name:''; }

  function hold(){
    if(!state.cart.length){ U.toast('Cart kosong','err'); return; }
    const o={ id:state.holdId||U.uid('H'), status:'held', items:clone(state.cart), orderType:state.orderType,
      table:state.table, tableName:tableLabel(), custId:state.custId, total:state._grand,
      ts:Store.now().toISOString() };
    const ex=Store.db.orders.find(x=>x.id===o.id);
    if(ex){ Object.assign(ex,o); } else { Store.db.orders.push(o); }
    Store.logAudit('HOLD', o.tableName||o.custId||'order');
    Store.save();
    U.toast('Ditunda');
    resetState();
    render(document.getElementById('view-container'));
  }

  function resumeHold(id){
    const o=Store.db.orders.find(x=>x.id===id);
    if(!o) return;
    state={ cat:null, cart:clone(o.items), orderType:o.orderType, table:o.table||'', custId:o.custId||'', holdId:o.id };
    state._startTs=Date.now();
    render(document.getElementById('view-container'));
    U.toast('Disambung');
  }

  function voidOrder(){
    if(!state.cart.length){ U.toast('Tiada order','err'); return; }
    const reasons=['Salah Input','Pelanggan Batal','Habis Stok','Kualiti'];
    U.modal('Batal Pesanan',`<label class="muted">Pilih sebab:</label><select id="vrs">${reasons.map(r=>`<option>${r}</option>`).join('')}</select>`,`<button class="btn" data-x>Batal</button><button class="btn danger" data-y>Void</button>`);
    const m=document.querySelector('.modal');
    m.querySelector('[data-y]').onclick=()=>{ const r=document.getElementById('vrs').value; Store.logAudit('VOID_ORDER', r+' - '+state.cart.length+' item'); U.closeModal(); resetState(); render(document.getElementById('view-container')); U.toast('Dibatal: '+r); };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }

  function pay(){
    if(!state.cart.length){ U.toast('Cart kosong','err'); return; }
    const grand=state._grand;
    const m=U.modal('Pembayaran',`
      <div class="row" style="margin-bottom:10px"><b>Jumlah:</b><b style="font-size:20px">${U.money(grand)}</b></div>
      <div class="form-row full"><label>Kaedah</label>
        <select id="pm">
          <option value="cash">Tunai</option>
          <option value="card">Kad</option>
          <option value="ewallet">E-Wallet</option>
          <option value="voucher">Baucer</option>
        </select>
      </div>
      <div class="form-row full" id="cash-row"><label>Amaun Diterima</label><input id="rcv" type="number" step="0.01" value="${U.num(grand)}"></div>
      <div id="paid-list"></div>
      <button class="btn sm" id="add-pay">+ Tambah Kaedah (Bayaran Gabung)</button>
      <div id="balance" style="margin-top:10px;font-weight:700"></div>
    `,`<button class="btn" data-x>Batal</button><button class="btn green" data-c>SAH & CETAK</button>`);

    const pays=[{method:'cash', amount:grand}];
    function renderPays(){
      const pl=m.querySelector('#paid-list');
      pl.innerHTML=pays.map((p,i)=>`<div class="row" style="margin:4px 0"><span>${methodName(p.method)}</span><span>${U.money(p.amount)} ${pays.length>1?`<button class="ci-del" data-pi="${i}">✕</button>`:''}</span></div>`).join('');
      pl.querySelectorAll('[data-pi]').forEach(b=>b.onclick=()=>{pays.splice(+b.dataset.pi,1); renderPays();});
      const total=pays.reduce((s,p)=>s+p.amount,0);
      const bal=total-grand;
      m.querySelector('#balance').textContent= bal>=0?('Baki: '+U.money(bal)):('Kurang: '+U.money(-bal));
      m.querySelector('[data-c]').disabled = bal<0;
    }
    function methodName(x){return {cash:'Tunai',card:'Kad',ewallet:'E-Wallet',voucher:'Baucer'}[x]||x;}
    m.querySelector('#pm').onchange=()=>{ pays[pays.length-1].method=m.querySelector('#pm').value; renderPays(); };
    m.querySelector('#rcv').oninput=()=>{ pays[pays.length-1].amount=parseFloat(m.querySelector('#rcv').value)||0; renderPays(); };
    m.querySelector('#add-pay').onclick=()=>{ pays.push({method:'cash',amount:0}); renderPays(); };
    renderPays();

    m.querySelector('[data-c]').onclick=()=>{
      const total=pays.reduce((s,p)=>s+p.amount,0);
      if(total<grand){ U.toast('Bayaran tidak cukup','err'); return; }
      completeSale(pays, total-grand);
    };
    m.querySelector('[data-x]').onclick=()=>U.closeModal();
  }

  function completeSale(pays, change){
    // deduct ingredients via BOM
    let shortage=false;
    state.cart.forEach(i=>{ const p=U.productById(i.id); if(p && !InventoryView.consume(p,i.qty)) shortage=true; });
    if(shortage) U.toast('Amaran: ada bahan tidak cukup','err');
    // kitchen ticket
    const kt={ id:U.uid('K'), items:clone(state.cart), table:tableLabel(), type:state.orderType, ts:Store.now().toISOString(), done:false };
    Store.db.kitchen.unshift(kt);
    // customer points
    let cust=null;
    if(state.custId){
      cust=Store.db.customers.find(c=>c.phone===state.custId||c.id===state.custId);
      if(cust){ cust.points+=(state._sub*Store.db.settings.loyaltyRate)|0; cust.totalSpend+=state._sub; }
    }
    const sale={
      id:U.uid('S'), items:clone(state.cart), sub:state._sub, tax:state._tax, grand:state._grand,
      pays:clone(pays), change, orderType:state.orderType, table:tableLabel(), custId:cust?cust.id:'', custName:state.custName||'', address:state.address||'',
      ts:Store.now().toISOString(), staff:(window.PanBizUser||{}).id||''
    };
    Store.db.sales.push(sale);
    // clear held if came from hold
    if(state.holdId){ const hi=Store.db.orders.findIndex(o=>o.id===state.holdId); if(hi>=0)Store.db.orders.splice(hi,1); }
    // free table
    const t=Store.db.tables.find(x=>x.id===state.table); if(t&&t.status==='occupied') t.status='free';
    Store.logAudit('SALE', sale.id+' '+U.money(sale.grand));
    Store.save();
    U.closeModal();
    printReceipt(sale);
    resetState();
    render(document.getElementById('view-container'));
    U.toast('Jualan berjaya!','ok');
  }

  function printReceipt(sale){
    const lines=sale.items.map(i=>`<div class="rrow"><span>${i.qty}x ${U.esc(i.name)}</span><span>${U.money(i.price*i.qty)}</span></div>`).join('');
    const pays=sale.pays.map(p=>`<div class="rrow"><span>${methodName(p.method)}</span><span>${U.money(p.amount)}</span></div>`).join('');
    const html=`<div class="receipt">
      <h3>${U.esc(Store.db.store.name)}</h3>
      <div class="center">${U.esc(Store.db.store.address)}</div>
      <div class="center">${U.esc(Store.db.store.phone)}</div>
      <hr>
      <div class="rrow"><span>Resit:</span><span>${sale.id}</span></div>
      <div class="rrow"><span>Tarikh:</span><span>${U.fmtDateTime(sale.ts)}</span></div>
      <div class="rrow"><span>Meja/Jenis:</span><span>${sale.table||sale.orderType}</span></div>
      <hr>${lines}<hr>
      <div class="rrow"><span>Subtotal</span><span>${U.money(sale.sub)}</span></div>
      <div class="rrow"><span>${Store.db.store.taxName}</span><span>${U.money(sale.tax)}</span></div>
      <div class="rrow"><b>JUMLAH</b><b>${U.money(sale.grand)}</b></div>
      <hr>${pays}
      <div class="rrow"><span>Baki</span><span>${U.money(sale.change)}</span></div>
      <hr><div class="center">${U.esc(Store.db.settings.receiptFooter)}</div>
    </div>`;
    U.modal('Resit', html, `<button class="btn" data-x>Tutup</button>`);
    document.querySelector('.modal [data-x]').onclick=()=>U.closeModal();
  }
  function methodName(x){return {cash:'Tunai',card:'Kad',ewallet:'E-Wallet',voucher:'Baucer'}[x]||x;}

  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function resetState(){ state={ cat:state.cat, cart:[], orderType:'dine', table:'', custId:'', custName:'', address:'', holdId:null, _startTs:Date.now() }; }

  return { render };
})();
