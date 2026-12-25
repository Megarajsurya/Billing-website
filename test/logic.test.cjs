const test=require('node:test'),assert=require('node:assert/strict');
const {bill,money,dish,expense,passwordHash,passwordMatches}=require('../lib/logic');
test('amount and server priced bill',()=>{assert.equal(money('12.34'),1234);assert.throws(()=>money('1.001'));assert.equal(bill([{id:1,name:'Rice',price:12.34}],[{itemId:1,quantity:3,price:1}]).total,37.02);assert.throws(()=>bill([{id:1,price:1}],[{itemId:1,quantity:0}]));});
test('input validation',()=>{assert.throws(()=>dish({name:'X',category:'Rice',price:50,imageUrl:'javascript:alert(1)'}));assert.throws(()=>expense({name:'X',category:'Food',amount:1,date:'2025-02-30'}));});
test('password verification',async()=>{const h=await passwordHash('test-password');assert.notEqual(h,'test-password');assert.equal(await passwordMatches('test-password',h),true);assert.equal(await passwordMatches('not-the-password',h),false);});
