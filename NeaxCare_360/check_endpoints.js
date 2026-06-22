const fs = require('fs');
const openapi = JSON.parse(fs.readFileSync('openapi.json', 'utf8'));
const paths = Object.keys(openapi.paths);
console.log('--- ALL ENDPOINTS CONTAINING nurse, vital, OR me ---');
paths.forEach(p => {
  if (p.toLowerCase().includes('nurse') || p.toLowerCase().includes('vital') || p.toLowerCase().includes('me')) {
    console.log(p);
  }
});
