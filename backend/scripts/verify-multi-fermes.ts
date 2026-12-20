/**
 * verify-multi-fermes.ts - preuve rejouable de l'isolation inter-fermes.
 *
 * Cree deux fermes jetables (A et B) via l'API, remplit la ferme A de donnees
 * metier, puis verifie que la ferme B ne peut ni lire ni modifier ces donnees
 * (404/403 ou listes vides), et que exports, recherche, rapports, notifications,
 * synchronisation, journal support et validations restent cloisonnes.
 * Toutes les donnees creees sont supprimees a la fin, meme en cas d'echec.
 *
 * Gardes :
 *   - NODE_ENV=production interdit ;
 *   - nom de base contenant dev ou test obligatoire (jamais `avipoul`).
 *
 * Usage : yarn --cwd backend verify:multi-fermes
 */

import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module.js';
import { AppLogger } from '../src/logger/logger.service.js';
import { seedSuperAdmin } from '../src/seed/superadmin.seed.js';

interface HttpResult {
  status: number;
  json: any;
  text: string;
}

let base = '';
let failures = 0;
let checksCount = 0;
let requestCount = 0;

/**
 * IP de test distincte a chaque requete : les limites anti-abus du projet
 * (inscription 5/min, connexion 10/min) ne doivent pas rendre cette
 * verification fonctionnelle non deterministe. Elles ne sont pas testees ici.
 */
function nextForwardedFor(): string {
  requestCount += 1;
  return `198.51.100.${(requestCount % 250) + 1}`;
}

function check(label: string, cond: boolean, extra?: unknown): void {
  checksCount++;
  if (!cond) failures++;
  const suffix = cond ? '' : ` -> ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`;
  console.log(`${cond ? 'OK   ' : 'ECHEC'} ${label}${suffix}`);
}

