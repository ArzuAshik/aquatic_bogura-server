import sharp from 'sharp';
import ApiError from '../utils/ApiError.js';

// Images are stored in MongoDB as base64 data URLs, shrunk with sharp
// so each one is ~50-150 KB instead of a multi-MB phone photo.
// ponytail: base64 in product docs, move to object storage (S3/R2) if the catalog grows large
const toDataUrl = async (input, width, quality) => {
  const buf = await sharp(input)
    .rotate() // respect EXIF orientation
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
  return `data:image/webp;base64,${buf.toString('base64')}`;
};

const upload = async (files) => {
  if (!files || files.length === 0) {
    throw ApiError.badRequest('No files uploaded');
  }
  try {
    return await Promise.all(files.map((f) => toDataUrl(f.buffer, 1000, 75)));
  } catch {
    throw ApiError.badRequest('Could not read one of the images');
  }
};

// Small thumbnail from a stored image (data URL); null when there is none.
const thumbnailFrom = async (image) => {
  if (!image?.startsWith('data:image/')) return null;
  const buf = Buffer.from(image.split(',')[1], 'base64');
  return toDataUrl(buf, 300, 70);
};

export { upload, thumbnailFrom };
export default { upload, thumbnailFrom };
