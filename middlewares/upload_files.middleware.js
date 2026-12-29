import multer from 'multer';
import fs from 'fs';
import path from 'path';

const isWorkers = globalThis.navigator?.userAgent === 'Cloudflare-Workers';
const uploadDir = path.join(process.cwd(), 'uploads', 'files');
if (!isWorkers) fs.mkdirSync(uploadDir, { recursive: true });

const allowedExtensions = /\.(jpeg|jpg|png|gif|webp|pdf|doc|docx|xls|xlsx|csv|txt|zip)$/i;
const allowedMimeTypes = /^(image\/(jpeg|jpg|png|gif|webp)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document|vnd\.ms-excel|vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet|zip|csv)|text\/plain)$/i;

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, uploadDir),
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const safeBase = path.basename(file.originalname, path.extname(file.originalname)).replace(/[^a-zA-Z0-9_-]/g, '_');
    callback(null, `${safeBase}-${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
  }
});

const fileFilter = (req, file, callback) => {
  const extension = path.extname(file.originalname).toLowerCase();
  if (allowedExtensions.test(extension) || allowedMimeTypes.test(file.mimetype)) {
    return callback(null, true);
  }
  return callback(new Error('Only document, spreadsheet, image, text, and zip files are allowed!'));
};

const uploadFiles = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 }
});

export default uploadFiles;
