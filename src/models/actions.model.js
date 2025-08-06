import mongoose from 'mongoose';

const actionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Action name is required'],
    trim: true,
    maxLength: [200, 'Action name cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Action description is required'],
    trim: true,
    maxLength: [1000, 'Description cannot exceed 1000 characters']
  },
  type: {
    type: String,
    required: [true, 'Action type is required'],
    enum: {
      values: ['click', 'input', 'navigate', 'wait', 'assertion', 'custom', 'submit', 'scroll', 'console', 'network_request', 'error', 'automated_action', 'waitForSelector'],
      message: 'Invalid action type'
    }
  },
  selector: {
    type: String,
    trim: true,
    default: null
  },
  target: {
    type: String,
    trim: true,
    default: null
  },
  value: {
    type: mongoose.Schema.Types.Mixed, // Can be string, number, boolean, etc.
    default: null
  },
  timeout: {
    type: Number,
    default: 10000,
    min: [0, 'Timeout cannot be negative'],
    max: [120000, 'Timeout cannot exceed 120 seconds']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  priority: {
    type: Number,
    default: 1,
    min: 1,
    max: 10
  },
  tags: [{
    type: String,
    trim: true
  }],
  // Browser and test context
  browser: {
    type: String,
    trim: true,
    required: true
  },
  browserDisplay: {
    type: String,
    trim: true,
    required: true
  },
  testId: {
    type: String,
    required: true
  },
  url: {
    type: String,
    trim: true,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  // Enhanced fields for comprehensive tracing
  pageTitle: {
    type: String,
    default: null
  },
  userAgent: {
    type: String,
    default: null
  },
  viewport: {
    width: { type: Number, default: null },
    height: { type: Number, default: null }
  },
  metadata: {
    loadState: { type: String, default: null },
    scrollPosition: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 }
    },
    windowSize: {
      width: { type: Number, default: 0 },
      height: { type: Number, default: 0 }
    }
  },
  // Element-specific information for clicks and inputs
  elementInfo: {
    tagName: { type: String, default: null },
    id: { type: String, default: null },
    className: { type: String, default: null },
    name: { type: String, default: null },
    type: { type: String, default: null },
    textContent: { type: String, default: null },
    value: { type: String, default: null },
    href: { type: String, default: null },
    src: { type: String, default: null },
    placeholder: { type: String, default: null },
    title: { type: String, default: null },
    ariaLabel: { type: String, default: null },
    dataTestId: { type: String, default: null },
    rect: {
      x: { type: Number, default: null },
      y: { type: Number, default: null },
      width: { type: Number, default: null },
      height: { type: Number, default: null }
    },
    xpath: { type: Number, default: null }
  },
  // Input-specific information
  inputInfo: {
    tagName: { type: String, default: null },
    id: { type: String, default: null },
    className: { type: String, default: null },
    name: { type: String, default: null },
    type: { type: String, default: null },
    value: { type: String, default: null },
    placeholder: { type: String, default: null },
    maxLength: { type: Number, default: null },
    pattern: { type: String, default: null },
    required: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    readOnly: { type: Boolean, default: false },
    autocomplete: { type: String, default: null },
    rect: {
      x: { type: Number, default: null },
      y: { type: Number, default: null },
      width: { type: Number, default: null },
      height: { type: Number, default: null }
    }
  },
  // Field validation information for inputs
  fieldValidation: {
    required: { type: Boolean, default: false },
    pattern: { type: String, default: null },
    maxLength: { type: Number, default: null }
  },
  // Click coordinates
  coordinates: {
    x: { type: Number, default: null },
    y: { type: Number, default: null }
  },
  // Navigation-specific information
  previousUrl: { type: String, default: null },
  navigationTrigger: { type: String, default: null },
  
  // Console-specific information
  consoleType: { type: String, default: null },
  location: {
    url: { type: String, default: null },
    lineNumber: { type: Number, default: null },
    columnNumber: { type: Number, default: null }
  },
  
  // Network request-specific information
  requestDetails: {
    method: { type: String, default: null },
    url: { type: String, default: null },
    headers: { type: mongoose.Schema.Types.Mixed, default: null },
    resourceType: { type: String, default: null },
    postData: { type: String, default: null }
  },
  
  // Error-specific information
  errorDetails: {
    message: { type: String, default: null },
    stack: { type: String, default: null },
    name: { type: String, default: null }
  },
  
  // Automated test execution information
  originalAction: { type: mongoose.Schema.Types.Mixed, default: null },
  testCase: { type: String, default: null },
  stepNumber: { type: Number, default: null }
  
}, {
  timestamps: true, // Adds createdAt and updatedAt
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
actionSchema.index({ testId: 1, timestamp: 1 });
actionSchema.index({ url: 1, type: 1 });
actionSchema.index({ browser: 1, browserDisplay: 1 });
actionSchema.index({ type: 1, timestamp: 1 });
actionSchema.index({ name: 1 });
actionSchema.index({ isActive: 1 });
actionSchema.index({ createdAt: -1 });
actionSchema.index({ tags: 1 });

// Virtual field for action summary
actionSchema.virtual('summary').get(function() {
  return `${this.type.toUpperCase()}: ${this.name} [${this.browserDisplay || this.browser}]`;
});

// Virtual field for detailed summary
actionSchema.virtual('detailedSummary').get(function() {
  let summary = `${this.type.toUpperCase()}: ${this.name}`;
  if (this.selector) summary += ` on ${this.selector}`;
  if (this.value) summary += ` with value "${this.value}"`;
  if (this.browserDisplay) summary += ` in ${this.browserDisplay}`;
  return summary;
});

// Instance method to toggle active status
actionSchema.methods.toggleActive = function() {
  this.isActive = !this.isActive;
  return this.save();
};

// Static method to find active actions
actionSchema.statics.findActive = function() {
  return this.find({ isActive: true });
};

// Static method to find by type
actionSchema.statics.findByType = function(type) {
  return this.find({ type: type });
};

// Static method to find by test ID
actionSchema.statics.findByTestId = function(testId) {
  return this.find({ testId: testId }).sort({ timestamp: 1 });
};

// Static method to find by URL
actionSchema.statics.findByUrl = function(url) {
  return this.find({ url: url }).sort({ timestamp: 1 });
};

// Static method to get action statistics
actionSchema.statics.getActionStats = function(testId) {
  return this.aggregate([
    { $match: { testId: testId } },
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 },
        browsers: { $addToSet: '$browserDisplay' }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Pre-save middleware
actionSchema.pre('save', function(next) {
  // Ensure timestamps are present
  if (!this.timestamp) {
    this.timestamp = new Date();
  }
  next();
});

// Post-save middleware for enhanced logging
actionSchema.post('save', function(doc) {
  console.log(`✅ Enhanced action "${doc.name}" [${doc.type}] saved for test ${doc.testId}`);
});

const Action = mongoose.model('Action', actionSchema);

export default Action;