const defaults = [
  {
    id: 1,
    name: "Chicken Biriyani",
    category: "Biriyani",
    price: 220,
    imageUrl:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Chickenbiryani.JPG?width=800",
    description: "Fragrant basmati rice with tender chicken, cooked in hotel-style masala.",
  },
  {
    id: 2,
    name: "Mutton Biriyani",
    category: "Biriyani",
    price: 280,
    imageUrl:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Hyderabadi_mutton_biryani.jpg?width=800",
    description: "Slow-cooked mutton layered with aromatic rice and spices.",
  },
  {
    id: 3,
    name: "Egg Rice",
    category: "Rice",
    price: 150,
    imageUrl:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Homemade_fried_rice_at_home.jpg?width=800",
    description: "Stir-fried rice tossed with eggs, spring onions, and mild spices.",
  },
  {
    id: 4,
    name: "Chicken Fried Rice",
    category: "Rice",
    price: 180,
    imageUrl:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Chicken_fried_rice.jpg?width=800",
    description: "Classic Indo-Chinese fried rice with shredded chicken.",
  },
  {
    id: 5,
    name: "White Rice",
    category: "Rice",
    price: 100,
    imageUrl:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Steamed_rice_in_bowl_01.jpg?width=800",
    description: "Steamed white rice, perfect with curries and gravies.",
  },
];
const $ = id => document.getElementById(id);
const esc = val => String(val??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const currency = n=>'₹'+Number(n||0).toFixed(2);
const localDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let user=null, menu=defaults.slice(), cart=[], filter='all', mode='login', data=null, requestId=null, checkingOut=false, upiId='',upiName='Spice Haven';
function status(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error);}
function error(e){status(e.message||'Request failed.',true);alert(e.message||'Request failed.');}
async function api(action,body,params={}){
 const r=await fetch('/api/tracker?'+new URLSearchParams({action,...params}),{credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,action})})});
 const v=await r.json().catch(()=>({}));if(!r.ok)throw Error(v.error||'Cloud service unavailable.');return v;
}
function requireUser(){if(user)return true;status('Sign in or create an account first.',true);location.hash='#account';$('auth-email').focus();return false;}
function cartKey(){return 'expense_cart_'+(user?user.email:'guest');}
function storeCart(){try{localStorage.setItem(cartKey(),JSON.stringify(cart));}catch{}}
function loadCart(){try{cart=JSON.parse(localStorage.getItem(cartKey())||'[]');if(!Array.isArray(cart))cart=[];}catch{cart=[];}syncCart();}
function syncCart(){cart=cart.flatMap(x=>{const m=menu.find(m=>String(m.id)===String(x.itemId));return m&&Number.isInteger(x.quantity)&&x.quantity>0?[{itemId:m.id,name:m.name,price:m.price,quantity:Math.min(x.quantity,100)}]:[];});storeCart();renderCart();}
function renderMenu(){
 const items=menu.filter(m=>filter==='all'||m.category===filter);
 $('menu-list').innerHTML=items.map(m=>{const img=/^https:\/\//i.test(m.imageUrl||'')?'<img src="'+esc(m.imageUrl)+'" alt="'+esc(m.name)+'" loading="lazy">':'<div class="dish-placeholder">Food</div>';return '<article class="card menu-card"><div class="menu-card-img-wrap">'+img+'</div><div class="menu-card-body"><div class="menu-card-header"><div><div class="menu-card-title">'+esc(m.name)+'</div><div class="menu-card-category">'+esc(m.category)+'</div></div><span class="menu-card-price">'+currency(m.price)+'</span></div><p class="menu-card-desc">'+esc(m.description)+'</p><div class="menu-card-footer"><button class="btn-primary" data-add="'+esc(m.id)+'">Add to Cart</button><button class="btn-secondary" data-edit="'+esc(m.id)+'">Edit</button></div></div></article>';}).join('')||'<p class="hint">No dishes in this category.</p>';
 $('admin-menu-list').innerHTML=menu.map(m=>'<div class="admin-menu-row"><div><strong>'+esc(m.name)+'</strong><div class="admin-menu-main-meta">'+esc(m.category)+'</div></div><div>'+currency(m.price)+'</div><div class="admin-menu-actions"><button class="btn-secondary" data-edit="'+esc(m.id)+'">Edit</button><button class="btn-ghost" data-delete="'+esc(m.id)+'">Delete</button></div></div>').join('')||'<p class="hint">No dishes yet.</p>';
}
function renderCart(){
 $('cart-items').innerHTML=cart.map(m=>'<div class="cart-row"><div class="cart-row-main"><div class="cart-row-title">'+esc(m.name)+'</div><div class="cart-row-meta">'+currency(m.price)+' × '+m.quantity+'</div><div class="cart-row-actions"><button class="qty-btn" data-delta="-1" data-id="'+esc(m.itemId)+'">−</button><span class="cart-qty">'+m.quantity+'</span><button class="qty-btn" data-delta="1" data-id="'+esc(m.itemId)+'">+</button><button class="btn-ghost" data-remove="'+esc(m.itemId)+'">Remove</button></div></div><div class="cart-row-total">'+currency(m.price*m.quantity)+'</div></div>').join('')||'<p class="cart-empty">Your cart is empty. Add a dish to get started.</p>';
 $('cart-item-count').textContent=cart.reduce((n,e)=>n+e.quantity,0);let total=cart.reduce((n,e)=>n+Math.round(e.price*100)*e.quantity,0)/100;
 $('cart-total').textContent=$('cart-subtotal').textContent=currency(total);$('checkout-btn').disabled=checkingOut||!cart.length;$('clear-cart-btn').disabled=checkingOut||!cart.length;
}
function cartChanged(){requestId=null;storeCart();renderCart();}
function add(id){if(checkingOut)return;const m=menu.find(m=>String(m.id)===id);if(!m)return;const x=cart.find(e=>String(e.itemId)===id);if(x)x.quantity=Math.min(100,x.quantity+1);else cart.push({itemId:m.id,name:m.name,price:m.price,quantity:1});cartChanged();}
function resetMenu(){$('menu-form').reset();$('editing-dish-id').value='';$('menu-form-title').textContent='Add New Dish';}
function editMenu(id){if(!requireUser())return;const m=menu.find(x=>String(x.id)===id);if(!m)return;$('editing-dish-id').value=m.id;for(const [a,b] of Object.entries({name:'name',category:'category',price:'price','image-url':'imageUrl',description:'description'}))$('dish-'+a).value=m[b]||'';$('menu-form-title').textContent='Edit Dish';location.hash='#admin';}
async function menuAction(e){const b=e.target.closest('button');if(!b)return;if(b.dataset.add)add(b.dataset.add);if(b.dataset.edit)editMenu(b.dataset.edit);if(b.dataset.delete&&requireUser()&&confirm('Delete this dish?')){try{menu=(await api('deleteDish',{id:b.dataset.delete})).menu;syncCart();renderMenu();status('Dish deleted.');}catch(e){error(e);}}}
function renderInvoice(inv){
 $('print-invoice-btn').disabled=!inv;
 if(!inv){$('invoice-container').innerHTML='<p class="cart-empty">No invoice selected. Generate one or view a saved bill.</p>';return;}
 $('invoice-container').innerHTML='<div class="invoice-header"><div class="invoice-brand"><div class="invoice-brand-name">Spice Haven</div><div>Smart Expense Tracker</div></div><div class="invoice-meta"><div>Invoice: '+esc(inv.number)+'</div><div>'+esc(inv.date)+' '+esc(inv.time)+'</div></div></div><table class="invoice-table"><thead><tr><th>Item</th><th>Rate</th><th>Qty</th><th>Total</th></tr></thead><tbody>'+inv.items.map(m=>'<tr><td>'+esc(m.name)+'</td><td>'+currency(m.price)+'</td><td>'+m.quantity+'</td><td>'+currency(m.total)+'</td></tr>').join('')+'</tbody></table><div class="invoice-summary"><div class="invoice-summary-row invoice-summary-total"><span>Grand total</span><strong>'+currency(inv.total)+'</strong></div></div><p class="invoice-footer">Recorded bill. Payment is not verified.</p>';
}
async function checkout(){
 if(!requireUser()||!cart.length||checkingOut)return;checkingOut=true;renderCart();
 requestId=requestId||crypto.randomUUID();
 try{const {invoice}=await api('invoice',{requestId,items:cart.map(({itemId,quantity})=>({itemId,quantity}))});renderInvoice(invoice);$('upi-amount').value=invoice.total;updateUpi();cart=[];cartChanged();$('month').value=invoice.day.slice(0,7);await dashboard();status('Invoice saved to MongoDB.');location.hash='#invoice';}catch(e){error(e);}finally{checkingOut=false;renderCart();}
}
function updateUpi(){
 const a=$('upi-link'),amount=Number($('upi-amount').value);
 if(!upiId||!Number.isFinite(amount)||amount<=0){a.removeAttribute('href');a.classList.add('disabled');a.textContent=upiId?'Enter a valid amount':'UPI merchant not configured';return;}
 const note=[$('upi-name').value,$('upi-note').value].filter(Boolean).join(' · ');
 a.href='upi://pay?'+new URLSearchParams({pa:upiId,pn:upiName,am:amount.toFixed(2),cu:'INR',tn:note});a.classList.remove('disabled');a.textContent='Open in UPI app';
}
function tab(m){mode=m;$('name-group').hidden=m==='login';$('auth-name').required=m==='signup';$('auth-password').autocomplete=m==='login'?'current-password':'new-password';$('signin').classList.toggle('chip-active',m==='login');$('signup').classList.toggle('chip-active',m==='signup');$('auth-submit').textContent=m==='login'?'Sign in':'Create account';}
function resetExpense(){$('expense-form').reset();$('expense-id').value='';$('expense-date').value=localDay();$('expense-date').max=localDay();$('expense-form-title').textContent='Add expense';}
async function applySession(v,carry=false){
 const guest=carry&&!user?cart.slice():[];user=v.user;menu=v.menu||defaults.slice();data=null;requestId=null;
 $('auth-controls').hidden=!!user;$('logout').hidden=!user;$('account-nav').textContent=user?'Account':'Sign in';$('account-message').textContent=user?'Signed in as '+user.name+' · '+user.email:'Sign in to save bills and expenses privately.';$('dashboard-body').hidden=!user;$('dashboard-guest').hidden=!!user;
 loadCart();if(guest.length&&!cart.length){cart=guest;syncCart();}renderMenu();renderInvoice(null);resetMenu();resetExpense();if(user)await dashboard();
}
function row(title,detail,amount,actions){return '<div class="record-row"><div><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div><strong>'+currency(amount)+'</strong><div class="record-actions">'+actions+'</div></div>'}
const button=(label,key,id)=>'<button class="btn-secondary" data-'+key+'="'+esc(id)+'">'+label+'</button>';
async function dashboard(){
 if(!user)return;data=await api('dashboard',undefined,{month:$('month').value});
 ['total','billed','other'].forEach(k=>$(k).textContent=currency(data[k]));$('invoice-count').textContent=data.invoiceCount+' bills';$('expense-count').textContent=data.expenseCount+' expenses';
 const categories=[...(data.billed?[{category:'Restaurant bills',amount:data.billed}]:[]),...data.categories];
 $('categories').innerHTML=categories.map(c=>'<div class="category-row"><div><span>'+esc(c.category)+'</span><strong>'+currency(c.amount)+'</strong></div><div class="track"><div style="width:'+Math.min(100,c.amount/data.total*100)+'%"></div></div></div>').join('')||'<p class="hint">No spending this month.</p>';
 $('expenses').innerHTML=data.expenses.map(e=>row(e.name,e.date+' · '+e.category+(e.note?' · '+e.note:''),e.amount,button('Edit','edit-expense',e.id)+button('Delete','delete-expense',e.id))).join('')||'<p class="hint">No expenses this month.</p>';
 $('invoices').innerHTML=data.invoices.map(e=>row(e.number,e.day+' · '+e.items.length+' line items',e.total,button('View / print','view-invoice',e.id)+button('Delete','delete-invoice',e.id))).join('')||'<p class="hint">No invoices this month.</p>';
}
function exportCsv(){
 if(!data)return;const value=x=>{let s=String(x??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const rows=[['Type','Date','Description','Category','Amount (INR)','Note'],...data.invoices.map(i=>['Invoice',i.day,i.number,'Restaurant bill',i.total,'']),...data.expenses.map(e=>['Expense',e.date,e.name,e.category,e.amount,e.note])];
 const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(value).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='expenses-'+data.month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function init(){
 $('footer-year').textContent=new Date().getFullYear();$('month').value=localDay().slice(0,7);resetExpense();renderMenu();loadCart();renderInvoice(null);tab('login');
 $('signin').onclick=()=>tab('login');$('signup').onclick=()=>tab('signup');$('auth-form').onsubmit=async e=>{e.preventDefault();$('auth-submit').disabled=true;try{const v=await api(mode,{name:$('auth-name').value,email:$('auth-email').value,password:$('auth-password').value});$('auth-password').value='';await applySession(v,true);status('Your private account is ready.');}catch(e){status(e.message,true);}finally{$('auth-submit').disabled=false;}};
 $('logout').onclick=async()=>{try{await api('logout',{});await applySession({user:null,menu:defaults});status('Signed out.');}catch(e){error(e);}};
 $('menu-filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('chip-active',x===b));renderMenu();};
 $('menu-list').onclick=menuAction;$('admin-menu-list').onclick=menuAction;$('reset-form-btn').onclick=resetMenu;
 $('cart-items').onclick=e=>{if(checkingOut)return;const b=e.target.closest('button');if(!b)return;if(b.dataset.remove)cart=cart.filter(x=>String(x.itemId)!==b.dataset.remove);else{const x=cart.find(x=>String(x.itemId)===b.dataset.id);if(x){x.quantity=Math.min(100,x.quantity+Number(b.dataset.delta));cart=cart.filter(x=>x.quantity>0);}}cartChanged();};$('clear-cart-btn').onclick=()=>{if(confirm('Clear your cart?')){cart=[];cartChanged();}};
 $('checkout-btn').onclick=checkout;$('print-invoice-btn').onclick=()=>window.print();
 $('menu-form').onsubmit=async e=>{e.preventDefault();if(!requireUser())return;const b=e.currentTarget.querySelector('[type=submit]');b.disabled=true;try{const v=await api('saveDish',{id:$('editing-dish-id').value,name:$('dish-name').value,category:$('dish-category').value,price:Number($('dish-price').value),imageUrl:$('dish-image-url').value,description:$('dish-description').value});menu=v.menu;syncCart();renderMenu();resetMenu();status('Dish saved.');}catch(e){error(e);}finally{b.disabled=false;}};
 $('upi-generate-btn').onclick=e=>{e.preventDefault();updateUpi();};['upi-amount','upi-name','upi-note'].forEach(k=>$(k).oninput=updateUpi);
 $('month').onchange=()=>dashboard().catch(error);$('expense-reset').onclick=resetExpense;
 $('expense-form').onsubmit=async e=>{e.preventDefault();if(!requireUser())return;const b=e.currentTarget.querySelector('[type=submit]');b.disabled=true;try{const body=Object.fromEntries(['id','name','amount','category','date','note'].map(k=>[k,$('expense-'+k).value]));await api('saveExpense',body);$('month').value=body.date.slice(0,7);resetExpense();await dashboard();status('Expense saved.');}catch(e){error(e);}finally{b.disabled=false;}};
 $('expenses').onclick=async e=>{const b=e.target.closest('button');if(!b||!data)return;if(b.dataset.editExpense){const x=data.expenses.find(x=>x.id===b.dataset.editExpense);if(x){['id','name','category','amount','date','note'].forEach(k=>$('expense-'+k).value=x[k]??'');$('expense-form-title').textContent='Edit expense';$('expense-name').focus();}}if(b.dataset.deleteExpense&&confirm('Delete this expense?')){try{await api('deleteExpense',{id:b.dataset.deleteExpense});await dashboard();status('Expense deleted.');}catch(e){error(e);}}};
 $('invoices').onclick=async e=>{const b=e.target.closest('button');if(!b||!data)return;if(b.dataset.viewInvoice){renderInvoice(data.invoices.find(x=>x.id===b.dataset.viewInvoice));location.hash='#invoice';}if(b.dataset.deleteInvoice&&confirm('Delete this invoice?')){try{await api('deleteInvoice',{id:b.dataset.deleteInvoice});renderInvoice(null);await dashboard();status('Invoice deleted.');}catch(e){error(e);}}};
 $('export').onclick=exportCsv;
 try{const v=await api('state');upiId=v.upiId;upiName=v.upiName;$('upi-merchant').textContent=upiId||'Not configured';updateUpi();await applySession(v);status('Connected to cloud database.');}catch(e){status('Cloud unavailable. Menu preview only. '+e.message,true);updateUpi();}
}
document.addEventListener('DOMContentLoaded',init);
