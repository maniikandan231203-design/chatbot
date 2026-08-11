const { answerQuestion } = require('../services/ragService');
const { checkIndexStatus } = require('../services/pineconeService');

/**
 * Handles incoming chatbot queries.
 * Supports both JSON API format and plain-text webhook format (for n8n replacement compatibility).
 */
async function handleChat(req, res, next) {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ success: false, error: 'Message field is required.' });
    }

    const reply = await answerQuestion(message);
    
    // Check if client expects JSON or plain text
    if (req.accepts('json') && !req.path.includes('webhook')) {
      return res.json({ success: true, reply });
    } else {
      return res.send(reply);
    }
  } catch (error) {
    next(error);
  }
}

/**
 * Checks and reports status of the Pinecone vector index.
 */
async function handleIndexStatus(req, res, next) {
  try {
    const status = await checkIndexStatus();
    return res.json({ success: true, status });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  handleChat,
  handleIndexStatus
};
