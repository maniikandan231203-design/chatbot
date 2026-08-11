const express = require('express');
const router = express.Router();
const { handleChat, handleIndexStatus } = require('../controllers/chatController');

// Standard RAG API chat endpoint
router.post('/chat', handleChat);

// Legacy/Compatibility webhook endpoint (matching old n8n path)
router.post('/webhook/chatbot', handleChat);

// Health check and indexing status check
router.get('/status', handleIndexStatus);

module.exports = router;
