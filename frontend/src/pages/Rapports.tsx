import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Box,
  Button,
  Card,
  CardBody,
  Collapse,
  Heading,
  Menu,
  MenuButton,
  MenuItem,
  Text,
  VStack,
  HStack,
  Badge,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Progress,
} from '@chakra-ui/react';
import PageLoading from '../components/PageLoading';
import TableLoading from '../components/TableLoading';
import { FiChevronDown, FiDownload, FiEye, FiChevronUp } from 'react-icons/fi';
import ScrollableMenuList from '../components/ScrollableMenuList';
import { cyclesService, Cycle } from '../services/cycles.service';
import { depensesService, Depense } from '../services/depenses.service';
import { ventesService, Vente } from '../services/ventes.service';
import { santeService, Mortalite } from '../services/sante.service';
import { stocksService, Stock } from '../services/stocks.service';
import { useAppToast } from '../components/AppToast';
import { useDownload } from '../contexts/DownloadContext';
import api from '../services/api';

const CATEGORIE_LABELS: Record<string, string> = {
  poussins: 'Poussins',
  aliments: 'Aliments',
  veterinaire: 'Vétérinaire',
  infrastructure: 'Infrastructure',
  imprevu: 'Imprévu',
};

interface FinancesData {
  cycle_id: string;
  cout_total: number;
  total_ventes: number;
  marge: number;
  cout_revient_par_poulet: number;
  seuil_rentabilite: number;
  effectif_vivant: number;
}

