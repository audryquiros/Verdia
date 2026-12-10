'use strict';

/**
 * Pobla catalogo_tarjetas con los diseños visuales genéricos de Verdia.
 *
 * Importante:
 * - catalogo_tarjetas representa DISEÑOS, no productos bancarios reales.
 * - La marca (VISA, Mastercard, AMEX, etc.) pertenece a tarjetas.marca.
 * - El saldo usado/disponible no se almacena aquí; se calcula con movimientos.
 */

const designs = [
  { codigo: 'verdia-forest', nombre: 'Verde Bosque', categoria: 'Naturales', imagen_url: '/card-designs/verdia-forest.svg' },
  { codigo: 'verdia-jade', nombre: 'Jade Natural', categoria: 'Naturales', imagen_url: '/card-designs/verdia-jade.svg' },
  { codigo: 'verdia-mint', nombre: 'Menta Suave', categoria: 'Naturales', imagen_url: '/card-designs/verdia-mint.svg' },
  { codigo: 'verdia-ocean', nombre: 'Océano', categoria: 'Naturales', imagen_url: '/card-designs/verdia-ocean.svg' },
  { codigo: 'verdia-violet', nombre: 'Violeta Verdia', categoria: 'Coloridos', imagen_url: '/card-designs/verdia-violet.svg' },
  { codigo: 'verdia-sunset', nombre: 'Atardecer', categoria: 'Coloridos', imagen_url: '/card-designs/verdia-sunset.svg' },
  { codigo: 'verdia-rose', nombre: 'Rosa Mineral', categoria: 'Coloridos', imagen_url: '/card-designs/verdia-rose.svg' },
  { codigo: 'verdia-citrus', nombre: 'Cítrico', categoria: 'Coloridos', imagen_url: '/card-designs/verdia-citrus.svg' },
  { codigo: 'verdia-midnight', nombre: 'Medianoche', categoria: 'Elegantes', imagen_url: '/card-designs/verdia-midnight.svg' },
  { codigo: 'verdia-plum', nombre: 'Ciruela', categoria: 'Elegantes', imagen_url: '/card-designs/verdia-plum.svg' },
  { codigo: 'verdia-graphite', nombre: 'Grafito', categoria: 'Minimalistas', imagen_url: '/card-designs/verdia-graphite.svg' },
  { codigo: 'verdia-sand', nombre: 'Arena', categoria: 'Minimalistas', imagen_url: '/card-designs/verdia-sand.svg' },
];

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('catalogo_tarjetas');

    // Esta migración puede ejecutarse sobre cualquiera de las variantes del
    // catálogo creadas por las migraciones anteriores.
    if (!table.categoria) {
      await queryInterface.addColumn('catalogo_tarjetas', 'categoria', {
        type: Sequelize.STRING(40),
        allowNull: false,
        defaultValue: 'Naturales',
        after: 'nombre',
      });
    }

    const now = new Date();

    for (const design of designs) {
      const [rows] = await queryInterface.sequelize.query(
        'SELECT id FROM catalogo_tarjetas WHERE codigo = ? LIMIT 1',
        { replacements: [design.codigo] },
      );

      const values = {
        codigo: design.codigo,
        nombre: design.nombre,
        categoria: design.categoria,
        imagen_url: design.imagen_url,
        activa: true,
        updated_at: now,
      };

      // Las columnas banco/marca/tipo/moneda pueden existir porque forman
      // parte del esquema anterior. Las mantenemos compatibles, pero ya no
      // representan la marca real de la tarjeta del usuario.
      if (table.banco) values.banco = 'Genérica';
      if (table.marca) values.marca = 'GENERICA';
      if (table.tipo) values.tipo = 'CREDITO';
      if (table.moneda) values.moneda = 'CRC';

      if (rows.length) {
        await queryInterface.sequelize.query(
          `UPDATE catalogo_tarjetas
           SET ${Object.keys(values).map((key) => `${key} = ?`).join(', ')}
           WHERE codigo = ?`,
          {
            replacements: [...Object.values(values), design.codigo],
          },
        );
      } else {
        await queryInterface.bulkInsert('catalogo_tarjetas', [
          {
            ...values,
            created_at: now,
          },
        ]);
      }
    }

    // Los registros antiguos del catálogo dejan de estar disponibles para
    // nuevas tarjetas. No se eliminan para no romper referencias existentes.
    const placeholders = designs.map(() => '?').join(', ');
    await queryInterface.sequelize.query(
      `UPDATE catalogo_tarjetas
       SET activa = ?
       WHERE codigo NOT IN (${placeholders})`,
      { replacements: [false, ...designs.map((design) => design.codigo)] },
    );
  },

  async down(queryInterface) {
    const codes = designs.map((design) => design.codigo);
    const placeholders = codes.map(() => '?').join(', ');

    await queryInterface.sequelize.query(
      `DELETE FROM catalogo_tarjetas WHERE codigo IN (${placeholders})`,
      { replacements: codes },
    );
  },
};
