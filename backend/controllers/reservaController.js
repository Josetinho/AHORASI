// controllers/reservaController.js
const client = require('../config/db');
const { createFletado } = require('../models/fletadoModel');

// === PUSH (Firebase Cloud Messaging) ===
const { sendToUser } = require('../services/pushService');

// util fecha
const addHours = (d, h) => new Date(d.getTime() + h * 60 * 60 * 1000);
const format = (date) => {
  const pad = (n) => n.toString().padStart(2, '0');
  const d = new Date(date);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Autocancela reservas vencidas (12h)
async function autoCancelExpired() {
  await client.query(
    `UPDATE reservas
     SET estado = 'cancelada'
     WHERE estado = 'pendiente' AND fecha_evento < NOW()`
  );
}

// Crea una reserva con múltiples ítems
// body: { usuario_id, items:[{traje_id, cantidad}], garantia? }
const crearReserva = async (req, res) => {
  const { usuario_id, items, garantia } = req.body || {};

  if (!usuario_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Datos incompletos' });
  }

  try {
    await client.query('BEGIN');

    // Validar stock (NO descontamos aún)
    for (const it of items) {
      if (!it?.traje_id || !it?.cantidad || it.cantidad <= 0) {
        throw new Error('Ítem inválido');
      }
      const trajeRes = await client.query('SELECT traje_id, nombre, cantidad_disponible FROM trajes WHERE traje_id = $1', [it.traje_id]);
      const traje = trajeRes.rows[0];
      if (!traje) throw new Error('Traje no encontrado');
      if (Number(traje.cantidad_disponible) < Number(it.cantidad)) {
        throw new Error(`Stock insuficiente de "${traje.nombre}" (solicitado: ${it.cantidad}, disponible: ${traje.cantidad_disponible})`);
      }
    }

    // Crear cabecera
    const now = new Date();
    const exp = addHours(now, 12);
    const cab = await client.query(
      `INSERT INTO reservas (usuario_id, garantia, fecha_reserva, fecha_evento, estado)
       VALUES ($1, $2, $3, $4, 'pendiente')
       RETURNING *`,
      [usuario_id, garantia ?? null, now, exp]
    );
    const reserva = cab.rows[0];

    // Crear ítems
    for (const it of items) {
      const trajeRes = await client.query('SELECT precio FROM trajes WHERE traje_id = $1', [it.traje_id]);
      const precio = Number(trajeRes.rows[0]?.precio || 0);
      await client.query(
        `INSERT INTO reserva_items (reserva_id, traje_id, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`,
        [reserva.reserva_id, it.traje_id, it.cantidad, precio]
      );
    }

    await client.query('COMMIT');

    // === PUSH: Reserva creada ===
    // No afecta la transacción si falla el push.
    sendToUser(
      usuario_id,
      { title: 'Reserva registrada', body: `Tu reserva #${reserva.reserva_id} fue creada.` },
      { type: 'reserva_creada', reservaId: String(reserva.reserva_id), url: '/catalogo' }
    ).catch(e => console.warn('push error (crearReserva):', e.message));

    res.status(201).json({
      ...reserva,
      fecha_reserva: format(reserva.fecha_reserva),
      fecha_evento: format(reserva.fecha_evento)
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
};

// Edita la garantía antes de fletar (solo encargado/admin)
const editarReserva = async (req, res) => {
  const reserva_id = req.params.id;
  const { garantia } = req.body || {};

  try {
    await client.query('BEGIN');

    // verificar estado
    const r = await client.query('SELECT estado FROM reservas WHERE reserva_id = $1', [reserva_id]);
    if (r.rows.length === 0) throw new Error('Reserva no encontrada');
    if (r.rows[0].estado !== 'pendiente') throw new Error('Solo se pueden editar reservas pendientes');

    await client.query(
      `UPDATE reservas SET garantia = $1 WHERE reserva_id = $2`,
      [garantia ?? null, reserva_id]
    );

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
};

// Cancela reserva (cliente o encargado)
const cancelarReserva = async (req, res) => {
  const id = req.params.id;
  try {
    const up = await client.query(
      `UPDATE reservas SET estado = 'cancelada'
       WHERE reserva_id = $1 AND estado = 'pendiente'
       RETURNING *`,
      [id]
    );
    if (up.rows.length === 0) {
      return res.status(400).json({ error: 'No se pudo cancelar (no encontrada o no pendiente)' });
    }

    // === PUSH: Reserva cancelada ===
    const reserva = up.rows[0]; // contiene usuario_id
    sendToUser(
      reserva.usuario_id,
      { title: 'Reserva cancelada', body: `Tu reserva #${id} fue cancelada.` },
      { type: 'reserva_cancelada', reservaId: String(id), url: '/catalogo' }
    ).catch(e => console.warn('push error (cancelarReserva):', e.message));

    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Convierte reserva -> fletado (encargado/admin)
const fletarReserva = async (req, res) => {
  const id = req.params.id;

  try {
    await client.query('BEGIN');

    // cabecera
    const cabRes = await client.query(
      `SELECT r.*, u.nombre, u.apellido
       FROM reservas r
       JOIN usuarios u ON u.usuario_id = r.usuario_id
       WHERE r.reserva_id = $1`,
      [id]
    );
    const cab = cabRes.rows[0];
    if (!cab) throw new Error('Reserva no encontrada');
    if (cab.estado !== 'pendiente') throw new Error('Solo se pueden fletar reservas pendientes');

    // autocancel si expiró
    if (new Date(cab.fecha_evento) < new Date()) {
      await client.query(
        `UPDATE reservas SET estado = 'cancelada' WHERE reserva_id = $1`,
        [id]
      );
      await client.query('COMMIT');

      // === PUSH: cancelada por expiración ===
      sendToUser(
        cab.usuario_id,
        { title: 'Reserva cancelada', body: `Tu reserva #${id} expiró y fue cancelada.` },
        { type: 'reserva_cancelada', reservaId: String(id), url: '/catalogo' }
      ).catch(e => console.warn('push error (auto-cancel fletarReserva):', e.message));

      return res.status(400).json({ error: 'La reserva ha expirado y fue cancelada automáticamente' });
    }

    const items = (await client.query(
      `SELECT i.traje_id, i.cantidad
       FROM reserva_items i
       WHERE i.reserva_id = $1`,
      [id]
    )).rows;

    // Validación de stock FINAL (por si cambió desde que reservó)
    for (const it of items) {
      const tRes = await client.query('SELECT nombre, cantidad_disponible FROM trajes WHERE traje_id = $1', [it.traje_id]);
      const t = tRes.rows[0];
      if (!t) throw new Error('Traje no encontrado');
      if (Number(t.cantidad_disponible) < Number(it.cantidad)) {
        throw new Error(`Stock insuficiente de "${t.nombre}" para fletar (solicitado: ${it.cantidad}, disponible: ${t.cantidad_disponible})`);
      }
    }

    // Crear fletado (usa el model de fletados con ítems)
    const fletado = await createFletado({
      usuario_id: cab.usuario_id,
      garantia: cab.garantia ?? null,
      items: items.map(i => ({ traje_id: i.traje_id, cantidad: i.cantidad }))
    });

    // Marcar reserva como fletada
    await client.query(
      `UPDATE reservas SET estado = 'fletada' WHERE reserva_id = $1`,
      [id]
    );

    await client.query('COMMIT');

    // === PUSH: Reserva fletada ===
    sendToUser(
      cab.usuario_id,
      { title: 'Reserva fletada', body: `Tu reserva #${id} pasó a estado FLETADO.` },
      { type: 'reserva_fletada', reservaId: String(id), url: '/catalogo' }
    ).catch(e => console.warn('push error (fletarReserva):', e.message));

    res.json({ success: true, fletado_id: fletado.fletado_id });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
};

// Listar reservas del cliente autenticado
const listarMisReservas = async (req, res) => {
  await autoCancelExpired();
  const userId = req.user?.usuario_id;
  try {
    const rs = await client.query(
      `SELECT r.*, (u.nombre || ' ' || u.apellido) AS cliente
       FROM reservas r
       JOIN usuarios u ON u.usuario_id = r.usuario_id
       WHERE r.usuario_id = $1
       ORDER BY r.fecha_reserva DESC`,
      [userId]
    );

    const data = [];
    for (const r of rs.rows) {
      const its = (await client.query(
        `SELECT i.*, t.nombre, t.talla, t.color
         FROM reserva_items i
         JOIN trajes t ON t.traje_id = i.traje_id
         WHERE i.reserva_id = $1`,
        [r.reserva_id]
      )).rows;

      data.push({
        ...r,
        fecha_reserva: format(r.fecha_reserva),
        fecha_evento: format(r.fecha_evento),
        items: its
      });
    }
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Listar todas las reservas (encargado/admin) con filtros
const listarTodasReservas = async (req, res) => {
  await autoCancelExpired();
  const { estado, fecha } = req.query || {};
  const params = [];
  let idx = 1;
  let q = `
    SELECT r.*, u.usuario_id, u.nombre, u.apellido, u.ci, u.telefono
    FROM reservas r
    JOIN usuarios u ON u.usuario_id = r.usuario_id
    WHERE 1=1
  `;
  if (estado) {
    q += ` AND r.estado = $${idx++}`;
    params.push(estado);
  }
  if (fecha) {
    q += ` AND DATE(r.fecha_reserva) = $${idx++}`;
    params.push(fecha);
  }
  q += ' ORDER BY r.fecha_reserva DESC';

  try {
    const rs = await client.query(q, params);
    const data = [];
    for (const r of rs.rows) {
      const its = (await client.query(
        `SELECT i.*, t.nombre, t.talla, t.color
         FROM reserva_items i
         JOIN trajes t ON t.traje_id = i.traje_id
         WHERE i.reserva_id = $1`,
        [r.reserva_id]
      )).rows;

      data.push({
        ...r,
        cliente: `${r.nombre} ${r.apellido}`,
        cliente_detalle: {
          usuario_id: r.usuario_id,
          nombre: r.nombre,
          apellido: r.apellido,
          ci: r.ci,
          telefono: r.telefono
        },
        fecha_reserva: format(r.fecha_reserva),
        fecha_evento: format(r.fecha_evento),
        items: its
      });
    }
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Detalle de una reserva
const detalleReserva = async (req, res) => {
  await autoCancelExpired();
  const id = req.params.id;

  try {
    const cab = await client.query(
      `SELECT r.*, u.usuario_id, u.nombre, u.apellido, u.ci, u.telefono
       FROM reservas r
       JOIN usuarios u ON u.usuario_id = r.usuario_id
       WHERE r.reserva_id = $1`,
      [id]
    );
    if (cab.rows.length === 0) return res.status(404).json({ error: 'Reserva no encontrada' });

    const r = cab.rows[0];
    const its = (await client.query(
      `SELECT i.*, t.nombre, t.talla, t.color
       FROM reserva_items i
       JOIN trajes t ON t.traje_id = i.traje_id
       WHERE i.reserva_id = $1`,
      [id]
    )).rows;

    res.json({
      reserva_id: r.reserva_id,
      garantia: r.garantia ?? null,
      estado: r.estado,
      fecha_reserva: format(r.fecha_reserva),
      fecha_evento: format(r.fecha_evento),
      cliente: `${r.nombre} ${r.apellido}`,
      cliente_detalle: {
        usuario_id: r.usuario_id,
        nombre: r.nombre,
        apellido: r.apellido,
        ci: r.ci,
        telefono: r.telefono
      },
      items: its.map(it => ({
        traje_id: it.traje_id,
        nombre: it.nombre,
        talla: it.talla,
        color: it.color,
        cantidad: it.cantidad,
        precio_unitario: it.precio_unitario
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  crearReserva,
  editarReserva,
  cancelarReserva,
  fletarReserva,
  listarMisReservas,
  listarTodasReservas,
  detalleReserva
};
