import { VALIDATION_MESSAGES } from "./constants/index.js";

export const createApiResponse = (
  success,
  message,
  data = null,
  error = null
) => {
  return {
    success,
    message,
    ...(success ? { data } : { error }),
  };
};

export const asyncHandler = (
  fn,
  errorMessage = VALIDATION_MESSAGES.SYSTEM.SERVER_ERROR
) => {
  return async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      const formattedErrors = extractValidationErrors(error);
      return res
        .status(500)
        .json(createApiResponse(false, errorMessage, null, formattedErrors));
    }
  };
};