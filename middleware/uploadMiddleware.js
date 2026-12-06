const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const uploadsDir = path.resolve(process.cwd(), 'uploads');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, uniqueName);
  },
});

const uploadImage = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.mimetype.startsWith('image/') || allowed.includes(ext)) {
      return cb(null, true);
    }
    return cb(new Error('Only image files are allowed'));
  },
});

const uploadVoice = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.m4a', '.aac', '.mp3', '.wav', '.ogg', '.webm', '.mp4'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.mimetype.startsWith('audio/') || allowed.includes(ext)) {
      return cb(null, true);
    }
    return cb(new Error('Only audio files are allowed'));
  },
});

module.exports = { uploadImage, uploadVoice };
