import { useEffect, useState, useCallback, useMemo } from 'react';
import { useDownload } from '../contexts/DownloadContext';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardBody,
  HStack,
  Heading,
  Input,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Text,
  VStack,
  Badge,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  IconButton,
  Tooltip,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
} from '@chakra-ui/react';
import PageLoading from '../components/PageLoading';
import TableLoading from '../components/TableLoading';
import { FiArrowLeft, FiPlus, FiTrash2, FiCheck, FiEdit2, FiDownload, FiEye, FiChevronDown, FiArrowRight } from 'react-icons/fi';
import { cyclesService, Cycle } from '../services/cycles.service';
import {
  stocksService,
  Stock,
  SOUS_TYPE_LABELS,
  MOTIF_LABELS,
} from '../services/stocks.service';
import { produitsService, ProduitVeterinaire } from '../services/produits.service';
import StockFormModal from '../components/StockFormModal';
import { santeService, Mortalite, CreateMortalitePayload } from '../services/sante.service';
import { FinancesData } from '../services/ventes.service';
import { useAuth } from '../contexts/AuthContext';
import { creatorLabel } from '../utils/creatorLabel';
import ConfirmModal from '../components/ConfirmModal';
import StepperPhase from '../components/StepperPhase';
import { useAppToast } from '../components/AppToast';
import { ConflitCell } from '../components/ConflitCell';

const PHASES = [
  { value: 'preparation', label: 'Préparation', abbr: 'Pré' },
  { value: 'demarrage', label: 'Démarrage', abbr: 'Dém' },
  { value: 'croissance', label: 'Croissance', abbr: 'Cro' },
  { value: 'finition', label: 'Finition', abbr: 'Fin' },
  { value: 'commercialisation', label: 'Commercialisation', abbr: 'Com' },
  { value: 'nettoyage', label: 'Nettoyage', abbr: 'Net' },
];

