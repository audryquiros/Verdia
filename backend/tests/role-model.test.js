import assert from 'node:assert/strict';
import test from 'node:test';
import { Sequelize } from 'sequelize';
import { initRol } from '../src/models/Rol.js';

test('roles model matches the table which has no timestamp columns', () => {
  const sequelize = new Sequelize('postgres://user:password@localhost:5432/verdia', { logging: false });
  const Role = initRol(sequelize);

  assert.equal(Role.options.timestamps, false);
  assert.equal(Object.hasOwn(Role.getAttributes(), 'createdAt'), false);
  assert.equal(Object.hasOwn(Role.getAttributes(), 'updatedAt'), false);
  return sequelize.close();
});
