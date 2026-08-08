const { GoogleGenAI } = require('@google/genai');
require('dotenv').config({ path: './.env' });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function run() {
  try {
    const model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2';
    const dimension = parseInt(process.env.EMBEDDING_DIMENSION || '1024', 10);
    const res = await ai.models.embedContent({
      model: model,
      contents: "Hello world",
      config: { outputDimensionality: dimension }
    });
    console.log(`${model} with ${dimension} outputDimensionality values length:`, res.embeddings[0].values.length);
  } catch (err) {
    console.error('Failed:', err.message);
  }
}
run();
