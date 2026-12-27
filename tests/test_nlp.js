#!/usr/bin/env node
/**
 * Suite de pruebas de regresión clínica/NLP para Auto-Receta SGSS EsSalud (MV3).
 * Ejecuta directamente modules/auto-receta.js sobre el petitorio local real en un entorno DOM/Storage mínimo de Node.
 *
 * Uso:
 *   node tests/test_nlp.js
 *   node tests/test_nlp.js ./modules/auto-receta.js ./data/diccionario_maestro_essalud.json
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

const scriptPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(ROOT, 'modules', 'auto-receta.js');

function resolveDictionaryPath() {
  const candidates = [
    process.argv[3] ? path.resolve(process.argv[3]) : null,
    path.join(ROOT, 'data', 'diccionario_maestro_essalud.json'),
    path.join(__dirname, 'diccionario_maestro_essalud.json'),
    path.join(process.cwd(), 'data', 'diccionario_maestro_essalud.json')
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const dictPath = resolveDictionaryPath();
const dictRawText = dictPath ? fs.readFileSync(dictPath, 'utf8') : null;

function createStorage() {
  const store = new Map();
  return {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(String(k), String(v)); },
    removeItem: k => { store.delete(k); },
    clear: () => { store.clear(); },
    key: i => Array.from(store.keys())[i] ?? null,
    get length() { return store.size; }
  };
}

function loadAutoReceta(filePath, { patientName = 'PACIENTE DEMO UNO', petitorioText = dictRawText } = {}) {
  const code = fs.readFileSync(filePath, 'utf8');
  let exported = null;
  let currentPatient = patientName;

  const sessionStorage = createStorage();
  const localStorage = createStorage();

  const fakeDoc = {
    readyState: 'complete',
    body: {
      textContent: `Apellidos y Nombres : ${currentPatient}\n`,
      appendChild() {}
    },
    head: { appendChild() {} },
    documentElement: { dataset: {} },
    addEventListener() {},
    getElementById(id) {
      if (id === 'MPW0009TXBAPENOM') return { textContent: currentPatient };
      if (id === '_MATCOD') return { tagName: 'INPUT', type: 'text', value: '', disabled: false, offsetParent: {} };
      if (id === '_CANTSOL') return { tagName: 'INPUT', type: 'text', value: '', disabled: false, offsetParent: {} };
      return null;
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({
      style: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      addEventListener() {},
      remove() {}
    })
  };

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Promise,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    __AR_TEST_PETITORIO__: petitorioText || '',
    GM_getResourceText(name) {
      if (name === 'PETITORIO_JSON' && petitorioText) return petitorioText;
      return '';
    },
    window: {
      name: 'test_tab_1',
      isSecureContext: false,
      innerWidth: 1366,
      innerHeight: 768,
      addEventListener() {}
    },
    location: { pathname: '/sgss/servlet/hregrecetaemer' },
    navigator: {},
    document: fakeDoc,
    sessionStorage,
    localStorage,
    __AR_TEST_HOOK__: api => { exported = api; }
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  vm.runInNewContext(code, sandbox, { filename: path.basename(filePath) });
  if (!exported) throw new Error('No se recibió el hook de pruebas (__AR_TEST_HOOK__) desde auto-receta.js.');

  exported.App.Dict.init();
  return {
    ...exported,
    sessionStorage,
    localStorage,
    setPatient(name) {
      currentPatient = name;
      fakeDoc.body.textContent = `Apellidos y Nombres : ${name}\n`;
    }
  };
}

const queue = [];
function test(name, fn) {
  queue.push({ name, fn });
}
function section(title) {
  queue.push({ section: title });
}

const env = loadAutoReceta(scriptPath);
const { App, SPEEDS, RUN_STATE_TTL_MS, resolverCodigoSAP } = env;
const dictSize = dictRawText ? JSON.parse(dictRawText).length : 17;

console.log(`\nEjecutando suite NLP sobre: ${path.basename(scriptPath)}`);
console.log(`Petitorio activo: ${dictPath ? `${path.basename(dictPath)} (${dictSize} ítems)` : `Fallback embebido (${dictSize} ítems)`}\n`);

section('1. Cálculo posológico y fracciones (App.NLP.parsearLineaLibre)');

test('Fracción 1/2 TAB c/8h por 5 días -> 8 tabletas (no 30)', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG 1/2 TAB VO C/8H POR 5 DIAS');
  assert.strictEqual(it.codigo, '010050035');
  assert.strictEqual(it.dias, '5');
  assert.strictEqual(it.cantidad, '8');
});

test('Decimal 0.5 TAB c/12h por 5 días -> 5 tabletas', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG 0.5 TAB C/12H POR 5 DIAS');
  assert.strictEqual(it.cantidad, '5');
});

test('Decimal con coma 1,5 TAB c/8h por 2 días -> 9 tabletas', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG 1,5 TAB C/8H POR 2 DIAS');
  assert.strictEqual(it.cantidad, '9');
});

test('Entero 2 TAB c/8h por 3 días -> 18 tabletas', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG 2 TAB C/8H POR 3 DIAS');
  assert.strictEqual(it.cantidad, '18');
});

test('Frecuencia mayor a 24h: C/48H por 6 días -> 3 unidades', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG 1 TAB C/48H POR 6 DIAS');
  assert.strictEqual(it.dias, '6');
  assert.strictEqual(it.cantidad, '3');
});

test('Dosis única (DU / STAT) -> 1 unidad', () => {
  const [itDu] = App.NLP.parsearLineaLibre('CEFTRIAXONA 1G EV DU');
  const [itStat] = App.NLP.parsearLineaLibre('METAMIZOL 1 AMP IM STAT');
  assert.strictEqual(itDu.codigo, '010250042');
  assert.strictEqual(itDu.cantidad, '1');
  assert.strictEqual(itStat.codigo, '010050023');
  assert.strictEqual(itStat.cantidad, '1');
});

test('Cantidad explícita (#10 / CANT: 12) prevalece sobre frecuencia', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG 1 TAB C/8H POR 5 DIAS #10');
  assert.strictEqual(it.cantidad, '10');
});

test('Mezcla EV (Dextrosa 5% + Hipersodio + Kalium) separa los 3 códigos SAP correctos', () => {
  const items = App.NLP.parsearLineaLibre('DEXTROSA 5% 1L + HIPERSODIO 20% 20ML + KALIUM 20% 10ML EV');
  assert.strictEqual(items.length, 3);
  assert.strictEqual(items[0].codigo, '011050027');
  assert.strictEqual(items[1].codigo, '011050021');
  assert.strictEqual(items[2].codigo, '011050014');
});

test('Mezcla neonatal pegada sin espacios (DEX 8% + NACL20% 1,2CC+ KCL20%) separa los 3 SAP', () => {
  const items = App.NLP.parsearLineaLibre('DEX 8% 98CC + NACL20% 1,2CC+ KCL20%0,8% }11CC C/HORA');
  assert.strictEqual(items.length, 3);
  assert.strictEqual(items[0].codigo, dictSize > 100 ? '011050024' : '011050027');
  assert.strictEqual(items[1].codigo, '011050021');
  assert.strictEqual(items[2].codigo, '011050014');
});

test('Número mixto "1 Y 1/2 TAB" c/24h por 5 días -> 8 tabletas (no 3)', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG: DAR 1 Y 1/2 TAB VO C/24H POR 5 DÍAS (8 AM)');
  assert.strictEqual(it.dias, '5');
  assert.strictEqual(it.cantidad, '8');
});

test('Co-prescripción con "+" no electrolítica divide ambos fármacos', () => {
  const items = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG VO C/8H + METAMIZOL 1 G EV PRN');
  assert.strictEqual(items.length, 2);
  assert.strictEqual(items[0].codigo, '010050035');
  assert.strictEqual(items[1].codigo, '010050023');
});

test('Filtra órdenes de piso reales (NPOX, Fototerapia, Vía salinizada, Movilización)', () => {
  const bloque = [
    'NPOX 2HORAS, PROBAR TOLERANCIA.',
    'FOTOTERAPIA INTENSIVA CONTINUA + PROTECCIÓN OCULAR',
    'VÍA SALINIZADA',
    'MOVILIZACIÓN PRECOZ + MEDIAS ANTIEMBÓLICAS + CABECERA 30°',
    'CEFTRIAXONA 1 G EV C/24H POR 3 DÍAS'
  ].join('\n');
  const res = App.NLP.parsearTextoClinico(bloque);
  assert.strictEqual(res.length, 1);
  assert.strictEqual(res[0].codigo, '010250042');
  assert.strictEqual(res[0].cantidad, '3');
});

section('\n2. Resolución SAP, aislamiento de electrolitos y filtrado de basura');

test('ClNa 0.9% nunca colisiona con Hipersodio 20%', () => {
  assert.strictEqual(resolverCodigoSAP('CLNA 0.9% 1L'), '011050016');
  assert.strictEqual(resolverCodigoSAP('SUERO FISIOLOGICO 1L'), '011050016');
  assert.strictEqual(resolverCodigoSAP('HIPERSODIO 20%'), '011050021');
  assert.strictEqual(resolverCodigoSAP('CLNA 20%'), '011050021');
});

test('Descarta medidas generales, controles y consejería (esBasura)', () => {
  const bloque = [
    '1. Dieta blanda e hidratación oral',
    '2. Control por consulta externa en 7 días',
    '3. Signos de alarma y acudir a emergencia',
    '4. PARACETAMOL 500MG 1 TAB C/8H POR 3 DIAS',
    '5. Orientación y consejería'
  ].join('\n');
  const res = App.NLP.parsearTextoClinico(bloque);
  assert.strictEqual(res.length, 1);
  assert.strictEqual(res[0].codigo, '010050035');
  assert.strictEqual(res[0].cantidad, '9');
});

test('Formato AUTO_SAP:: conserva cantidad, días e indicación exacta', () => {
  const res = App.NLP.parsearTextoClinico('AUTO_SAP::15::5::PARACETAMOL 500 MG TB::1 TAB VO C/8H');
  assert.strictEqual(res.length, 1);
  assert.strictEqual(res[0].codigo, '010050035');
  assert.strictEqual(res[0].cantidad, '15');
  assert.strictEqual(res[0].dias, '5');
  assert.strictEqual(res[0].indicacion, '1 TAB VO C/8H');
});

test('Posología limpia no repite el nombre del fármaco y agrega vía VO cuando corresponde', () => {
  const [it] = App.NLP.parsearLineaLibre('PARACETAMOL 500 MG 1 TAB C/8H POR 3 DIAS');
  assert.ok(!it.indicacion.includes('PARACETAMOL'), `Repitió fármaco: ${it.indicacion}`);
  assert.ok(it.indicacion.includes('VO'), `Faltó vía VO: ${it.indicacion}`);
});

section('\n3. Seguridad de estado, velocidades y protección de paciente');

test('SPEEDS sincronizado con getFieldDelayMs() y getSettleDelayMs()', () => {
  for (const mode of ['turbo', 'std', 'audit']) {
    env.localStorage.setItem('ar_speed_mode_v3', mode);
    assert.strictEqual(App.Engine.getFieldDelayMs(), SPEEDS[mode].fieldMs);
    assert.strictEqual(App.Engine.getSettleDelayMs(), SPEEDS[mode].settleMs);
  }
  assert.strictEqual(typeof App.State.getPauseMs, 'undefined');
});

test('run_state registra updatedAt y patientSig cuando status === RUNNING', () => {
  const rs = App.State.setRunState({
    status: 'RUNNING',
    patientSig: 'PACIENTE DEMO UNO',
    queue: [{ sap: '010050035', cantidad: '1', dias: '1', indicacion: 'RP' }]
  });
  assert.strictEqual(rs.patientSig, 'PACIENTE DEMO UNO');
  assert.ok(rs.updatedAt > 0);
  assert.strictEqual(RUN_STATE_TTL_MS, 180000);
});

test('Fast-Path Boot cancela corrida RUNNING si cambia el paciente', async () => {
  const env2 = loadAutoReceta(scriptPath, { patientName: 'PACIENTE UNO' });
  env2.App.State.setRunState({
    status: 'RUNNING',
    fase: 'CODIGO',
    stepIdx: 0,
    patientSig: 'PACIENTE UNO',
    queue: [{ sap: '010050035', cantidad: '1', dias: '1', indicacion: 'RP' }]
  });
  env2.setPatient('PACIENTE DOS');
  let hydrated = false;
  env2.App.UI.inyectarPanel = () => { hydrated = true; };
  env2.App.UI.notificarEstadoTemporal = () => {};
  await env2.init();
  assert.strictEqual(env2.App.State.getRunState().status, 'IDLE');
  assert.strictEqual(hydrated, true);
});

if (dictSize > 100) {
  section('\n4. Validación con Petitorio Completo (diccionario_maestro_essalud.json)');

  test('Carga completa del catálogo maestro (> 2,500 ítems)', () => {
    assert.ok(dictSize >= 2500, `Se esperaban >= 2500 ítems, cargados: ${dictSize}`);
  });

  test('Amoxicilina 250 mg/5 mL suspensión pediátrica -> 010250012 (1 frasco, 7 días)', () => {
    const [it] = App.NLP.parsearLineaLibre('AMOXICILINA 250 MG/5 ML SUSP: DAR 4.5 CC VO C/8H POR 7 DIAS');
    assert.strictEqual(it.codigo, '010250012');
    assert.strictEqual(it.cantidad, '1');
    assert.strictEqual(it.dias, '7');
  });

  test('Prednisona 20 mg tableta (1 tab c/24h x 5d) -> 010150009 (5 tab, 5 días)', () => {
    const [it] = App.NLP.parsearLineaLibre('PREDNISONA 20 MG 1 TAB VO C/24H POR 5 DIAS');
    assert.strictEqual(it.codigo, '010150009');
    assert.strictEqual(it.cantidad, '5');
    assert.strictEqual(it.dias, '5');
  });

  test('Enoxaparina 40 mg SC c/24h x 3d -> 010700053 (3 jeringas, 3 días)', () => {
    const [it] = App.NLP.parsearLineaLibre('ENOXAPARINA 40 MG SC C/24H POR 3 DIAS');
    assert.strictEqual(it.codigo, '010700053');
    assert.strictEqual(it.cantidad, '3');
    assert.strictEqual(it.dias, '3');
  });

  test('Sulfato de Magnesio 20% EV -> 010850038', () => {
    assert.strictEqual(resolverCodigoSAP('SULFATO DE MAGNESIO 20% EV'), '010850038');
  });

  test('Calcitriol 0.25 mcg cápsula -> 010750007', () => {
    assert.strictEqual(resolverCodigoSAP('CALCITRIOL 0.25 MCG CAPS'), '010750007');
  });

  test('Oxitocina 10 UI EV -> 010650030', () => {
    assert.strictEqual(resolverCodigoSAP('OXITOCINA 10 UI EV'), '010650030');
  });

  test('NBZ: Fenoterol (fuera de petitorio) nunca se sustituye por Salbutamol', () => {
    const items = App.NLP.parsearLineaLibre('NBZ: FENOTEROL 3 GOTAS + NACL 0.9% 4 CC C/6H');
    assert.strictEqual(items.length, 2);
    assert.strictEqual(items[0].codigo, 'NO_PETITORIO');
    assert.strictEqual(items[1].codigo, '011050016');
  });

  test('Co-prescripción EV: Tramadol 50 mg + Dimenhidrinato 50 mg EV -> ambas ampollas (no tabletas)', () => {
    const items = App.NLP.parsearLineaLibre('TRAMADOL 50 MG + DIMENHIDRINATO 50 MG EV DILUIDO EN 100 CC NACL 0.9% LENTO C/8H');
    assert.strictEqual(items.length, 2);
    assert.strictEqual(items[0].codigo, '010050045');
    assert.strictEqual(items[1].codigo, '010450011');
  });

  test('Warfarina 5 mg TB (1/2 tab c/24h x 5d) -> 010700039 (5 mg, no 1 mg) y 3 tabletas', () => {
    const [it] = App.NLP.parsearLineaLibre('WARFARINA 5 MG TB: DAR 1/2 TAB VO C/24H POR 5 DIAS');
    assert.strictEqual(it.codigo, '010700039');
    assert.strictEqual(it.cantidad, '3');
    assert.strictEqual(it.dias, '5');
  });

  test('Furosemida 1.5 mg VO c/12h -> presentación oral (nunca ampolla 010400028)', () => {
    const [it] = App.NLP.parsearLineaLibre('FUROSEMIDA 1.5MG VO CADA 12 HORAS POR 5 DIAS');
    assert.notStrictEqual(it.codigo, '010400028');
    assert.ok(['010400029', '010400130'].includes(it.codigo), `SAP inesperado: ${it.codigo}`);
  });

  test('GTM 1 GT ambos ojos -> Gentamicina 0.3% gotas oftálmicas (010900017)', () => {
    const [it] = App.NLP.parsearLineaLibre('GTM 1 GT AMBOS OJOS C/8H POR 5 DIAS');
    assert.strictEqual(it.codigo, '010900017');
    assert.strictEqual(it.cantidad, '1');
    assert.strictEqual(it.dias, '5');
  });

  test('Amoxicilina 250 mg/5 mL susp limpia completamente el prefijo "ML SUSP:"', () => {
    const [it] = App.NLP.parsearLineaLibre('AMOXICILINA 250 MG/5 ML SUSP: DAR 4.5 CC VO C/8H POR 7 DIAS');
    assert.strictEqual(it.codigo, '010250012');
    assert.ok(!it.indicacion.startsWith('ML SUSP'), `Prefijo sucio: ${it.indicacion}`);
    assert.ok(it.indicacion.startsWith('DAR 4.5 CC'), `Indicación inesperada: ${it.indicacion}`);
  });

  test('Error SGSS Emergencia "ya se encuentra registrado" se reconoce como bloqueante', () => {
    assert.strictEqual(
      App.Engine.esErrorBloqueanteSGSS('AZITROMICINA 200 MG/5 ML ya se encuentra registrado'),
      true
    );
  });

  test('Renombrado local (guardarCustom) indexa en vivo en la varita mágica (DIMETICONA -> 010950006)', () => {
    App.Dict.guardarCustom('010950006', 'DIMETICONA 80 MG/ML FCO');
    const [it] = App.NLP.parsearLineaLibre('DIMETICONA 20 GOTAS VO C/8H POR 3 DIAS');
    assert.strictEqual(it.codigo, '010950006');
    assert.strictEqual(it.dias, '3');
    App.Dict.guardarCustom('010950006', '');
  });
}

(async () => {
  let passed = 0;
  let failed = 0;
  for (const item of queue) {
    if (item.section) {
      console.log(item.section);
      continue;
    }
    try {
      await item.fn();
      passed++;
      console.log(`  \x1b[32m✓\x1b[0m ${item.name}`);
    } catch (err) {
      failed++;
      console.error(`  \x1b[31m✕\x1b[0m ${item.name}`);
      console.error(`    ${err.message}`);
    }
  }
  console.log(`\nResultado: ${passed} pasaron, ${failed} fallaron.\n`);
  process.exit(failed > 0 ? 1 : 0);
})();
