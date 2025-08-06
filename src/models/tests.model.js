import mongoose from 'mongoose';

const testSchema = new mongoose.Schema({
  url: {
    type: String,
    required: [true, 'URL is required'],
    trim: true,
    validate: {
      validator: function(v) {
        return /^https?:\/\/.+/.test(v);
      },
      message: 'Please enter a valid URL'
    }
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxLength: [1000, 'Description cannot exceed 1000 characters']
  },
  type: {
    type: String,
    required: [true, 'Test type is required'],
    enum: {
      values: ['manual', 'auto'],
      message: 'Test type must be either manual or auto'
    }
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed'],
    default: 'pending'
  },
  browser: {
    type: String,
    default: 'multi-browser'
  },
  testCases: [{
    name: String,
    description: String,
    status: {
      type: String,
      enum: ['pending', 'passed', 'failed', 'skipped'],
      default: 'pending'
    },
    error: String,
    screenshot: String,
    browser: String
  }],
  generatedActions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Action'
  }],
  results: {
    total: { type: Number, default: 0 },
    passed: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 }
  },
  error: String,
  screenshots: [String]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
testSchema.index({ url: 1 });
testSchema.index({ type: 1 });
testSchema.index({ status: 1 });
testSchema.index({ createdAt: -1 });

// Virtual field for test summary
testSchema.virtual('summary').get(function() {
  return `${this.type.toUpperCase()} test for ${this.url}`;
});

// Instance method to update status
testSchema.methods.updateStatus = function(status) {
  this.status = status;
  return this.save();
};

// Static method to find by status
testSchema.statics.findByStatus = function(status) {
  return this.find({ status });
};

// Static method to find by type
testSchema.statics.findByType = function(type) {
  return this.find({ type });
};

const Test = mongoose.model('Test', testSchema);

export default Test;
