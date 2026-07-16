/* PanBiz - Data Store (localStorage backed + API sync) */
const Store = (function(){
  const KEY = 'panbiz_db_v1';
  let db = null;
  let _online = false;

  function defaults(){
    return {
      store: { name:'Kedai Demo', address:'No 1, Jalan Contoh', phone:'012-3456789', taxName:'SST', taxRate:6, currency:'RM', currencySym:'RM', logo:'' },
      categories: [
        { id:'cat_mkn', name:'Makanan', parent:null },
        { id:'cat_mnm', name:'Minuman', parent:null },
        { id:'cat_pcn', name:'Pencuci Mulut', parent:null },
        { id:'cat_mnm_panas', name:'Panas', parent:'cat_mnm' },
        { id:'cat_mnm_sejuk', name:'Sejuk', parent:'cat_mnm' },
      ],
      ingredients: [
        { id:'I001', name:'Beras', unit:'kg', stock:20, minStock:5, costPerUnit:4.50 },
        { id:'I002', name:'Ayam', unit:'kg', stock:15, minStock:5, costPerUnit:9.00 },
        { id:'I003', name:'Telur', unit:'biji', stock:120, minStock:30, costPerUnit:0.40 },
        { id:'I004', name:'Santan', unit:'liti', stock:10, minStock:3, costPerUnit:6.00 },
        { id:'I005', name:'Mee', unit:'pak', stock:40, minStock:10, costPerUnit:1.20 },
        { id:'I006', name:'Gula', unit:'kg', stock:25, minStock:5, costPerUnit:2.80 },
        { id:'I007', name:'Teh', unit:'pak', stock:30, minStock:8, costPerUnit:3.50 },
        { id:'I008', name:'Kopi', unit:'pak', stock:30, minStock:8, costPerUnit:4.00 },
        { id:'I009', name:'Susun Kacang', unit:'kg', stock:8, minStock:2, costPerUnit:8.00 },
        { id:'I010', name:'Air Batu', unit:'kg', stock:50, minStock:10, costPerUnit:0.80 },
      ],
      products: [
        { id:'P001', plu:'A001', name:'Nasi Lemak Ayam', cat:'cat_mkn', price:7.50, cost:3.20, active:true, desc:'', barcode:'', bom:[{ing:'I001',qty:0.2},{ing:'I002',qty:0.15},{ing:'I003',qty:1},{ing:'I004',qty:0.05},{ing:'I009',qty:0.02}] },
        { id:'P002', plu:'A002', name:'Nasi Goreng Ayam', cat:'cat_mkn', price:8.00, cost:3.80, active:true, desc:'', barcode:'', bom:[{ing:'I001',qty:0.2},{ing:'I002',qty:0.15},{ing:'I005',qty:0.5},{ing:'I003',qty:1}] },
        { id:'P003', plu:'A003', name:'Mee Goreng', cat:'cat_mkn', price:6.50, cost:2.90, active:true, desc:'', barcode:'', bom:[{ing:'I005',qty:0.5},{ing:'I003',qty:1},{ing:'I009',qty:0.02}] },
        { id:'P004', plu:'A004', name:'Ayam Goreng', cat:'cat_mkn', price:4.00, cost:1.80, active:true, desc:'', barcode:'', bom:[{ing:'I002',qty:0.2}] },
        { id:'P005', plu:'B001', name:'Teh Tarik', cat:'cat_mnm_panas', price:2.50, cost:0.80, active:true, desc:'', barcode:'', bom:[{ing:'I007',qty:0.02},{ing:'I006',qty:0.03}] },
        { id:'P006', plu:'B002', name:'Kopi O', cat:'cat_mnm_panas', price:2.00, cost:0.60, active:true, desc:'', barcode:'', bom:[{ing:'I008',qty:0.02}] },
        { id:'P007', plu:'B003', name:'Teh O Ais', cat:'cat_mnm_sejuk', price:2.50, cost:0.70, active:true, desc:'', barcode:'', bom:[{ing:'I007',qty:0.02},{ing:'I010',qty:0.2}] },
        { id:'P008', plu:'B004', name:'Sirap Ais', cat:'cat_mnm_sejuk', price:2.00, cost:0.50, active:true, desc:'', barcode:'', bom:[{ing:'I006',qty:0.05},{ing:'I010',qty:0.2}] },
        { id:'P009', plu:'C001', name:'ABC', cat:'cat_pcn', price:4.50, cost:1.50, active:true, desc:'', barcode:'', bom:[{ing:'I010',qty:0.3},{ing:'I006',qty:0.05},{ing:'I009',qty:0.03}] },
        { id:'P010', plu:'C002', name:'Kuih Lapis', cat:'cat_pcn', price:1.50, cost:0.60, active:true, desc:'', barcode:'', bom:[] },
      ],
      tables: [
        { id:'T1', name:'M1', cap:2, status:'free' },
        { id:'T2', name:'M2', cap:2, status:'free' },
        { id:'T3', name:'M3', cap:4, status:'free' },
        { id:'T4', name:'M4', cap:4, status:'free' },
        { id:'T5', name:'M5', cap:6, status:'free' },
        { id:'T6', name:'M6', cap:6, status:'free' },
      ],
      staff: [
        { id:'ADMIN', name:'Owner', pin:'0000', role:'owner', phone:'' },
        { id:'CASH', name:'Ali Cashier', pin:'1111', role:'cashier', phone:'' },
        { id:'CHEF', name:'Chef Latif', pin:'2222', role:'chef', phone:'' },
      ],
      customers: [
        { id:'C001', name:'Abu Bin Ali', phone:'011-1111111', email:'', totalSpend:0, points:0, notes:'' },
      ],
      orders: [],
      sales: [],
      kitchen: [],
      reservations: [],
      audit: [],
      settings: { roundTo:0.05, loyaltyRate:1, lang:'ms', theme:'light', receiptFooter:'Terima kasih, jumpa lagi! / Thank you!' },
    };
  }

  function load(){
    try{
      const raw = localStorage.getItem(KEY);
      db = raw ? JSON.parse(raw) : defaults();
      const d = defaults();
      for(const k in d){ if(db[k]===undefined) db[k]=d[k]; }
    }catch(e){ db = defaults(); }
  }
  function save(){ localStorage.setItem(KEY, JSON.stringify(db)); }
  function reset(){ db = defaults(); save(); }

  function uid(p){ return p + Math.random().toString(36).slice(2,8).toUpperCase(); }
  function now(){ return new Date(); }

  function logAudit(action, detail){
    db.audit.unshift({ ts:now().toISOString(), user: (window.PanBizUser||{}).id||'SYSTEM', action, detail });
    if(db.audit.length>500) db.audit.length=500;
    save();
  }

  // API sync methods - called when backend is available
  async function syncFromApi(){
    if(!Api.isOnline) return false;
    try {
      const [cats, prods, ings, tabs, custs, settings, store] = await Promise.all([
        Api.get('/categories').catch(()=>null),
        Api.get('/products?limit=500').catch(()=>null),
        Api.get('/ingredients').catch(()=>null),
        Api.get('/tables').catch(()=>null),
        Api.get('/customers').catch(()=>null),
        Api.get('/settings').catch(()=>null),
        Api.get('/stores').catch(()=>null),
      ]);
      if(cats) db.categories = cats.map(c=>({ id:'cat_'+c.id, name:c.name, parent:c.parent_id?'cat_'+c.parent_id:null }));
      if(prods?.data) db.products = prods.data.map(p=>({ id:'P'+p.id, plu:p.plu||'', name:p.name, cat:p.category_id?'cat_'+p.category_id:'', price:+p.price, cost:+p.cost, active:p.is_active, desc:p.description||'', barcode:p.barcode||'', bom:[] }));
      if(ings) db.ingredients = ings.map(i=>({ id:'I'+i.id, name:i.name, unit:i.unit, stock:+i.current_stock, minStock:+i.min_stock, costPerUnit:+i.cost_per_unit }));
      if(tabs) db.tables = tabs.map(t=>({ id:'T'+t.id, name:t.name, cap:t.capacity, status:t.status }));
      if(custs) db.customers = custs.map(c=>({ id:'C'+c.id, name:c.name, phone:c.phone_number||'', email:c.email||'', totalSpend:+c.total_spend, points:c.loyalty_points, notes:c.notes||'' }));
      if(settings) db.settings = { roundTo:+settings.round_to, loyaltyRate:+settings.loyalty_rate, lang:settings.lang, theme:settings.theme, receiptFooter:'' };
      if(store) { db.store.name=store.name; db.store.address=store.address||''; db.store.phone=store.phone||''; db.store.taxRate=+store.tax_rate; db.store.currencySym=store.currency_sym; }
      _online = true;
      save();
      return true;
    } catch(e) {
      console.warn('API sync failed:', e);
      return false;
    }
  }

  async function syncToApi(){
    if(!Api.isOnline) return false;
    // Future: push local changes to API
    return true;
  }

  return {
    load, save, reset, uid, now, logAudit,
    syncFromApi, syncToApi,
    get db(){ return db; },
    get online(){ return _online; },
  };
})();
