const { GoogleGenAI } = require('@google/genai');
const config = require('./environment');

let ai = null;

module.exports = {
  /**
   * Initializes and returns the official Google GenAI SDK client.
   * Uses singleton pattern to share a single client instance.
   */
  getGenAIClient: () => {
    if (!ai) {
      if (config.GEMINI_API_KEY) {
        ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });
      } else {
        throw new Error('Google Gen AI SDK is not initialized. Please configure GEMINI_API_KEY in your .env file.');
      }
    }
    return ai;
  }
};
