const { database } = require('../lib/db');
const L = require('../lib/logic');
const defaults = require('../lib/menu');
const {fail,clean,sha,random,id,today,email,passwordHash,passwordMatches,dish,bill,expense}=L;
const SESSION='expense_session', LIFE=7*24*60*60*1000;
const safeUser=u=>({name:u.name,email:u._id});
const publicDoc=({owner,_id,...rest})=>({id:_id,...rest});
function token(req) {
  return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(SESSION+'='))?.slice(SESSION.length+1)||'';
}
function setCookie(res,t,maxAge) {
  res.setHeader('Set-Cookie',SESSION+'='+t+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+maxAge+(process.env.VERCEL?'; Secure':''));
}
async function session(db,req) {
  const t=token(req);
  if(!/^[a-f0-9]{64}$/.test(t))return null;
  const s=await db.collection('sessions').findOne({_id:sha(t),expiresAt:{$gt:new Date()}});
  return s?db.collection('users').findOne({_id:s.owner}):null;
}
async function startSession(db,req,res,user) {
  const current=token(req);
  if(/^[a-f0-9]{64}$/.test(current))await db.collection('sessions').deleteOne({_id:sha(current)});
  const t=random();
  await db.collection('sessions').insertOne({_id:sha(t),owner:user._id,expiresAt:new Date(Date.now()+LIFE)});
  setCookie(res,t,LIFE/1000);
}
async function getMenu(db,owner) {
  const result=await db.collection('menus').findOne({_id:owner});
  return result?result.items:defaults;
}
async function updateMenu(db,owner,operation) {
  const col=db.collection('menus');
  await col.updateOne({_id:owner},{$setOnInsert:{items:defaults,revision:0}},{upsert:true});
  const current=await col.findOne({_id:owner});
  const items=operation(current.items);
  const result=await col.updateOne({_id:owner,revision:current.revision},{$set:{items},$inc:{revision:1}});
  if(!result.matchedCount)fail(409,'Menu changed. Refresh and try again.');
  return items;
}
async function dashboard(db,owner,month) {
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail(400,'Invalid month.');
  const invoiceFilter={owner,day:{$gte:month+'-01',$lte:month+'-31'}};
  const expenseFilter={owner,date:{$gte:month+'-01',$lte:month+'-31'}};
  const invoices=db.collection('invoices'),expenses=db.collection('expenses');
  const [inv,exp,totals,categories]=await Promise.all([
    invoices.find(invoiceFilter).sort({createdAt:-1}).limit(100).toArray(),
    expenses.find(expenseFilter).sort({date:-1,createdAt:-1}).limit(100).toArray(),
    invoices.aggregate([{$match:invoiceFilter},{$group:{_id:null,total:{$sum:'$total'},count:{$sum:1}}}]).toArray(),
    expenses.aggregate([{$match:expenseFilter},{$group:{_id:'$category',amount:{$sum:'$amount'},count:{$sum:1}}},{$sort:{amount:-1}}]).toArray()
  ]);
  const billed=Math.round((totals[0]?.total||0)*100)/100, other=Math.round(categories.reduce((n,c)=>n+c.amount,0)*100)/100;
  return {month,invoices:inv.map(publicDoc),expenses:exp.map(publicDoc),billed,other,total:Math.round((billed+other)*100)/100,
    invoiceCount:totals[0]?.count||0,expenseCount:categories.reduce((n,c)=>n+c.count,0),categories:categories.map(c=>({category:c._id,amount:c.amount}))};
}
module.exports=async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  const send=(status,data)=>res.status(status).json(data);
  try{
    if(req.method!=='GET'&&req.method!=='POST')return send(405,{error:'Method not allowed'});
    if(req.method==='POST'){
      if(!String(req.headers['content-type']||'').startsWith('application/json'))fail(415,'JSON required.');
      if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)fail(403,'Cross-origin request denied.');
      if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Cross-origin request denied.');
    }
    let body={};
    if(req.method==='POST'){try{body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};}catch{fail(400,'Invalid JSON.');}if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'JSON object required.');}
    const action=req.method==='GET'?req.query.action||'state':body.action;
    if(req.method==='GET'&&!['health','state','dashboard'].includes(action))fail(404,'Unknown endpoint.');
    if(req.method==='POST'&&JSON.stringify(body).length>60000)fail(413,'Request too large.');
    const db=await database();
    if(action==='health') {await db.command({ping:1}); return send(200,{ok:true,database:'connected',project:'Smart Expense Tracker'});}
    if(action==='signup'||action==='login') {
      const e=email(body.email);
      const key=sha((req.headers['x-real-ip']||req.headers['x-forwarded-for']||'unknown').split(',')[0]+':'+e+':'+Math.floor(Date.now()/600000));
      const attempt=await db.collection('attempts').findOneAndUpdate({_id:key},{$inc:{count:1},$setOnInsert:{expiresAt:new Date(Date.now()+600000)}},{upsert:true,returnDocument:'after'});
      if(attempt.count>10)fail(429,'Too many attempts. Try again later.');
      let u=await db.collection('users').findOne({_id:e});
      if(action==='signup'){
        const name=clean(body.name,80);
        if(!name)fail(400,'Enter your name.');
        if(u)fail(409,'Account already exists. Please sign in.');
        u={_id:e,name,passwordHash:await passwordHash(body.password),createdAt:new Date()};
        try{await db.collection('users').insertOne(u);}catch(err){if(err.code===11000)fail(409,'Account already exists.');throw err;}
      }else if(!await passwordMatches(body.password,u?.passwordHash))fail(401,'Invalid email or password.');
      await startSession(db,req,res,u);
      return send(200,{user:safeUser(u),menu:await getMenu(db,u._id)});
    }
    if(action==='logout'){
      const t=token(req);
      if(/^[a-f0-9]{64}$/.test(t))await db.collection('sessions').deleteOne({_id:sha(t)});
      setCookie(res,'',0); return send(200,{ok:true});
    }
    const user=await session(db,req);
    if(action==='state')return send(200,{user:user?safeUser(user):null,menu:user?await getMenu(db,user._id):defaults,upiId:process.env.UPI_ID||'',upiName:process.env.UPI_NAME||'Spice Haven'});
    if(!user)fail(401,'Sign in to save and view your records.');
    const owner=user._id;
    if(action==='dashboard')return send(200,await dashboard(db,owner,clean(req.query.month,7)||today().slice(0,7)));
    if(action==='saveDish'){
      const data=dish(body),editing=body.id!==undefined&&body.id!==null&&body.id!=='';
      const items=await updateMenu(db,owner,items=>{
        if(editing){if(!items.some(m=>String(m.id)===String(body.id)))fail(404,'Dish not found.');return items.map(m=>String(m.id)===String(body.id)?{...m,...data}:m);}
        if(items.length>=100)fail(400,'Menu limit reached.');
        return [...items,{id:id(),...data}];
      });
      return send(200,{menu:items});
    }
    if(action==='deleteDish'){
      const items=await updateMenu(db,owner,items=>items.filter(m=>String(m.id)!==String(body.id)));
      return send(200,{menu:items});
    }
    if(action==='invoice'){
      const requestId=clean(body.requestId,80);
      if(!/^[a-zA-Z0-9-]{16,80}$/.test(requestId))fail(400,'Missing checkout reference.');
      const key=sha(owner+':'+requestId);
      const col=db.collection('invoices');
      let record=await col.findOne({_id:key,owner});
      if(record)return send(200,{invoice:publicDoc(record)});
      const data=bill(await getMenu(db,owner),body.items),now=new Date();
      record={_id:key,owner,...data,number:'INV-'+today().replace(/-/g,'')+'-'+id().slice(0,8).toUpperCase(),day:today(),date:now.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}),time:now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'}),createdAt:now};
      try{await col.insertOne(record);}catch(err){if(err.code!==11000)throw err;record=await col.findOne({_id:key,owner});}
      return send(201,{invoice:publicDoc(record)});
    }
    if(action==='saveExpense'){
      const data=expense(body),col=db.collection('expenses');
      if(body.id){const result=await col.updateOne({_id:clean(body.id,100),owner},{$set:data});if(!result.matchedCount)fail(404,'Expense not found.');}
      else await col.insertOne({_id:id(),owner,...data,createdAt:new Date()});
      return send(200,{ok:true});
    }
    if(action==='deleteExpense'||action==='deleteInvoice'){
      const col=db.collection(action==='deleteExpense'?'expenses':'invoices');
      const r=await col.deleteOne({_id:clean(body.id,100),owner});
      if(!r.deletedCount)fail(404,'Record not found.');
      return send(200,{ok:true});
    }
    fail(404,'Unknown operation.');
  }catch(err){
    if(!err.status)console.error('Tracker request failed:',err.name,err.code||'','');
    return send(err.status||503,{error:err.status?err.message:'Service unavailable. Please try again.'});
  }
};
