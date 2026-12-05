async function getWorkspace(userId, db, transaction) {
  let workspace = await db.EspacioFinanciero.findOne({
    where: { usuario_id: userId, activo: true },
    order: [['id', 'ASC']],
    transaction,
  });

  if (!workspace) {
    workspace = await db.EspacioFinanciero.create({
      usuario_id: userId,
      nombre: 'Mis finanzas',
      tipo: 'PERSONAL',
      moneda_principal: 'CRC',
      saldo_inicial: 0,
      activo: true,
    }, { transaction });
  }

  return workspace;
}

export async function getFinanceState(req, res, next) {
  try {
    const db = req.app.locals.db;
    const workspace = await getWorkspace(req.auth.user.id, db);
    const snapshot = await db.EstadoFinanciero.findOne({ where: { espacio_financiero_id: workspace.id } });
    return res.json({ data: snapshot?.datos ?? null });
  } catch (error) {
    return next(error);
  }
}

export async function saveFinanceState(req, res, next) {
  try {
    const data = req.body?.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return res.status(400).json({ message: 'El estado financiero debe ser un objeto.' });
    }

    const db = req.app.locals.db;
    const result = await db.sequelize.transaction(async (transaction) => {
      const workspace = await getWorkspace(req.auth.user.id, db, transaction);
      const [snapshot] = await db.EstadoFinanciero.findOrCreate({
        where: { espacio_financiero_id: workspace.id },
        defaults: { espacio_financiero_id: workspace.id, datos: data },
        transaction,
      });

      if (!snapshot.isNewRecord) {
        await snapshot.update({ datos: data }, { transaction });
      }
      return snapshot;
    });

    return res.json({ saved: true, updatedAt: result.updated_at });
  } catch (error) {
    return next(error);
  }
}
