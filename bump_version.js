#!/usr/bin/env node
/**
 * bump_version.js - Centralisation du versioning AVIPOUL.
 *
 * Source de verite : CHANGELOG.md.
 * Version courante : premiere section `## <version> - AAAA-MM-JJ`
 * (hors blocs de code, hors section « Non publie »).
 *
 * Cibles mises a jour (uniquement celles-ci) :
 *   - backend/package.json                     : champ `version`
 *   - frontend/package.json                    : champ `version`
 *   - frontend/src-tauri/tauri.conf.json       : champ `version`
 *   - frontend/src-tauri/Cargo.toml            : `version` du paquet [package] uniquement
 *   - README.md                               : les deux mentions de la version applicative
 *
 * Ne sont jamais modifies : workflow.version de .opencode/sayrhazi.yaml,
 * rust-version, les versions de dependances, ni les scripts de scan/documentation.
 *
 * Securite : les cibles sont confinees sous la racine du depot (symlinks
 * refuses), et les ecritures sont atomiques avec restauration en cas d'echec.
 *
 * Usage :
 *   node bump_version.js              applique la version courante
 *   node bump_version.js --check      verifie sans modifier (alias : --dry-run)
 *   node bump_version.js --help       affiche cette aide
 *
 * Codes de sortie :
 *   0  succes (ou alignement deja correct en mode verification)
 *   1  derive detectee en mode verification (un fichier serait modifie)
 *   2  erreur (fichier absent, CHANGELOG illisible ou cible mal formee)
 *
 * Aucune dependance npm, aucune ecriture hors des cibles declarees.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { randomUUID } = require('node:crypto');

const ROOT = __dirname;
const CHANGELOG_NAME = 'CHANGELOG.md';

const VERSION_PATTERN = /^\d+(?:\.\d+)+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

const JSON_TARGETS = [
  'backend/package.json',
  'frontend/package.json',
  'frontend/src-tauri/tauri.conf.json',
];

const CARGO_TARGET = 'frontend/src-tauri/Cargo.toml';
const README_TARGET = 'README.md';

const ALL_TARGETS = [...JSON_TARGETS, CARGO_TARGET, README_TARGET];

class BumpError extends Error {}

function fail(message) {
  throw new BumpError(message);
}

/**
 * Neutralise une valeur avant affichage : ANSI/OSC, controles, BOM, CR/LF,
 * Unicode invisibles, longueur bornee. Empeche l'injection terminal et la
 * reflexion brute d'un secret colle dans une version ou un argument.
 */
function sanitizeOutput(value, maxLength = 64) {
  let text = String(value ?? '');
  text = text.replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)?/g, '');
  text = text.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '');
  text = text.replace(/[\u0000-\u001f\u007f-\u009f\uFEFF\u200B-\u200F\u2028\u2029]/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

/**
 * Resout une cible en refusant tout lien symbolique et toute sortie du depot.
 * Verifie chaque composant du chemin (protection contre les symlinks parents).
 */
function resolveSafeTarget(relativePath) {
  const root = fs.realpathSync(ROOT);
  const absolute = path.resolve(root, relativePath);
  if (absolute !== root && !absolute.startsWith(root + path.sep)) {
    fail(`Chemin cible hors du depot interdit : ${relativePath}`);
  }

  const relative = path.relative(root, absolute);
  let current = root;
  for (const part of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return absolute;
      }
      fail(`Impossible d'inspecter ${relativePath} : ${error.code || 'erreur E/S'}`);
    }
    if (stat.isSymbolicLink()) {
      fail(`Lien symbolique interdit sur une cible de versioning : ${relativePath}`);
    }
  }

  const resolved = fs.realpathSync(absolute);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    fail(`Chemin cible hors du depot interdit : ${relativePath}`);
  }
  return resolved;
}

function readTextFile(relativePath) {
  const absolutePath = resolveSafeTarget(relativePath);
  if (!fs.existsSync(absolutePath)) {
    fail(`Fichier cible absent : ${relativePath}`);
  }
  try {
    return fs.readFileSync(absolutePath, 'utf8');
  } catch (error) {
    fail(`Lecture impossible de ${relativePath} : ${error.code || 'erreur E/S'}`);
  }
}

/** Date calendaire reelle (rejette 2026-99-99, 2026-02-30, 2026-13-01...). */
function isValidCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Extrait la version courante du contenu de CHANGELOG.md.
 * Ignore les blocs de code clotures et la section « Non publie » (avec ou sans accent).
 */
