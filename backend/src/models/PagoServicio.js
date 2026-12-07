import { defineModel, DataTypes } from './_factory.js';

export function initPagoServicio(sequelize) {
  return defineModel(sequelize, 'PagoServicio', 'pagos_servicio', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    espacio_financiero_id: { type: DataTypes.BIGINT, allowNull: false },
    servicio_id: { type: DataTypes.BIGINT, allowNull: false },
    movimiento_id: { type: DataTypes.BIGINT, allowNull: true },
    clave_local: { type: DataTypes.STRING(100), allowNull: false },
    monto: { type: DataTypes.DECIMAL(19, 4), allowNull: false },
    fecha: { type: DataTypes.DATEONLY, allowNull: false },
    moneda: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'CRC' },
    periodo_clave: { type: DataTypes.STRING(7), allowNull: false },
    nombre_comprobante: { type: DataTypes.STRING(255), allowNull: true },
    estado: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'pending_confirmation' },
    enviado_at: { type: DataTypes.DATE, allowNull: true },
    confirmado_at: { type: DataTypes.DATE, allowNull: true },
  });
}
