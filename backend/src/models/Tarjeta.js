import { defineModel, DataTypes } from './_factory.js';

export function initTarjeta(sequelize) {
  return defineModel(sequelize, 'Tarjeta', 'tarjetas', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    espacio_financiero_id: { type: DataTypes.BIGINT, allowNull: false },
    cuenta_id: { type: DataTypes.BIGINT, allowNull: true },
    clave_local: { type: DataTypes.STRING(100), allowNull: true },
    banco: { type: DataTypes.STRING(120), allowNull: false },
    catalogo_tarjeta_id: { type: DataTypes.BIGINT, allowNull: true },
    catalogo_codigo: { type: DataTypes.STRING(120), allowNull: true },
    marca: { type: DataTypes.STRING(30), allowNull: true },
    moneda: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'CRC' },
    pago_minimo: { type: DataTypes.DECIMAL(19, 4), allowNull: false, defaultValue: 0 },
    saldo_inicial: { type: DataTypes.DECIMAL(19, 4), allowNull: false, defaultValue: 0 },
    vencimiento_mes: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
    vencimiento_anio: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
    datos_adicionales: { type: DataTypes.JSON, allowNull: true },
    alias: { type: DataTypes.STRING(80), allowNull: false },
    tipo: { type: DataTypes.ENUM('CREDITO'), allowNull: false },
    ultimos_4: { type: DataTypes.CHAR(4), allowNull: true },
    fecha_corte: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
    fecha_vencimiento_pago: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
    fecha_vencimiento_minimo: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
    tasa_interes_actual: { type: DataTypes.DECIMAL(19, 4), allowNull: true },
    tasa_penalizacion: { type: DataTypes.DECIMAL(19, 4), allowNull: true },
    limite_credito: { type: DataTypes.DECIMAL(19, 4), allowNull: true },
    activa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  });
}
