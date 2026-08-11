const dotenv = require('dotenv');

// Load environment variables from .env file
dotenv.config();

const requiredEnv = ['GEMINI_API_KEY', 'PINECONE_API_KEY', 'PINECONE_INDEX'];
const missingEnv = requiredEnv.filter(envVar => !process.env[envVar]);

if (missingEnv.length > 0) {
  console.warn(`WARNING: Missing required environment variable(s): ${missingEnv.join(', ')}`);
  console.warn('The application will fail to make API calls until these are set in a .env file.');
}

module.exports = {
  PORT: process.env.PORT || 5000,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_CHAT_MODEL: process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash',
  GEMINI_EMBEDDING_MODEL: process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2',
  EMBEDDING_DIMENSION: Number(process.env.EMBEDDING_DIMENSION || '1024'),
  PINECONE_API_KEY: process.env.PINECONE_API_KEY,
  PINECONE_INDEX: process.env.PINECONE_INDEX,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || '*'
};
