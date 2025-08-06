import mongoose from 'mongoose';
import { ENV } from './env.js';

class Database {
  constructor() {
    this.connection = null;
  }

  async connect() {
    try {
      // MongoDB connection options
      const options = {
        serverSelectionTimeoutMS: 5000, // Keep trying to send operations for 5 seconds
        socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
        maxPoolSize: 10, // Maintain up to 10 socket connections
        heartbeatFrequencyMS: 10000, // Check every 10 seconds
        maxIdleTimeMS: 30000, // Close connections after 30 seconds of inactivity
      };

      // Connect to MongoDB
      this.connection = await mongoose.connect(ENV.DATABASE_URL, options);
      
      console.log('✅ MongoDB connected successfully');
      console.log(`📊 Database: ${this.connection.connection.name}`);
      console.log(`🔗 Host: ${this.connection.connection.host}:${this.connection.connection.port}`);
      
      return this.connection;
    } catch (error) {
      console.error('❌ MongoDB connection error:', error.message);
      throw error;
    }
  }

  async disconnect() {
    try {
      if (this.connection) {
        await mongoose.disconnect();
        console.log('✅ MongoDB disconnected successfully');
      }
    } catch (error) {
      console.error('❌ Error disconnecting from MongoDB:', error.message);
      throw error;
    }
  }

  // Get connection status
  getConnectionStatus() {
    return mongoose.connection.readyState;
  }

  getConnectionStatusText() {
    const states = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    };
    return states[this.getConnectionStatus()] || 'unknown';
  }
}

// Create and export a single instance
const database = new Database();

// Handle connection events
mongoose.connection.on('connected', () => {
  console.log('🔗 Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('🔌 Mongoose disconnected from MongoDB');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  try {
    await database.disconnect();
    console.log('👋 Application terminated gracefully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during graceful shutdown:', error);
    process.exit(1);
  }
});

export default database;