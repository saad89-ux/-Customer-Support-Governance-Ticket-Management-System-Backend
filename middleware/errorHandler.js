const errorHandler = (err, req, res, next) => {
  console.error("Error Stack:", err.stack);

  // Multer errors
  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ 
        message: "File too large. Maximum size is 10MB" 
      });
    }
    if (err.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({ 
        message: "Too many files. Maximum is 5 files" 
      });
    }
    return res.status(400).json({ 
      message: "File upload error: " + err.message 
    });
  }

  // Mongoose validation errors
  if (err.name === "ValidationError") {
    const errors = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({ 
      message: "Validation error",
      errors 
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return res.status(400).json({ 
      message: `${field} already exists` 
    });
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    return res.status(401).json({ 
      message: "Invalid token" 
    });
  }

  if (err.name === "TokenExpiredError") {
    return res.status(401).json({ 
      message: "Token expired" 
    });
  }

  // Default error
  res.status(err.statusCode || 500).json({
    message: err.message || "Internal server error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack })
  });
};

export default errorHandler;
