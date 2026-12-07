import { defineModel, DataTypes } from './_factory.js';

export function initServicio(sequelize) {
  return defineModel(sequelize, 'Servicio', 'servicios', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    espacio_financiero_id: { type: DataTypes.BIGINT, allowNull: false },
    clave_local: { type: DataTypes.STRING(100), allowNull: false },
    nombre: { type: DataTypes.STRING(255), allowNull: false },
    proveedor: { type: DataTypes.STRING(255), allowNull: true },
    categoria: { type: DataTypes.STRING(40), allowNull: false },
    referencia: { type: DataTypes.STRING(255), allowNull: true },
    monto_estimado: { type: DataTypes.DECIMAL(19, 4), allowNull: false, defaultValue: 0 },
    moneda: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'CRC' },
    frecuencia: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'monthly' },
    fecha_vencimiento: { type: DataTypes.DATEONLY, allowNull: true },
    dias_recordatorio: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 3 },
    url_pago: { type: DataTypes.STRING(1000), allowNull: true },
    activa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    datos_adicionales: { type: DataTypes.JSON, allowNull: true },
  });
}
