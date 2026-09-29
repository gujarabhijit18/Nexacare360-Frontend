import fetch from 'node-fetch';
const run = async () => {
  const res = await fetch('http://localhost:3000/api/patients/search?q=9111111111');
  console.log(await res.json());
}
run();
