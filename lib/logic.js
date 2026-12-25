const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const fail = (status,message) => { const e = new Error(message); e.status=status; throw e; };
const clean = (value,max=100) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const money = (value) => {
  if (!['number','string'].includes(typeof value) || String(value).trim()==='') fail(400,'Enter a valid amount.');
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > 10000000 || Math.abs(n*100-Math.round(n*100))>0.00001) fail(400,'Enter a positive amount with up to two decimal places.');
  return Math.round(n*100);
};
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const random = () => crypto.randomBytes(32).toString('hex');
const id = () => crypto.randomUUID();
const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const email = value => {
  const e=clean(value,254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) fail(400,'Enter a valid email address.');
  return e;
};
async function passwordHash(password,salt=random()) {
  if (typeof password !== 'string' || password.length<8 || password.length>128) fail(400,'Password must be 8–128 characters.');
  return salt+':'+(await scrypt(password,salt,64)).toString('hex');
}
async function passwordMatches(password,hash) {
  const salt=hash?.split(':')[0] || '0'.repeat(64);
  if (typeof password !== 'string' || password.length<8 || password.length>128) return false;
  const actual=await passwordHash(password,salt);
  return !!hash && actual.length===hash.length && crypto.timingSafeEqual(Buffer.from(actual),Buffer.from(hash));
}
function dish(body) {
  const name=clean(body.name,100), category=clean(body.category,30), imageUrl=clean(body.imageUrl,500);
  if (!name || !['Biriyani','Rice','Other'].includes(category)) fail(400,'Enter a dish name and category.');
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) fail(400,'Image URL must use HTTPS.');
  return {name,category,price:money(body.price)/100,imageUrl,description:clean(body.description,300)};
}
function bill(menu,entries) {
  if (!Array.isArray(entries)||!entries.length||entries.length>100) fail(400,'Add items to the cart first.');
  const seen=new Set();
  const items=entries.map(entry=>{
    const item=menu.find(m=>String(m.id)===String(entry.itemId)); 
    if(!item || seen.has(String(item.id))) fail(409,'The menu changed. Refresh your cart and try again.');
    seen.add(String(item.id));
    if(!Number.isInteger(entry.quantity)||entry.quantity<1||entry.quantity>100) fail(400,'Quantity must be between 1 and 100.');
    const unit=money(item.price);
    return {name:item.name,price:unit/100,quantity:entry.quantity,total:unit*entry.quantity/100};
  });
  const total=items.reduce((sum,item)=>sum+Math.round(item.total*100),0)/100;
  return {items,subtotal:total,total};
}
function expense(body) {
  const name=clean(body.name,100), category=clean(body.category,40), date=clean(body.date,10);
  if(!name||!['Food','Transport','Shopping','Education','Bills','Health','Other'].includes(category)) fail(400,'Enter a name and valid category.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today()) fail(400,'Enter a valid date, not in the future.');
  return {name,category,date,amount:money(body.amount)/100,note:clean(body.note,250)};
}
module.exports={fail,clean,money,sha,random,id,today,email,passwordHash,passwordMatches,dish,bill,expense};
