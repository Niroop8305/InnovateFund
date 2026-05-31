import dotenv from 'dotenv';
dotenv.config();

import { addMessageToFirestore, getMessagesFromFirestore } from './utils/firebaseChat.js';

async function testChat() {
  try {
    console.log('Testing Firestore Chat...');
    const dummyMessage = {
      senderId: 'user123',
      content: 'Hello from test',
    };
    
    const added = await addMessageToFirestore('test_chat_1', dummyMessage);
    console.log('Added message:', added);
    
    const messages = await getMessagesFromFirestore('test_chat_1', 5);
    console.log('Fetched messages:', messages.length);
    
    process.exit(0);
  } catch (error) {
    console.error('Chat test error:', error);
    process.exit(1);
  }
}

testChat();
