const fs = require('node:fs');
fs.mkdirSync('public', {recursive:true});
for (const f of ['index.html','styles.css','app.js']) fs.copyFileSync(f,'public/'+f);
