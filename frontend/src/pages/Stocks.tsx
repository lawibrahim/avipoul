import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Box,
  Button,
  Card,
  CardBody,
  Heading,
  Text,
  VStack,
  HStack,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Tooltip,
  Menu,
  MenuButton,
  MenuItem,
  Badge,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  useDisclosure,
} from '@chakra-ui/react';
import PageLoading from '../components/PageLoading';
import TableLoading from '../components/TableLoading';
import { FiPlus, FiTrash2, FiChevronDown } from 'react-icons/fi';
import { cyclesService, Cycle } from '../services/cycles.service';
import {
  stocksService,
  Stock,
  SOUS_TYPES,
  SOUS_TYPE_LABELS,
  MOTIF_LABELS,
} from '../services/stocks.service';
import { produitsService, ProduitVeterinaire } from '../services/produits.service';
import StockFormModal from '../components/StockFormModal';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import { responsiveText } from '../theme/designTokens';
import { creatorLabel } from '../utils/creatorLabel';
import { useAppToast } from '../components/AppToast';
import ScrollableMenuList from '../components/ScrollableMenuList';

const TYPE_LABELS: Record<string, string> = {
  aliment: 'Aliment',
  litiere: 'Litière',
};

const TYPE_COLORS: Record<string, string> = {
  aliment: '#38A169',
  litiere: '#805AD5',
  vaccin: '#3182CE',
};

const VET_TYPE_LABELS: Record<string, string> = {
  vaccin: 'Vaccin',
  antibiotique: 'Antibiotique',
  vitamine: 'Vitamine',
  autre: 'Autre',
};

const ITEMS_PER_PAGE = 10;

