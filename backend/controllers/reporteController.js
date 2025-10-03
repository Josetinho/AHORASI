// controllers/reporteController.js
const { reporteFletados, rankingTrajes, reporteIngresos } = require("../models/reporteModel");

const getReporteFletados = async (req, res) => {
  try {
    const { desde, hasta, estado, usuario_id, traje_id, con_multa } = req.query; // <-- NUEVO con_multa
    const data = await reporteFletados({ desde, hasta, estado, usuario_id, traje_id, con_multa });
    res.json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "No se pudo obtener el reporte de fletados" });
  }
};

const getRankingTrajes = async (req, res) => {
  try {
    const { desde, hasta, limit } = req.query;
    const data = await rankingTrajes({ desde, hasta, limit });
    res.json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "No se pudo obtener el ranking" });
  }
};

const getReporteIngresos = async (req, res) => {
  try {
    const { desde, hasta, estado, usuario_id, group_by } = req.query;
    const data = await reporteIngresos({ desde, hasta, estado, usuario_id, group_by });
    res.json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "No se pudo obtener el reporte de ingresos" });
  }
};

module.exports = { getReporteFletados, getRankingTrajes, getReporteIngresos };
