import { Controller, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';
import { Response } from 'express';
import { InjectConnection } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { AppLogger } from '../logger/logger.service.js';
import { safeFilename } from '../common/safe-log.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { requireFermeId } from '../common/ferme-scope.js';
import {
  PdfServiceError,
  PdfServiceTimeoutError,
  postJsonToPdfService,
  readHtmlResponse,
  readPdfResponse,
} from './pdf-client.js';

const PDF_SERVICE_URL = process.env.PDF_SERVICE_URL || 'http://localhost:8000';
const PDF_UNAVAILABLE = "Le service de génération PDF n'est pas disponible";
const HTML_UNAVAILABLE = "Le service de rendu HTML n'est pas disponible";
const PDF_TIMEOUT_MESSAGE = "Le service de génération PDF n'a pas répondu à temps";
const HTML_TIMEOUT_MESSAGE = "Le service de rendu HTML n'a pas répondu à temps";

@Controller('rapports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RapportsController {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  /**
   * Relaie une requete PDF sans jamais renvoyer le corps d'erreur du service
   * externe : message generique + errorId (header) correle aux logs assainis.
   */
  private async forwardPdf(
    res: Response,
    route: string,
    payload: unknown,
    filename: string,
  ): Promise<void> {
    const errorId = randomUUID();
    try {
      const response = await postJsonToPdfService(PDF_SERVICE_URL, route, payload);
      const pdf = await readPdfResponse(response);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${safeFilename(filename, 'document')}.pdf"`,
      });
      res.send(pdf);
    } catch (error) {
      this.sendExternalError(
        res,
        errorId,
        'PDF',
        route,
        error,
        PDF_UNAVAILABLE,
        PDF_TIMEOUT_MESSAGE,
      );
    }
  }

  private async forwardHtml(res: Response, route: string, payload: unknown): Promise<void> {
    const errorId = randomUUID();
    try {
      const response = await postJsonToPdfService(PDF_SERVICE_URL, route, payload);
      const html = await readHtmlResponse(response);
      res.set({ 'Content-Type': 'text/html; charset=utf-8' });
      res.send(html);
    } catch (error) {
      this.sendExternalError(
        res,
        errorId,
        'HTML',
        route,
        error,
        HTML_UNAVAILABLE,
        HTML_TIMEOUT_MESSAGE,
      );
    }
  }

  private sendExternalError(
    res: Response,
    errorId: string,
    kind: 'PDF' | 'HTML',
    route: string,
    error: unknown,
    unavailableMessage: string,
    timeoutMessage: string,
  ): void {
    const timedOut = error instanceof PdfServiceTimeoutError;
    // Seul un message interne maitrise est journalise ; le client recoit
    // un texte generique et l'errorId pour la correlation.
    const reason = error instanceof PdfServiceError ? error.message : 'erreur inconnue';
    AppLogger.error(`[${errorId}] Échec ${kind} (${route}) : ${reason}`, undefined, 'Rapports');
    res.set({ 'X-Error-Id': errorId });
    res.status(timedOut ? 504 : 503).send(timedOut ? timeoutMessage : unavailableMessage);
  }

  private async buildPayload(id: string, fermeId: string) {
    const cycles = await this.sequelize.query(
      `SELECT * FROM cycles WHERE id = :id AND ferme_id = :fermeId LIMIT 1`,
      { replacements: { id, fermeId }, type: 'SELECT' },
    );
    const cycle = (cycles as any[])[0];

    if (!cycle) return null;

    const mortalites = await this.sequelize.query(
      `SELECT * FROM mortalites WHERE cycle_id = :id ORDER BY date ASC`,
      { replacements: { id }, type: 'SELECT' },
    );

    const peseesRaw = await this.sequelize.query(
      `SELECT * FROM pesees_hebdomadaires WHERE cycle_id = :id ORDER BY semaine ASC`,
      { replacements: { id }, type: 'SELECT' },
    );

    const depenses = await this.sequelize.query(
      `SELECT * FROM depenses WHERE cycle_id = :id ORDER BY date ASC`,
      { replacements: { id }, type: 'SELECT' },
    );

    const ventesRaw = await this.sequelize.query(
      `SELECT v.date, v.quantite, v.prix_unitaire, v.remise, v.mode_paiement, v.statut_paiement,
              c.nom AS client_nom, c.type_client AS client_type_client
       FROM ventes v
       LEFT JOIN clients c ON v.client_id = c.id
       WHERE v.cycle_id = :id
       ORDER BY v.date ASC`,
      { replacements: { id }, type: 'SELECT' },
    );

    const ventes = (ventesRaw as any[]).map((v) => ({
      date: v.date,
      quantite: Number(v.quantite),
      prix_unitaire: Number(v.prix_unitaire),
      remise: Number(v.remise) || 0,
      mode_paiement: v.mode_paiement,
      statut_paiement: v.statut_paiement,
      client: v.client_nom
        ? { nom: v.client_nom, type_client: v.client_type_client }
        : null,
    }));

    const totalDepenses = (depenses as any[]).reduce((sum, d) => sum + Number(d.montant), 0);
    const totalVentes = ventes.reduce((sum, v) => sum + (v.quantite * v.prix_unitaire - v.remise), 0);
    const totalQuantite = ventes.reduce((sum, v) => sum + v.quantite, 0);
    const effectifInitial = Number(cycle.effectif_initial) || 0;
    const coutAchatPoussins = Number(cycle.cout_achat_poussins) || 0;
    const coutPoussins = coutAchatPoussins * effectifInitial;
    const coutTotal = coutPoussins + totalDepenses;
    const marge = totalVentes - coutTotal;
    const totalMortalite = (mortalites as any[]).reduce((sum, m) => sum + Number(m.nombre), 0);
    const effectifVivant = effectifInitial - totalMortalite;
    const coutRevientParPoulet = effectifVivant > 0 ? coutTotal / effectifVivant : 0;
    const parametrageRows = await this.sequelize.query(
      `SELECT prix_vente_standard FROM parametrages WHERE actif = true AND ferme_id = :fermeId LIMIT 1`,
      { replacements: { fermeId }, type: 'SELECT' },
    );
    const prixVenteStandard = Number((parametrageRows as any[])[0]?.prix_vente_standard) || 0;
    const seuilRentabilite = prixVenteStandard > 0 ? Math.ceil(coutTotal / prixVenteStandard) : 0;

    return {
      cycle: {
        numero_cycle: Number(cycle.numero_cycle),
        date_reception: cycle.date_reception,
        date_cloture: cycle.date_cloture,
        effectif_initial: effectifInitial,
        phase_courante: cycle.phase_courante,
        cout_achat_poussins: coutAchatPoussins,
        bilan_mortalite_cumulee: Number(cycle.bilan_mortalite_cumulee) || 0,
        statut: cycle.statut,
      },
      mortalites: (mortalites as any[]).map((m) => ({
        date: m.date,
        nombre: Number(m.nombre),
        type: m.type,
        cause: m.cause,
      })),
      pesees: (peseesRaw as any[]).map((p) => ({
        semaine: Number(p.semaine),
        poids_moyen_kg: Number(p.poids_moyen_kg),
        date: p.date,
        aliment_distribue_kg: Number(p.aliment_distribue_kg) || null,
        ic_hebdo: Number(p.ic_hebdo) || null,
      })),
      depenses: (depenses as any[]).map((d) => ({
        date: d.date,
        montant: Number(d.montant),
        description: d.description,
        categorie: d.categorie,
      })),
      ventes,
      total_ventes_quantite: totalQuantite,
      total_ventes_montant: totalVentes,
      bilan: {
        cout_total: Number(coutTotal.toFixed(2)),
        recettes: Number(totalVentes.toFixed(2)),
        marge: Number(marge.toFixed(2)),
        cout_revient_par_poulet: Number(coutRevientParPoulet.toFixed(2)),
        effectif_vivant: effectifVivant,
        seuil_rentabilite: seuilRentabilite,
      },
    };
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get('cycle/:id/pdf')
  async getCyclePdf(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
    @Res() res: Response,
  ) {
    const payload = await this.buildPayload(id, requireFermeId(req.user));
    if (!payload) {
      res.status(404).send('Cycle non trouvé');
      return;
    }

    if (payload.cycle.statut !== 'cloture') {
      res.status(400).send('Le PDF ne peut être généré que pour un cycle clôturé');
      return;
    }

    await this.forwardPdf(
      res,
      '/rapport-cycle',
      payload,
      `rapport-cycle-${payload.cycle.numero_cycle || id}`,
    );
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID du cycle' })
  @Get('cycle/:id/html')
  async getCycleHtml(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
    @Res() res: Response,
  ) {
    const payload = await this.buildPayload(id, requireFermeId(req.user));
    if (!payload) {
      res.status(404).send('Cycle non trouvé');
      return;
    }

    await this.forwardHtml(res, '/rapport-cycle-html', payload);
  }

  private async buildFacturePayload(venteId: string, fermeId: string) {
    const rows = await this.sequelize.query(
      `SELECT v.*, c.nom AS client_nom, c.type_client AS client_type, c.contact AS client_contact,
              c.email AS client_email, c.adresse AS client_adresse,
              cy.numero_cycle AS cycle_numero
       FROM ventes v
       LEFT JOIN clients c ON v.client_id = c.id
       LEFT JOIN cycles cy ON v.cycle_id = cy.id
       WHERE v.id = :id AND cy.ferme_id = :fermeId
       LIMIT 1`,
      { replacements: { id: venteId, fermeId }, type: 'SELECT' },
    );

    const row = (rows as any[])[0];
    if (!row) return null;

    const venteDate = new Date(row.date);
    const yyyy = venteDate.getFullYear();
    const mm = String(venteDate.getMonth() + 1).padStart(2, '0');

    const countResult = await this.sequelize.query(
      `SELECT COUNT(*)::int AS cnt FROM ventes v2
       JOIN cycles cy2 ON v2.cycle_id = cy2.id
       WHERE EXTRACT(YEAR FROM v2.date) = :year AND EXTRACT(MONTH FROM v2.date) = :month
         AND cy2.ferme_id = :fermeId`,
      { replacements: { year: yyyy, month: parseInt(mm), fermeId }, type: 'SELECT' },
    );
    const seq = ((countResult as any[])[0]?.cnt || 0);
    const numero = `FAC-${yyyy}${mm}-${String(seq).padStart(6, '0')}`;

    const dateEmission = venteDate.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const echeanceDate = new Date(venteDate);
    echeanceDate.setDate(echeanceDate.getDate() + 7);
    const dateEcheance = echeanceDate.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const quantite = Number(row.quantite);
    const prixUnitaire = Number(row.prix_unitaire);
    const sousTotal = quantite * prixUnitaire;
    const remise = Number(row.remise) || 0;
    const total = sousTotal - remise;
    const remisePct = sousTotal > 0 ? Math.round((remise / sousTotal) * 10000) / 100 : 0;

    const typeClientMap: Record<string, string> = {
      menage: 'Ménage',
      restaurant: 'Restaurant',
      hotel: 'Hôtel',
      boucherie: 'Boucherie',
      revendeur: 'Revendeur',
    };

    const categorieMap: Record<string, string> = {
      poulet_vif: 'Poulet de chair, vif',
      poulet_abattu: 'Poulet de chair abattu',
      poulet_entier: 'Poulet de chair entier',
      poulet_fermier: 'Poulet de chair fermier',
      poulet_morceaux: 'Poulet de chair en morceaux',
      poulet_cuisse: 'Cuisses de poulet',
      poulet_ailes: 'Ailes de poulet',
    };

    return {
      facture: {
        numero,
        date_emission: dateEmission,
        date_echeance: dateEcheance,
        cycle_reference: row.cycle_numero ? `Cycle #${row.cycle_numero}` : '—',
        mode_paiement: row.mode_paiement,
        statut: row.statut_paiement,
        conditions: '7 jours net',
        notes: `Total ${quantite} poulets.`,
        sous_total: sousTotal,
        remise: remise,
        remise_pct: remisePct,
        total: total,
      },
      client: {
        nom: row.client_nom || 'Client inconnu',
        type: typeClientMap[row.client_type] || row.client_type || '—',
        contact: row.client_contact || '',
        email: row.client_email || '',
        adresse: row.client_adresse || '',
      },
      articles: [
        {
          designation: categorieMap[row.categorie_produit] || 'Poulet de chair',
          quantite,
          prix_unitaire: prixUnitaire,
          total: sousTotal,
        },
      ],
    };
  }

  private async generateSuffix(year: number, month: number, fermeId: string): Promise<string> {
    const countResult = await this.sequelize.query(
      `SELECT COUNT(*)::int AS cnt FROM ventes v
       JOIN cycles cy ON v.cycle_id = cy.id
       WHERE EXTRACT(YEAR FROM v.date) = :year
         AND EXTRACT(MONTH FROM v.date) = :month
         AND cy.ferme_id = :fermeId`,
      { replacements: { year, month, fermeId }, type: 'SELECT' },
    );
    const seq = ((countResult as any[])[0]?.cnt || 0) + 1;
    if (seq <= 999999) {
      return String(seq).padStart(6, '0');
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
  }

  private async buildFactureGroupeePayload(clientId: string, cycleId: string, fermeId: string) {
    const rows = await this.sequelize.query(
      `SELECT v.*, c.nom AS client_nom, c.type_client AS client_type, c.contact AS client_contact,
              c.email AS client_email, c.adresse AS client_adresse,
              cy.numero_cycle AS cycle_numero
       FROM ventes v
       LEFT JOIN clients c ON v.client_id = c.id
       LEFT JOIN cycles cy ON v.cycle_id = cy.id
       WHERE v.client_id = :clientId AND v.cycle_id = :cycleId AND cy.ferme_id = :fermeId
       ORDER BY v.date ASC`,
      { replacements: { clientId, cycleId, fermeId }, type: 'SELECT' },
    );

    if (!(rows as any[]).length) return null;

    const row = (rows as any[])[0];
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const suffix = await this.generateSuffix(yyyy, now.getMonth() + 1, fermeId);
    const numero = `FAC-${yyyy}${mm}-${suffix}`;

    const dateEmission = now.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const echeanceDate = new Date(now);
    echeanceDate.setDate(echeanceDate.getDate() + 7);
    const dateEcheance = echeanceDate.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const ventes = (rows as any[]).map((r) => ({
      quantite: Number(r.quantite),
      prix_unitaire: Number(r.prix_unitaire),
      montant_total: Number(r.quantite) * Number(r.prix_unitaire),
      remise: Number(r.remise) || 0,
      statut_paiement: r.statut_paiement,
      date: r.date,
    }));

    const totalQuantite = ventes.reduce((sum, v) => sum + v.quantite, 0);
    const totalMontant = ventes.reduce((sum, v) => sum + v.montant_total, 0);
    const totalRemise = ventes.reduce((sum, v) => sum + v.remise, 0);
    const total = totalMontant - totalRemise;
    const remisePct = totalMontant > 0 ? Math.round((totalRemise / totalMontant) * 10000) / 100 : 0;

    const statuts = ventes.map((v) => v.statut_paiement);
    const statutGlobal = statuts.every((s) => s === 'paye') ? 'paye' : 'impaye';

    const typeClientMap: Record<string, string> = {
      menage: 'Ménage',
      restaurant: 'Restaurant',
      hotel: 'Hôtel',
      boucherie: 'Boucherie',
      revendeur: 'Revendeur',
    };

    const categorieMap: Record<string, string> = {
      poulet_vif: 'Poulet de chair, vif',
      poulet_abattu: 'Poulet de chair abattu',
      poulet_entier: 'Poulet de chair entier',
      poulet_fermier: 'Poulet de chair fermier',
      poulet_morceaux: 'Poulet de chair en morceaux',
      poulet_cuisse: 'Cuisses de poulet',
      poulet_ailes: 'Ailes de poulet',
    };

    const articles = ventes.map((v, i) => ({
      designation: categorieMap[(rows as any[])[i].categorie_produit] || 'Poulet de chair',
      quantite: v.quantite,
      prix_unitaire: v.prix_unitaire,
      total: v.montant_total,
    }));

    return {
      facture: {
        numero,
        date_emission: dateEmission,
        date_echeance: dateEcheance,
        cycle_reference: `Cycle #${row.cycle_numero || '—'}`,
        mode_paiement: row.mode_paiement,
        statut: statutGlobal,
        conditions: '7 jours net',
        notes: `Total ${totalQuantite} poulets pour ce client.`,
        sous_total: totalMontant,
        remise: totalRemise,
        remise_pct: remisePct,
        total: total,
      },
      client: {
        nom: row.client_nom || 'Client inconnu',
        type: typeClientMap[row.client_type] || row.client_type || '—',
        contact: row.client_contact || '',
        email: row.client_email || '',
        adresse: row.client_adresse || '',
      },
      articles,
    };
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'clientId', description: 'ID du client' })
  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('facture-groupee/:clientId/:cycleId/pdf')
  async getFactureGroupeePdf(
    @Param('clientId') clientId: string,
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
    @Res() res: Response,
  ) {
    const payload = await this.buildFactureGroupeePayload(
      clientId,
      cycleId,
      requireFermeId(req.user),
    );
    if (!payload) {
      res.status(404).send('Aucune vente trouvée pour ce client et ce cycle');
      return;
    }

    await this.forwardPdf(res, '/facture', payload, `facture-${payload.facture.numero}`);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'clientId', description: 'ID du client' })
  @ApiParam({ name: 'cycleId', description: 'ID du cycle' })
  @Get('facture-groupee/:clientId/:cycleId/html')
  async getFactureGroupeeHtml(
    @Param('clientId') clientId: string,
    @Param('cycleId') cycleId: string,
    @Req() req: { user: AuthenticatedUser },
    @Res() res: Response,
  ) {
    const payload = await this.buildFactureGroupeePayload(
      clientId,
      cycleId,
      requireFermeId(req.user),
    );
    if (!payload) {
      res.status(404).send('Aucune vente trouvée pour ce client et ce cycle');
      return;
    }

    await this.forwardHtml(res, '/facture-html', payload);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la vente' })
  @Get('facture/:id/pdf')
  async getFacturePdf(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
    @Res() res: Response,
  ) {
    const payload = await this.buildFacturePayload(id, requireFermeId(req.user));
    if (!payload) {
      res.status(404).send('Vente non trouvée');
      return;
    }

    await this.forwardPdf(res, '/facture', payload, `facture-${payload.facture.numero || id}`);
  }

  @Roles('admin', 'comptable')
  @ApiParam({ name: 'id', description: 'ID de la vente' })
  @Get('facture/:id/html')
  async getFactureHtml(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
    @Res() res: Response,
  ) {
    const payload = await this.buildFacturePayload(id, requireFermeId(req.user));
    if (!payload) {
      res.status(404).send('Vente non trouvée');
      return;
    }

    await this.forwardHtml(res, '/facture-html', payload);
  }
}
