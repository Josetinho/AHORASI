const express = require('express');
const router = express.Router();
const { getCatalogo } = require('../controllers/catalogoController'); // OK
const { authMiddleware } = require('../middlewares/authMiddleware'); // OK

router.get('/', authMiddleware, getCatalogo);

module.exports = router;
