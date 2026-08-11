const { getGenAIClient } = require('../config/gemini');
const config = require('../config/environment');

/**
 * Generates vector embedding for the input text using Google Gemini.
 * Uses the official @google/genai SDK API.
 * Configured with outputDimensionality from config to match Pinecone index schema.
 * @param {string} text - The input text to embed.
 * @returns {Promise<number[]>} - Resolves to the array of numbers representing the vector.
 */
async function generateEmbedding(text, retries = 5, delayMs = 5000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const ai = getGenAIClient();
      const result = await ai.models.embedContent({
        model: config.GEMINI_EMBEDDING_MODEL,
        contents: text,
        config: {
          outputDimensionality: config.EMBEDDING_DIMENSION
        }
      });
      
      // Extracting the vector values from the new SDK response structure
      if (result && result.embeddings && result.embeddings[0] && result.embeddings[0].values) {
        return result.embeddings[0].values;
      }
      throw new Error('Invalid response structure from Gemini Embedding API');
    } catch (error) {
      const isRateLimit = error.status === 429 || 
                          (error.message && error.message.includes('429')) ||
                          (error.message && error.message.toLowerCase().includes('quota'));
      
      if (isRateLimit && attempt < retries) {
        console.warn(`\nRate limit hit (429). Retrying attempt ${attempt}/${retries} in ${delayMs / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        delayMs *= 2; // Exponential backoff
        continue;
      }
      console.error(`Error generating embedding (Attempt ${attempt}/${retries}):`, error);
      throw error;
    }
  }
}

/**
 * Generates embeddings for an array of texts.
 * @param {string[]} texts - Array of texts to embed.
 * @returns {Promise<number[][]>} - Array of vector embeddings.
 */
async function generateEmbeddingsBatch(texts) {
  const embeddings = [];
  for (const text of texts) {
    const vector = await generateEmbedding(text);
    embeddings.push(vector);
    // Tiny delay to avoid rate limit spikes during bulk seeding
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  return embeddings;
}

module.exports = {
  generateEmbedding,
  generateEmbeddingsBatch
};
