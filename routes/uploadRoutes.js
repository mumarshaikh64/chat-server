const express = require('express');
const uploadController = require('../controllers/uploadController');
const authMiddleware = require('../middleware/authMiddleware');
const { uploadImage, uploadVoice } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.post('/image', authMiddleware, uploadImage.single('file'), uploadController.handleUpload);
router.post('/voice', authMiddleware, uploadVoice.single('file'), uploadController.handleUpload);

module.exports = router;
