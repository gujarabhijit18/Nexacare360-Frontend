const axios = require('axios');
const BASE_URL = 'https://api-testing.nexacare360.com/api/v1';

async function test() {
  const email = `lab_test_${Date.now()}@example.com`;
  const password = 'Password123';

  try {
    console.log('1. Registering Lab Technician...');
    await axios.post(`${BASE_URL}/auth/register`, {
      full_name: 'Test Lab Tech',
      email: email,
      phone: '98765' + Math.floor(10000 + Math.random() * 90000),
      gender: 'Male',
      date_of_birth: '1990-01-01',
      password: password,
      role_name: 'Lab Technician'
    });

    console.log('2. Activating account...');
    await axios.post(`${BASE_URL}/auth/activate`, {
      email: email,
      otp: '123456'
    });

    console.log('3. Logging in...');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: email,
      password: password
    });
    const token = loginRes.data?.data?.access_token || loginRes.data?.access_token;
    console.log('Login Success. Token obtained.');

    console.log('4. Listing lab tests (GET /lab/tests)...');
    const testsRes = await axios.get(`${BASE_URL}/lab/tests`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('GET /lab/tests Success:');
    console.log(JSON.stringify(testsRes.data, null, 2));

    const testsList = testsRes.data?.data?.items || testsRes.data?.items || [];
    if (testsList.length === 0) {
      console.log('No lab tests available. We will need to check why.');
    } else {
      console.log(`Found ${testsList.length} lab tests.`);
    }

    console.log('5. Listing patients (GET /patients)...');
    const patientsRes = await axios.get(`${BASE_URL}/patients`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const patientList = patientsRes.data?.data?.items || patientsRes.data?.items || [];
    const patientId = patientList.length > 0 ? patientList[0].id : 1;
    const testId = testsList.length > 0 ? testsList[0].id : 1;

    console.log(`Using patient_id: ${patientId}, lab_test_id: ${testId}`);

    console.log('6. Creating test order (POST /lab/orders)...');
    const orderPayload = {
      patient_id: Number(patientId),
      lab_test_id: Number(testId),
      priority: 'normal',
      notes: 'Test note from diagnostic script'
    };
    console.log('Payload:', orderPayload);

    const orderRes = await axios.post(`${BASE_URL}/lab/orders`, orderPayload, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('POST /lab/orders Success:');
    console.log(JSON.stringify(orderRes.data, null, 2));
  } catch (err) {
    console.error('Error:', err.response?.status, err.response?.data || err.message);
  }
}

test();
