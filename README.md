# Spice Haven Billing
Restaurant food ordering and billing system. Original HTML/CSS design, JavaScript, Vercel Node.js Functions, and MongoDB Atlas.

- Private staff accounts, scrypt-hashed passwords, expiring HttpOnly sessions
- Menu CRUD, cart with quantity controls, server-calculated item prices, saved invoices, print/save PDF
- Monthly billing dashboard, saved invoice history, CSV export
- UPI payment link if merchant is configured (no payment gateway or payment verification)

Set MONGODB_URI as a sensitive server-only Vercel variable. Set MONGODB_DB to billing_website. Optional UPI_ID and UPI_NAME enable payment links. Never commit credentials.
Run npm install, npm test, npm run build; use vercel dev with development-only credentials locally. Collections and indexes initialize automatically. Monitor Atlas connection count and storage for the low-traffic demo project. Old local-only menu/invoice data is not automatically imported.
