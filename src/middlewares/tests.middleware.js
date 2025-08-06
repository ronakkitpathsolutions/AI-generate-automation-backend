// Validation middleware for test endpoints

export const validateTest = (req, res, next) => {
  const { url, description, type } = req.body;
  const errors = [];

  // Validate URL
  if (!url) {
    errors.push('URL is required');
  } else if (!/^https?:\/\/.+/.test(url)) {
    errors.push('URL must be a valid HTTP or HTTPS URL');
  }

  // Validate description
  if (!description) {
    errors.push('Description is required');
  } else if (description.length > 1000) {
    errors.push('Description cannot exceed 1000 characters');
  }

  // Validate type
  if (!type) {
    errors.push('Type is required');
  } else if (!['manual', 'auto'].includes(type)) {
    errors.push('Type must be either "manual" or "auto"');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors
    });
  }

  next();
};