function parseCurrentVersion(content) {
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);
  let fence = null;

  for (const line of lines) {
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (fence === null) {
        fence = marker;
      } else if (fence === marker) {
        fence = null;
      }
      continue;
    }
    if (fence !== null) {
      continue;
    }
    if (!/^##\s+/.test(line)) {
      continue;
    }
    if (/^##\s+Non publi[ée]\s*$/i.test(line)) {
      continue;
    }

    const match = /^##\s+(\S+)\s+-\s+(\d{4}-\d{2}-\d{2})\s*$/.exec(line);
    if (!match) {
      fail(
        'CHANGELOG.md : premiere section versionnee mal formee, attendu « ## <version> - AAAA-MM-JJ ».'
      );
    }
    const version = match[1];
    if (!VERSION_PATTERN.test(version)) {
      // Ne jamais reflechir la valeur brute (injection ANSI/controle/secrets).
      fail('CHANGELOG.md : version invalide (format attendu : X.Y.Z, caracteres autorises 0-9 A-Z a-z . - +).');
    }
    if (!isValidCalendarDate(match[2])) {
      fail('CHANGELOG.md : date invalide dans la premiere section versionnee (attendu : AAAA-MM-JJ calendaire).');
    }
    return version;
  }

  fail('CHANGELOG.md : aucune section « ## <version> - AAAA-MM-JJ » trouvee.');
}

function readCurrentVersion() {
  const absolutePath = resolveSafeTarget(CHANGELOG_NAME);
  if (!fs.existsSync(absolutePath)) {
    fail('CHANGELOG.md est absent a la racine du depot.');
  }
  let content;
  try {
    content = fs.readFileSync(absolutePath, 'utf8');
  } catch (error) {
    fail(`Lecture impossible de CHANGELOG.md : ${error.code || 'erreur E/S'}`);
  }
  return parseCurrentVersion(content);
}

/**
 * Remplace le champ `version` de premier niveau d'un fichier JSON
 * en preservant la mise en forme existante.
 */
function updateJsonVersion(relativePath, content, version) {
  let parsed;
  try {
    parsed = JSON.parse(content.replace(/^\uFEFF/, ''));
  } catch {
    fail(`${relativePath} n'est pas un JSON valide.`);
  }

  if (typeof parsed.version !== 'string') {
    fail(`${relativePath} : champ « version » de premier niveau introuvable.`);
  }

  const pattern = /^(\s{2}"version"\s*:\s*")([^"]*)(")/m;
  const match = pattern.exec(content);
  if (!match) {
    fail(`${relativePath} : champ « version » mal formate.`);
  }
  if (match[2] !== parsed.version) {
    fail(
      `${relativePath} : incoherence entre le JSON parse (« ${sanitizeOutput(parsed.version)} ») et le texte (« ${sanitizeOutput(match[2])} »).`
    );
  }

  const oldVersion = match[2];
  if (oldVersion === version) {
    return { content, changed: false, detail: `déjà en ${version}` };
  }

  const updated = content.replace(pattern, (_, prefix, __, suffix) => prefix + version + suffix);
  return { content: updated, changed: true, detail: `${sanitizeOutput(oldVersion)} -> ${version}` };
}

/**
 * Remplace uniquement la valeur `version` du paquet [package] de Cargo.toml.
 * Le reste de la ligne (commentaire, suffixe) et les fins de ligne sont preserves.
 */
function updateCargoVersion(relativePath, content, version) {
  const lines = content.split(/(?<=\n)/);
  let section = null;
  let oldVersion = null;

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = raw.replace(/\r?\n$/, '');
    const sectionMatch = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (sectionMatch) {
      section = sectionMatch[1].trim();
      continue;
    }
    if (section !== 'package') {
      continue;
    }

    const triple = /^(\s*version\s*=\s*""")(.*?)(""")/.exec(line);
    const basic = /^(\s*version\s*=\s*")((?:\\.|[^"\\])*)(")/.exec(line);
    const literal = /^(\s*version\s*=\s*')([^']*)(')/.exec(line);
    const versionMatch = triple || basic || literal;
    if (versionMatch) {
      oldVersion = versionMatch[2];
      if (oldVersion !== version) {
        lines[index] =
          line.replace(versionMatch[0], versionMatch[1] + version + versionMatch[3]) +
          raw.slice(line.length);
      }
      break;
    }
  }

  if (oldVersion === null) {
    fail(`${relativePath} : champ « version » du paquet [package] introuvable.`);
  }

  const updated = lines.join('');
  return {
    content: updated,
    changed: updated !== content,
    detail: oldVersion === version ? `déjà en ${version}` : `${sanitizeOutput(oldVersion)} -> ${version}`,
  };
}

