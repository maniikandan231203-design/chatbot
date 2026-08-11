const app = require('./app');
const config = require('./config/environment');

const PORT = config.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log('==================================================');
  console.log(`Automaitee HR Policy RAG API Server is running...`);
  console.log(`Port: ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Local Address: http://localhost:${PORT}`);
  console.log('==================================================');
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received. Shutting down server gracefully...');
  server.close(() => {
    console.log('Server terminated.');
  });
});
