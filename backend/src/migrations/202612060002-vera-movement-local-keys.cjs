'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE movimientos SET clave_local = CONCAT('vera-', id) WHERE fuente_tipo = 'VERA' AND clave_local IS NULL",
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE movimientos SET clave_local = NULL WHERE fuente_tipo = 'VERA' AND clave_local = CONCAT('vera-', id)",
    );
  },
};
