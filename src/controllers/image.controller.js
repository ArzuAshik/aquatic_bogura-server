const imageService = require('../services/image.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

const upload = asyncHandler(async (req, res) => {
  const images = await imageService.upload(req.files);
  ApiResponse.created(res, images, `${images.length} image(s) uploaded`);
});

module.exports = { upload };
