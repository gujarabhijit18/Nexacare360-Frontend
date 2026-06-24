const axios = require('axios');

const BASE_URL = 'https://api-testing.nexacare360.com/api/v1';

async function testRole(roleName) {
  const email = `pharmacy_test_${roleName.toLowerCase()}_${Date.now()}@example.com`;
  const password = 'Password123';
  
  try {
    console.log(`\nTesting role: "${roleName}"...`);
    // 1. REGISTER
    await axios.post(`${BASE_URL}/auth/register`, {
      full_name: 'Test Pharmacist',
      email: email,
      phone: '98765' + Math.floor(10000 + Math.random() * 90000),
      gender: 'Male',
      date_of_birth: '1990-01-01',
      password: password,
      role_name: roleName
    });
    console.log('- Registration Success');
    
    // 2. LOGIN
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: email,
      password: password
    });
    const token = loginRes.data?.data?.access_token || loginRes.data?.access_token;
    console.log('- Login Success');
    
    // 3. GET INVOICES
    const listRes = await axios.get(`${BASE_URL}/pharmacy/invoices`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log(`- GET /pharmacy/invoices Success! Items count: ${listRes.data?.data?.items?.length ?? 0}`);
  } catch (err) {
    console.error(`- Failed for role "${roleName}":`, err.response?.status, err.response?.data || err.message);
  }
}

async function run() {
  await testRole('Pharmacy');
  await testRole('Pharmacist');
}

run();
