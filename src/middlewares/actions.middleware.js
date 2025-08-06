// Validation middleware for actions
export const validateAction = (req, res, next) => {
  const { name, description, type, selector, value, timeout } = req.body;
  const errors = [];

  // Required field validations
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    errors.push('Name is required and must be a non-empty string');
  }

  if (!description || typeof description !== 'string' || description.trim().length === 0) {
    errors.push('Description is required and must be a non-empty string');
  }

  if (!type || typeof type !== 'string') {
    errors.push('Type is required and must be a string');
  }

  // Validate action type
  const validTypes = ['click', 'input', 'navigate', 'wait', 'assertion', 'custom'];
  if (type && !validTypes.includes(type)) {
    errors.push(`Type must be one of: ${validTypes.join(', ')}`);
  }

  // Conditional validations based on action type
  if (type) {
    // Selector is required for click, input, and assertion types
    if (['click', 'input', 'assertion'].includes(type)) {
      if (!selector || typeof selector !== 'string' || selector.trim().length === 0) {
        errors.push(`Selector is required for ${type} actions`);
      }
    }

    // Value is required for input and assertion types
    if (['input', 'assertion'].includes(type)) {
      if (value === undefined || value === null || value === '') {
        errors.push(`Value is required for ${type} actions`);
      }
    }
  }

  // Validate timeout if provided
  if (timeout !== undefined) {
    if (typeof timeout !== 'number' || timeout < 0 || timeout > 60000) {
      errors.push('Timeout must be a number between 0 and 60000 milliseconds');
    }
  }

  // Validate name length
  if (name && name.length > 100) {
    errors.push('Name cannot exceed 100 characters');
  }

  // Validate description length
  if (description && description.length > 500) {
    errors.push('Description cannot exceed 500 characters');
  }

  // Validate priority if provided
  if (req.body.priority !== undefined) {
    const priority = parseInt(req.body.priority);
    if (isNaN(priority) || priority < 1 || priority > 10) {
      errors.push('Priority must be a number between 1 and 10');
    }
  }

  // Validate tags if provided
  if (req.body.tags) {
    if (!Array.isArray(req.body.tags)) {
      errors.push('Tags must be an array');
    } else {
      req.body.tags.forEach((tag, index) => {
        if (typeof tag !== 'string' || tag.trim().length === 0) {
          errors.push(`Tag at index ${index} must be a non-empty string`);
        }
      });
    }
  }

  // If there are validation errors, return them
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors
    });
  }

  // Clean up data
  if (req.body.name) {
    req.body.name = req.body.name.trim();
  }
  if (req.body.description) {
    req.body.description = req.body.description.trim();
  }
  if (req.body.selector) {
    req.body.selector = req.body.selector.trim();
  }
  if (req.body.tags) {
    req.body.tags = req.body.tags.map(tag => tag.trim()).filter(tag => tag.length > 0);
  }

  next();
};

// Middleware to validate MongoDB ObjectId
export const validateObjectId = (req, res, next) => {
  const { id } = req.params;
  
  // Basic ObjectId format validation (24 character hex string)
  const objectIdRegex = /^[0-9a-fA-F]{24}$/;
  
  if (!objectIdRegex.test(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format'
    });
  }
  
  next();
};

// Middleware for request logging
export const logRequest = (req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl} - IP: ${req.ip}`);
  
  if (req.body && Object.keys(req.body).length > 0) {
    console.log(`[${timestamp}] Request Body:`, JSON.stringify(req.body, null, 2));
  }
  
  next();
};