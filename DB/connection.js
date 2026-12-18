const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas using the URI configured in .env.
 */
const connectDB = async () => {
  const connectionString = process.env.MONGODB_URI;

  if (!connectionString) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  try {
    await mongoose.connect(connectionString, {
      dbName: 'award_auth',
    });
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