export default function Stocks() {
  const toast = useAppToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [initialSens, setInitialSens] = useState<'entree' | 'sortie'>('entree');
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [selectedCycle, setSelectedCycle] = useState('');
  const [selectedCycleData, setSelectedCycleData] = useState<Cycle | null>(null);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [produits, setProduits] = useState<ProduitVeterinaire[]>([]);
  const [loading, setLoading] = useState(true);
  const [stocksLoading, setStocksLoading] = useState(true);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [achatsPage, setAchatsPage] = useState(1);
  const [distributionsPage, setDistributionsPage] = useState(1);

  useEffect(() => {
    cyclesService.getAll()
      .then((c) => {
        setCycles(c);
        if (c.length > 0 && !selectedCycle) {
          const first = c[0]!;
          setSelectedCycle(first.id);
          setSelectedCycleData(first);
        }
      })
      .catch(() => toast.error('Erreur lors du chargement des cycles'))
      .finally(() => setLoading(false));
  }, [selectedCycle, toast]);

  const loadStocks = useCallback(() => {
    if (!selectedCycle) {
      // Ferme sans cycle : ne jamais laisser le chargement actif.
      return Promise.resolve().then(() => setStocksLoading(false));
    }
    return Promise.resolve()
      .then(() => {
        setStocksLoading(true);
        return Promise.all([
          stocksService.getByCycle(selectedCycle),
          produitsService.getAll(),
        ]);
      })
      .then(([data, prods]) => {
        setStocks(data);
        setProduits(prods);
      })
      .catch(() => {
        toast.error('Erreur lors du chargement des stocks');
      })
      .finally(() => {
        setStocksLoading(false);
      });
  }, [selectedCycle, toast]);

  useEffect(() => { loadStocks(); }, [loadStocks]);

  const calculerStockDisponible = useCallback(
    (typeStock: string, sousType?: string): number => {
      return stocks
        .filter(
          (s) =>
            s.type_stock === typeStock &&
            (!sousType || s.sous_type === sousType)
        )
        .reduce((sum, s) => {
          const qte = Number(s.quantite);
          return sum + (s.sens === 'entree' ? qte : -qte);
        }, 0);
    },
    [stocks]
  );

  const handleOpenModal = (sens: 'entree' | 'sortie') => {
    setInitialSens(sens);
    onOpen();
  };

  const handleSubmit = async (data: Parameters<typeof stocksService.create>[1]) => {
    if (!selectedCycle) return;
    try {
      await stocksService.create(selectedCycle, data);
      toast.success(data.sens === 'entree' ? 'Achat enregistré' : 'Distribution enregistrée');
      await loadStocks();
    } catch {
      toast.error("Erreur lors de l'enregistrement");
      throw new Error('Erreur');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await stocksService.remove(deleteTargetId);
      setStocks((prev) => prev.filter((s) => s.id !== deleteTargetId));
      toast.success('Mouvement supprimé');
    } catch {
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleteTargetId(null);
    }
  };

  const stocksByType = useMemo(() => {
    const byType: Record<string, { type_stock: string; entree: number; sortie: number; dernierSousType: string | null }> = {};

    for (const s of stocks) {
      const key = s.type_stock;
      if (!byType[key]) byType[key] = { type_stock: s.type_stock, entree: 0, sortie: 0, dernierSousType: null };
      const qte = Number(s.quantite);
      if (s.sens === 'entree') byType[key].entree += qte;
      else byType[key].sortie += qte;
    }

    for (const key of Object.keys(byType)) {
      const entry = byType[key]!;
      const sousTypes = SOUS_TYPES[key] || [];
      let found = false;
      for (const st of sousTypes) {
        const solde = stocks
          .filter((s) => s.type_stock === key && s.sous_type === st.value)
          .reduce((sum, s) => sum + (s.sens === 'entree' ? Number(s.quantite) : -Number(s.quantite)), 0);
        if (solde > 0) { entry.dernierSousType = st.value; found = true; break; }
      }
      if (!found) {
        for (let i = sousTypes.length - 1; i >= 0; i--) {
          const hasEntree = stocks.some((s) => s.type_stock === key && s.sous_type === sousTypes[i]!.value && s.sens === 'entree');
          if (hasEntree) { entry.dernierSousType = sousTypes[i]!.value; break; }
        }
      }
    }

    return byType;
  }, [stocks]);

  const achatsEntrees = useMemo(() => {
    return stocks.filter((s) => s.sens === 'entree');
  }, [stocks]);

  const distributionsSorties = useMemo(() => {
    return stocks.filter((s) => s.sens === 'sortie');
  }, [stocks]);

  const produitsRattaches = useMemo(() => {
    return produits.filter((p) => p.cycle_id === selectedCycle);
  }, [produits, selectedCycle]);

  const achatsVet = useMemo(() => {
    // Produits vétérinaires ACHETÉS durant ce cycle (pas les résidus transférés).
    return produits.filter((p) => (p.cycle_achat_id ?? p.cycle_id) === selectedCycle);
  }, [produits, selectedCycle]);

  const totalDepensesVaccins = useMemo(() => {
    return achatsVet.reduce((sum, p) => sum + Number(p.prix_unitaire) * Number(p.quantite_stock), 0);
  }, [achatsVet]);

  const achatsRows = useMemo(() => [
    ...achatsEntrees.map((s) => ({ kind: 'stock' as const, s })),
    ...produitsRattaches.map((p) => ({ kind: 'vet' as const, p })),
  ], [achatsEntrees, produitsRattaches]);

  const totalAchatsPages = Math.max(1, Math.ceil(achatsRows.length / ITEMS_PER_PAGE));
  const currentAchatsPage = Math.min(achatsPage, totalAchatsPages);
  const achatsPaged = achatsRows.slice((currentAchatsPage - 1) * ITEMS_PER_PAGE, currentAchatsPage * ITEMS_PER_PAGE);

  const totalDistributionsPages = Math.max(1, Math.ceil(distributionsSorties.length / ITEMS_PER_PAGE));
  const currentDistributionsPage = Math.min(distributionsPage, totalDistributionsPages);
  const distributionsPaged = distributionsSorties.slice(
    (currentDistributionsPage - 1) * ITEMS_PER_PAGE,
    currentDistributionsPage * ITEMS_PER_PAGE,
  );

  const [prevSelectedCycle, setPrevSelectedCycle] = useState(selectedCycle);
  if (prevSelectedCycle !== selectedCycle) {
    setPrevSelectedCycle(selectedCycle);
    setAchatsPage(1);
    setDistributionsPage(1);
  }

  if (loading) {
    return <PageLoading fillHeight />;
  }

  return (
    <VStack spacing={6} align="stretch">
      <HStack justify="space-between" align="center" flexWrap="wrap" gap={2}>
        <Heading size={{ base: "md", md: "lg" }} color="text.1">Stocks</Heading>
        {selectedCycleData?.statut === 'en_cours' && (
          <HStack spacing={2}>
            <Button
              size="sm"
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              leftIcon={<FiPlus />}
              fontWeight="bold"
              onClick={() => handleOpenModal('entree')}
            >
              Nouvel achat
            </Button>
            <Button
              size="sm"
              variant="outline"
              borderColor="border.1"
              color="text.2"
              leftIcon={<FiPlus />}
              onClick={() => handleOpenModal('sortie')}
            >
              Distribution
            </Button>
          </HStack>
        )}
      </HStack>

      <Box>
        <Text mb={1} fontSize={responsiveText.md} color="text.2">Sélectionner un cycle</Text>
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
              ? `Cycle #${cycles.find(c => c.id === selectedCycle)?.numero_cycle} — ${new Date(cycles.find(c => c.id === selectedCycle)?.date_reception || '').toLocaleDateString('fr-FR')}`
              : 'Sélectionner un cycle'
            }
          </MenuButton>
          <ScrollableMenuList bg="surface.1" borderColor="border.1" w={{ base: "100%", md: "400px" }}>
            {cycles.map((c) => (
              <MenuItem
                key={c.id}
                onClick={() => {
                  setSelectedCycle(c.id);
                  setSelectedCycleData(c);
                }}
                bg="surface.1"
                _hover={{ bg: 'surface.2' }}
                color="text.1"
                fontSize={{ base: "md", md: "sm" }}
              >
                Cycle #{c.numero_cycle} — {new Date(c.date_reception).toLocaleDateString('fr-FR')}
              </MenuItem>
            ))}
          </ScrollableMenuList>
        </Menu>
      </Box>

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
        {Object.entries(stocksByType).map(([key, data]) => {
          const solde = data.entree - data.sortie;
          return (
            <Card key={key} bg="surface.1" borderColor={TYPE_COLORS[data.type_stock] || 'border.1'} borderWidth="1px">
              <CardBody py={3} px={4}>
                <HStack justify="space-between" align="start">
                  <Box>
                    <HStack spacing={1} align="center">
                      <Text fontSize={responsiveText.xs} color="text.3">
                        {TYPE_LABELS[data.type_stock] || data.type_stock}
                      </Text>
                    </HStack>
                    {data.dernierSousType && (
                      <Text fontSize={responsiveText.xs} color="text.3" fontStyle="italic">
                        {SOUS_TYPE_LABELS[data.dernierSousType] || data.dernierSousType}
                      </Text>
                    )}
                  </Box>
                  <Badge
                    bg={solde > 0 ? 'rgba(56,161,105,0.15)' : solde === 0 ? 'rgba(128,128,128,0.15)' : 'rgba(229,62,62,0.15)'}
                    color={solde > 0 ? 'success.1' : solde === 0 ? 'text.3' : 'danger.1'}
                    fontSize="xs"
                    px={2}
                    borderRadius="full"
                  >
                    {solde > 0 ? 'En stock' : solde === 0 ? 'Épuisé' : 'Négatif'}
                  </Badge>
                </HStack>
                <HStack justify="space-between" mt={2}>
                  <Text fontSize={responsiveText.sm} color="success.1">Entrées: {data.entree.toLocaleString('fr-FR')}</Text>
                  <Text fontSize={responsiveText.sm} color="danger.1">Sorties: {data.sortie.toLocaleString('fr-FR')}</Text>
                </HStack>
                <Text fontSize={responsiveText.lg} fontWeight="bold" color={solde > 0 ? 'text.1' : 'danger.1'} mt={1}>
                  Stock: {solde.toLocaleString('fr-FR')}
                </Text>
              </CardBody>
            </Card>
          );
        })}
        {produitsRattaches.length > 0 && (() => {
          const quantitesParUnite = produitsRattaches.reduce((acc, p) => {
            const qte = Number(p.quantite_stock);
            if (!(qte > 0)) return acc;
            acc[p.unite] = (acc[p.unite] || 0) + qte;
            return acc;
          }, {} as Record<string, number>);
          const detailUnites =
            Object.entries(quantitesParUnite)
              .map(([unite, qte]) => `${qte.toLocaleString('fr-FR')} ${unite}`)
              .join(' · ') || '0';
          return (
            <Card bg="surface.1" borderColor={TYPE_COLORS.vaccin || 'border.1'} borderWidth="1px">
              <CardBody py={3} px={4}>
                <HStack justify="space-between" align="start">
                  <Box>
                    <Text fontSize={responsiveText.xs} color="text.3">Vaccins / Produits vétérinaires</Text>
                    <Text fontSize={responsiveText.xs} color="text.3" fontStyle="italic">
                      {/* {selectedCycleData
                        ? `Cycle #${selectedCycleData.numero_cycle}`
                        : 'Cycle sélectionné'}{' '} */}
                      ({produitsRattaches.length} produits)
                    </Text>
                  </Box>
                  <Badge
                    bg={detailUnites !== '0' ? 'rgba(49,130,206,0.15)' : 'rgba(128,128,128,0.15)'}
                    color={detailUnites !== '0' ? 'blue.300' : 'text.3'}
                    fontSize="xs"
                    px={2}
                    borderRadius="full"
                  >
                    {detailUnites !== '0' ? 'Disponible' : 'Épuisé'}
                  </Badge>
                </HStack>
                <HStack justify="space-between" mt={2}>
                  <Text fontSize={responsiveText.xs} color="text.3" mt={1}>
                    Dépenses: {totalDepensesVaccins.toLocaleString('fr-FR')} KMF
                  </Text>
                </HStack>
                <Text fontSize={responsiveText.lg} fontWeight="bold" color={detailUnites !== '0' ? 'text.1' : 'text.3'} mt={1}>
                  Stock: {detailUnites}
                </Text>
              </CardBody>
            </Card>
          );
        })()}
      </SimpleGrid>

      <Tabs variant="enclosed" colorScheme="blue" size="sm">
        <TabList>
          <Tab fontSize="xs" _selected={{ bg: 'surface.2', color: 'accent.1' }} color="text.3">
            Stocks achetés
          </Tab>
          <Tab fontSize="xs" _selected={{ bg: 'surface.2', color: 'accent.1' }} color="text.3">
            Stocks distribués
          </Tab>
        </TabList>
        <TabPanels>
          <TabPanel px={0}>
            {stocksLoading ? (
              <TableLoading label="Chargement des stocks achetés…" />
            ) : (
              <Box overflowX="auto">
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th color="text.3">Date</Th>
                      <Th color="text.3">Type</Th>
                      <Th color="text.3">Quantité</Th>
                      <Th color="text.3">Coût total</Th>
                      <Th color="text.3">Fournisseur</Th>
                      <Th color="text.3">Motif</Th>
                      <Th color="text.3">Par</Th>
                      <Th color="text.3">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {achatsRows.length === 0 ? (
                      <Tr h={10}>
                        <Td colSpan={8}>
                          <Text color="text.3" textAlign="center" fontSize="sm" py={6}>Aucun achat enregistré.</Text>
                        </Td>
                      </Tr>
                    ) : (
                      achatsPaged.map((row) => row.kind === 'stock' ? (
                        <Tr key={row.s.id} h={10}>
                          <Td color="text.2">{new Date(row.s.date).toLocaleDateString('fr-FR')}</Td>
                          <Td>
                            <Box as="span" px={2} py={0.5} borderRadius="full" fontSize="xs" fontWeight="medium" bg={TYPE_COLORS[row.s.type_stock] || 'surface.3'} color="white">
                              {TYPE_LABELS[row.s.type_stock] || row.s.type_stock}
                            </Box>
                          </Td>
                          <Td color="text.2" fontWeight="medium">{Number(row.s.quantite).toLocaleString('fr-FR')}</Td>
                          <Td color="text.2">{Number(row.s.cout) > 0 ? `${Number(row.s.cout).toLocaleString('fr-FR')} KMF` : '—'}</Td>
                          <Td color="text.2">{row.s.fournisseur || '—'}</Td>
                          <Td>
                            {row.s.motif ? (
                              <Badge bg="rgba(128,90,213,0.15)" color="purple.300" fontSize="xs" px={2} borderRadius="full">
                                {MOTIF_LABELS[row.s.motif] || row.s.motif}
                              </Badge>
                            ) : '—'}
                          </Td>
                          <Td color="text.3" fontSize="xs">{creatorLabel(row.s.creator)}</Td>
                          <Td>
                            {selectedCycleData?.statut === 'en_cours' && (
                              <Tooltip label="Supprimer">
                                <IconButton
                                  aria-label="Supprimer"
                                  icon={<FiTrash2 />}
                                  size="xs"
                                  variant="ghost"
                                  color="danger.1"
                                  onClick={() => setDeleteTargetId(row.s.id)}
                                />
                              </Tooltip>
                            )}
                          </Td>
                        </Tr>
                      ) : (
                        <Tr key={`vet-${row.p.id}`} h={10}>
                          <Td color="text.2">{new Date(row.p.created_at).toLocaleDateString('fr-FR')}</Td>
                          <Td>
                            <Box as="span" px={2} py={0.5} borderRadius="full" fontSize="xs" fontWeight="medium" bg={TYPE_COLORS.vaccin || 'surface.3'} color="white">
                              {VET_TYPE_LABELS[row.p.type_produit] || row.p.type_produit}
                            </Box>
                          </Td>
                          <Td color="text.2" fontWeight="medium">{Number(row.p.quantite_stock).toLocaleString('fr-FR')} {row.p.unite}</Td>
                          <Td color="text.2">
                            {Number(row.p.prix_unitaire) > 0 ? `${(Number(row.p.quantite_stock) * Number(row.p.prix_unitaire)).toLocaleString('fr-FR')} KMF` : '—'}
                          </Td>
                          <Td color="text.2">{row.p.fournisseur || '—'}</Td>
                          <Td>
                            {row.p.cycle_achat_id && row.p.cycle_achat_id !== selectedCycle ? (
                              <Badge bg="rgba(49,130,206,0.15)" color="blue.300" fontSize="xs" px={2} borderRadius="full">
                                Transféré{row.p.cycle_achat ? ` de C#${row.p.cycle_achat.numero_cycle}` : ''}
                              </Badge>
                            ) : '—'}
                          </Td>
                          <Td color="text.3" fontSize="xs">{creatorLabel(row.p.creator)}</Td>
                          <Td />
                        </Tr>
                      ))
                    )}
                  </Tbody>
                </Table>
              </Box>
            )}
            {achatsRows.length > ITEMS_PER_PAGE && (
              <Box pt={3}>
                <Pagination currentPage={currentAchatsPage} totalPages={totalAchatsPages} onPageChange={setAchatsPage} />
              </Box>
            )}
          </TabPanel>
          <TabPanel px={0}>
            {stocksLoading ? (
              <TableLoading label="Chargement des distributions…" />
            ) : (
              <Box overflowX="auto">
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th color="text.3">Date</Th>
                      <Th color="text.3">Type</Th>
                      <Th color="text.3">Sous-type</Th>
                      <Th color="text.3">Quantité</Th>
                      <Th color="text.3">Distributeur</Th>
                      <Th color="text.3">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {distributionsSorties.length === 0 ? (
                      <Tr h={10}>
                        <Td colSpan={6}>
                          <Text color="text.3" textAlign="center" fontSize="sm" py={6}>Aucune distribution enregistrée.</Text>
                        </Td>
                      </Tr>
                    ) : (
                      distributionsPaged.map((s) => (
                        <Tr key={s.id} h={10}>
                          <Td color="text.2">{new Date(s.date).toLocaleDateString('fr-FR')}</Td>
                          <Td>
                            <Box as="span" px={2} py={0.5} borderRadius="full" fontSize="xs" fontWeight="medium" bg={TYPE_COLORS[s.type_stock] || 'surface.3'} color="white">
                              {TYPE_LABELS[s.type_stock] || s.type_stock}
                            </Box>
                          </Td>
                          <Td color="text.2" fontSize="xs">{s.sous_type ? (SOUS_TYPE_LABELS[s.sous_type] || s.sous_type) : '—'}</Td>
                          <Td color="text.2" fontWeight="medium">{Number(s.quantite).toLocaleString('fr-FR')}</Td>
                          <Td color="text.3" fontSize="xs">{creatorLabel(s.creator)}</Td>
                          <Td>
                            {selectedCycleData?.statut === 'en_cours' && (
                              <Tooltip label="Supprimer">
                                <IconButton
                                  aria-label="Supprimer"
                                  icon={<FiTrash2 />}
                                  size="xs"
                                  variant="ghost"
                                  color="danger.1"
                                  onClick={() => setDeleteTargetId(s.id)}
                                />
                              </Tooltip>
                            )}
                          </Td>
                        </Tr>
                      ))
                    )}
                  </Tbody>
                </Table>
              </Box>
            )}
            {distributionsSorties.length > ITEMS_PER_PAGE && (
              <Box pt={3}>
                <Pagination currentPage={currentDistributionsPage} totalPages={totalDistributionsPages} onPageChange={setDistributionsPage} />
              </Box>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      <StockFormModal
        isOpen={isOpen}
        onClose={onClose}
        onSubmit={handleSubmit}
        stockDisponible={calculerStockDisponible}
        stocks={stocks}
        initialSens={initialSens}
      />

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDelete}
        title="Supprimer le mouvement"
        message="Êtes-vous sûr de vouloir supprimer ce mouvement de stock ?"
      />
    </VStack>
  );
}
