#!/usr/bin/env node
/**
 * Suite de pruebas automáticas para el parser compartido de exámenes auxiliares
 * (Auto-Laboratorio <-> Auto-Imágenes) en modules/auto-laboratorio.js.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'modules/auto-laboratorio.js'), 'utf8');
const LAB_CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/laboratorio.json'), 'utf8'));
const IMG_CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/imagenes.json'), 'utf8'));

function loadParser(area) {
  const isImg = area === 'IMAGENES';
  const exported = {};
  const noop = () => {};
  const storage = {};
  const makeEl = () => ({
    style: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    setAttribute: noop,
    getAttribute: () => null,
    appendChild: noop,
    removeChild: noop,
    addEventListener: noop,
    querySelector: () => null,
    querySelectorAll: () => [],
    textContent: '',
    innerHTML: '',
    value: '',
  });
  const doc = {
    body: makeEl(),
    head: makeEl(),
    documentElement: makeEl(),
    readyState: 'loading',
    URL: 'http://sgss.essalud/sgss/servlet/hsolexaauxformhosemev2',
    title: isImg ? 'IMAGENOLOGIA' : 'PATOLOGIA CLINICA',
    getElementById: () => null,
    querySelector: (sel) => {
      if (String(sel).includes('title') || String(sel).includes('TXB')) {
        return { textContent: isImg ? 'IMAGENOLOGIA' : 'PATOLOGIA CLINICA' };
      }
      return null;
    },
    querySelectorAll: () => [],
    createElement: makeEl,
    addEventListener: noop,
  };
  const win = {
    __ESSI_LAB_TEST_EXPORT__: exported,
    location: {
      href: `http://sgss.essalud/sgss/servlet/hsolexaauxformhosemev2?${isImg ? 'IMAGENOLOGIA' : 'PATOLOGIA'}`,
      hostname: 'sgss.essalud',
      pathname: '/sgss/servlet/hsolexaauxformhosemev2',
      search: isImg ? '?IMAGENOLOGIA' : '?PATOLOGIA',
    },
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; },
    },
    sessionStorage: {
      getItem: () => null,
      setItem: noop,
      removeItem: noop,
    },
    document: doc,
    addEventListener: noop,
    removeEventListener: noop,
    dispatchEvent: noop,
    CustomEvent: function (n, o) { this.name = n; this.detail = o && o.detail; },
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: noop,
    performance: { now: () => Date.now() },
    URLSearchParams,
    console,
  };
  const makeVisibleInput = (id, value = '') => ({
    ...makeEl(),
    id,
    name: id,
    tagName: 'INPUT',
    value,
    disabled: false,
    type: 'text',
    offsetWidth: 120,
    offsetHeight: 24,
    getBoundingClientRect: () => ({ width: 120, height: 24, top: 0, left: 0, right: 120, bottom: 24 }),
    closest: () => null,
  });
  const codInput = makeVisibleInput('_CPSCOD');
  const tipExaEl = makeVisibleInput('TIPEXA', isImg ? '1' : '2');
  const injectedDoc = {
    ...doc,
    body: {
      ...makeEl(),
      innerText: isImg
        ? 'SOLICITUD DE EXAMENES AUXILIARES - IMAGENOLOGIA'
        : 'SOLICITUD DE EXAMENES AUXILIARES - PATOLOGIA CLINICA',
      textContent: isImg
        ? 'SOLICITUD DE EXAMENES AUXILIARES - IMAGENOLOGIA'
        : 'SOLICITUD DE EXAMENES AUXILIARES - PATOLOGIA CLINICA',
    },
    getElementById: (id) => {
      if (id === '_CPSCOD') return codInput;
      if (id === 'TIPEXA') return tipExaEl;
      return null;
    },
    querySelector: (sel) => {
      const s = String(sel || '');
      if (s.includes('_CPSCOD') || s.includes('SOLEXDCPSCOD')) return codInput;
      if (s.includes('TIPEXA')) return tipExaEl;
      return null;
    },
    querySelectorAll: (sel) => {
      const s = String(sel || '');
      if (s.includes('_CPSCOD') || s.includes('SOLEXDCPSCOD')) return [codInput];
      if (s.includes('TIPEXA')) return [tipExaEl];
      return [];
    },
  };
  win.document = injectedDoc;
  win.getComputedStyle = () => ({ display: 'block', visibility: 'visible', opacity: '1' });
  win.window = win;
  win.self = win;
  win.top = win;
  const ctx = vm.createContext(win);
  vm.runInContext(SRC, ctx, { filename: 'auto-laboratorio.js' });
  assert(typeof exported.parsearTextoLaboratorioDetallado === 'function', `No se exportó el parser para ${area}`);
  exported.setCatalogo(isImg ? IMG_CAT : LAB_CAT);
  return exported;
}

const lab = loadParser('LABORATORIO');
const img = loadParser('IMAGENES');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`   \x1b[32m✓\x1b[0m ${name}`);
    passed++;
  } catch (err) {
    console.log(`   \x1b[31m✗\x1b[0m ${name}\n     ${err.message}`);
    failed++;
  }
}

console.log(`\nEjecutando suite compartida Lab <-> Imágenes (${LAB_CAT.length} lab, ${IMG_CAT.length} img)\n`);

const getCodes = (res) => Array.from(res.items, (x) => x.codigo);

test('Caso reportado: "9. SS RX. DE TÓRAX, HMG, PCR, HEMOCULTIVO." separa Lab e Imágenes sin "?"', () => {
  const line = '9. SS RX. DE TÓRAX, HMG, PCR, HEMOCULTIVO.';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert.deepStrictEqual(getCodes(rLab), ['85025', '86140', '87040']);
  assert.strictEqual(rLab.skippedOtherArea, 1);
  assert.strictEqual(rLab.skippedUnknown, 0);
  assert.deepStrictEqual(getCodes(rImg), ['71010']);
  assert.strictEqual(rImg.skippedOtherArea, 3);
});

test('Línea 1: "SS: HMG,PCR,BT/BF+RXTX PORTATIL CONTROL,CFV+OSA"', () => {
  const line = 'SS: HMG,PCR,BT/BF+RXTX PORTATIL CONTROL,CFV+OSA';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert(getCodes(rLab).includes('85025'));
  assert(getCodes(rLab).includes('86140'));
  assert(getCodes(rLab).includes('82251'));
  assert.strictEqual(rLab.skippedOtherArea, 1);
  assert.deepStrictEqual(getCodes(rImg), ['71010.01']);
  assert(rImg.items[0].indicacion.includes('PORTÁTIL'));
});

test('Línea 2: "9. SS: HTO,HEMOGRAMA(PLAQUETAS),GYF RH DE RN,ECO TRANSFONTANELAR,VIT K 0.1CC IM STAT"', () => {
  const line = '9. SS: HTO,HEMOGRAMA(PLAQUETAS),GYF RH DE RN,ECO TRANSFONTANELAR,VIT K 0.1CC IM STAT';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert.deepStrictEqual(getCodes(rLab), ['85014', '85025', '86900.01']);
  assert.deepStrictEqual(getCodes(rImg), ['76506']);
});

test('Línea 3: "PENDIENTES: CA/P,ECO(ORINA),I/C ENDOCRINO,RX DE TORAX 7EIC CONTROL (SOL. XXXXXX)"', () => {
  const line = 'PENDIENTES: CA/P,ECO(ORINA),I/C ENDOCRINO,RX DE TORAX 7EIC CONTROL (SOL. XXXXXX)';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert.deepStrictEqual(getCodes(rLab), ['82310', '84100', '81000']);
  assert.deepStrictEqual(getCodes(rImg), ['71010']);
  assert.strictEqual(rImg.items[0].indicacion, 'CONTROL');
});

test('Línea 4: "SS: UROCULTIVO.,EX. ORINA,PCT,RXTX,TAMIZAJE ROP POR OFTALM.,SP02 90-95%"', () => {
  const line = 'SS: UROCULTIVO.,EX. ORINA,PCT,RXTX,TAMIZAJE ROP POR OFTALM.,SP02 90-95%';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert.deepStrictEqual(getCodes(rLab), ['87086', '81000', '84145']);
  assert.deepStrictEqual(getCodes(rImg), ['71010']);
});

test('Línea 5: ignora DX 10% + E- 230CC/24H y separa ECO ABDOMINAL', () => {
  const line = 'REVISAR LAB. CONTROL (HB/HTO,NA/K/CL,GLU) + ECO ABDOMINAL + DX 10% + E- 230CC/24H';
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert.deepStrictEqual(getCodes(rImg), ['76700']);
});

test('Línea 6: AGA VENOSO(PH,PCO2,LAC,CA++) no duplica subparámetros y ETT pasa a Imágenes', () => {
  const line = 'SS AGA VENOSO(PH,PCO2,LAC,CA++),HEMOGLUCOSTEST 2DA RTA HORA,ETT CONTROL,O2 CBN FIO2 24%';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert(getCodes(rLab).includes('82803'));
  assert(!getCodes(rLab).includes('83605'));
  assert.deepStrictEqual(getCodes(rImg), ['93306']);
});

test('Línea 7: HEMOC. X2 conserva indicación X2 y ECO RENAL va a Imágenes', () => {
  const line = 'S/S: HEMOC. X2,TSH,ECO RENAL,I/C OFTALM.,CURACION MUÑON M-N,CUIDADOS GENERALES';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert.deepStrictEqual(getCodes(rLab), ['87040', '84443']);
  assert(rLab.items[0].indicacion.includes('X2'));
  assert.deepStrictEqual(getCodes(rImg), ['76770.01']);
});

test('Línea 8: bloque ANTEC: antes de "|" nunca genera falsos positivos de Fe ni Ca', () => {
  const line = 'ANTEC: Fe,Ca VO,RAM(+),ITU 3ER TRIM. | PLAN: SS:CR,UREA N,FA,RX TORAX PA,FT CONTINUA (PO+PG)';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert.deepStrictEqual(getCodes(rLab), ['82565', '84520', '84075']);
  assert.deepStrictEqual(getCodes(rImg), ['71010']);
});

test('Línea 9: filtra CPT de enfermería 94760 y extrae PART. de PCR(PART.)', () => {
  const line = 'SS: BT/BD/BI,PCR(PART.),PLQ,RX DE TORAX CONTROL,94760 PULSO OXIMETRIA,DIU/DEP ESTRICTO';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert(getCodes(rLab).includes('82247'));
  assert(getCodes(rLab).includes('82248'));
  assert(getCodes(rLab).includes('82251'));
  assert(getCodes(rLab).includes('86140'));
  assert(getCodes(rLab).includes('85025'));
  const pcr = rLab.items.find((x) => x.codigo === '86140');
  assert(pcr && pcr.indicacion.includes('PART.'));
  assert.deepStrictEqual(getCodes(rImg), ['71010']);
});

test('Línea 10: separa compactos RXTORAX PORTATIL y ECOTRANSFONTANELAR', () => {
  const line = 'VALORAR HB/HTO,HMG,CA Y P,RXTORAX PORTATIL,ECOTRANSFONTANELAR,SOG A GRAVEDAD,PRN PARACETAMOL 6GTAS';
  const rLab = lab.parsearTextoLaboratorioDetallado(line);
  const rImg = img.parsearTextoLaboratorioDetallado(line);
  assert(getCodes(rLab).includes('85025'));
  assert(getCodes(rLab).includes('82310'));
  assert(getCodes(rLab).includes('84100'));
  assert.deepStrictEqual(getCodes(rImg), ['71010.01', '76506']);
});

console.log(`\nResultado: ${passed} pasaron, ${failed} fallaron.\n`);
process.exit(failed > 0 ? 1 : 0);
