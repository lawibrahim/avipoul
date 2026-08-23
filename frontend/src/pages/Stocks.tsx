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
  MenuList,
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
  SOUS_TYPE_LABELS,
  MOTIF_LABELS,
} from '../services/stocks.service';
import { produitsService, ProduitVeterinaire } from '../services/produits.service';
import StockFormModal from '../components/StockFormModal';
import ConfirmModal from '../components/ConfirmModal';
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
  }, []);

  const loadStocks = useCallback(async () => {
    if (!selectedCycle) return;
    setStocksLoading(true);
    try {
      const [data, prods] = await Promise.all([
        stocksService.getByCycle(selectedCycle),
        produitsService.getAll(selectedCycle),
      ]);
      setStocks(data);
      setProduits(prods);
    } catch {
      toast.error('Erreur lors du chargement des stocks');
    } finally {
      setStocksLoading(false);
    }
  }, [selectedCycle]);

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
    return stocks.reduce((acc, s) => {
      const key = `${s.type_stock}${s.sous_type ? `>${s.sous_type}` : ''}`;
      if (!acc[key]) acc[key] = { type_stock: s.type_stock, sous_type: s.sous_type, entree: 0, sortie: 0 };
      const qte = Number(s.quantite);
      if (s.sens === 'entree') acc[key].entree += qte;
      else acc[key].sortie += qte;
      return acc;
    }, {} as Record<string, { type_stock: string; sous_type: string | null; entree: number; sortie: number }>);
  }, [stocks]);

  const achatsEntrees = useMemo(() => {
    return stocks.filter((s) => s.sens === 'entree');
  }, [stocks]);

  const distributionsSorties = useMemo(() => {
    return stocks.filter((s) => s.sens === 'sortie');
  }, [stocks]);

  const totalDepensesVaccins = useMemo(() => {
    return produits.reduce((sum, p) => sum + Number(p.prix_unitaire) * Number(p.quantite_stock), 0);
  }, [produits]);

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
                    <Text fontSize={responsiveText.xs} color="text.3">
                      {TYPE_LABELS[data.type_stock] || data.type_stock}
                    </Text>
                    {data.sous_type && (
                      <Text fontSize={responsiveText.xs} color="text.3" fontStyle="italic">
                        {SOUS_TYPE_LABELS[data.sous_type] || data.sous_type}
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
        {produits.length > 0 && (() => {
          const quantitesParUnite = produits.reduce((acc, p) => {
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
                      {selectedCycleData
                        ? `Cycle #${selectedCycleData.numero_cycle}`
                        : 'Cycle sélectionné'}{' '}
                      ({produits.length} produits)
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
                  {totalDepensesVaccins > 0 && (
                    <Text fontSize={responsiveText.xs} color="text.3" mt={1}>
                      Dépenses: {totalDepensesVaccins.toLocaleString('fr-FR')} KMF
                    </Text>
                  )}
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
                    </Tr>
                  </Thead>
                  <Tbody>
                    {achatsEntrees.length === 0 && produits.length === 0 ? (
                      <Tr>
                        <Td colSpan={7}>
                          <Text color="text.3" textAlign="center" fontSize="sm" py={6}>Aucun achat enregistré.</Text>
                        </Td>
                      </Tr>
                    ) : (
                      <>
                        {achatsEntrees.map((s) => (
                          <Tr key={s.id}>
                            <Td color="text.2">{new Date(s.date).toLocaleDateString('fr-FR')}</Td>
                            <Td>
                              <Box as="span" px={2} py={0.5} borderRadius="full" fontSize="xs" fontWeight="medium" bg={TYPE_COLORS[s.type_stock] || 'surface.3'} color="white">
                                {TYPE_LABELS[s.type_stock] || s.type_stock}
                              </Box>
                            </Td>
                            <Td color="text.2" fontWeight="medium">{Number(s.quantite).toLocaleString('fr-FR')}</Td>
                            <Td color="text.2">{Number(s.cout) > 0 ? `${Number(s.cout).toLocaleString('fr-FR')} KMF` : '—'}</Td>
                            <Td color="text.2">{s.fournisseur || '—'}</Td>
                            <Td>
                              {s.motif ? (
                                <Badge bg="rgba(128,90,213,0.15)" color="purple.300" fontSize="xs" px={2} borderRadius="full">
                                  {MOTIF_LABELS[s.motif] || s.motif}
                                </Badge>
                              ) : '—'}
                            </Td>
                            <Td color="text.3" fontSize="xs">{creatorLabel(s.creator)}</Td>
                          </Tr>
                        ))}
                        {produits.map((p) => (
                          <Tr key={`vet-${p.id}`}>
                            <Td color="text.2">{new Date(p.created_at).toLocaleDateString('fr-FR')}</Td>
                            <Td>
                              <Box as="span" px={2} py={0.5} borderRadius="full" fontSize="xs" fontWeight="medium" bg={TYPE_COLORS.vaccin || 'surface.3'} color="white">
                                {VET_TYPE_LABELS[p.type_produit] || p.type_produit}
                              </Box>
                            </Td>
                            <Td color="text.2" fontWeight="medium">{Number(p.quantite_stock).toLocaleString('fr-FR')} {p.unite}</Td>
                            <Td color="text.2">
                              {Number(p.prix_unitaire) > 0 ? `${(Number(p.quantite_stock) * Number(p.prix_unitaire)).toLocaleString('fr-FR')} KMF` : '—'}
                            </Td>
                            <Td color="text.2">{p.fournisseur || '—'}</Td>
                            <Td>—</Td>
                            <Td color="text.3" fontSize="xs">{creatorLabel(p.creator)}</Td>
                          </Tr>
                        ))}
                      </>
                    )}
                  </Tbody>
                </Table>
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
                      <Th color="text.3">Motif</Th>
                      <Th color="text.3">Distributeur</Th>
                      <Th color="text.3">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {distributionsSorties.length === 0 ? (
                      <Tr>
                        <Td colSpan={7}>
                          <Text color="text.3" textAlign="center" fontSize="sm" py={6}>Aucune distribution enregistrée.</Text>
                        </Td>
                      </Tr>
                    ) : (
                      distributionsSorties.map((s) => (
                        <Tr key={s.id}>
                          <Td color="text.2">{new Date(s.date).toLocaleDateString('fr-FR')}</Td>
                          <Td>
                            <Box as="span" px={2} py={0.5} borderRadius="full" fontSize="xs" fontWeight="medium" bg={TYPE_COLORS[s.type_stock] || 'surface.3'} color="white">
                              {TYPE_LABELS[s.type_stock] || s.type_stock}
                            </Box>
                          </Td>
                          <Td color="text.2" fontSize="xs">{s.sous_type ? (SOUS_TYPE_LABELS[s.sous_type] || s.sous_type) : '—'}</Td>
                          <Td color="text.2" fontWeight="medium">{Number(s.quantite).toLocaleString('fr-FR')}</Td>
                          <Td>
                            {s.motif ? (
                              <Badge bg="rgba(128,90,213,0.15)" color="purple.300" fontSize="xs" px={2} borderRadius="full">
                                {MOTIF_LABELS[s.motif] || s.motif}
                              </Badge>
                            ) : '—'}
                          </Td>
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
