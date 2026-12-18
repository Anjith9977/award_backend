require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./DB/connection');
const seedInitialData = require('./DB/seed');
const router = require('./Router/router');

const createApp = () => {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Mount REST API routes
  app.use('/api', router);

  // Health check endpoint
  app.get('/', (req, res) => {
    res.status(200).json({
      success: true,
      message: 'OCAI Awards 2026 API server is running.',
    });
  });

  return app;
};

const app = createApp();
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  await seedInitialData();
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
};

if (require.main === module) {
  startServer();
}

module.exports = { app, createApp };
