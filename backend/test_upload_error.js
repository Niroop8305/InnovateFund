import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';

async function testUpload() {
  try {
    // 1. Login
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'innovator@test.com',
      password: 'Test123!'
    });
    const token = loginRes.data.token;
    
    // 2. Upload
    const form = new FormData();
    form.append('profilePicture', Buffer.from('fake image data'), {
      filename: 'test.jpg',
      contentType: 'image/jpeg'
    });
    
    const uploadRes = await axios.post('http://localhost:5000/api/users/profile-picture', form, {
      headers: {
        ...form.getHeaders(),
        Authorization: `Bearer ${token}`
      }
    });
    console.log('Upload success:', uploadRes.data);
  } catch (error) {
    if (error.response) {
      console.error('Upload failed with status:', error.response.status);
      console.error('Response data:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('Error:', error.message);
    }
  }
}
testUpload();
