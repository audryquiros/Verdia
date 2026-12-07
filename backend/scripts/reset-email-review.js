import { Op } from 'sequelize';
import db, { sequelize } from '../src/models/index.js';

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

function metadataOf(value) {
  if (typeof value !== 'string') return value && typeof value === 'object' ? value : {};
  try { return JSON.parse(value); } catch { return {}; }
}

const email = String(argument('--email') || '').trim().toLowerCase();
const apply = process.argv.includes('--apply');

if (!email || !email.includes('@')) {
  console.error('Indica el correo de tu cuenta Verdia con --email.');
  process.exitCode = 1;
} else {
  try {
    await sequelize.authenticate();
    const user = await db.Usuario.findOne({ where: { email }, attributes: ['id'] });
    if (!user) throw new Error('No se encontró una cuenta Verdia con ese correo.');

    const report = await sequelize.transaction(async (transaction) => {
      const integrations = await db.IntegracionCorreo.findAll({
        where: { usuario_id: user.id },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const sources = await db.FuenteMensaje.findAll({
        where: { usuario_id: user.id, tipo: 'EMAIL' },
        attributes: ['id', 'mensaje_id', 'metadatos'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const emailMessageIds = [...new Set(sources.map((source) => String(source.mensaje_id)))];
      const proposals = emailMessageIds.length ? await db.PropuestaVera.findAll({
        where: { mensaje_id: { [Op.in]: emailMessageIds } },
        attributes: ['id', 'mensaje_id', 'estado'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      }) : [];
      const confirmedProposals = proposals.filter((proposal) => proposal.estado === 'CONFIRMADA');
      const activeMovements = confirmedProposals.length ? await db.Movimiento.findAll({
        where: {
          clave_local: { [Op.in]: confirmedProposals.map((proposal) => `vera-proposal-${proposal.id}`) },
          estado: 'CONFIRMADO',
        },
        attributes: ['clave_local'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      }) : [];
      const activeProposalIds = new Set(activeMovements.map((movement) => movement.clave_local.replace('vera-proposal-', '')));
      const protectedMessageIds = new Set(confirmedProposals
        .filter((proposal) => activeProposalIds.has(String(proposal.id)))
        .map((proposal) => String(proposal.mensaje_id)));

      // Conserva también los dos avisos de una transferencia ya confirmada.
      for (const source of sources) {
        const matchedId = metadataOf(source.metadatos).transferSignal?.matchedProposalId;
        if (matchedId && activeProposalIds.has(String(matchedId))) protectedMessageIds.add(String(source.mensaje_id));
      }

      const resetSources = sources.filter((source) => !protectedMessageIds.has(String(source.mensaje_id)));
      const resetMessageIds = [...new Set(resetSources.map((source) => String(source.mensaje_id)))];
      const removedProposals = proposals.filter((proposal) => resetMessageIds.includes(String(proposal.mensaje_id))).length;
      const removedSources = resetSources.length;

      if (apply) {
        if (resetMessageIds.length) {
          await db.PropuestaVera.destroy({
            where: { mensaje_id: { [Op.in]: resetMessageIds } },
            transaction,
          });
        }
        if (resetSources.length) {
          await db.FuenteMensaje.destroy({
            where: { id: { [Op.in]: resetSources.map((source) => source.id) } },
            transaction,
          });
        }
        for (const integration of integrations) {
          await integration.update({ mensajes_procesados: [], ultimo_analisis_at: null }, { transaction });
        }
      }

      return {
        connectedMailboxes: integrations.length,
        resetEmailRecords: removedSources,
        removedProposalsForRetest: removedProposals,
        preservedConfirmedMovements: activeProposalIds.size,
        resetMessageIds: resetMessageIds.length,
      };
    });

    if (!apply) {
      console.log('Vista previa. No se modificó la base de datos.');
      console.log(JSON.stringify(report, null, 2));
      console.log('Si el resultado es correcto, repite el comando agregando --apply.');
    } else {
      console.log('Reinicio completado.');
      console.log(JSON.stringify(report, null, 2));
      console.log('Los movimientos confirmados y sus avisos de origen se conservaron.');
    }
  } catch (error) {
    const message = error.message || error.original?.message || 'No se pudo completar el reinicio de correos.';
    const code = error.original?.code || error.parent?.code || error.code;
    console.error(code ? `${message} (${code})` : message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}
