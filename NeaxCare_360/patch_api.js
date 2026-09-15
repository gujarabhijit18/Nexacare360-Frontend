// Read file
const fs = require('fs');
let code = fs.readFileSync('src/api/api.js', 'utf8');

// 1. Update BED_API_BASE_URL
code = code.replace(
  /const BED_API_BASE_URL = BASE_URL\.replace\(\/\\\/v1\\\/\?\$\/, ""\);/,
  'const BED_API_BASE_URL = BASE_URL + "/beds";'
);

// 2. Add missing APIs
const missingApis = `
export const getFloorApi = async (floorId) =>
  handleBedRequest(() => bedApi.get(\`/floors/\${floorId}\`));

export const listBedsApi = async (params = {}) =>
  handleBedRequest(() => bedApi.get("/beds", { params }));

export const getBedApi = async (bedId) =>
  handleBedRequest(() => bedApi.get(\`/beds/\${bedId}\`));

export const getCleaningQueueApi = async (params = {}) =>
  handleBedRequest(() => bedApi.get("/cleaning-queue", { params }));

export const markBedCleaningCompleteApi = async (bedId, payload = {}) =>
  handleBedRequest(() => bedApi.patch(\`/beds/\${bedId}/cleaning-complete\`, payload));
`;

// Insert after listFloorsApi
code = code.replace(
  'export const createFloorApi = async (payload) =>',
  missingApis + '\nexport const createFloorApi = async (payload) =>'
);

fs.writeFileSync('src/api/api.js', code);
console.log('Patched api.js successfully!');
