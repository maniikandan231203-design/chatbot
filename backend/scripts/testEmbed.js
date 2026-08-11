const { GoogleGenAI } = require('@google/genai');
require('dotenv').config({ path: './.env' });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function testEmbedding(modelName) {
  try {
    console.log(`Testing embedding with model: ${modelName}`);
    const result = await ai.models.embedContent({
      model: modelName,
      contents: "Hello world"
    });
    console.log('Result keys:', Object.keys(result));
    console.log('Full Result:', JSON.stringify(result));
    return true;
  } catch (error) {
    console.error(`Failed with model ${modelName}:`, error.message);
    return false;
  }
}

async function run() {
  const envModel = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2';
  await testEmbedding(envModel);
}
run();
