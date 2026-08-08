const { Pinecone } = require('@pinecone-database/pinecone');
const config = require('./environment');

let pineconeClient = null;

module.exports = {
  getPineconeClient: () => {
    if (!pineconeClient) {
      if (!config.PINECONE_API_KEY) {
        throw new Error('Pinecone API Key is missing. Check PINECONE_API_KEY in your .env file.');
      }
      pineconeClient = new Pinecone({
        apiKey: config.PINECONE_API_KEY,
      });
    }
    return pineconeClient;
  },
  getIndex: () => {
    const client = module.exports.getPineconeClient();
    if (!config.PINECONE_INDEX) {
      throw new Error('Pinecone Index name is missing. Check PINECONE_INDEX in your .env file.');
    }
    return client.index(config.PINECONE_INDEX);
  }
};
