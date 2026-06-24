const fs = require('fs');

try {
  const data = JSON.parse(fs.readFileSync('openapi.json', 'utf8'));
  const paths = Object.keys(data.paths).filter(p => p.includes('/lab'));
  console.log('Lab-related paths in openapi.json:');
  console.log(paths);

  // Print POST /api/v1/lab/orders request body details
  const postOrderPath = '/api/v1/lab/orders';
  if (data.paths[postOrderPath] && data.paths[postOrderPath].post) {
    const postObj = data.paths[postOrderPath].post;
    console.log('\nPOST /api/v1/lab/orders details:');
    console.log(JSON.stringify(postObj, null, 2));
    
    // Resolve schema ref if any
    const ref = postObj.requestBody?.content?.['application/json']?.schema?.['$ref'];
    if (ref) {
      const refPath = ref.replace('#/', '').split('/');
      let schemaObj = data;
      for (const p of refPath) {
        schemaObj = schemaObj[p];
      }
      console.log('\nRequest Body Schema for POST /api/v1/lab/orders:');
      console.log(JSON.stringify(schemaObj, null, 2));
    }
  }

  // Print GET /api/v1/lab/tests details
  const getTestsPath = '/api/v1/lab/tests';
  if (data.paths[getTestsPath] && data.paths[getTestsPath].get) {
    console.log('\nGET /api/v1/lab/tests details:');
    console.log(JSON.stringify(data.paths[getTestsPath].get, null, 2));
  }
} catch (err) {
  console.error(err);
}
