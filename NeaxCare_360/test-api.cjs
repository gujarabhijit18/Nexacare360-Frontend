const axios = require('axios');
(async () => {
  try {
    const res = await axios.get('https://api-testing.nexacare360.com/api/v1/patients?phone=9876543214');
    console.log(JSON.stringify(res.data, null, 2));
  } catch (e) {
    console.log("Error:");
    console.log(e.response ? e.response.data : e.message);
  }
})();
