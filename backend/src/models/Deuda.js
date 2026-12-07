import { defineModel, DataTypes } from './_factory.js';

export function initDeuda(sequelize) {
  return defineModel(sequelize, 'Deuda', 'deudas', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    espacio_financiero_id: { type: DataTypes.BIGINT, allowNull: false },
    clave_local: { type: DataTypes.STRING(100), allowNull: true },
    categoria_nombre: { type: DataTypes.STRING(100), allowNull: true },
    detalle: { type: DataTypes.TEXT, allowNull: true },
    saldo_inicial: { type: DataTypes.DECIMAL(19, 4), allowNull: true },
    cuenta_id: { type: DataTypes.BIGINT, allowNull: true },
    tipo: { type: DataTypes.ENUM('POR_PAGAR','POR_COBRAR'), allowNull: false },
    nombre: { type: DataTypes.STRING(160), allowNull: false },
    tercero_alias: { type: DataTypes.STRING(120), allowNull: true },
    monto_original: { type: DataTypes.DECIMAL(19, 4), allowNull: false },
    moneda: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'CRC' },
    saldo_actual: { type: DataTypes.DECIMAL(19, 4), allowNull: false },
    fecha_inicio: { type: DataTypes.DATE, allowNull: true },
    fecha_vencimiento: { type: DataTypes.DATE, allowNull: true },
    tasa_interes: { type: DataTypes.DECIMAL(19, 4), allowNull: true },
    estado: { type: DataTypes.ENUM('ACTIVA','PAGADA','CANCELADA'), allowNull: false },
  });
}
