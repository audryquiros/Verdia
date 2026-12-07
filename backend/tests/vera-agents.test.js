import assert from 'node:assert/strict';
import test from 'node:test';
import { agentRegistry, selectAgent } from '../src/services/agents/registry.js';

test('Vera has nine distinct specialists and routes core finance and account intents', () => {
  assert.equal(agentRegistry.length, 9);
  const routed = [
    ['factura adjunta', 'document_finance_ingestor'],
    ['registrar compra de 2500', 'transaction_classifier'],
    ['analiza mis gastos', 'spending_report_analyst'],
    ['revisa mi presupuesto', 'budget_assistant'],
    ['cómo va mi meta de ahorro', 'savings_planner'],
    ['cuándo vence mi servicio', 'commitments_guide'],
    ['cómo funciona la privacidad de Verdia', 'knowledge_guide'],
    ['quiero contactar soporte', 'support_coordinator'],
    ['cómo cambio el modo oscuro', 'account_settings_guide'],
    ['quiero restaurar mi cuenta', 'account_settings_guide'],
  ];
  for (const [query, expected] of routed) assert.equal(selectAgent(query).id, expected, query);
});
