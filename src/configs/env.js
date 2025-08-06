import dotenv from "dotenv";
dotenv.config();

export const ENV = {
  PORT: process.env.PORT || 3000,
  NODE_ENV: process.env.NODE_ENV || "development",
  JWT_SECRET: process.env.JWT_SECRET || 'your_jwt_secret',
  JWT_EXPIRATION: process.env.JWT_EXPIRATION || '1h',
  HASH_SALT_ROUNDS: parseInt(process.env.HASH_SALT_ROUNDS, 10) || 10,
   DATABASE_URL:
    process.env.DATABASE_URL ||
    'mongodb://localhost:27017/testing_automation_db',

  // Gemini AI Configuration
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || 'your-gemini-api-key',

  // S3 Configuration
  S3_BUCKET_NAME: process.env.S3_BUCKET_NAME || "your-bucket-name",
  S3_REGION: process.env.S3_REGION || "us-east-1",
  S3_ACCESS_KEY: process.env.S3_ACCESS_KEY || "your-access-key",
  S3_SECRET_KEY: process.env.S3_SECRET_KEY || "your-secret-key",
};
