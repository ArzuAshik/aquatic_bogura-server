const imageService = require('../services/image.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const upload = asyncHandler(async (req, res) => {
  const images = await imageService.upload(req.files);
  ApiResponse.created(res, images, `${images.length} image(s) uploaded`);
});

const deleteImage = asyncHandler(async (req, res) => {
  await imageService.deleteImage(req.params.filename);
  ApiResponse.success(res, null, 'Image deleted');
});

module.exports = { upload, deleteImage };
