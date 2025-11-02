(function(){
  const rupee = n => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const storage = { get:k=>JSON.parse(localStorage.getItem(k)), set:(k,v)=>localStorage.setItem(k,JSON.stringify(v)) };
  function renderDashboard(){
    const orders = storage.get('orders')||[];
    const products = storage.get('products')||[];
    const revenue = orders.reduce((s,o)=>s+o.totals.total,0);
    document.getElementById('admin-stats').innerHTML = `
      <div class="card"><p class="text-neutral-500 text-sm">Revenue</p><p class="text-2xl font-extrabold">${rupee(revenue)}</p></div>
      <div class="card"><p class="text-neutral-500 text-sm">Orders</p><p class="text-2xl font-extrabold">${orders.length}</p></div>
      <div class="card"><p class="text-neutral-500 text-sm">Products</p><p class="text-2xl font-extrabold">${products.length}</p></div>`;
    const list = orders.slice(0,7).reverse();
    const ctx = document.getElementById('revChart');
    if (ctx && window.Chart){
      const labels = list.map(o=> new Date(o.date).toLocaleDateString());
      const data = list.map(o=> o.totals.total);
      new Chart(ctx, { type:'line', data:{ labels, datasets:[{ label:'Revenue', data }] }, options:{ plugins:{legend:{display:false}}, scales:{ y:{ ticks:{ callback:(v)=>'₹'+v }}}}});
    }
    const rows = orders.slice(0,5).map(o=>`
      <div class="py-2 flex justify-between text-sm">
        <span>${o.id}</span>
        <span>${new Date(o.date).toLocaleString()}</span>
        <span>${o.items.length} items</span>
        <span class="font-semibold">${rupee(o.totals.total)}</span>
        <span class="badge">${o.status}</span>
      </div>`).join('');
    document.getElementById('admin-recent-orders').innerHTML = rows || '<p class="text-sm text-neutral-500">No orders yet.</p>';
  }
  function renderProducts(){
    const products = storage.get('products')||[];
    const table = `
      <table class="table text-sm">
        <thead><tr><th>ID</th><th>Product</th><th>Price</th><th>Category</th><th>Sizes</th><th>Widths</th><th></th></tr></thead>
        <tbody>
          ${products.map(p=>`<tr>
            <td>${p.id}</td>
            <td class="flex items-center gap-2"><img src="${p.image}" class="w-10 h-10 object-cover rounded"/> ${p.title}</td>
            <td>${rupee(p.price)}</td>
            <td>${p.category}</td>
            <td>${(p.sizes||[]).join(', ')}</td>
            <td>${(p.widths||[]).join(', ')}</td>
            <td class="text-right">
              <button class="btn-outline edit" data-id="${p.id}">Edit</button>
              <button class="btn-outline delete" data-id="${p.id}">Delete</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>`;
    document.getElementById('product-table').innerHTML = table;
    const modal = document.getElementById('product-modal');
    const form = document.getElementById('product-form');
    document.getElementById('btn-new').onclick = ()=>{ form.reset(); form.dataset.mode='new'; modal.showModal(); };
    form.addEventListener('submit', (e)=>{
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      data.price = Number(data.price);
      data.sizes = data.sizes.split(',').map(s=>s.trim());
      data.widths = (data.widths||'').split(',').map(s=>s.trim()).filter(Boolean);
      if(form.dataset.mode==='edit'){
        const id = form.dataset.id;
        const list = storage.get('products')||[];
        const idx = list.findIndex(p=>p.id===id);
        list[idx] = {...list[idx], ...data};
        storage.set('products', list);
      } else {
        const id = (data.title||'SKU').toUpperCase().slice(0,4) + '-' + Math.random().toString(36).slice(2,6).toUpperCase();
        storage.set('products', [...(storage.get('products')||[]), {id, rating:4.5, stock:10, gallery:[data.image], ...data}]);
      }
      modal.close(); renderProducts();
    });
    document.querySelectorAll('.edit').forEach(btn=>btn.onclick = ()=>{
      const p = (storage.get('products')||[]).find(x=>x.id===btn.dataset.id);
      ['title','price','category','image','description'].forEach(k=>{ form.elements[k].value=p[k]||''; });
      form.elements['sizes'].value = (p.sizes||[]).join(','); 
      form.elements['widths'].value = (p.widths||[]).join(','); 
      form.dataset.mode='edit'; form.dataset.id=p.id; document.getElementById('modal-title').textContent='Edit Product';
      modal.showModal();
    });
    document.querySelectorAll('.delete').forEach(btn=>btn.onclick = ()=>{
      if(confirm('Delete this product?')){
        const list=(storage.get('products')||[]).filter(x=>x.id!==btn.dataset.id);
        storage.set('products', list); renderProducts();
      }
    });
  }
  function exportCSV(){
    const orders = storage.get('orders')||[];
    const rows = [['OrderID','Date','Items','Total','Status']];
    orders.forEach(o=> rows.push([o.id,new Date(o.date).toISOString(), o.items.length, o.totals.total, o.status]));
    const csv = rows.map(r=> r.map(x=> `"${String(x).replace('"','""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download='orders.csv'; a.click();
  }
  function renderOrders(){
    const orders = storage.get('orders')||[];
    const table = `
      <table class="table text-sm">
        <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
        <tbody>
          ${orders.map(o=>`<tr>
            <td>${o.id}</td>
            <td>${new Date(o.date).toLocaleString()}</td>
            <td>${o.customer.firstName||''} ${o.customer.lastName||''}</td>
            <td>${o.items.length}</td>
            <td>${rupee(o.totals.total)}</td>
            <td>
              <select class="select order-status" data-id="${o.id}">
                ${['Processing','Packed','Shipped','Delivered','Cancelled'].map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}
              </select>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>`;
    const root = document.getElementById('orders-table');
    root.innerHTML = table;
    root.querySelectorAll('.order-status').forEach(sel=>sel.onchange=()=>{
      const orders = storage.get('orders')||[];
      const o = orders.find(x=>x.id===sel.dataset.id); o.status = sel.value; storage.set('orders', orders);
      alert('Status updated');
    });
    const btn = document.getElementById('export-csv'); if(btn) btn.onclick = exportCSV;
  }
  function renderCustomers(){
    const orders = storage.get('orders')||[];
    const byEmail = new Map();
    orders.forEach(o=>{ const e=o.customer.email; if(!e) return; if(!byEmail.has(e)) byEmail.set(e,{...o.customer, spent:0, orders:0});
      const c = byEmail.get(e); c.spent += o.totals.total; c.orders += 1; });
    const arr = [...byEmail.values()];
    const table = `
      <table class="table text-sm">
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Orders</th><th>Spent</th></tr></thead>
        <tbody>
          ${arr.map(c=>`<tr>
            <td>${c.firstName||''} ${c.lastName||''}</td>
            <td>${c.email||''}</td>
            <td>${c.phone||''}</td>
            <td>${c.orders}</td>
            <td>${rupee(c.spent)}</td>
          </tr>`).join('')}
        </tbody>
      </table>`;
    document.getElementById('customers-table').innerHTML = table || '<p>No customers yet.</p>';
  }
  function renderSettings(){
    const s = JSON.parse(localStorage.getItem('settings')) || {gst:18, freeShip:1999};
    document.getElementById('gst-rate').value = s.gst;
    document.getElementById('free-ship').value = s.freeShip;
    document.getElementById('save-settings').onclick = ()=>{
      const gst = Number(document.getElementById('gst-rate').value)||18;
      const freeShip = Number(document.getElementById('free-ship').value)||1999;
      localStorage.setItem('settings', JSON.stringify({gst, freeShip}));
      alert('Settings saved');
    };
  }
  window.Admin = { renderDashboard, renderProducts, renderOrders, renderCustomers, renderSettings };
})();

function adminLogin(event) {
  event.preventDefault();

  const username = document.getElementById('u').value.trim();
  const password = document.getElementById('p').value.trim();

  // Demo logic — any username and password will work
  if (username && password) {
    // Save a session flag
    localStorage.setItem('isAdminLoggedIn', 'true');

    // Redirect to the admin dashboard
    window.location.href = "admin-dashboard.html"; // make sure this file exists
  } else {
    alert("Please enter both username and password!");
  }
}
