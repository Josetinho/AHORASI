// routes/reporteRoutes.js
const express = require("express");
const router = express.Router();
const { getReporteFletados, getRankingTrajes, getReporteIngresos } = require("../controllers/reporteController");

// ✓ NUEVO
router.get("/fletados", getReporteFletados);

// ya existentes/mejorados
router.get("/ranking-trajes", getRankingTrajes);
router.get("/ingresos", getReporteIngresos);

module.exports = router;
