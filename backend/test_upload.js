import dotenv from 'dotenv';
import { uploadFileToFirebase } from './utils/helpers.js';

dotenv.config();

async function testUpload() {
  try {
    const dummyFile = {
      originalname: 'test.txt',
      mimetype: 'text/plain',
      buffer: Buffer.from('Hello Firebase Storage!')
    };
    
    console.log('Testing Firebase Upload...');
    const resultUrl = await uploadFileToFirebase(dummyFile, 'test');
    console.log('Upload result:', resultUrl);
    
    process.exit(0);
  } catch (error) {
    console.error('Upload test error:', error);
    process.exit(1);
  }
}

testUpload();
