const axios = require('axios');
(async () => {
  try {
    const res = await axios.post('https://api-testing.nexacare360.com/api/v1/auth/send-otp', {
      phone: '9876543214',
      user_type: 'patient'
    });
    console.log(JSON.stringify(res.data, null, 2));
  } catch (e) {
    console.log("Error:");
    console.log(e.response ? e.response.data : e.message);
  }
})();
