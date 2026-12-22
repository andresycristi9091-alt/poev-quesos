/* Lint de todo el proyecto (npm run lint, también en CI). La app no usa empaquetador: cada script de public/ se carga con
   <script> y deja su módulo en window; aquí se declaran esos nombres compartidos para que un nombre mal escrito o un
   módulo que falta sí se detecten (no-undef). */
const js = require('@eslint/js');
const globals = require('globals');
const APP = Object.fromEntries(['APP', 'Origen', 'Region', 'FLOW', 'T', 'NAVEG', 'Continuidad', 'TERRENO', 'claude', 'SUP', 'reportErr',
  'PRO', 'ETAPA', 'Vocab', 'XTRA', 'JSZip', 'Estados', 'BORRAR', 'blobUrl', 'CREAR', 'Parecidos', 'Redaccion', 'Permisos', 'MRUI',
  'pdfjsLib', 'Asistencia', 'INICIO', 'qrcode', 'Claves', 'PREFS', 'Compat', 'Jornada', 'Comparar', 'Conversion', 'PROC', 'XV',
  'KDEMO_FOTOS', 'CONTROL', 'CONSULTA', 'Bpmn', 'CopiaLocal', 'Respaldo', 'WORD', 'INSTALAR'].map(k => [k, 'readonly']));
module.exports = [
  { ignores: ['node_modules/**', 'public/vendor/**', 'dist/**', '.vercel/**', 'public/visual/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'commonjs', globals: { ...globals.node } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-cond-assign': ['error', 'except-parens'],
      // se quitan a propósito los caracteres de control de textos que vienen de afuera (XML, nombres, rutas)
      'no-control-regex': 'off'
    }
  },
  { files: ['public/**/*.js'], languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...globals.node, ...APP } } },
  { files: ['public/sw.js'], languageOptions: { globals: { ...globals.serviceworker } } },
  { files: ['test-e2e/**/*.js'], languageOptions: { globals: { ...globals.browser, ...APP } } }
];
