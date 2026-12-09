import { defineModel, DataTypes } from './_factory.js';

export function initUsuario(sequelize) {
  return defineModel(sequelize, 'Usuario', 'usuarios', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    rol_id: { type: DataTypes.BIGINT, allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false },
    password_hash: { type: DataTypes.STRING(255), allowNull: true },
    nombre: { type: DataTypes.STRING(120), allowNull: true },
    apellido: { type: DataTypes.STRING(120), allowNull: true },
    foto_url: { type: DataTypes.STRING(500), allowNull: true },
    preferencias: { type: DataTypes.JSON, allowNull: true },
    reporte_mensual_ultimo_periodo: { type: DataTypes.STRING(7), allowNull: true },
    estado: { type: DataTypes.ENUM('ACTIVO','BLOQUEADO','ELIMINADO','CIERRE_PENDIENTE'), allowNull: false },
    email_verificado_at: { type: DataTypes.DATE, allowNull: true },
    terminos_version: { type: DataTypes.STRING(32), allowNull: true },
    terminos_aceptados_at: { type: DataTypes.DATE, allowNull: true },
    edad_minima_confirmada_at: { type: DataTypes.DATE, allowNull: true },
    aviso_privacidad_version: { type: DataTypes.STRING(32), allowNull: true },
    aviso_privacidad_aceptado_at: { type: DataTypes.DATE, allowNull: true },
    admin_denial_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    admin_denial_window_at: { type: DataTypes.DATE, allowNull: true },
    technical_strikes: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    suspension_until: { type: DataTypes.DATE, allowNull: true },
    pending_security_notice: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    permanent_ban_at: { type: DataTypes.DATE, allowNull: true },
    permanent_ban_delete_at: { type: DataTypes.DATE, allowNull: true },
  });
}
