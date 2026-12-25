# Smart Expense Tracker
Full-stack Spice Haven restaurant billing and expense tracking. Original HTML/CSS frontend, Vercel Functions (Node.js), MongoDB Atlas.
- Account signup/sign-in, scrypt-hashed passwords, expiring HttpOnly sessions
- Private menu CRUD, cart, server-priced invoices, print/save PDF and saved bill history
- Manual expense CRUD, monthly totals/category breakdown, CSV export
- Optional UPI link; no payment gateway or verification
Set MONGODB_URI as a server-side Vercel secret. MONGODB_DB defaults to smart_expense_tracker; optional UPI_ID and UPI_NAME enable payment links. Never commit secrets.
Run npm install, npm test, npm run build; use vercel dev with development-only credentials locally. MongoDB collections and indexes initialize automatically. Monitor Atlas connection count and storage for the low-traffic free-tier project. Previously stored local browser menu/invoices are not automatically imported.
