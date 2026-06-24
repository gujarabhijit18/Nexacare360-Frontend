const axios = require('axios');

const BASE_URL = 'https://api-testing.nexacare360.com/api/v1';

async function run() {
  const email = `pharmacy_test_${Date.now()}@example.com`;
  const password = 'Password123';
  
  // 1. REGISTER
  try {
    console.log(`1. Registering new user: ${email}...`);
    const regRes = await axios.post(`${BASE_URL}/auth/register`, {
      full_name: 'Test Pharmacist',
      email: email,
      phone: '987654' + Math.floor(1000 + Math.random() * 9000),
      gender: 'Male',
      date_of_birth: '1990-01-01',
      password: password,
      role_name: 'Pharmacist'
    });
    console.log('Registration Success:', regRes.data);
  } catch (err) {
    console.error('Registration failed:', err.response?.data || err.message);
    return;
  }

  // 2. LOGIN
  let token = null;
  try {
    console.log('2. Attempting login...');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: email,
      password: password
    });
    console.log('Login Success!');
    token = loginRes.data?.data?.access_token || loginRes.data?.access_token;
  } catch (err) {
    const errData = err.response?.data || {};
    console.warn('Login failed:', errData);
    
    // Check if activation is needed
    const errMsg = String(errData.detail || errData.message || '').toLowerCase();
    if (errMsg.includes('activate') || errMsg.includes('otp') || err.response?.status === 400) {
      console.log('3. Attempting activation...');
      try {
        const actRes = await axios.post(`${BASE_URL}/auth/activate`, {
          email: email,
          otp: '123456' // standard bypass/mock OTP in dev backends? Or let's see.
        });
        console.log('Activation Success:', actRes.data);
        
        // Try login again
        console.log('Retrying login after activation...');
        const loginRes2 = await axios.post(`${BASE_URL}/auth/login`, {
          email: email,
          password: password
        });
        token = loginRes2.data?.data?.access_token || loginRes2.data?.access_token;
        console.log('Login Success after activation!');
      } catch (actErr) {
        console.error('Activation failed:', actErr.response?.data || actErr.message);
        return;
      }
    } else {
      return;
    }
  }

  if (!token) {
    console.error('No token obtained.');
    return;
  }

  // 3. GET PROFILE /me
  try {
    console.log('4. Fetching profile /auth/me...');
    const meRes = await axios.get(`${BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Profile /me:', meRes.data);
  } catch (err) {
    console.error('/auth/me failed:', err.response?.data || err.message);
  }

  // 4. LIST PHARMACY INVOICES
  try {
    console.log('5. Listing pharmacy invoices GET /pharmacy/invoices...');
    const listRes = await axios.get(`${BASE_URL}/pharmacy/invoices`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('GET /pharmacy/invoices Success:', JSON.stringify(listRes.data, null, 2));
  } catch (err) {
    console.error('GET /pharmacy/invoices failed:', err.response?.status, err.response?.data || err.message);
  }

  // 5. CREATE PHARMACY INVOICE (DUMMY PAYLOAD)
  try {
    console.log('6. Creating pharmacy invoice POST /pharmacy/invoices...');
    // We need a valid medicine ID first. Let's list medicines.
    let medId = 1;
    try {
      const medsRes = await axios.get(`${BASE_URL}/pharmacy/medicines`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const items = medsRes.data?.data?.items || medsRes.data?.items || [];
      if (items.length > 0) {
        medId = items[0].id;
        console.log(`Found medicine: ${items[0].name} (ID: ${medId})`);
      } else {
        console.log('No medicines in database, using ID 1');
      }
    } catch (medErr) {
      console.warn('Failed to list medicines, using ID 1:', medErr.response?.data || medErr.message);
    }

    const postRes = await axios.post(`${BASE_URL}/pharmacy/invoices`, {
      discount_amount: 0,
      items: [
        {
          medicine_id: Number(medId),
          quantity: 1,
          unit_price: 100
        }
      ]
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('POST /pharmacy/invoices Success:', JSON.stringify(postRes.data, null, 2));
  } catch (err) {
    console.error('POST /pharmacy/invoices failed:', err.response?.status, err.response?.data || err.message);
  }
}

run();