/**
 * Met a jour les deux mentions de version applicative du README.
 */
function updateReadmeVersion(relativePath, content, version) {
  const mentions = [
    {
      label: 'en-tete',
      pattern: /\*\*Version\s+([^*|\n]+?)\*\*/,
      replacement: () => `**Version ${version}**`,
    },
    {
      label: 'informations complementaires',
      pattern: /\*\*Version\*\*\s*:\s*([^\s\n]+)/,
      replacement: () => `**Version** : ${version}`,
    },
  ];

  let updated = content;
  const changes = [];

  for (const mention of mentions) {
    const match = mention.pattern.exec(updated);
    if (!match) {
      fail(`${relativePath} : mention de version introuvable (${mention.label}).`);
    }
    const oldValue = match[1].trim();
    updated = updated.replace(mention.pattern, mention.replacement);
    if (oldValue !== version) {
      changes.push(`${sanitizeOutput(oldValue)} -> ${version} (${mention.label})`);
    }
  }

  return {
    content: updated,
    changed: updated !== content,
    detail: changes.length > 0 ? changes.join(', ') : `déjà en ${version}`,
  };
}

/**
 * Ecriture atomique d'un fichier : temp exclusif (O_EXCL, jamais un fichier
 * existant ou un symlink), fsync, rename. Le nom temporaire est imprevisible.
 */
function writeFileAtomically(absolutePath, content, prefix) {
  const tempPath = path.join(
    path.dirname(absolutePath),
    `.${path.basename(absolutePath)}.${prefix}-${process.pid}-${randomUUID()}`
  );

  let fd;
  try {
    fd = fs.openSync(tempPath, 'wx');
    fs.writeFileSync(fd, content);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;

    // Re-verification juste avant le rename (fenetre TOCTOU reduite).
    resolveSafeTarget(path.relative(fs.realpathSync(ROOT), absolutePath));
    fs.renameSync(tempPath, absolutePath);
  } catch (error) {
    // Nettoyage garanti du temporaire si write/fsync/close/rename echoue.
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // deja ferme ou invalide
      }
    }
    try {
      fs.unlinkSync(tempPath);
    } catch {
      // deja renomme ou absent
    }
    throw error;
  }

  // fsync du repertoire : best-effort, non supporte partout sous Windows.
  try {
    const dirFd = fs.openSync(path.dirname(absolutePath), 'r');
    try {
      fs.fsyncSync(dirFd);
    } finally {
      fs.closeSync(dirFd);
    }
  } catch {
    // ignore : l'ecriture du fichier est deja synchronisee
  }
}

/**
 * Ecrit toutes les cibles en mode atomique par fichier.
 * En cas d'echec, restaure les fichiers deja remplaces (par rename, pas en
 * ecrasement direct). La restauration reste best-effort : les cibles non
 * restaurees sont listees explicitement, sans revendiquer un rollback total.
 */
function writeTargetsAtomically(pending) {
  const applied = [];

  try {
    for (const result of pending) {
      const absolutePath = resolveSafeTarget(result.target);
      const original = fs.readFileSync(absolutePath);
      resolveSafeTarget(result.target);
      writeFileAtomically(absolutePath, result.content, 'tmp');
      applied.push({ target: result.target, absolutePath, original });
    }
  } catch (error) {
    const appliedTargets = applied.map((file) => file.target);
    const unrestoredTargets = [];
    for (const file of [...applied].reverse()) {
      try {
        writeFileAtomically(file.absolutePath, file.original, 'restore');
      } catch {
        unrestoredTargets.push(file.target);
      }
    }

    const restoreFailed = unrestoredTargets.length > 0;
    const details = {
      appliedTargets,
      unrestoredTargets,
      restoreFailed,
      partialApplication: restoreFailed,
    };

    if (restoreFailed) {
      const bumpError = new BumpError(
        `Ecriture impossible : restauration partielle (${unrestoredTargets.length} cible(s) non restauree(s) : ${unrestoredTargets
          .map((target) => sanitizeOutput(target))
          .join(', ')}). Verifiez leur version.`
      );
      bumpError.details = details;
      throw bumpError;
    }

    const bumpError = new BumpError(
      `Ecriture impossible (aucune modification partielle conservee) : ${error.code || 'erreur E/S'}`
    );
    bumpError.details = details;
    throw bumpError;
  }
}

