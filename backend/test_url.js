import axios from 'axios';

async function testUrl() {
  const url = 'https://storage.googleapis.com/online-sharktank.firebasestorage.app/test/1780214435714_test.txt';
  try {
    const res = await axios.get(url);
    console.log('Success, data:', res.data);
  } catch (error) {
    console.error('Failed to get URL:', error.response ? error.response.status : error.message);
  }
}

testUrl();
