const multer = require('multer');
const path = require('path');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

// Kept in memory: image.service shrinks it and stores it in MongoDB.
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) {
    cb(null, true);
  } else {
    cb(ApiError.badRequest('Only jpg, jpeg, png, webp files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.maxFileSize },
});

module.exports = upload;
