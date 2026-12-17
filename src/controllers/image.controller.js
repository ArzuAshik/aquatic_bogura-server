import imageService from '../services/image.service.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiResponse from '../utils/ApiResponse.js';

const upload = asyncHandler(async (req, res) => {
  const images = await imageService.upload(req.files);
  ApiResponse.created(res, images, `${images.length} image(s) uploaded`);
});

export { upload };
export default { upload };
