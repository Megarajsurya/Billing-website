const { MongoClient } = require('mongodb');
let cached;
async function database() {
  if (!process.env.MONGODB_URI) throw new Error('Database is not configured');
  if (!cached) {
    // Small demo/portfolio app on serverless Vercel: low pool per warm instance, no idle sockets kept alive.
    const client = new MongoClient(process.env.MONGODB_URI, {
      maxPoolSize: 5, minPoolSize: 0, maxIdleTimeMS: 20000,
      serverSelectionTimeoutMS: 8000
    });
    cached = client.connect().then(async c => {
      const db = c.db(process.env.MONGODB_DB || 'billing_website');
      await Promise.all([
        db.collection('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),
        db.collection('attempts').createIndex({expiresAt:1},{expireAfterSeconds:0}),
        db.collection('invoices').createIndex({owner:1,day:1,createdAt:-1}),
        db.collection('users').createIndex({createdAt:1}),
        db.collection('menus').createIndex({revision:1})
      ]);
      return db;
    }).catch(async err => {cached=undefined; await client.close().catch(()=>{}); throw err;});
  }
  return cached;
}
module.exports = {database};
