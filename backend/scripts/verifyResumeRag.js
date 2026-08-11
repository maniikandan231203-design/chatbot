const { answerQuestion } = require('../services/ragService');
require('dotenv').config({ path: './.env' });

async function verify() {
  console.log('==================================================');
  console.log('RAG Verification of Candidate Resume Data');
  console.log('==================================================');

  const questions = [
    'Who is Manikandan P and what is his email address?',
    'Where did Manikandan P complete his B.C.A. and what was his CGPA?',
    'What are the technical skills of Manikandan P?',
    'What projects did Manikandan P work on?'
  ];

  for (const question of questions) {
    console.log(`\nQuestion: "${question}"`);
    try {
      const response = await answerQuestion(question);
      console.log(`Answer:\n${response}`);
    } catch (error) {
      console.error('Failed to get answer:', error);
    }
  }

  console.log('\n==================================================');
}

verify();