const TYPE_STOCK_LABELS: Record<string, string> = {
  aliment: 'Aliment',
  vaccin: 'Vaccin',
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

export default function CycleDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useAppToast();

  const [cycle, setCycle] = useState<Cycle | null>(null);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [produits, setProduits] = useState<ProduitVeterinaire[]>([]);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [initialSens, setInitialSens] = useState<'entree' | 'sortie'>('entree');
  const [mortalites, setMortalites] = useState<Mortalite[]>([]);
  const [finances, setFinances] = useState<FinancesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [newPhase, setNewPhase] = useState('');
  const [deleteStockTargetId, setDeleteStockTargetId] = useState<string | null>(null);
  const [deleteMortTargetId, setDeleteMortTargetId] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    date_reception: '',
    effectif_initial: 0,
    cout_achat_poussins: 0,
  });
  const [editLoading, setEditLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  // Mortalité form
  const [mortForm, setMortForm] = useState<CreateMortalitePayload>({
    date: new Date().toISOString().slice(0, 10),
    nombre: 0,
    cause: '',
  });
  const [mortLoading, setMortLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      const [c, s, m, f, p] = await Promise.all([
        cyclesService.getById(id).catch(() => null),
        stocksService.getByCycle(id).catch(() => [] as Stock[]),
        santeService.getByCycle(id).catch(() => [] as Mortalite[]),
        cyclesService.getFinances(id).catch(() => null),
        produitsService.getAll(id).catch(() => [] as ProduitVeterinaire[]),
      ]);

      if (!c) {
        toast.error('Erreur lors du chargement du cycle');
        return;
      }

      setCycle(c);
      setNewPhase(c.phase_courante);
      setStocks(s ?? []);
      setMortalites(m ?? []);
      setProduits(p ?? []);

      if (f) {
        setFinances(f);
      } else {
        const cout =
          (Number(c.cout_achat_poussins) || 0) * (Number(c.effectif_initial) || 0) +
          (s ?? []).reduce((sum, st) => sum + Number(st.cout || 0), 0);
        const vivant = Math.max(
          (Number(c.effectif_initial) || 0) - (m ?? []).reduce((sum, mm) => sum + Number(mm.nombre || 0), 0),
          0,
        );
        setFinances({
          cycle_id: c.id,
          numero_cycle: Number(c.numero_cycle) || 0,
          cout_total: cout,
          total_ventes: 0,
          marge: -cout,
          cout_revient_par_poulet: vivant > 0 ? cout / vivant : 0,
          seuil_rentabilite: 0,
          effectif_vivant: vivant,
        });
      }
    } catch {
      toast.error('Erreur lors du chargement des donnees');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleChangePhase = async () => {
    if (!id || !newPhase) return;
    try {
      const updated = await cyclesService.changePhase(id, newPhase);
      setCycle(updated);
      setNewPhase(updated.phase_courante);
      toast.success('Phase mise à jour');
    } catch {
      toast.error('Erreur lors du changement de phase');
    }
  };

  const phaseIndex = cycle ? PHASES.findIndex((p) => p.value === cycle.phase_courante) : -1;
  const nextPhase = phaseIndex >= 0 && phaseIndex < PHASES.length - 1 ? PHASES[phaseIndex + 1] : null;
  const canManagePhase = user?.role === 'admin' || user?.role === 'comptable';

  const handleNextPhase = async () => {
    if (!id || !nextPhase) return;
    try {
      const updated = await cyclesService.changePhase(id, nextPhase.value);
      setCycle(updated);
      setNewPhase(updated.phase_courante);
      toast.success(`Phase passée à « ${nextPhase.label} »`);
    } catch {
      toast.error('Erreur lors du changement de phase');
    }
  };

  const handleClotureClick = () => {
    if (!id) return;
    navigate(`/cycles/${id}/cloture`);
  };

  const handleEditClick = () => {
    if (!cycle) return;
    setEditForm({
      date_reception: cycle.date_reception?.split('T')[0] || '',
      effectif_initial: cycle.effectif_initial,
      cout_achat_poussins: cycle.cout_achat_poussins || 0,
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async () => {
    if (!id) return;
    setEditLoading(true);
    try {
      const updated = await cyclesService.update(id, editForm);
      setCycle(updated);
      setShowEditModal(false);
      toast.success('Cycle modifié avec succès');
    } catch {
      toast.error('Erreur lors de la modification du cycle');
    } finally {
      setEditLoading(false);
    }
  };

  const { startDownload } = useDownload();

  const handleExportPdf = async () => {
    if (!id) return;
    setPdfLoading(true);
    try {
      await startDownload({
        fileName: `rapport-cycle-${cycle?.numero_cycle || id}.pdf`,
        fetch: (onProgress) =>
          cyclesService.exportPdf(id, onProgress).then((r) =>
            new Blob([r.data], { type: 'application/pdf' })
          ),
      });
    } catch {
      toast.error('Erreur lors de la génération du PDF. Vérifiez que le service PDF est actif.');
    } finally {
      setPdfLoading(false);
    }
  };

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

  const handleAddStock = async (data: Parameters<typeof stocksService.create>[1]) => {
    if (!id) return;
    try {
      await stocksService.create(id, data);
      toast.success(data.sens === 'entree' ? 'Achat enregistré' : 'Distribution enregistrée');
      const s = await stocksService.getByCycle(id);
      setStocks(s);
    } catch {
      toast.error("Erreur lors de l'enregistrement");
      throw new Error('Erreur');
    }
  };

  const handleDeleteStock = async (stockId: string) => {
    setDeleteStockTargetId(stockId);
  };

  const confirmDeleteStock = async () => {
    if (!deleteStockTargetId || !id) return;
    try {
      await stocksService.remove(deleteStockTargetId);
      setStocks((prev) => prev.filter((s) => s.id !== deleteStockTargetId));
    } catch {
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleteStockTargetId(null);
    }
  };

  const handleAddMortalite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setMortLoading(true);
    try {
      await santeService.create(id, mortForm);
      const m = await santeService.getByCycle(id);
      setMortalites(m);
      setMortForm({
        date: new Date().toISOString().slice(0, 10),
        nombre: 0,
        cause: '',
      });
      toast.success('Mortalité enregistrée');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      const msg = axiosErr.response?.data?.message || '';
      if (msg.includes('unique') || msg.includes('dupliquée')) {
        toast.error('Une mortalité existe déjà pour cette date. Modifiez la date ou la journée précédente.');
      } else {
        toast.error('Erreur lors de l\'enregistrement');
      }
    } finally {
      setMortLoading(false);
    }
  };

  const handleDeleteMortalite = async (mortId: string) => {
    setDeleteMortTargetId(mortId);
  };

  const confirmDeleteMortalite = async () => {
    if (!deleteMortTargetId || !id) return;
    try {
      await santeService.remove(deleteMortTargetId);
      setMortalites((prev) => prev.filter((m) => m.id !== deleteMortTargetId));
    } catch {
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleteMortTargetId(null);
    }
  };

  const totalMortalite = (mortalites || []).reduce((sum, m) => sum + Number(m.nombre), 0);
  const tauxMortalite = cycle && cycle.effectif_initial > 0
    ? ((totalMortalite / cycle.effectif_initial) * 100)
    : 0;
  const totalStockCout = (stocks || []).reduce((sum, s) => sum + Number(s.cout), 0);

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

  if (!cycle) {
    return (
      <Box textAlign="center" py={12}>
        <Text color="text.2">Cycle non trouvé.</Text>
      </Box>
    );
  }

  return (
    <VStack spacing={6} align="stretch">
      <HStack justify="space-between" flexWrap="wrap" gap={4}>
        <HStack>
          <Button
            variant="ghost"
            leftIcon={<FiArrowLeft />}
            color="text.2"
            onClick={() => navigate('/cycles')}
            fontSize="sm"
            size="sm"
          >
            Retour
          </Button>
          <Heading size="lg" color="text.1">{cycle.numero_cycle}</Heading>
          {cycle.statut === 'en_cours' && (
            <Tooltip label="Modifier le cycle">
              <IconButton
                aria-label="Modifier le cycle"
                icon={<FiEdit2 />}
                size="xs"
                variant="ghost"
                color="accent.1"
                onClick={handleEditClick}
              />
            </Tooltip>
          )}
          <Badge
            bg={cycle.statut === 'en_cours' ? 'success.1' : 'surface.3'}
            color={cycle.statut === 'en_cours' ? 'white' : 'text.2'}
            borderRadius="full"
            px={2}
          >
            {cycle.statut === 'en_cours' ? 'En cours' : 'Clôturé'}
          </Badge>
          {cycle.statut === 'cloture' && (
            <>
              <Tooltip label="Voir le rapport">
                <IconButton
                  aria-label="Voir le rapport"
                  icon={<FiEye />}
                  size="xs"
                  variant="ghost"
                  color="accent.1"
                  onClick={() => navigate(`/cycles/${id}/rapport`)}
                />
              </Tooltip>
              <Tooltip label="Exporter le rapport PDF">
                <IconButton
                  aria-label="Exporter PDF"
                  icon={<FiDownload />}
                  size="xs"
                  variant="ghost"
                  color="accent.1"
                  onClick={handleExportPdf}
                  isLoading={pdfLoading}
                />
              </Tooltip>
            </>
          )}
        </HStack>

        {cycle.statut === 'en_cours' && canManagePhase && (
          <HStack>
            <Menu>
              <MenuButton
                as={Button}
                w="auto"
                minW={{ base: "200px", md: "160px" }}
                h={{ base: 10, md: 8 }}
                size={{ base: "md", md: "sm" }}
                bg="surface.2"
                borderColor="border.1"
                borderWidth="1px"
                borderRadius="md"
                rightIcon={<FiChevronDown />}
                textAlign="left"
                justifyContent="space-between"
                flexShrink={0}
              >
                {PHASES.find((p) => p.value === newPhase)?.label || 'Sélectionner'}
              </MenuButton>
              <MenuList bg="surface.1" borderColor="border.1">
                {PHASES.map((p) => (
                  <MenuItem
                    key={p.value}
                    bg="surface.1"
                    _hover={{ bg: 'surface.2' }}
                    color="text.1"
                    fontSize={{ base: "md", md: "sm" }}
                    onClick={() => setNewPhase(p.value as string)}
                  >
                    {p.label}
                  </MenuItem>
                ))}
              </MenuList>
            </Menu>
            <Button
              size="sm"
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              leftIcon={<FiCheck />}
              onClick={handleChangePhase}
              fontWeight="bold"
              flexShrink={0}
            >
              Appliquer
            </Button>
            {nextPhase && (
              <Button
                size="sm"
                bg="accent.1"
                color="gray.900"
                _hover={{ bg: 'accent.2' }}
                leftIcon={<FiArrowRight />}
                onClick={handleNextPhase}
                fontWeight="bold"
                flexShrink={0}
              >
                Phase suivante
              </Button>
            )}
            {user?.role === 'admin' && (
              <Button
                size="sm"
                bg="danger.1"
                color="white"
                _hover={{ opacity: 0.8 }}
                onClick={handleClotureClick}
                fontWeight="bold"
                flexShrink={0}
              >
                Clôturer
              </Button>
            )}
          </HStack>
        )}
      </HStack>

      {/* Stepper des phases */}
      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody py={4}>
          <HStack justify="space-between" mb={3} flexWrap="wrap" gap={2}>
            <Text fontSize="sm" color="text.3">Phases du cycle</Text>
            <Badge bg="accent.1" color="gray.900" borderRadius="full" px={2}>
              {PHASES.find((p) => p.value === cycle.phase_courante)?.label || cycle.phase_courante}
            </Badge>
          </HStack>
          <StepperPhase
            phases={PHASES}
            current={cycle.phase_courante}
            completed={cycle.statut === 'cloture'}
          />
        </CardBody>
      </Card>

      {/* Infos du cycle */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        {[
          { label: 'Date réception', value: new Date(cycle.date_reception).toLocaleDateString('fr-FR'), field: 'date_reception' as const },
          { label: 'Effectif initial', value: cycle.effectif_initial.toString(), field: 'effectif_initial' as const },
          { label: 'Phase', value: PHASES.find((p) => p.value === cycle.phase_courante)?.label || cycle.phase_courante, field: null },
          { label: 'Coût total', value: `${Math.round(finances?.cout_total ?? ((Number(cycle.effectif_initial) * Number(cycle.cout_achat_poussins)) + totalStockCout)).toLocaleString('fr-FR')} KMF`, field: 'cout_achat_poussins' as const },
        ].map(({ label, value, field }) => (
          <Card key={label} bg="surface.1" borderColor="border.1" borderWidth="1px">
            <CardBody py={3} px={4}>
              <Text fontSize="xs" color="text.3">{label}</Text>
              {field ? (
                <Text fontSize="md" fontWeight="bold" color="text.1">
                  <ConflitCell entity="cycles" recordId={cycle.id} field={field}>{value}</ConflitCell>
                </Text>
              ) : (
                <Text fontSize="md" fontWeight="bold" color="text.1">{value}</Text>
              )}
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>

      {/* Bilan mortalité */}
      {cycle.statut === 'cloture' && (
        <Card bg="surface.1" borderColor="danger.1" borderWidth="1px">
          <CardBody>
            <Text fontSize="sm" color="text.3">Bilan clôture — Mortalité cumulée</Text>
            <Text fontSize="2xl" fontWeight="bold" color={tauxMortalite > 5 ? 'danger.1' : 'text.1'}>
              {totalMortalite} morts ({tauxMortalite.toFixed(1)}%)
            </Text>
          </CardBody>
        </Card>
      )}

      {/* Onglets Stocks / Mortalité */}
      <Tabs variant="enclosed" colorScheme="blue">
        <TabList w={{ base: "100%", md: "auto" }}>
          <Tab fontSize="sm" _selected={{ bg: 'surface.2', color: 'accent.1' }} color="text.3" flex={{ base: 1, md: 'auto' }}>
            Stocks ({stocks.length})
          </Tab>
          <Tab fontSize="sm" _selected={{ bg: 'surface.2', color: 'accent.1' }} color="text.3" flex={{ base: 1, md: 'auto' }}>
            Mortalite ({mortalites.length})
          </Tab>
          <Tab fontSize="sm" _selected={{ bg: 'surface.2', color: 'accent.1' }} color="text.3" flex={{ base: 1, md: 'auto' }}>
            Bilan financier
          </Tab>
        </TabList>

        <TabPanels>
          {/* --- ONGLET STOCKS --- */}
          <TabPanel px={0} pt={4}>
            {cycle.statut === 'en_cours' && (
              <HStack justify="flex-end" mb={4} spacing={2}>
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

            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
              {Object.entries(stocksByType).map(([key, data]) => {
                const solde = data.entree - data.sortie;
                return (
                  <Card key={key} bg="surface.1" borderColor={TYPE_COLORS[data.type_stock] || 'border.1'} borderWidth="1px">
                    <CardBody py={3} px={4}>
                      <HStack justify="space-between" align="start">
                        <Box>
                          <Text fontSize="xs" color="text.3">
                            {TYPE_STOCK_LABELS[data.type_stock] || data.type_stock}
                          </Text>
                          {data.sous_type && (
                            <Text fontSize="xs" color="text.3" fontStyle="italic">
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
                        <Text fontSize="sm" color="success.1">Entrées: {data.entree.toLocaleString('fr-FR')}</Text>
                        <Text fontSize="sm" color="danger.1">Sorties: {data.sortie.toLocaleString('fr-FR')}</Text>
                      </HStack>
                      <Text fontSize="lg" fontWeight="bold" color={solde > 0 ? 'text.1' : 'danger.1'} mt={1}>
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
                          <Text fontSize="xs" color="text.3">Vaccins / Produits vétérinaires</Text>
                          <Text fontSize="xs" color="text.3" fontStyle="italic">
                            Cycle #{cycle.numero_cycle} ({produits.length} produits)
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
                          <Text fontSize="xs" color="text.3" mt={1}>
                            Dépenses: {totalDepensesVaccins.toLocaleString('fr-FR')} KMF
                          </Text>
                        )}
                      </HStack>
                      <Text fontSize="lg" fontWeight="bold" color={detailUnites !== '0' ? 'text.1' : 'text.3'} mt={1}>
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
                  Achats
                </Tab>
                <Tab fontSize="xs" _selected={{ bg: 'surface.2', color: 'accent.1' }} color="text.3">
                  Distributions
                </Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}>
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
                                    {TYPE_STOCK_LABELS[s.type_stock] || s.type_stock}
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
                </TabPanel>
                <TabPanel px={0}>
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
                                  {TYPE_STOCK_LABELS[s.type_stock] || s.type_stock}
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
                                {cycle.statut === 'en_cours' && (
                                  <Tooltip label="Supprimer">
                                    <IconButton
                                      aria-label="Supprimer"
                                      icon={<FiTrash2 />}
                                      size="xs"
                                      variant="ghost"
                                      color="danger.1"
                                      onClick={() => setDeleteStockTargetId(s.id)}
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
                </TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* --- ONGLET MORTALITÉ --- */}
          <TabPanel px={0} pt={4}>
            {cycle.statut === 'en_cours' && (
              <Card bg="surface.1" borderColor="border.1" borderWidth="1px" mb={4}>
                <CardBody>
                  <Heading size="sm" color="text.1" mb={3}>Enregistrer une mortalité</Heading>
                  <Box as="form" onSubmit={handleAddMortalite}>
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
                      <Input
                        type="date"
                        value={mortForm.date}
                        onChange={(e) => setMortForm({ ...mortForm, date: e.target.value })}
                        bg="surface.2"
                        borderColor="border.1"
                        size="sm"
                        borderRadius="md"
                        required
                      />
                      <Input
                        type="number"
                        placeholder="Nombre"
                        value={mortForm.nombre || ''}
                        onChange={(e) => setMortForm({ ...mortForm, nombre: Number(e.target.value) })}
                        bg="surface.2"
                        borderColor="border.1"
                        size="sm"
                        borderRadius="md"
                        min={1}
                        required
                      />
                      <Input
                        placeholder="Cause"
                        value={mortForm.cause}
                        onChange={(e) => setMortForm({ ...mortForm, cause: e.target.value })}
                        bg="surface.2"
                        borderColor="border.1"
                        size="sm"
                        borderRadius="md"
                        required
                      />
                      <Button
                        type="submit"
                        size="sm"
                        bg="accent.1"
                        color="gray.900"
                        _hover={{ bg: 'accent.2' }}
                        leftIcon={<FiPlus />}
                        isLoading={mortLoading}
                        fontWeight="bold"
                      >
                        Ajouter
                      </Button>
                    </SimpleGrid>
                  </Box>
                </CardBody>
              </Card>
            )}

            {/* Résumé mortalité */}
            <Card bg="surface.1" borderColor="border.1" borderWidth="1px" mb={4}>
              <CardBody py={3}>
                <HStack justify="space-between">
                  <Text fontSize="sm" color="text.3">Total mortalité</Text>
                  <Text fontSize="md" fontWeight="bold" color={tauxMortalite > 5 ? 'danger.1' : 'text.1'}>
                    {totalMortalite} / {cycle.effectif_initial} ({tauxMortalite.toFixed(1)}%)
                  </Text>
                </HStack>
                <Box bg="surface.3" borderRadius="full" h={2} mt={2}>
                  <Box
                    bg={tauxMortalite > 10 ? 'danger.1' : tauxMortalite > 5 ? 'warning.1' : 'success.1'}
                    h={2}
                    borderRadius="full"
                    w={`${Math.min(tauxMortalite, 100)}%`}
                  />
                </Box>
              </CardBody>
            </Card>

            {mortalites.length === 0 ? (
              <Text color="text.3" fontSize="sm" textAlign="center" py={6}>Aucune mortalité enregistrée.</Text>
            ) : (
              <Box overflowX="auto">
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th color="text.3">Date</Th>
                      <Th color="text.3">Nombre</Th>
                      <Th color="text.3">Cause</Th>
                      <Th color="text.3">Enregistré par</Th>
                      <Th />
                    </Tr>
                  </Thead>
                  <Tbody>
                    {mortalites.map((m) => (
                      <Tr key={m.id}>
                        <Td color="text.2">{new Date(m.date).toLocaleDateString('fr-FR')}</Td>
                        <Td color="text.2">{m.nombre}</Td>
                        <Td color="text.2">{m.cause}</Td>
                        <Td color="text.3" fontSize="xs">{creatorLabel(m.creator)}</Td>
                        <Td>
                          {cycle.statut === 'en_cours' && (
                            <Tooltip label="Supprimer">
                              <IconButton
                                aria-label="Supprimer"
                                icon={<FiTrash2 />}
                                size="xs"
                                variant="ghost"
                                color="danger.1"
                                onClick={() => handleDeleteMortalite(m.id)}
                              />
                            </Tooltip>
                          )}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            )}
          </TabPanel>

          {/* --- ONGLET BILAN FINANCIER --- */}
          <TabPanel px={0} pt={4}>
            {finances ? (
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
                  <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                    <CardBody py={3} px={4}>
                      <Text fontSize="xs" color="text.3">Cout total</Text>
                      <Text fontSize="lg" fontWeight="bold" color="text.1">
                        {Math.round(finances.cout_total).toLocaleString('fr-FR')} KMF
                      </Text>
                    </CardBody>
                  </Card>
                  <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                    <CardBody py={3} px={4}>
                      <Text fontSize="xs" color="text.3">Recettes totales</Text>
                      <Text fontSize="lg" fontWeight="bold" color="text.1">
                        {Math.round(finances.total_ventes).toLocaleString('fr-FR')} KMF
                      </Text>
                    </CardBody>
                  </Card>
                  <Card bg="surface.1" borderColor={finances.marge >= 0 ? 'success.1' : 'danger.1'} borderWidth="1px">
                    <CardBody py={3} px={4}>
                      <Text fontSize="xs" color="text.3">Marge</Text>
                      <Text fontSize="lg" fontWeight="bold" color={finances.marge >= 0 ? 'success.1' : 'danger.1'}>
                        {finances.marge >= 0 ? '+' : ''}{Math.round(finances.marge).toLocaleString('fr-FR')} KMF
                      </Text>
                    </CardBody>
                  </Card>
                  <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                    <CardBody py={3} px={4}>
                      <Text fontSize="xs" color="text.3">Cout revient / poulet</Text>
                      <Text fontSize="lg" fontWeight="bold" color="text.1">
                        {finances.cout_revient_par_poulet.toLocaleString('fr-FR')} KMF
                      </Text>
                    </CardBody>
                  </Card>
                  <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                    <CardBody py={3} px={4}>
                      <Text fontSize="xs" color="text.3">Seuil rentabilite</Text>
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
              </VStack>
            ) : (
              <TableLoading label="Chargement des données financières…" py={6} />
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>
      <StockFormModal
        isOpen={isOpen}
        onClose={onClose}
        onSubmit={handleAddStock}
        stockDisponible={calculerStockDisponible}
        stocks={stocks}
        initialSens={initialSens}
      />
      <ConfirmModal
        isOpen={deleteStockTargetId !== null}
        onClose={() => setDeleteStockTargetId(null)}
        onConfirm={confirmDeleteStock}
        title="Supprimer le mouvement"
        message="Êtes-vous sûr de vouloir supprimer ce mouvement de stock ? Cette action est irréversible."
      />
      <ConfirmModal
        isOpen={deleteMortTargetId !== null}
        onClose={() => setDeleteMortTargetId(null)}
        onConfirm={confirmDeleteMortalite}
        title="Supprimer la mortalité"
        message="Êtes-vous sûr de vouloir supprimer cet enregistrement de mortalité ? Cette action est irréversible."
      />
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} size="md" isCentered>
        <ModalOverlay />
        <ModalContent mx={{ base: 4, md: 0 }}>
          <ModalHeader color="text.1">Modifier le cycle #{cycle?.numero_cycle}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={3}>
              <Box w="full">
                <Text fontSize="sm" color="text.3" mb={1}>Date de réception</Text>
                <Input
                  type="date"
                  value={editForm.date_reception}
                  onChange={(e) => setEditForm({ ...editForm, date_reception: e.target.value })}
                  bg="surface.2"
                  borderColor="border.1"
                  borderRadius="md"
                  size="sm"
                />
              </Box>
              <Box w="full">
                <Text fontSize="sm" color="text.3" mb={1}>Effectif initial</Text>
                <Input
                  type="number"
                  value={editForm.effectif_initial}
                  onChange={(e) => setEditForm({ ...editForm, effectif_initial: Number(e.target.value) })}
                  bg="surface.2"
                  borderColor="border.1"
                  borderRadius="md"
                  size="sm"
                  min={1}
                />
              </Box>
              <Box w="full">
                <Text fontSize="sm" color="text.3" mb={1}>Coût d'achat des poussins (KMF)</Text>
                <Input
                  type="number"
                  value={editForm.cout_achat_poussins}
                  onChange={(e) => setEditForm({ ...editForm, cout_achat_poussins: Number(e.target.value) })}
                  bg="surface.2"
                  borderColor="border.1"
                  borderRadius="md"
                  size="sm"
                  min={0}
                />
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowEditModal(false)}>
              Annuler
            </Button>
            <Button
              size="sm"
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              isLoading={editLoading}
              fontWeight="bold"
              onClick={handleEditSubmit}
            >
              Enregistrer
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
