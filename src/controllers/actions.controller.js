import Action from '../models/actions.model.js';

// Get all actions
export const getAllActions = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      type, 
      isActive, 
      sortBy = 'createdAt', 
      sortOrder = 'desc' 
    } = req.query;

    // Build filter object
    const filter = {};
    if (type) filter.type = type;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get actions with pagination
    const actions = await Action.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Action.countDocuments(filter);
    const totalPages = Math.ceil(total / parseInt(limit));

    res.json({
      success: true,
      data: actions,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: total,
        itemsPerPage: parseInt(limit),
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Error fetching actions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch actions',
      error: error.message
    });
  }
};

// Get action by ID
export const getActionById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const action = await Action.findById(id);
    
    if (!action) {
      return res.status(404).json({
        success: false,
        message: 'Action not found'
      });
    }

    res.json({
      success: true,
      data: action
    });
  } catch (error) {
    console.error('Error fetching action:', error);
    
    // Handle invalid ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid action ID format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to fetch action',
      error: error.message
    });
  }
};

// Create new action
export const createAction = async (req, res) => {
  try {
    const actionData = req.body;
    
    const action = new Action(actionData);
    const savedAction = await action.save();

    res.status(201).json({
      success: true,
      message: 'Action created successfully',
      data: savedAction
    });
  } catch (error) {
    console.error('Error creating action:', error);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validationErrors
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create action',
      error: error.message
    });
  }
};

// Update action
export const updateAction = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const action = await Action.findByIdAndUpdate(
      id, 
      updateData, 
      { 
        new: true, // Return updated document
        runValidators: true // Run schema validators
      }
    );

    if (!action) {
      return res.status(404).json({
        success: false,
        message: 'Action not found'
      });
    }

    res.json({
      success: true,
      message: 'Action updated successfully',
      data: action
    });
  } catch (error) {
    console.error('Error updating action:', error);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validationErrors
      });
    }

    // Handle invalid ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid action ID format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update action',
      error: error.message
    });
  }
};

// Delete action
export const deleteAction = async (req, res) => {
  try {
    const { id } = req.params;
    
    const action = await Action.findByIdAndDelete(id);
    
    if (!action) {
      return res.status(404).json({
        success: false,
        message: 'Action not found'
      });
    }

    res.json({
      success: true,
      message: 'Action deleted successfully',
      data: action
    });
  } catch (error) {
    console.error('Error deleting action:', error);
    
    // Handle invalid ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid action ID format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to delete action',
      error: error.message
    });
  }
};