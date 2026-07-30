const fs = require('fs');
const path = require('path');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

const upload = async (files) => {
  if (!files || files.length === 0) {
    throw ApiError.badRequest('No files uploaded');
  }

  return files.map((file) => ({
    filename: file.filename,
    originalName: file.originalname,
    url: `/uploads/products/${file.filename}`,
    size: file.size,
  }));
};

const deleteImage = async (filename) => {
  const filepath = path.resolve(__dirname, '../../', env.uploadDir, filename);

  try {
    await fs.promises.unlink(filepath);
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw ApiError.notFound('File not found');
    }
    throw err;
  }
};

module.exports = { upload, deleteImage };