async function req(
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<HttpResult> {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      // IP distincte par requete : les limites anti-abus du projet ne
      // doivent pas rendre cette verification non deterministe.
      'x-forwarded-for': nextForwardedFor(),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

function assertSafeDatabase(): void {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL requis.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Verification interdite en production.');
  }
  const databaseName = new URL(url).pathname.replace(/^\/+/, '');
  if (!/(dev|test)/i.test(databaseName)) {
    throw new Error(
      'Verification refusee : la base doit etre une base de developpement ou de test.',
    );
  }
}

async function main(): Promise<void> {
  assertSafeDatabase();

  AppLogger.init();
  const app = await NestFactory.create(AppModule, {
    logger: process.env.VERIFY_DEBUG ? undefined : false,
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.listen(0);
  // Validation du modele derriere un proxy uniquement pour ce harnais :
  // permet une IP de test distincte par execution (voir req()).
  app.getHttpAdapter().getInstance().set('trust proxy', true);
  const address = app.getHttpServer().address() as { port: number };
  base = `http://127.0.0.1:${address.port}`;
  const sequelize = app.get<Sequelize>(getConnectionToken());

  await seedSuperAdmin();

  const ts = Date.now();
  const fermeIds: string[] = [];
  const suffix = randomUUID().slice(0, 8);
  const password = `Verif-${randomUUID()}`; // jamais affiche
  const today = new Date().toISOString().slice(0, 10);
  const clientAName = `ClientVerifA${suffix}`;

  try {
    // ---------------------------------------------------------------- comptes
    const insA = await req('POST', '/auth/inscription', {
      body: {
        nom_ferme: `VERIF-A-${ts}`,
        nom: 'Admin A',
        prenom: 'AdminA',
        email: `verif-a-${ts}@avipoul.local`,
        mot_de_passe: password,
      },
    });
    check('inscription: ferme A + admin A', insA.status === 201 && !!insA.json?.ferme?.id, insA.status);
    const fermeA: string = insA.json.ferme.id;
    const tokenA: string = insA.json.token;
    const adminAId: string = insA.json.utilisateur.id;
    fermeIds.push(fermeA);

    const insB = await req('POST', '/auth/inscription', {
      body: {
        nom_ferme: `VERIF-B-${ts}`,
        nom: 'Admin B',
        prenom: 'AdminB',
        email: `verif-b-${ts}@avipoul.local`,
        mot_de_passe: password,
      },
    });
    check('inscription: ferme B + admin B', insB.status === 201 && !!insB.json?.ferme?.id, insB.status);
    const fermeB: string = insB.json.ferme.id;
    const tokenB: string = insB.json.token;
    const adminBId: string = insB.json.utilisateur.id;
    fermeIds.push(fermeB);

    const inscriptionDoublon = await req('POST', '/auth/inscription', {
      body: {
        nom_ferme: `VERIF-DOUBLON-${ts}`,
        nom: 'Doublon',
        prenom: 'Doublon',
        email: `verif-a-${ts}@avipoul.local`,
        mot_de_passe: password,
      },
    });
    check(
      'inscription: email deja utilise -> 409',
      inscriptionDoublon.status === 409,
      inscriptionDoublon.status,
    );

    const inscriptionSansPrenom = await req('POST', '/auth/inscription', {
      body: {
        nom_ferme: `VERIF-SANS-PRENOM-${ts}`,
        nom: 'Sans Prenom',
        email: `verif-sans-prenom-${ts}@avipoul.local`,
        mot_de_passe: password,
      },
    });
    check(
      'inscription: prenom absent -> 400',
      inscriptionSansPrenom.status === 400,
      inscriptionSansPrenom.status,
    );

    const inscriptionPrenomVide = await req('POST', '/auth/inscription', {
      body: {
        nom_ferme: `VERIF-PRENOM-VIDE-${ts}`,
        nom: 'Prenom Vide',
        prenom: '   ',
        email: `verif-prenom-vide-${ts}@avipoul.local`,
        mot_de_passe: password,
      },
    });
    check(
      'inscription: prenom vide -> 400',
      inscriptionPrenomVide.status === 400,
      inscriptionPrenomVide.status,
    );

    const empA = await req('POST', '/utilisateurs', {
      token: tokenA,
      body: {
        nom: 'Employe A',
        email: `verif-emp-a-${ts}@avipoul.local`,
        mot_de_passe: password,
        role: 'employe',
      },
    });
    check('utilisateurs: admin A cree un employe', empA.status === 201 && empA.json?.ferme_id === fermeA, empA.status);

    const loginEmpA = await req('POST', '/auth/connexion', {
      body: { email: `verif-emp-a-${ts}@avipoul.local`, mot_de_passe: password },
    });
    check('connexion: employe A', loginEmpA.status === 201, loginEmpA.status);
    const tokenEmpA: string = loginEmpA.json.token;

    const profilA = await req('GET', '/auth/profil', { token: tokenA });
    check(
      'profil: admin A recoit sa ferme nommee',
      profilA.status === 200 &&
        profilA.json?.ferme?.id === fermeA &&
        profilA.json?.ferme?.nom === `VERIF-A-${ts}` &&
        profilA.json?.ferme_id === fermeA,
      JSON.stringify(profilA.json?.ferme),
    );

    // ------------------------------------------------------------- donnees A
    const clientA = await req('POST', '/clients', {
      token: tokenA,
      body: { nom: clientAName, type_client: 'menage' },
    });
    check('clients: creation dans A', clientA.status === 201, clientA.status);
    const clientAId: string = clientA.json.id;

    const clientB = await req('POST', '/clients', {
      token: tokenB,
      body: { nom: `ClientVerifB${suffix}`, type_client: 'restaurant' },
    });
    check('clients: creation dans B', clientB.status === 201, clientB.status);
    const clientBId: string = clientB.json.id;

    const cycleA = await req('POST', '/cycles', {
      token: tokenA,
      body: {
        date_reception: '2026-12-01',
        effectif_initial: 100,
        cout_achat_poussins: 500,
        created_by: adminBId, // falsification : doit etre ignoree
      },
    });
    check('cycles: creation dans A', cycleA.status === 201 && cycleA.json?.numero_cycle === 1, cycleA.status);
    check(
      'cycles: created_by falsifie ignore (auteur reel)',
      cycleA.json?.created_by === adminAId,
      cycleA.json?.created_by,
    );
    const cycleAId: string = cycleA.json.id;

    const cycleB = await req('POST', '/cycles', {
      token: tokenB,
      body: { date_reception: '2026-12-02', effectif_initial: 50, cout_achat_poussins: 300 },
    });
    check(
      'cycles: numerotation par ferme (B redemarre a 1)',
      cycleB.status === 201 && cycleB.json?.numero_cycle === 1,
      cycleB.json?.numero_cycle ?? cycleB.status,
    );
    const cycleBId: string = cycleB.json.id;

    const stockA = await req('POST', '/stocks', {
      token: tokenA,
      body: {
        cycle_id: cycleAId,
        type_stock: 'aliment',
        sens: 'entree',
        quantite: 10,
        unite: 'kg',
        cout: 1000,
        date: today,
      },
    });
    check('stocks: entree dans A', stockA.status === 201, stockA.status);

    const mortA = await req('POST', '/mortalites', {
      token: tokenA,
      body: { cycle_id: cycleAId, date: today, nombre: 2, cause: 'verification' },
    });
    check('sante: mortalite dans A', mortA.status === 201, mortA.status);
    const mortAId: string = mortA.json.id;

    const vaccA = await req('POST', '/vaccinations', {
      token: tokenA,
      body: { cycle_id: cycleAId, produit: 'Vaccin verif', date_prevue: today },
    });
    check('vaccinations: creation dans A', vaccA.status === 201, vaccA.status);
    const vaccAId: string = vaccA.json.id;

    const vaccQte0 = await req('PUT', `/vaccinations/${vaccAId}`, {
      token: tokenA,
      body: { quantite_utilisee: 0 },
    });
    check('vaccinations: quantite_utilisee 0 -> 400', vaccQte0.status === 400, vaccQte0.status);
    const vaccQteNeg = await req('PUT', `/vaccinations/${vaccAId}`, {
      token: tokenA,
      body: { quantite_utilisee: -1 },
    });
    check('vaccinations: quantite_utilisee -1 -> 400', vaccQteNeg.status === 400, vaccQteNeg.status);
    const vaccCreateNeg = await req('POST', '/vaccinations', {
      token: tokenA,
      body: {
        cycle_id: cycleAId,
        produit: 'Vaccin verif',
        date_prevue: today,
        quantite_utilisee: -5,
      },
    });
    check('vaccinations: creation quantite_utilisee negative -> 400', vaccCreateNeg.status === 400, vaccCreateNeg.status);

    const peseeA = await req('POST', `/cycles/${cycleAId}/pesees`, {
      token: tokenA,
      body: { semaine: 1, poids_moyen_kg: 0.5, date_pesee: today },
    });
    check('weighings: pesee dans A', peseeA.status === 201, peseeA.status);

    const venteA = await req('POST', '/ventes', {
      token: tokenA,
      body: {
        cycle_id: cycleAId,
        client_id: clientAId,
        quantite: 1,
        prix_unitaire: 5000,
        date: today,
        mode_paiement: 'especes',
        statut_paiement: 'paye',
      },
    });
    check('ventes: creation dans A', venteA.status === 201, venteA.status);
    const venteAId: string = venteA.json.id;

    const depA = await req('POST', '/depenses', {
      token: tokenA,
      body: { cycle_id: cycleAId, categorie: 'aliments', montant: 1500, date: today },
    });
    check('finances: depense dans A', depA.status === 201, depA.status);
    const depAId: string = depA.json.id;

    const risqueA = await req('POST', '/risques', {
      token: tokenA,
      body: { categorie: 'sanitaire', description: `Risque verif ${suffix}` },
    });
    check('risques: creation dans A', risqueA.status === 201, [risqueA.status, risqueA.text]);
    const risqueAId: string = risqueA.json.id;

    const prodA = await req('POST', '/produits-veterinaires', {
      token: tokenA,
      body: {
        nom: `ProduitVerif${suffix}`,
        type_produit: 'vaccin',
        quantite_stock: 1,
        seuil_alerte: 5,
        unite: 'dose',
        cycle_id: cycleAId,
      },
    });
    check('produits-veterinaires: creation dans A', prodA.status === 201, prodA.status);
    const prodAId: string = prodA.json.id;

    const prodB = await req('POST', '/produits-veterinaires', {
      token: tokenB,
      body: {
        nom: `ProduitVerifB${suffix}`,
        type_produit: 'vaccin',
        quantite_stock: 5,
        unite: 'dose',
      },
    });
    check('produits-veterinaires: creation dans B', prodB.status === 201, prodB.status);
    const prodBId: string = prodB.json.id;

    const paramA = await req('POST', '/parametrages', { token: tokenA });
    check('parametrages: creation dans A', paramA.status === 201 && paramA.json?.ferme_id === fermeA, [paramA.status, paramA.text]);
    const paramAId: string = paramA.json.id;

    const remiseA = await req('PUT', '/remises/mode', {
      token: tokenA,
      body: { mode: 'volume' },
    });
    check('remises: mode dans A', remiseA.status === 200, remiseA.status);

    const conflitA = await req('POST', '/conflits', {
      token: tokenA,
      body: [{ entity: 'verif', recordId: `rec-${suffix}`, field: 'champ', localValue: 1, serverValue: 2 }],
    });
    check('conflits: enregistrement dans A', conflitA.status === 201, conflitA.status);

    // Alerte creee par le job dans A uniquement.
    const jobA = await req('POST', '/jobs/verifications/run', { token: tokenA });
    check('jobs: execution dans A', jobA.status === 201, jobA.status);
    const alertesA = await req('GET', '/alertes', { token: tokenA });
    const alerteAId: string | undefined = alertesA.json?.[0]?.id;
    check('alertes: alerte creee dans A', alertesA.status === 200 && !!alerteAId, JSON.stringify(alertesA.json?.length));

    // ------------------------------------------------------- refus depuis B
    const usersB = await req('GET', '/utilisateurs', { token: tokenB });
    check(
      'utilisateurs: B ne voit que sa ferme',
      usersB.status === 200 && Array.isArray(usersB.json) && usersB.json.every((u: any) => u.ferme_id === fermeB),
      usersB.status,
    );
    check('utilisateurs: B ne lit pas l admin A', (await req('GET', `/utilisateurs/${adminAId}`, { token: tokenB })).status === 404);
    check('utilisateurs: B ne modifie pas l admin A', (await req('PATCH', `/utilisateurs/${adminAId}`, { token: tokenB, body: { nom: 'Pirate' } })).status === 404);
    check('utilisateurs: B ne supprime pas l admin A', (await req('DELETE', `/utilisateurs/${adminAId}`, { token: tokenB })).status === 404);

    const clientsB = await req('GET', '/clients', { token: tokenB });
    check('clients: B ne voit pas le client A', clientsB.status === 200 && clientsB.json.every((c: any) => c.id !== clientAId), clientsB.status);
    check('clients: B ne lit pas le client A', (await req('GET', `/clients/${clientAId}`, { token: tokenB })).status === 404);
    check('clients: B ne modifie pas le client A', (await req('PUT', `/clients/${clientAId}`, { token: tokenB, body: { nom: 'Pirate' } })).status === 404);
    check('clients: B ne supprime pas le client A', (await req('DELETE', `/clients/${clientAId}`, { token: tokenB })).status === 404);
    check('clients: A voit son client', (await req('GET', `/clients/${clientAId}`, { token: tokenA })).status === 200);

    const cyclesB = await req('GET', '/cycles', { token: tokenB });
    check('cycles: B ne voit que sa ferme', cyclesB.status === 200 && cyclesB.json.every((c: any) => c.ferme_id === fermeB), cyclesB.status);
    check('cycles: B ne lit pas le cycle A', (await req('GET', `/cycles/${cycleAId}`, { token: tokenB })).status === 404);
    check('cycles: B ne lit pas les stats A', (await req('GET', `/cycles/${cycleAId}/stats`, { token: tokenB })).status === 404);
    check('cycles: B ne lit pas les finances A', (await req('GET', `/cycles/${cycleAId}/finances`, { token: tokenB })).status === 404);
    check('cycles: B ne lit pas la performance A', (await req('GET', `/cycles/${cycleAId}/performance`, { token: tokenB })).status === 404);
    check('cycles: B ne lit pas la verification de cloture A', (await req('GET', `/cycles/${cycleAId}/verification-cloture`, { token: tokenB })).status === 404);
    check('cycles: B ne modifie pas le cycle A', (await req('PATCH', `/cycles/${cycleAId}`, { token: tokenB, body: { effectif_initial: 1 } })).status === 404);
    check('cycles: B ne change pas la phase A', (await req('PATCH', `/cycles/${cycleAId}/phase`, { token: tokenB, body: { phase: 'finition' } })).status === 404);
    check('cycles: B ne cloture pas le cycle A', (await req('POST', `/cycles/${cycleAId}/cloture`, { token: tokenB })).status === 404);

    check('stocks: B ne lit pas les stocks A', (await req('GET', `/cycles/${cycleAId}/stocks`, { token: tokenB })).status === 404);
    check('stocks: B n ecrit pas dans le cycle A', (await req('POST', '/stocks', { token: tokenB, body: { cycle_id: cycleAId, type_stock: 'aliment', sens: 'entree', quantite: 1, date: today } })).status === 404);
    check(
      'stocks: transfert B->A refuse (cible autre ferme)',
      (await req('POST', '/stocks/transfert', { token: tokenB, body: { source_cycle_id: cycleBId, cible_cycle_id: cycleAId, type_stock: 'aliment', quantite: 1 } })).status === 404,
    );

    check('sante: B ne lit pas les mortalites A', (await req('GET', `/cycles/${cycleAId}/mortalites`, { token: tokenB })).status === 404);
    check('sante: B ne lit pas la mortalite A', (await req('GET', `/mortalites/${mortAId}`, { token: tokenB })).status === 404);
    check('sante: B ne supprime pas la mortalite A', (await req('DELETE', `/mortalites/${mortAId}`, { token: tokenB })).status === 404);
    check('sante: B n ecrit pas dans le cycle A', (await req('POST', '/mortalites', { token: tokenB, body: { cycle_id: cycleAId, date: today, nombre: 1 } })).status === 404);

    const vaccsB = await req('GET', '/vaccinations', { token: tokenB });
    check('vaccinations: B ne voit pas celles de A', vaccsB.status === 200 && vaccsB.json.every((v: any) => v.id !== vaccAId), vaccsB.status);
    check('vaccinations: B ne lit pas la vaccination A', (await req('GET', `/vaccinations/${vaccAId}`, { token: tokenB })).status === 404);
    check('vaccinations: B ne modifie pas la vaccination A', (await req('PUT', `/vaccinations/${vaccAId}`, { token: tokenB, body: { notes: 'Pirate' } })).status === 404);
    check('vaccinations: B ne supprime pas la vaccination A', (await req('DELETE', `/vaccinations/${vaccAId}`, { token: tokenB })).status === 404);
    check('vaccinations: B n ecrit pas dans le cycle A', (await req('POST', '/vaccinations', { token: tokenB, body: { cycle_id: cycleAId, produit: 'x', date_prevue: today } })).status === 404);

    const ventesB = await req('GET', '/ventes', { token: tokenB });
    check('ventes: B ne voit pas la vente A', ventesB.status === 200 && ventesB.json.every((v: any) => v.id !== venteAId), ventesB.status);
    check('ventes: B ne lit pas la vente A', (await req('GET', `/ventes/${venteAId}`, { token: tokenB })).status === 404);
    check('ventes: B ne modifie pas la vente A', (await req('PUT', `/ventes/${venteAId}`, { token: tokenB, body: { quantite: 1 } })).status === 404);
    check('ventes: B ne supprime pas la vente A', (await req('DELETE', `/ventes/${venteAId}`, { token: tokenB })).status === 404);
    check('ventes: B ne lit pas les ventes du cycle A', (await req('GET', `/cycles/${cycleAId}/ventes`, { token: tokenB })).status === 404);
    check(
      'ventes: B n ecrit pas dans le cycle A',
      (await req('POST', '/ventes', { token: tokenB, body: { cycle_id: cycleAId, client_id: clientBId, quantite: 1, prix_unitaire: 100, date: today, mode_paiement: 'especes', statut_paiement: 'paye' } })).status === 404,
    );

    check('finances: B ne lit pas les depenses du cycle A', (await req('GET', `/cycles/${cycleAId}/depenses`, { token: tokenB })).status === 404);
    check('finances: B ne lit pas la depense A', (await req('GET', `/depenses/${depAId}`, { token: tokenB })).status === 404);
    check('finances: B ne modifie pas la depense A', (await req('PUT', `/depenses/${depAId}`, { token: tokenB, body: { montant: 1 } })).status === 404);
    check('finances: B ne supprime pas la depense A', (await req('DELETE', `/depenses/${depAId}`, { token: tokenB })).status === 404);
    check('finances: B n ecrit pas dans le cycle A', (await req('POST', '/depenses', { token: tokenB, body: { cycle_id: cycleAId, categorie: 'aliments', montant: 1, date: today } })).status === 404);

    const prodsB = await req('GET', '/produits-veterinaires', { token: tokenB });
    check('produits-veterinaires: B ne voit pas celui de A', prodsB.status === 200 && prodsB.json.every((p: any) => p.id !== prodAId), prodsB.status);
    check('produits-veterinaires: B ne lit pas le produit A', (await req('GET', `/produits-veterinaires/${prodAId}`, { token: tokenB })).status === 404);
    check('produits-veterinaires: B ne modifie pas le produit A', (await req('PUT', `/produits-veterinaires/${prodAId}`, { token: tokenB, body: { nom: 'Pirate' } })).status === 404);
    check('produits-veterinaires: B n utilise pas le stock A', (await req('POST', `/produits-veterinaires/${prodAId}/utiliser`, { token: tokenB, body: { quantite: 1 } })).status === 404);
    check('produits-veterinaires: B ne supprime pas le produit A', (await req('DELETE', `/produits-veterinaires/${prodAId}`, { token: tokenB })).status === 404);

    // ---------------------- utiliserStock : validation et concurrence
    const utilisationsInvalides: Array<[string, unknown]> = [
      ['0', 0],
      ['-1', -1],
      ['"abc"', 'abc'],
      ['> stock', 2],
    ];
    for (const [label, quantite] of utilisationsInvalides) {
      const resultat = await req('POST', `/produits-veterinaires/${prodAId}/utiliser`, {
        token: tokenA,
        body: { quantite },
      });
      check(`utiliserStock: ${label} -> 400`, resultat.status === 400, resultat.status);
    }
    const usageValide = await req('POST', `/produits-veterinaires/${prodAId}/utiliser`, {
      token: tokenA,
      body: { quantite: 1 },
    });
    check(
      'utiliserStock: quantite valide -> stock 0',
      usageValide.status === 201 && Number(usageValide.json?.quantite_stock) === 0,
      [usageValide.status, usageValide.json?.quantite_stock],
    );

    const prodConcurrence = await req('POST', '/produits-veterinaires', {
      token: tokenA,
      body: {
        nom: `ProduitConc${suffix}`,
        type_produit: 'vaccin',
        quantite_stock: 1,
        unite: 'dose',
      },
    });
    const prodConcId: string = prodConcurrence.json.id;
    const [usage1, usage2] = await Promise.all([
      req('POST', `/produits-veterinaires/${prodConcId}/utiliser`, { token: tokenA, body: { quantite: 1 } }),
      req('POST', `/produits-veterinaires/${prodConcId}/utiliser`, { token: tokenA, body: { quantite: 1 } }),
    ]);
    const statuts = [usage1.status, usage2.status].sort();
    check(
      'utiliserStock: concurrence, un seul succes',
      statuts[0] === 201 && statuts[1] === 400,
      statuts.join(','),
    );
    const prodConcRelu = await req('GET', `/produits-veterinaires/${prodConcId}`, { token: tokenA });
    check(
      'utiliserStock: stock final 0 apres concurrence',
      Number(prodConcRelu.json?.quantite_stock) === 0,
      prodConcRelu.json?.quantite_stock,
    );

    const risquesB = await req('GET', '/risques', { token: tokenB });
    check('risques: B ne voit pas celui de A', risquesB.status === 200 && risquesB.json.every((r: any) => r.id !== risqueAId), risquesB.status);
    check('risques: B ne lit pas le risque A', (await req('GET', `/risques/${risqueAId}`, { token: tokenB })).status === 404);
    check('risques: B ne modifie pas le risque A', (await req('PUT', `/risques/${risqueAId}`, { token: tokenB, body: { actif: false } })).status === 404);
    check('risques: B ne supprime pas le risque A', (await req('DELETE', `/risques/${risqueAId}`, { token: tokenB })).status === 404);

    const paramsB = await req('GET', '/parametrages', { token: tokenB });
    check('parametrages: B ne voit pas celui de A', paramsB.status === 200 && paramsB.json?.id !== paramAId, paramsB.status);
    check('parametrages: B ne modifie pas celui de A', (await req('PATCH', `/parametrages/${paramAId}`, { token: tokenB, body: { seuil_stock_bas_jours: 99 } })).status === 404);

    const remiseModeB = await req('GET', '/remises/mode', { token: tokenB });
    check(
      'remises: B garde son propre mode',
      remiseModeB.status === 200 && (remiseModeB.json === 'aucun' || remiseModeB.text.trim() === 'aucun'),
      [remiseModeB.status, remiseModeB.text],
    );

    if (alerteAId) {
      const alertesB = await req('GET', '/alertes', { token: tokenB });
      check('alertes: B ne voit pas celle de A', alertesB.status === 200 && alertesB.json.every((a: any) => a.id !== alerteAId), alertesB.status);
      check('alertes: B ne lit pas l alerte A', (await req('GET', `/alertes/${alerteAId}`, { token: tokenB })).status === 404);
      check('alertes: B ne resout pas l alerte A', (await req('PATCH', `/alertes/${alerteAId}/resoudre`, { token: tokenB })).status === 404);
      check('alertes: B ne supprime pas l alerte A', (await req('DELETE', `/alertes/${alerteAId}`, { token: tokenB })).status === 404);
    }

    const validationsB = await req('GET', '/validations/a-valider', { token: tokenB });
    check(
      'validations: B ne voit rien de A',
      validationsB.status === 200 && !JSON.stringify(validationsB.json).includes(cycleAId),
      validationsB.status,
    );

    const conflitsB = await req('GET', '/conflits', { token: tokenB });
    check('conflits: B ne voit pas ceux de A', conflitsB.status === 200 && conflitsB.json.length === 0, conflitsB.status);

    const rechercheB = await req('GET', `/recherche?q=${encodeURIComponent(clientAName)}`, { token: tokenB });
    check('recherche: B ne trouve pas le client A', rechercheB.status === 200 && rechercheB.json.clients.length === 0, JSON.stringify(rechercheB.json?.clients?.length));
    const rechercheA = await req('GET', `/recherche?q=${encodeURIComponent(clientAName)}`, { token: tokenA });
    check('recherche: A trouve son client', rechercheA.status === 200 && rechercheA.json.clients.length === 1, JSON.stringify(rechercheA.json?.clients?.length));

    const notifB = await req('GET', '/notifications', { token: tokenB });
    check('notifications: B ne recoit rien de A', notifB.status === 200 && !JSON.stringify(notifB.json).includes(cycleAId), notifB.status);

    const exportClientsB = await req('GET', '/export/clients', { token: tokenB });
    check('export: clients de B sans client A', exportClientsB.status === 200 && !exportClientsB.text.includes(clientAId), exportClientsB.status);
    const exportVentesB = await req('GET', '/export/ventes', { token: tokenB });
    check('export: ventes de B sans vente A', exportVentesB.status === 200 && !exportVentesB.text.includes(venteAId), exportVentesB.status);
    const exportClientsA = await req('GET', '/export/clients', { token: tokenA });
    check('export: clients de A contient son client', exportClientsA.status === 200 && exportClientsA.text.includes(clientAId), exportClientsA.status);

    check('rapports: B ne genere pas le rapport du cycle A', (await req('GET', `/rapports/cycle/${cycleAId}/html`, { token: tokenB })).status === 404);
    check('rapports: B ne genere pas la facture A', (await req('GET', `/rapports/facture/${venteAId}/html`, { token: tokenB })).status === 404);

    // ---------------------- injections, FK et allowlists de mise a jour
    const venteClientB = await req('PUT', `/ventes/${venteAId}`, {
      token: tokenA,
      body: { client_id: clientBId },
    });
    check('injection FK: vente A avec client B refusee (404)', venteClientB.status === 404, venteClientB.status);
    const venteCycleB = await req('PUT', `/ventes/${venteAId}`, {
      token: tokenA,
      body: { cycle_id: cycleBId },
    });
    check('injection FK: vente A deplacee vers cycle B refusee (404)', venteCycleB.status === 404, venteCycleB.status);
    const vaccCycleB = await req('PUT', `/vaccinations/${vaccAId}`, {
      token: tokenA,
      body: { cycle_id: cycleBId },
    });
    check('injection FK: vaccination A deplacee vers cycle B refusee (404)', vaccCycleB.status === 404, vaccCycleB.status);
    const vaccProduitB = await req('PUT', `/vaccinations/${vaccAId}`, {
      token: tokenA,
      body: { produit_id: prodBId },
    });
    check('injection FK: vaccination A vers produit B refusee (404)', vaccProduitB.status === 404, vaccProduitB.status);
    const prodCycleB = await req('PUT', `/produits-veterinaires/${prodAId}`, {
      token: tokenA,
      body: { cycle_id: cycleBId },
    });
    check('injection FK: produit A deplace vers cycle B refuse (404)', prodCycleB.status === 404, prodCycleB.status);
    const depCycleB = await req('PUT', `/depenses/${depAId}`, {
      token: tokenA,
      body: { cycle_id: cycleBId },
    });
    check('injection FK: depense A deplacee vers cycle B refusee (404)', depCycleB.status === 404, depCycleB.status);
    const stockCycleB = await req('POST', '/stocks', {
      token: tokenA,
      body: { cycle_id: cycleBId, type_stock: 'aliment', sens: 'entree', quantite: 1, date: today },
    });
    check('injection FK: stock A dans cycle B refuse (404)', stockCycleB.status === 404, stockCycleB.status);
    const mortCycleB = await req('POST', '/mortalites', {
      token: tokenA,
      body: { cycle_id: cycleBId, date: today, nombre: 1 },
    });
    check('injection FK: mortalite A dans cycle B refusee (404)', mortCycleB.status === 404, mortCycleB.status);
    const peseeCycleB = await req('POST', `/cycles/${cycleBId}/pesees`, {
      token: tokenA,
      body: { semaine: 2, poids_moyen_kg: 0.6, date_pesee: today },
    });
    check('injection FK: pesee A dans cycle B refusee (404)', peseeCycleB.status === 404, peseeCycleB.status);
    const venteClientBAttach = await req('POST', '/ventes', {
      token: tokenA,
      body: {
        cycle_id: cycleAId,
        client_id: clientBId,
        quantite: 1,
        prix_unitaire: 100,
        date: today,
        mode_paiement: 'especes',
        statut_paiement: 'paye',
      },
    });
    check('injection FK: vente A avec client B refusee (404)', venteClientBAttach.status === 404, venteClientBAttach.status);

    const clientFermeInjectee = await req('POST', '/clients', {
      token: tokenA,
      body: { nom: `Inject${suffix}`, type_client: 'menage', ferme_id: fermeB },
    });
    check('ferme_id injecte a la creation -> 400', clientFermeInjectee.status === 400, clientFermeInjectee.status);
    const patchFermeInjectee = await req('PUT', `/clients/${clientAId}`, {
      token: tokenA,
      body: { ferme_id: fermeB },
    });
    check('ferme_id injecte a la mise a jour -> 400', patchFermeInjectee.status === 400, patchFermeInjectee.status);
    const cycleFermeInjectee = await req('POST', '/cycles', {
      token: tokenA,
      body: {
        date_reception: '2026-12-03',
        effectif_initial: 10,
        cout_achat_poussins: 100,
        ferme_id: fermeB,
      },
    });
    check('ferme_id injecte sur un cycle -> 400', cycleFermeInjectee.status === 400, cycleFermeInjectee.status);

    const patchClient = await req('PUT', `/clients/${clientAId}`, {
      token: tokenA,
      body: { notes: 'maj verif' },
    });
    check('clients: mise a jour valide', patchClient.status === 200, patchClient.status);
    const clientRelu = await req('GET', `/clients/${clientAId}`, { token: tokenA });
    check(
      'clients: updated_by reste l admin A',
      clientRelu.json?.updatedBy?.id === adminAId,
      clientRelu.json?.updatedBy?.id,
    );

    // ---------------------- validation explicite des corps (HAUTE-S3)
    const loginInvalide = await req('POST', '/auth/connexion', {
      body: { email: 'pas-un-email', mot_de_passe: 'x' },
    });
    check('validation: connexion email invalide -> 400', loginInvalide.status === 400, loginInvalide.status);
    const inscriptionEmail = await req('POST', '/auth/inscription', {
      body: { nom_ferme: 'X', nom: 'X', email: 'pas-un-email', mot_de_passe: 'MotDePasseTest1' },
    });
    check('validation: inscription email invalide -> 400', inscriptionEmail.status === 400, inscriptionEmail.status);
    const inscriptionMdp = await req('POST', '/auth/inscription', {
      body: {
        nom_ferme: 'X',
        nom: 'X',
        email: `verif-court-${ts}@avipoul.local`,
        mot_de_passe: 'court',
      },
    });
    check('validation: inscription mot de passe court -> 400', inscriptionMdp.status === 400, inscriptionMdp.status);
    const inscriptionChamp = await req('POST', '/auth/inscription', {
      body: {
        nom_ferme: 'X',
        nom: 'X',
        email: `verif-champ-${ts}@avipoul.local`,
        mot_de_passe: 'MotDePasseTest1',
        role: 'superadmin',
      },
    });
    check('validation: inscription champ inconnu -> 400', inscriptionChamp.status === 400, inscriptionChamp.status);
    const clientSansNom = await req('POST', '/clients', {
      token: tokenA,
      body: { type_client: 'menage' },
    });
    check('validation: client sans nom -> 400', clientSansNom.status === 400, clientSansNom.status);
    const patchChampInconnu = await req('PUT', `/clients/${clientAId}`, {
      token: tokenA,
      body: { champ_inconnu: 1 },
    });
    check('validation: champ inconnu en mise a jour -> 400', patchChampInconnu.status === 400, patchChampInconnu.status);

    const deviceId = `verif-device-${suffix}`;
    const hbA = await req('POST', '/sync/heartbeat', { token: tokenA, body: { deviceId, pending: 0 } });
    check('sync: heartbeat A', hbA.status === 201 && hbA.json?.ferme_id === fermeA, hbA.status);
    const hbB = await req('POST', '/sync/heartbeat', { token: tokenB, body: { deviceId, pending: 0 } });
    check('sync: B ne detourne pas l appareil de A', hbB.status === 403, hbB.status);

    check('employe: /utilisateurs refuse', (await req('GET', '/utilisateurs', { token: tokenEmpA })).status === 403);
    check('employe: /superadmin refuse', (await req('GET', '/superadmin/overview', { token: tokenEmpA })).status === 403);

    // ------------------------------------------------------------- support
    const loginSa = await req('POST', '/auth/connexion', {
      body: {
        email: process.env.SUPERADMIN_EMAIL,
        mot_de_passe: process.env.SUPERADMIN_PASSWORD,
      },
    });
    check('superadmin: connexion', loginSa.status === 201, loginSa.status);
    const tokenSa: string = loginSa.json.token;
    const profilSa = await req('GET', '/auth/profil', { token: tokenSa });
    check(
      'profil: superadmin sans ferme',
      profilSa.status === 200 && profilSa.json?.ferme === null && profilSa.json?.ferme_id === null,
      JSON.stringify({ ferme: profilSa.json?.ferme, ferme_id: profilSa.json?.ferme_id }),
    );
    const motif = `Verification multi-fermes ${suffix}`;
    const supportA = await req('POST', `/superadmin/fermes/${fermeA}/support-access`, {
      token: tokenSa,
      body: { motif, section: 'cycles' },
    });
    const supportB = await req('POST', `/superadmin/fermes/${fermeB}/support-access`, {
      token: tokenSa,
      body: { motif, section: 'cycles' },
    });
    check(
      'support: chaque ferme ne montre que ses cycles',
      supportA.status === 201 &&
        supportB.status === 201 &&
        supportA.json.data.every((c: any) => c.ferme_id === fermeA) &&
        supportB.json.data.every((c: any) => c.ferme_id === fermeB),
      JSON.stringify({ a: supportA.json?.data?.length, b: supportB.json?.data?.length }),
    );
    check(
      'support: donnees sans secret',
      !/password_hash|"password"|"token"/.test(JSON.stringify(supportA.json)),
    );
    const audit = await req('GET', '/superadmin/support/audit', { token: tokenSa });
    check(
      'support: consultations journalisees',
      audit.status === 200 && audit.json.filter((e: any) => e.motif === motif).length === 2,
      audit.status,
    );
  } finally {
    // ------------------------------------------------------------- nettoyage
    if (fermeIds.length > 0) {
      const replacements = { ids: fermeIds };
      const deletes = [
        `delete from support_audit_logs where ferme_id in (:ids)`,
        `delete from devices where ferme_id in (:ids)`,
        `delete from conflits where ferme_id in (:ids)`,
        `delete from remises_configuration where ferme_id in (:ids)`,
        `delete from parametrages where ferme_id in (:ids)`,
        `delete from produits_veterinaires where ferme_id in (:ids)`,
        `delete from alertes where ferme_id in (:ids)`,
        `delete from risques where ferme_id in (:ids)`,
        `delete from clients where ferme_id in (:ids)`,
        `delete from cycles where ferme_id in (:ids)`,
        `delete from users where ferme_id in (:ids)`,
        `delete from fermes where id in (:ids)`,
      ];
      for (const sql of deletes) {
        await sequelize.query(sql, { replacements });
      }
      const restants = await sequelize.query(
        `select count(*)::int as n from fermes where id in (:ids)`,
        { replacements, type: 'SELECT' as any },
      );
      const n = (restants as any[])[0]?.n ?? 0;
      if (n === 0) {
        console.log('OK    nettoyage: fermes de verification supprimees');
      } else {
        failures++;
        console.log(`ECHEC nettoyage: ${n} ferme(s) de verification restante(s)`);
      }
    }
    await app.close();
  }

  console.log(
    failures === 0
      ? `\nMULTI-FERMES: ${checksCount} controles OK`
      : `\nMULTI-FERMES: ${failures} echec(s) sur ${checksCount} controles`,
  );
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'erreur inconnue';
  const sanitized = message
    .split(process.env.DATABASE_URL ?? '\u0000')
    .join('***')
    .replace(/\/\/[^@/\s]+@/g, '//***@')
    .replace(/[\r\n]+/g, ' ');
  console.error(`[verify-multi-fermes] Echec : ${sanitized}`);
  process.exitCode = 1;
});
