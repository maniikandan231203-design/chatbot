const { GoogleGenAI } = require('@google/genai');
require('dotenv').config({ path: './.env' });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function testGen() {
  try {
    const model = process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
    console.log(`Testing ${model} generation...`);
    const result = await ai.models.generateContent({
      model: model,
      contents: "Hello, say hello!"
    });
    console.log(`Success! Response: ${result.text}`);
  } catch (error) {
    console.error('Generation failed:', error.message);
  }
}
testGen();