export default function Rapports() {
  const toast = useAppToast();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { startDownload } = useDownload();

  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [selectedCycle, setSelectedCycle] = useState<Cycle | null>(null);
  const [finances, setFinances] = useState<FinancesData | null>(null);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [mortalites, setMortalites] = useState<Mortalite[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const [showHtmlPreview, setShowHtmlPreview] = useState(false);
  const [htmlContent, setHtmlContent] = useState('');
  const [htmlLoading, setHtmlLoading] = useState(false);

  useEffect(() => {
    cyclesService.getAll()
      .then((c) => {
        setCycles(c);
        if (c.length > 0) {
          const enCours = c.find((x) => x.statut === 'en_cours');
          const cycleParDefaut = enCours || c.find((x) => x.statut === 'cloture') || c[0]!;
          setSelectedCycleId(cycleParDefaut.id);
          setSelectedCycle(cycleParDefaut);
        }
      })
      .catch(() => toast.error('Erreur lors du chargement des cycles'))
      .finally(() => setLoading(false));
  }, [toast]);

  const loadData = useCallback(() => {
    if (!selectedCycleId) return Promise.resolve();
    return Promise.all([
      cyclesService.getFinances(selectedCycleId),
      depensesService.getByCycle(selectedCycleId),
      ventesService.getByCycle(selectedCycleId),
      santeService.getByCycle(selectedCycleId),
      stocksService.getByCycle(selectedCycleId),
      cyclesService.getById(selectedCycleId),
    ])
      .then(([f, d, v, m, s, c]) => {
        setFinances(f);
        setDepenses(d);
        setVentes(v);
        setMortalites(m);
        setStocks(s);
        setSelectedCycle(c);
      })
      .catch(() => {
        toast.error('Erreur lors du chargement des données');
      })
      .finally(() => {
        setReportLoading(false);
      });
  }, [selectedCycleId, toast]);

  useEffect(() => { loadData(); }, [loadData]);

  const loadHtmlPreview = useCallback(async () => {
    if (!selectedCycleId) return;
    setHtmlLoading(true);
    try {
      const res = await api.get<string>(`/rapports/cycle/${selectedCycleId}/html`, { responseType: 'text' });
      setHtmlContent(res.data);
      setShowHtmlPreview(true);
    } catch {
      toast.error('Erreur lors du chargement de l\'aperçu HTML');
    } finally {
      setHtmlLoading(false);
    }
  }, [selectedCycleId, toast]);

  useEffect(() => {
    if (htmlContent && showHtmlPreview && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(htmlContent);
        doc.close();
        const style = doc.createElement('style');
        style.textContent = `::-webkit-scrollbar{width:6px;height:6px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(144,205,244,0.7);border-radius:999px}*{scrollbar-width:thin;scrollbar-color:rgba(144,205,244,0.7) transparent}`;
        doc.head?.appendChild(style);
      }
    }
  }, [htmlContent, showHtmlPreview]);

  const depensesByCategorie = depenses.reduce((acc, d) => {
    acc[d.categorie] = (acc[d.categorie] || 0) + Number(d.montant);
    return acc;
  }, {} as Record<string, number>);

  const stockEntrees = stocks.filter((s) => s.sens === 'entree');
  const stockByType = stockEntrees.reduce((acc, s) => {
    const label = s.type_stock === 'aliment' ? `Aliment (${s.sous_type || 'non précisé'})` : s.type_stock === 'litiere' ? `Litière (${s.sous_type || 'non précisé'})` : s.type_stock;
    acc[label] = (acc[label] || 0) + Number(s.cout);
    return acc;
  }, {} as Record<string, number>);

  const toutesLesDepenses: Record<string, number> = { ...depensesByCategorie };
  for (const [cat, montant] of Object.entries(stockByType)) {
    toutesLesDepenses[cat] = (toutesLesDepenses[cat] || 0) + montant;
  }

  if (selectedCycle) {
    const coutPoussins = Number(selectedCycle.cout_achat_poussins) * Number(selectedCycle.effectif_initial);
    if (coutPoussins > 0) {
      toutesLesDepenses['Poussins'] = coutPoussins;
    }
  }

  const totalMortalite = mortalites.reduce((sum, m) => sum + Number(m.nombre), 0);
  const tauxMortalite = (selectedCycle?.effectif_initial || 0) > 0
    ? ((totalMortalite / (selectedCycle?.effectif_initial || 1)) * 100)
    : 0;

  const handleDownloadPdf = async () => {
    if (!selectedCycleId || !selectedCycle) return;
    if (selectedCycle.statut !== 'cloture') {
      toast.error('Le PDF ne peut être généré que pour un cycle clôturé');
      return;
    }
    setPdfLoading(true);
    try {
      await startDownload({
        fileName: `rapport-cycle-${selectedCycle.numero_cycle || selectedCycleId}.pdf`,
        fetch: (onProgress) =>
          cyclesService.exportPdf(selectedCycleId, onProgress).then((r) =>
            new Blob([r.data], { type: 'application/pdf' })
          ),
      });
    } catch {
      toast.error('Erreur lors du téléchargement du PDF. Vérifiez que le service PDF est actif.');
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading) {
    return <PageLoading fillHeight />;
  }

  return (
    <VStack spacing={6} align="stretch">
      <HStack justify="space-between" flexWrap="wrap" gap={3}>
        <Heading size="lg" color="text.1">Rapports</Heading>
        <HStack spacing={2}>
          {selectedCycle && (
            <Button
              size="sm"
              variant="outline"
              color="text.2"
              leftIcon={showHtmlPreview ? <FiChevronUp /> : <FiEye />}
              onClick={() => {
                if (showHtmlPreview) {
                  setShowHtmlPreview(false);
                } else {
                  loadHtmlPreview();
                }
              }}
              isLoading={htmlLoading}
            >
              {showHtmlPreview ? 'Masquer le rapport' : 'Voir le rapport'}
            </Button>
          )}
          {selectedCycle && (
            <Button
              size="sm"
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              leftIcon={<FiDownload />}
              onClick={handleDownloadPdf}
              isLoading={pdfLoading}
              fontWeight="bold"
            >
              Télécharger PDF
            </Button>
          )}
        </HStack>
      </HStack>

      <Box>
        <Text mb={1} fontSize="sm" color="text.2">Sélectionner un cycle</Text>
        <Menu>
          <MenuButton
            as={Button}
            w={{ base: "100%", md: "400px" }}
            h={{ base: 10, md: 8 }}
            size={{ base: "md", md: "sm" }}
            bg="surface.1"
            borderColor="border.1"
            borderWidth="1px"
            borderRadius="md"
            rightIcon={<FiChevronDown />}
            textAlign="left"
            justifyContent="space-between"
          >
            {selectedCycle
              ? `Cycle #${selectedCycle.numero_cycle} — ${new Date(selectedCycle.date_reception).toLocaleDateString('fr-FR')} (${selectedCycle.statut === 'cloture' ? 'Clôturé' : 'En cours'})`
              : 'Sélectionner un cycle'
            }
          </MenuButton>
          <ScrollableMenuList bg="surface.1" borderColor="border.1">
            {cycles.map((c) => (
              <MenuItem
                key={c.id}
                onClick={() => { setSelectedCycleId(c.id); setSelectedCycle(c); setShowHtmlPreview(false); setHtmlContent(''); }}
                bg="surface.1"
                _hover={{ bg: 'surface.2' }}
                color="text.1"
                fontSize={{ base: "md", md: "sm" }}
              >
                Cycle #{c.numero_cycle} — {new Date(c.date_reception).toLocaleDateString('fr-FR')} ({c.statut === 'cloture' ? 'Clôturé' : 'En cours'})
              </MenuItem>
            ))}
          </ScrollableMenuList>
        </Menu>
      </Box>

      {selectedCycle && (
        <>
          {/* Métadonnées */}
          <HStack spacing={2} flexWrap="wrap">
            <Badge colorScheme={selectedCycle.statut === 'cloture' ? 'green' : 'orange'} fontSize="xs" borderRadius="13px" px={3} py={1}>
              {selectedCycle.statut === 'cloture' ? 'Clôturé' : 'En cours'}
            </Badge>
            <Badge variant="outline" color="text.3" fontSize="xs" borderRadius="13px" px={3} py={1}>
              Phase : {selectedCycle.phase_courante}
            </Badge>
          </HStack>
        </>
      )}

      {/* Aperçu HTML du rapport */}
      <Collapse in={showHtmlPreview} animateOpacity>
        <Box
          border="1px solid"
          borderColor="border.1"
          borderRadius="md"
          overflow="hidden"
          bg="white"
          mb={6}
        >
          <iframe
            ref={iframeRef}
            title="Aperçu du rapport"
            style={{ width: '100%', height: '100%', border: 'none', minHeight: '70vh' }}
          />
        </Box>
      </Collapse>

      {reportLoading ? (
        <TableLoading label="Chargement du rapport…" py={16} />
      ) : selectedCycle ? (
        <VStack spacing={6} align="stretch">
          {/* Section 1: Informations du cycle */}
          <Box>
            <Heading size="sm" color="text.1" mb={3}>Informations du cycle</Heading>
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
              <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                <CardBody py={3} px={4}>
                  <Text fontSize="xs" color="text.3">Numéro</Text>
                  <Text fontSize="lg" fontWeight="bold" color="text.1">#{selectedCycle.numero_cycle}</Text>
                </CardBody>
              </Card>
              <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                <CardBody py={3} px={4}>
                  <Text fontSize="xs" color="text.3">Date réception</Text>
                  <Text fontSize="lg" fontWeight="bold" color="text.1">
                    {new Date(selectedCycle.date_reception).toLocaleDateString('fr-FR')}
                  </Text>
                </CardBody>
              </Card>
              <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                <CardBody py={3} px={4}>
                  <Text fontSize="xs" color="text.3">Effectif initial</Text>
                  <Text fontSize="lg" fontWeight="bold" color="text.1">{selectedCycle.effectif_initial}</Text>
                </CardBody>
              </Card>
              <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                <CardBody py={3} px={4}>
                  <Text fontSize="xs" color="text.3">Poussins</Text>
                  <Text fontSize="lg" fontWeight="bold" color="text.1">
                    {Number(selectedCycle.cout_achat_poussins).toLocaleString('fr-FR')} KMF / poulet
                  </Text>
                  <Text fontSize="xs" color="text.3">
                    Total : {(Number(selectedCycle.cout_achat_poussins) * Number(selectedCycle.effectif_initial)).toLocaleString('fr-FR')} KMF
                  </Text>
                </CardBody>
              </Card>
            </SimpleGrid>
          </Box>

          {/* Section 2: Mortalité */}
          <Box>
            <Heading size="sm" color="text.1" mb={3}>Suivi de mortalité</Heading>
            <Card bg="surface.1" borderColor={tauxMortalite > 5 ? 'danger.1' : 'border.1'} borderWidth="1px">
              <CardBody py={3} px={4}>
                <HStack justify="space-between" mb={2}>
                  <Text fontSize="sm" color="text.3">Taux de mortalité</Text>
                  <Text fontSize="sm" fontWeight="bold" color={tauxMortalite > 5 ? 'danger.1' : 'text.1'}>
                    {tauxMortalite.toFixed(1)}% — {totalMortalite} morts
                  </Text>
                </HStack>
                <Progress
                  value={tauxMortalite}
                  max={20}
                  colorScheme={tauxMortalite > 10 ? 'red' : tauxMortalite > 5 ? 'yellow' : 'green'}
                  size="sm"
                  borderRadius="full"
                />
              </CardBody>
            </Card>
            {mortalites.length > 0 && (
              <Box overflowX="auto" mt={3}>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th color="text.3">Date</Th>
                      <Th color="text.3" isNumeric>Nombre</Th>
                      <Th color="text.3">Cause</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {mortalites.map((m) => (
                      <Tr key={m.id}>
                        <Td color="text.2">{new Date(m.date).toLocaleDateString('fr-FR')}</Td>
                        <Td color="text.2" isNumeric>{m.nombre}</Td>
                        <Td color="text.3">{m.cause || '—'}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            )}
          </Box>

          {/* Section 3: Dépenses par catégorie */}
          <Box>
            <Heading size="sm" color="text.1" mb={3}>Dépenses par catégorie</Heading>
            {Object.keys(toutesLesDepenses).length === 0 ? (
              <Text color="text.3" fontSize="sm" textAlign="center" py={4}>Aucune dépense enregistrée.</Text>
            ) : (
              <Box overflowX="auto">
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th color="text.3">Catégorie</Th>
                      <Th color="text.3" isNumeric>Montant</Th>
                      <Th color="text.3" isNumeric>%</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {Object.entries(toutesLesDepenses).sort((a, b) => b[1] - a[1]).map(([cat, montant]) => {
                      const total = Number(finances?.cout_total || 1);
                      const pct = ((montant / total) * 100).toFixed(1);
                      return (
                        <Tr key={cat}>
                          <Td color="text.2">{CATEGORIE_LABELS[cat] || cat}</Td>
                          <Td color="text.2" isNumeric>{montant.toLocaleString('fr-FR')} KMF</Td>
                          <Td color="text.3" isNumeric>{pct}%</Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>
            )}
          </Box>

          {/* Section 4: Ventes */}
          <Box>
            <Heading size="sm" color="text.1" mb={3}>Ventes</Heading>
            {ventes.length === 0 ? (
              <Text color="text.3" fontSize="sm" textAlign="center" py={4}>Aucune vente enregistrée.</Text>
            ) : (
              <Box overflowX="auto">
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th color="text.3">Date</Th>
                      <Th color="text.3">Client</Th>
                      <Th color="text.3" isNumeric>Quantité</Th>
                      <Th color="text.3" isNumeric>PU (KMF)</Th>
                      <Th color="text.3" isNumeric>Total (KMF)</Th>
                      <Th color="text.3">Statut</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {ventes.map((v) => (
                      <Tr key={v.id}>
                        <Td color="text.2">{new Date(v.date).toLocaleDateString('fr-FR')}</Td>
                        <Td color="text.2">{v.client?.nom || '—'}</Td>
                        <Td color="text.2" isNumeric>{v.quantite}</Td>
                        <Td color="text.2" isNumeric>{Number(v.prix_unitaire).toLocaleString('fr-FR')}</Td>
                        <Td color="text.2" isNumeric fontWeight="bold">
                          {(Number(v.quantite) * Number(v.prix_unitaire) - Number(v.remise || 0)).toLocaleString('fr-FR')}
                        </Td>
                        <Td>
                          <Badge fontSize="xs" colorScheme={v.statut_paiement === 'paye' ? 'green' : v.statut_paiement === 'partiel' ? 'orange' : 'red'}>
                            {v.statut_paiement === 'paye' ? 'Payé' : v.statut_paiement === 'partiel' ? 'Partiel' : 'Impayé'}
                          </Badge>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            )}
          </Box>

          {/* Section 5: Bilan financier */}
          {finances && (
            <Box>
              <Heading size="sm" color="text.1" mb={3}>Bilan financier</Heading>
              <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
                <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                  <CardBody py={3} px={4}>
                    <Text fontSize="xs" color="text.3">Coût total</Text>
                    <Text fontSize="xl" fontWeight="bold" color="danger.1">
                      {Math.round(finances.cout_total).toLocaleString('fr-FR')} KMF
                    </Text>
                  </CardBody>
                </Card>
                <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                  <CardBody py={3} px={4}>
                    <Text fontSize="xs" color="text.3">Recettes</Text>
                    <Text fontSize="xl" fontWeight="bold" color="success.1">
                      {Math.round(finances.total_ventes).toLocaleString('fr-FR')} KMF
                    </Text>
                  </CardBody>
                </Card>
                <Card bg="surface.1" borderColor={finances.marge >= 0 ? 'success.1' : 'danger.1'} borderWidth="1px">
                  <CardBody py={3} px={4}>
                    <Text fontSize="xs" color="text.3">Marge</Text>
                    <HStack spacing={2} align="baseline">
                      <Text fontSize="xl" fontWeight="bold" color={finances.marge >= 0 ? 'success.1' : 'danger.1'}>
                        {finances.marge >= 0 ? '+' : ''}{Math.round(finances.marge).toLocaleString('fr-FR')} KMF
                      </Text>
                      {finances.cout_total > 0 && (
                        <Text fontSize="sm" fontWeight="bold" color={finances.marge >= 0 ? 'success.1' : 'danger.1'}>
                          ({finances.marge >= 0 ? '+' : ''}{((finances.marge / finances.cout_total) * 100).toFixed(1)} %)
                        </Text>
                      )}
                    </HStack>
                  </CardBody>
                </Card>
                <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                  <CardBody py={3} px={4}>
                    <Text fontSize="xs" color="text.3">Coût revient / poulet</Text>
                    <Text fontSize="lg" fontWeight="bold" color="text.1">
                      {finances.cout_revient_par_poulet.toLocaleString('fr-FR')} KMF
                    </Text>
                  </CardBody>
                </Card>
                <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                  <CardBody py={3} px={4}>
                    <Text fontSize="xs" color="text.3">Seuil rentabilité</Text>
                    <Text fontSize="lg" fontWeight="bold" color="text.1">
                      {finances.seuil_rentabilite} poulets
                    </Text>
                  </CardBody>
                </Card>
                <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                  <CardBody py={3} px={4}>
                    <Text fontSize="xs" color="text.3">Effectif vivant</Text>
                    <Text fontSize="lg" fontWeight="bold" color="text.1">
                      {finances.effectif_vivant}
                    </Text>
                  </CardBody>
                </Card>
              </SimpleGrid>
            </Box>
          )}
        </VStack>
      ) : (
        <Text color="text.3" fontSize="sm" textAlign="center" py={10}>
          Sélectionnez un cycle pour voir le rapport.
        </Text>
      )}
    </VStack>
  );
}
