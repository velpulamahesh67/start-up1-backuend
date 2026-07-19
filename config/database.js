import mongoose from 'mongoose';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Connects to MongoDB Atlas using the URI specified in environment variables.
 * Automatically exits the application process with code 1 if the connection fails.
 * 
 * @async
 * @function connectDB
 * @returns {Promise<void>} Resolves when the connection is successfully established.
 */
export const connectDB = async () => {
  // Gracefully fallback to MONGODB_URL if MONGODB_URI is not set
  const dbUri = process.env.MONGODB_URI || process.env.MONGODB_URL;

  if (!dbUri) {
    console.error('CRITICAL: MongoDB connection URI is missing from environment variables (MONGODB_URI / MONGODB_URL).');
    process.exit(1);
  }

  try {
    const options = {};
    // Set Mongoose options for backwards compatibility
    // Note: Mongoose 8+ throws an error if these deprecated options are specified.
    const majorVersion = parseInt(mongoose.version || '9', 10);
    if (majorVersion < 8) {
      options.useNewUrlParser = true;
      options.useUnifiedTopology = true;
    }

    const conn = await mongoose.connect(dbUri, options);

    console.log(`MongoDB Atlas Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Database Connection Failure: ${error.message}`);
    // Exit process with failure code
    process.exit(1);
  }
};

export default connectDB;
