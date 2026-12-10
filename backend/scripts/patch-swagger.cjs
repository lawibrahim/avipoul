/**
 * Patch @nestjs/swagger parameter-metadata-accessor.js
 * pour ajouter un null-check sur `types` (reflét metadata).
 *
 * tsx (esbuild) n'émet pas toujours les design:paramtypes metadata,
 * ce qui fait crasher SwaggerModule.createDocument().
 *
 * Ce script est exécuté automatiquement après yarn install (postinstall).
 */
const fs = require('fs');
const path = require('path');

const targetFile = path.join(
  __dirname,
  '..',
  'node_modules',
  '@nestjs',
  'swagger',
  'dist',
  'services',
  'parameter-metadata-accessor.js',
);

if (!fs.existsSync(targetFile)) {
  console.log('[patch-swagger] Fichier non trouvé, skip.');
  process.exit(0);
}

let content = fs.readFileSync(targetFile, 'utf8');

const oldLine =
  'const types = Reflect.getMetadata(constants_1.PARAMTYPES_METADATA, instance, method.name);';
const newLine =
  'const types = Reflect.getMetadata(constants_1.PARAMTYPES_METADATA, instance, method.name) || [];';

if (content.includes(oldLine)) {
  content = content.replace(oldLine, newLine);
  fs.writeFileSync(targetFile, content, 'utf8');
  console.log('[patch-swagger] Patch appliqué avec succès.');
} else if (content.includes(newLine)) {
  console.log('[patch-swagger] Déjà patché, skip.');
} else {
  console.warn('[patch-swagger] Pattern non trouvé — version de swagger inattendue.');
}
