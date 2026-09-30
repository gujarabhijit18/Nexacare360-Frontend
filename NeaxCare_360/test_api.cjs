const axios = require('axios');
axios.get('https://api-testing.nexacare360.com/api/v1/appointments', { params: { size: 500 } })
  .then(res => {
    console.log("Total reported:", res.data.total_appointments || res.data.total);
    console.log("Items returned:", res.data.items ? res.data.items.length : res.data.length);
    const items = res.data.items || res.data;
    const uniqueIds = new Set(items.map(i => i.id || i.appointment_id));
    console.log("Unique IDs:", uniqueIds.size);
  })
  .catch(err => {
    console.log("Failed to fetch from remote");
  });