/**
 * Verrou d'ecriture simple (O_EXCL) pour eviter deux executions concurrentes.
 * Retourne la fonction de liberation ; le verrou est toujours retire en finally.
 */
function acquireLock() {
  const lockPath = path.join(ROOT, '.bump_version.lock');
  let fd;
  try {
    fd = fs.openSync(lockPath, 'wx');
  } catch (error) {
    if (error.code === 'EEXIST') {
      fail(
        'Verrou de versioning present (.bump_version.lock) : execution concurrente ou verrou residuel a supprimer manuellement.'
      );
    }
    fail(`Impossible de creer le verrou de versioning : ${error.code || 'erreur E/S'}`);
  }

  return () => {
    try {
      fs.closeSync(fd);
    } catch {
      // deja ferme
    }
    try {
      fs.unlinkSync(lockPath);
    } catch {
      // deja retire
    }
  };
}

function parseArguments(argv) {  const options = { check: false, help: false };

  for (const argument of argv) {
    if (argument === '--check' || argument === '--dry-run') {
      options.check = true;
    } else if (argument === '--help' || argument === '-h') {
      options.help = true;
    } else {
      // Ne jamais reflechir l'argument brut (injection terminal / secret).
      fail('Option inconnue. Utilisez --help.');
    }
  }

  return options;
}

function printHelp() {
  console.log(`bump_version.js - versioning AVIPOUL depuis CHANGELOG.md

Usage :
  node bump_version.js              applique la version courante aux cibles
  node bump_version.js --check      verifie sans modifier (alias : --dry-run)
  node bump_version.js --help       affiche cette aide

Cibles : backend/package.json, frontend/package.json,
         frontend/src-tauri/tauri.conf.json,
         frontend/src-tauri/Cargo.toml ([package] uniquement), README.md

Codes de sortie : 0 succes, 1 derive en mode verification, 2 erreur.`);
}

function main(argv) {
  const options = parseArguments(argv);

  if (options.help) {
    printHelp();
    return 0;
  }

  const version = readCurrentVersion();
  const results = [];

  for (const target of JSON_TARGETS) {
    const content = readTextFile(target);
    const result = updateJsonVersion(target, content, version);
    results.push({ target, ...result });
  }

  {
    const content = readTextFile(CARGO_TARGET);
    const result = updateCargoVersion(CARGO_TARGET, content, version);
    results.push({ target: CARGO_TARGET, ...result });
  }

  {
    const content = readTextFile(README_TARGET);
    const result = updateReadmeVersion(README_TARGET, content, version);
    results.push({ target: README_TARGET, ...result });
  }

  const pending = results.filter((result) => result.changed);

  console.log(`AVIPOUL - bump_version.js`);
  console.log(`Source : CHANGELOG.md`);
  console.log(`Version courante : ${version}`);
  console.log('');

  for (const result of results) {
    const status = result.changed ? (options.check ? 'A METTRE A JOUR' : 'MODIFIE') : 'INCHANGE';
    console.log(`[${status}] ${result.target} : ${result.detail}`);
  }

  console.log('');

  if (options.check) {
    if (pending.length > 0) {
      console.log(
        `Mode verification : ${pending.length} fichier(s) seraient mis a jour (aucune modification ecrite).`
      );
      return 1;
    }
    console.log('Mode verification : tous les fichiers sont deja alignes.');
    return 0;
  }

  if (pending.length > 0) {
    // Verrou simple contre deux executions concurrentes (fenetre TOCTOU).
    const releaseLock = acquireLock();
    try {
      writeTargetsAtomically(pending);
    } finally {
      releaseLock();
    }
  }

  console.log(
    pending.length > 0
      ? `${pending.length} fichier(s) mis a jour en version ${version}.`
      : `Aucune modification : tout est deja en version ${version}.`
  );

  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    if (error instanceof BumpError) {
      console.error(`Erreur : ${sanitizeOutput(error.message, 200)}`);
    } else {
      console.error('Erreur inattendue.');
    }
    process.exitCode = 2;
  }
} else {
  module.exports = {
    BumpError,
    VERSION_PATTERN,
    ALL_TARGETS,
    isValidCalendarDate,
    parseCurrentVersion,
    updateJsonVersion,
    updateCargoVersion,
    updateReadmeVersion,
    resolveSafeTarget,
    sanitizeOutput,
    acquireLock,
    writeFileAtomically,
    writeTargetsAtomically,
  };
}
