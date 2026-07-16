/* PanBiz - i18n (BM / EN) + Theme */
const I18n = (function(){
  const dict = {
    en:{
      'Kedai Demo':'Demo Cafe',
      'Jualan':'SALES','Produk':'PRODUCTS','Meja':'TABLES','Pelanggan':'CUSTOMERS',
      'Stok':'STOCK','Laporan':'REPORTS','Tetapan':'SETTINGS','Dapur':'KITCHEN',
      'Makan Sini':'Dine In','Bungkus':'Takeaway','Hantar':'Delivery',
      'Pelanggan / No Tel':'Customer / Phone','Cari produk (nama / PLU / barcode)...':'Search product (name / PLU / barcode)...',
      'Tiada item. Tekan produk untuk mula.':'No items. Tap a product to start.',
      'Subtotal':'Subtotal','JUMLAH':'TOTAL','TUNDA':'HOLD','BATAL':'VOID','BAYAR':'PAY',
      'MEJA:':'TABLE:','JENIS:':'TYPE:','PELANGGAN:':'CUST:','ITEM:':'ITEMS:',
      'NAMA:':'NAME:','ALAMAT:':'ADDR:',
      'Nama Pelanggan':'Customer Name','Alamat Penghantaran':'Delivery Address',
      'SEMUA':'ALL','MAKANAN':'FOOD','MINUMAN':'DRINKS','PENCUCI MULUT':'DESSERT',
      'Simpan':'Save','Batal':'Cancel','Tambah':'Add','Padam':'Delete','Edit':'Edit',
      'Log Keluar':'Logout','ONLINE':'ONLINE','OFFLINE':'OFFLINE',
      'Masuk':'Login','Demo: ADMIN/0000 (Owner) | CASH/1111 | CHEF/2222':'Demo: ADMIN/0000 (Owner) | CASH/1111 | CHEF/2222',
      'ID Staf / PIN':'Staff ID / PIN',
      'produk':'products',
      'Pengurusan Produk / Menu':'Products / Menu',
      'Pengurusan Meja & Tempahan':'Tables & Reservations',
      'Pelanggan (CRM Asas)':'Customers (Basic CRM)',
      'Pengurusan Staf':'Staff Management',
      'Inventori & Stok Asas':'Inventory & Stock',
      'Laporan & Analitik':'Reports & Analytics',
      'Tetapan Sistem':'System Settings',
      'Dapur (Kitchen Display)':'Kitchen Display',
      'Jualan (POS)':'Sales (POS)',
      'pesanan aktif':'active orders',
      'Paparan & Bahasa':'Display & Language',
    },
    ms:{}
  };
  function t(s){
    const lang = (Store.db.settings.lang||'ms');
    if(lang==='en') return dict.en[s] !== undefined ? dict.en[s] : s;
    return s;
  }
  return { t };
})();
