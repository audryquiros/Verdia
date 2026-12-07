'use strict';

async function addColumn(queryInterface, table, name, definition) {
  const columns = await queryInterface.describeTable(table);
  if (!columns[name]) await queryInterface.addColumn(table, name, definition);
}

module.exports = {
  async up(queryInterface, Sequelize) {
    // The current SQL schema uses signed BIGINT identifiers.
    const roleColumns = await queryInterface.describeTable('usuarios');
    if (!roleColumns.rol_id) {
      await queryInterface.addColumn('usuarios', 'rol_id', { type: Sequelize.BIGINT, allowNull: true });
    }

    await queryInterface.sequelize.query("INSERT INTO roles (organizacion_id, nombre, descripcion) SELECT NULL, 'USUARIO', 'Rol base de usuario' WHERE NOT EXISTS (SELECT 1 FROM roles WHERE organizacion_id IS NULL AND nombre = 'USUARIO')");
    await queryInterface.sequelize.query("INSERT INTO roles (organizacion_id, nombre, descripcion) SELECT NULL, 'ADMIN', 'Rol base de administración' WHERE NOT EXISTS (SELECT 1 FROM roles WHERE organizacion_id IS NULL AND nombre = 'ADMIN')");

    const hasLegacyRole = Boolean(roleColumns.rol);
    if (hasLegacyRole) {
      await queryInterface.sequelize.query("UPDATE usuarios u SET rol_id = (SELECT r.id FROM roles r WHERE r.organizacion_id IS NULL AND r.nombre = CASE WHEN u.rol = 'ADMIN' THEN 'ADMIN' ELSE 'USUARIO' END LIMIT 1) WHERE u.rol_id IS NULL");
    } else {
      await queryInterface.sequelize.query("UPDATE usuarios u SET rol_id = (SELECT r.id FROM roles r WHERE r.organizacion_id IS NULL AND r.nombre = 'USUARIO' LIMIT 1) WHERE u.rol_id IS NULL");
    }

    await queryInterface.changeColumn('usuarios', 'rol_id', { type: Sequelize.BIGINT, allowNull: false });
    const userConstraints = await queryInterface.showConstraint('usuarios');
    if (!userConstraints.some((item) => item.constraintName === 'fk_usuarios_rol')) {
      await queryInterface.addConstraint('usuarios', { fields: ['rol_id'], type: 'foreign key', name: 'fk_usuarios_rol', references: { table: 'roles', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' });
    }
    if (hasLegacyRole) await queryInterface.removeColumn('usuarios', 'rol');

    await addColumn(queryInterface, 'cuentas', 'clave_local', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'cuentas', 'fecha_apertura', { type: Sequelize.DATEONLY, allowNull: true });

    await addColumn(queryInterface, 'tarjetas', 'clave_local', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'tarjetas', 'marca', { type: Sequelize.STRING(30), allowNull: true });
    await addColumn(queryInterface, 'tarjetas', 'moneda', { type: Sequelize.CHAR(3), allowNull: false, defaultValue: 'CRC' });
    await addColumn(queryInterface, 'tarjetas', 'pago_minimo', { type: Sequelize.DECIMAL(19, 4), allowNull: false, defaultValue: 0 });
    await addColumn(queryInterface, 'tarjetas', 'saldo_inicial', { type: Sequelize.DECIMAL(19, 4), allowNull: false, defaultValue: 0 });
    await addColumn(queryInterface, 'tarjetas', 'vencimiento_mes', { type: Sequelize.TINYINT.UNSIGNED, allowNull: true });
    await addColumn(queryInterface, 'tarjetas', 'vencimiento_anio', { type: Sequelize.SMALLINT.UNSIGNED, allowNull: true });
    await addColumn(queryInterface, 'tarjetas', 'catalogo_codigo', { type: Sequelize.STRING(120), allowNull: true });
    await addColumn(queryInterface, 'tarjetas', 'datos_adicionales', { type: Sequelize.JSON, allowNull: true });

    await addColumn(queryInterface, 'deudas', 'clave_local', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'deudas', 'categoria_nombre', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'deudas', 'detalle', { type: Sequelize.TEXT, allowNull: true });
    await addColumn(queryInterface, 'deudas', 'saldo_inicial', { type: Sequelize.DECIMAL(19, 4), allowNull: true });
    await addColumn(queryInterface, 'deudas', 'cuenta_id', { type: Sequelize.BIGINT, allowNull: true });

    await addColumn(queryInterface, 'metas', 'clave_local', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'metas', 'categoria_nombre', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'metas', 'cuenta_id', { type: Sequelize.BIGINT, allowNull: true });
    await addColumn(queryInterface, 'metas', 'monto_inicial', { type: Sequelize.DECIMAL(19, 4), allowNull: false, defaultValue: 0 });
    await addColumn(queryInterface, 'metas', 'datos_adicionales', { type: Sequelize.JSON, allowNull: true });

    await addColumn(queryInterface, 'presupuestos', 'clave_local', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'presupuestos', 'categoria_nombre', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'presupuestos', 'periodo_clave', { type: Sequelize.STRING(7), allowNull: true });
    await addColumn(queryInterface, 'presupuestos', 'tipo_presupuesto', { type: Sequelize.ENUM('FIJO','TEMPORAL'), allowNull: false, defaultValue: 'FIJO' });
    await addColumn(queryInterface, 'presupuestos', 'ajustes', { type: Sequelize.JSON, allowNull: true });
    await addColumn(queryInterface, 'presupuestos', 'datos_adicionales', { type: Sequelize.JSON, allowNull: true });

    await queryInterface.createTable('servicios', {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true, allowNull: false },
      espacio_financiero_id: { type: Sequelize.BIGINT, allowNull: false, references: { model: 'espacios_financieros', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      clave_local: { type: Sequelize.STRING(100), allowNull: false },
      nombre: { type: Sequelize.STRING(255), allowNull: false },
      proveedor: { type: Sequelize.STRING(255), allowNull: true },
      categoria: { type: Sequelize.STRING(40), allowNull: false },
      referencia: { type: Sequelize.STRING(255), allowNull: true },
      monto_estimado: { type: Sequelize.DECIMAL(19, 4), allowNull: false, defaultValue: 0 },
      moneda: { type: Sequelize.CHAR(3), allowNull: false, defaultValue: 'CRC' },
      frecuencia: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'monthly' },
      fecha_vencimiento: { type: Sequelize.DATEONLY, allowNull: true },
      dias_recordatorio: { type: Sequelize.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 3 },
      url_pago: { type: Sequelize.STRING(1000), allowNull: true },
      activa: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      datos_adicionales: { type: Sequelize.JSON, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await addColumn(queryInterface, 'movimientos', 'clave_local', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'movimientos', 'tipo_aplicacion', { type: Sequelize.STRING(40), allowNull: true });
    await addColumn(queryInterface, 'movimientos', 'estado_aplicacion', { type: Sequelize.STRING(40), allowNull: true });
    await addColumn(queryInterface, 'movimientos', 'meta_id', { type: Sequelize.BIGINT, allowNull: true });
    await addColumn(queryInterface, 'movimientos', 'servicio_id', { type: Sequelize.BIGINT, allowNull: true });
    await addColumn(queryInterface, 'movimientos', 'pago_servicio_clave', { type: Sequelize.STRING(100), allowNull: true });
    await addColumn(queryInterface, 'movimientos', 'historial', { type: Sequelize.JSON, allowNull: true });
    await addColumn(queryInterface, 'movimientos', 'datos_adicionales', { type: Sequelize.JSON, allowNull: true });

    await queryInterface.createTable('pagos_servicio', {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true, allowNull: false },
      espacio_financiero_id: { type: Sequelize.BIGINT, allowNull: false, references: { model: 'espacios_financieros', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      servicio_id: { type: Sequelize.BIGINT, allowNull: false, references: { model: 'servicios', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      movimiento_id: { type: Sequelize.BIGINT, allowNull: true, references: { model: 'movimientos', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' },
      clave_local: { type: Sequelize.STRING(100), allowNull: false },
      monto: { type: Sequelize.DECIMAL(19, 4), allowNull: false },
      fecha: { type: Sequelize.DATEONLY, allowNull: false },
      moneda: { type: Sequelize.CHAR(3), allowNull: false, defaultValue: 'CRC' },
      periodo_clave: { type: Sequelize.STRING(7), allowNull: false },
      nombre_comprobante: { type: Sequelize.STRING(255), allowNull: true },
      estado: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'pending_confirmation' },
      enviado_at: { type: Sequelize.DATE, allowNull: true },
      confirmado_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    const constraints = await queryInterface.showConstraint('deudas');
    if (!constraints.some((item) => item.constraintName === 'fk_deudas_cuenta')) {
      await queryInterface.addConstraint('deudas', { fields: ['cuenta_id'], type: 'foreign key', name: 'fk_deudas_cuenta', references: { table: 'cuentas', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' });
    }
    const goalConstraints = await queryInterface.showConstraint('metas');
    if (!goalConstraints.some((item) => item.constraintName === 'fk_metas_cuenta')) {
      await queryInterface.addConstraint('metas', { fields: ['cuenta_id'], type: 'foreign key', name: 'fk_metas_cuenta', references: { table: 'cuentas', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' });
    }
    const movementConstraints = await queryInterface.showConstraint('movimientos');
    if (!movementConstraints.some((item) => item.constraintName === 'fk_mov_meta')) {
      await queryInterface.addConstraint('movimientos', { fields: ['meta_id'], type: 'foreign key', name: 'fk_mov_meta', references: { table: 'metas', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' });
    }
    if (!movementConstraints.some((item) => item.constraintName === 'fk_mov_servicio')) {
      await queryInterface.addConstraint('movimientos', { fields: ['servicio_id'], type: 'foreign key', name: 'fk_mov_servicio', references: { table: 'servicios', field: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' });
    }

    for (const [table, name] of [
      ['cuentas', 'uq_cuentas_local'], ['tarjetas', 'uq_tarjetas_local'], ['deudas', 'uq_deudas_local'],
      ['metas', 'uq_metas_local'], ['presupuestos', 'uq_presupuestos_local'], ['movimientos', 'uq_movimientos_local'],
    ]) {
      await queryInterface.addIndex(table, ['espacio_financiero_id', 'clave_local'], { unique: true, name });
    }
    await queryInterface.addIndex('servicios', ['espacio_financiero_id', 'clave_local'], { unique: true, name: 'uq_servicios_local' });
    await queryInterface.addIndex('pagos_servicio', ['espacio_financiero_id', 'servicio_id', 'clave_local'], { unique: true, name: 'uq_pagos_servicio_local' });
  },

  async down() {
    throw new Error('Rollback manual requerido: esta migración transforma rol de usuario y añade relaciones financieras.');
  },
};
