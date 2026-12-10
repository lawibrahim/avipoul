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
  Icon,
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
import { FiArrowLeft, FiPlus, FiTrash2, FiCheck, FiEdit2, FiDownload, FiEye, FiChevronDown, FiArrowRight, FiAlertTriangle, FiExternalLink } from 'react-icons/fi';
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
import { santeService, Mortalite, CreateMortalitePayload } from '../services/sante.service';
import { FinancesData } from '../services/ventes.service';
import { PerformanceData, PeseeHebdo } from '../services/cycles.service';
import { useAuth } from '../contexts/AuthContext';
import { creatorLabel } from '../utils/creatorLabel';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import StepperPhase from '../components/StepperPhase';
import { useAppToast } from '../components/AppToast';
import { ConflitCell } from '../components/ConflitCell';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';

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

const ITEMS_PER_PAGE = 10;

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
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [newPhase, setNewPhase] = useState('');
  const [deleteStockTargetId, setDeleteStockTargetId] = useState<string | null>(null);
  const [deleteMortTargetId, setDeleteMortTargetId] = useState<string | null>(null);
  const [achatsPage, setAchatsPage] = useState(1);
  const [distributionsPage, setDistributionsPage] = useState(1);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    date_reception: '',
    effectif_initial: 0,
    cout_achat_poussins: 0,
    poids_initial_g: 40,
    poids_initial_source: 'default' as 'default' | 'pesee',
    poids_moyen_final_kg: '' as string,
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

  // Pesées hebdomadaires
  const [pesees, setPesees] = useState<PeseeHebdo[]>([]);
  const [peseeForm, setPeseeForm] = useState<{ semaine: number; poids_moyen_kg: string; date_pesee: string }[]>([]);
  const [peseeLoading, setPeseeLoading] = useState(false);

  const loadData = useCallback(() => {
    if (!id) return Promise.resolve();
    return Promise.all([
        cyclesService.getById(id).catch(() => null),
        stocksService.getByCycle(id).catch(() => [] as Stock[]),
        santeService.getByCycle(id).catch(() => [] as Mortalite[]),
        cyclesService.getFinances(id).catch(() => null),
        produitsService.getAll().catch(() => [] as ProduitVeterinaire[]),
        cyclesService.getPerformance(id).catch(() => null),
        cyclesService.getPesees(id).catch(() => [] as PeseeHebdo[]),
      ]).then(([c, s, m, f, p, perf, peseesData]) => {
      if (!c) {
        toast.error('Erreur lors du chargement du cycle');
        return;
      }

      setCycle(c);
      setNewPhase(c.phase_courante);
      setStocks(s ?? []);
      setMortalites(m ?? []);
      setProduits(p ?? []);
      setPerformance(perf);
      setPesees(peseesData ?? []);

      // Initialiser le formulaire de pesées (6 semaines)
      const peseesMap = new Map((peseesData ?? []).map((p) => [p.semaine, p]));
      const initialForm = Array.from({ length: 6 }, (_, i) => {
        const s = i + 1;
        const existing = peseesMap.get(s);
        return {
          semaine: s,
          poids_moyen_kg: existing ? String(existing.poids_moyen_kg) : '',
          date_pesee: existing ? existing.date_pesee : new Date().toISOString().slice(0, 10),
        };
      });
      setPeseeForm(initialForm);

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
      })
      .catch(() => {
        toast.error('Erreur lors du chargement des donnees');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id, toast]);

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
      poids_initial_g: performance?.poids_initial_g ?? (Number(cycle.poids_initial_g) || 40),
      poids_initial_source: performance?.poids_initial_source ?? 'default',
      poids_moyen_final_kg:
        performance?.poids_moyen_final_kg != null ? String(performance.poids_moyen_final_kg) : '',
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async () => {
    if (!id) return;
    setEditLoading(true);
    try {
      const poidsFinalNum = Number(editForm.poids_moyen_final_kg);
      const payload: Parameters<typeof cyclesService.update>[1] = {
        poids_initial_g: editForm.poids_initial_g,
        poids_initial_source: editForm.poids_initial_source,
        poids_moyen_final_kg:
          editForm.poids_moyen_final_kg !== '' && poidsFinalNum > 0 ? poidsFinalNum : null,
        poids_final_source:
          editForm.poids_moyen_final_kg !== '' && poidsFinalNum > 0 ? 'pesee' : null,
      };
      if (cycle?.statut === 'en_cours') {
        payload.date_reception = editForm.date_reception;
        payload.effectif_initial = editForm.effectif_initial;
        payload.cout_achat_poussins = editForm.cout_achat_poussins;
      }
      const updated = await cyclesService.update(id, payload);
      setCycle(updated);
      setShowEditModal(false);
      toast.success('Cycle modifié avec succès');
      loadData();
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

  // --- Pesées hebdomadaires ---
  const handleSavePesee = async (semaine: number) => {
    if (!id) return;
    const row = peseeForm.find((r) => r.semaine === semaine);
    if (!row || !row.poids_moyen_kg) return;
    setPeseeLoading(true);
    try {
      await cyclesService.savePesee(id, {
        semaine,
        poids_moyen_kg: parseFloat(row.poids_moyen_kg),
        date_pesee: row.date_pesee,
      });
      toast.success(`Pesée S${semaine} enregistrée`);
      // Recharger les données
      const [peseesData, perf] = await Promise.all([
        cyclesService.getPesees(id).catch(() => [] as PeseeHebdo[]),
        cyclesService.getPerformance(id).catch(() => null),
      ]);
      setPesees(peseesData ?? []);
      setPerformance(perf);
      // Mettre à jour le formulaire
      const peseesMap = new Map(peseesData.map((p) => [p.semaine, p]));
      setPeseeForm((prev) =>
        prev.map((r) => {
          const existing = peseesMap.get(r.semaine);
          return existing
            ? { ...r, poids_moyen_kg: String(existing.poids_moyen_kg), date_pesee: existing.date_pesee }
            : r;
        }),
      );
    } catch {
      toast.error('Erreur lors de l\'enregistrement de la pesée');
    } finally {
      setPeseeLoading(false);
    }
  };

  const handleDeletePesee = async (semaine: number) => {
    if (!id) return;
    setPeseeLoading(true);
    try {
      await cyclesService.deletePesee(id, semaine);
      toast.success(`Pesée S${semaine} supprimée`);
      const [peseesData, perf] = await Promise.all([
        cyclesService.getPesees(id).catch(() => [] as PeseeHebdo[]),
        cyclesService.getPerformance(id).catch(() => null),
      ]);
      setPesees(peseesData ?? []);
      setPerformance(perf);
      setPeseeForm((prev) =>
        prev.map((r) =>
          r.semaine === semaine ? { ...r, poids_moyen_kg: '' } : r,
        ),
      );
    } catch {
      toast.error('Erreur lors de la suppression de la pesée');
    } finally {
      setPeseeLoading(false);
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

  const achatsVet = useMemo(() => {
    // Produits vétérinaires ACHETÉS durant ce cycle (pas les résidus transférés).
    return produits.filter((p) => (p.cycle_achat_id ?? p.cycle_id) === id);
  }, [produits, id]);

  const distributionsSorties = useMemo(() => {
    return stocks.filter((s) => s.sens === 'sortie');
  }, [stocks]);

  const produitsRattaches = useMemo(() => {
    return produits.filter((p) => p.cycle_id === id);
  }, [produits, id]);

  const totalDepensesVaccins = useMemo(() => {
    // Dépenses = produits ACHETÉS durant ce cycle (cycle_achat_id),
    // pas ceux dont le stock restant a été rattaché après transfert.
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

  const [prevCycleId, setPrevCycleId] = useState(id);
  if (prevCycleId !== id) {
    setPrevCycleId(id);
    setAchatsPage(1);
    setDistributionsPage(1);
  }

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
          <Tooltip label={cycle.statut === 'en_cours' ? 'Modifier le cycle' : 'Corriger les poids du lot'}>
            <IconButton
              aria-label={cycle.statut === 'en_cours' ? 'Modifier le cycle' : 'Corriger les poids du lot'}
              icon={<FiEdit2 />}
              size="xs"
              variant="ghost"
              color="accent.1"
              onClick={handleEditClick}
            />
          </Tooltip>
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
                  onClick={() => navigate('/rapports')}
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
                <Box fontSize="md" fontWeight="bold" color="text.1">
                  <ConflitCell entity="cycles" recordId={cycle.id} field={field}>{value}</ConflitCell>
                </Box>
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
            Performance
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
                          <HStack spacing={1} align="center">
                            <Text fontSize="xs" color="text.3">
                              {TYPE_STOCK_LABELS[data.type_stock] || data.type_stock}
                            </Text>
                          </HStack>
                          {data.dernierSousType && (
                            <Text fontSize="xs" color="text.3" fontStyle="italic">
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
                          <Text fontSize="xs" color="text.3">Vaccins / Produits vétérinaires</Text>
                          <Text fontSize="xs" color="text.3" fontStyle="italic">
                            {/* Cycle #{cycle.numero_cycle} */} ({produitsRattaches.length} produits)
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
                        <Text fontSize="xs" color="text.3" mt={1}>
                          Dépenses: {totalDepensesVaccins.toLocaleString('fr-FR')} KMF
                        </Text>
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
                                  {TYPE_STOCK_LABELS[row.s.type_stock] || row.s.type_stock}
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
                                {cycle.statut === 'en_cours' && (
                                  <Tooltip label="Supprimer">
                                    <IconButton
                                      aria-label="Supprimer"
                                      icon={<FiTrash2 />}
                                      size="xs"
                                      variant="ghost"
                                      color="danger.1"
                                      onClick={() => setDeleteStockTargetId(row.s.id)}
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
                                {row.p.cycle_achat_id && row.p.cycle_achat_id !== id ? (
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
                {achatsRows.length > ITEMS_PER_PAGE && (
                  <Box pt={3}>
                    <Pagination currentPage={currentAchatsPage} totalPages={totalAchatsPages} onPageChange={setAchatsPage} />
                  </Box>
                )}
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
                                  {TYPE_STOCK_LABELS[s.type_stock] || s.type_stock}
                                </Box>
                              </Td>
                              <Td color="text.2" fontSize="xs">{s.sous_type ? (SOUS_TYPE_LABELS[s.sous_type] || s.sous_type) : '—'}</Td>
                              <Td color="text.2" fontWeight="medium">{Number(s.quantite).toLocaleString('fr-FR')}</Td>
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
                {distributionsSorties.length > ITEMS_PER_PAGE && (
                  <Box pt={3}>
                    <Pagination currentPage={currentDistributionsPage} totalPages={totalDistributionsPages} onPageChange={setDistributionsPage} />
                  </Box>
                )}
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

          {/* --- ONGLET PERFORMANCE --- */}
          <TabPanel px={0} pt={4}>
            <VStack spacing={5} align="stretch">
              {/* --- Performance zootechnique --- */}
              <Box>
                <Heading size="sm" color="text.1" mb={3}>Performance zootechnique</Heading>
                {performance ? (
                  <VStack spacing={4} align="stretch">
                    <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                      <CardBody>
                        {performance.ic.calculable && performance.ic.valeur !== null ? (
                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                            <VStack align="start" spacing={1}>
                              <Text fontSize="xs" color="text.3">Indice de consommation</Text>
                              <HStack align="baseline" spacing={2}>
                                <Text fontSize={{ base: '3xl', md: '4xl' }} fontWeight="bold" color="accent.1">
                                  {performance.ic.valeur.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                                </Text>
                                <Badge
                                  bg={
                                    performance.ic.valeur < 2
                                      ? 'rgba(56,161,105,0.15)'
                                      : performance.ic.valeur <= 2.5
                                        ? 'rgba(49,151,149,0.15)'
                                        : performance.ic.valeur <= 3
                                          ? 'rgba(236,201,75,0.15)'
                                          : 'rgba(229,62,62,0.15)'
                                  }
                                  color={
                                    performance.ic.valeur < 2
                                      ? 'success.1'
                                      : performance.ic.valeur <= 2.5
                                        ? 'teal.300'
                                        : performance.ic.valeur <= 3
                                          ? 'warning.1'
                                          : 'danger.1'
                                  }
                                  borderRadius="full"
                                  px={2}
                                >
                                  {performance.ic.valeur < 2
                                    ? 'Excellent'
                                    : performance.ic.valeur <= 2.5
                                      ? 'Bon'
                                      : performance.ic.valeur <= 3
                                        ? 'Moyen'
                                        : 'À améliorer'}
                                </Badge>
                              </HStack>
                              <Text fontSize="xs" color="text.3">
                                kg d&apos;aliment par kg de gain de poids — plus c&apos;est bas, mieux c&apos;est.
                              </Text>
                              {performance.ic.valeur < 0.8 && (
                                <Text fontSize="xs" color="danger.1" mt={1}>
                                  ⚠ IC anormalement bas — données incomplètes ou erronées.
                                </Text>
                              )}
                              {performance.ic.valeur > 5.0 && (
                                <Text fontSize="xs" color="danger.1" mt={1}>
                                  ⚠ IC anormalement élevé — vérifiez les poids et l&apos;aliment distribué.
                                </Text>
                              )}
                            </VStack>
                            <VStack
                              align="stretch"
                              spacing={0}
                              bg="surface.2"
                              borderRadius="md"
                              p={3}
                              justify="center"
                            >
                              <Text fontSize="sm" color="text.2" textAlign="center">
                                {performance.aliment_consomme_kg.toLocaleString('fr-FR')} kg d&apos;aliment consommé
                              </Text>
                              <Text fontSize="sm" color="text.3" textAlign="center">÷</Text>
                              <Text fontSize="sm" color="text.2" textAlign="center">
                                {(performance.gain_poids_kg ?? 0).toLocaleString('fr-FR')} kg de gain de poids
                              </Text>
                              <Text fontSize="sm" color="text.3" textAlign="center">=</Text>
                              <Text fontSize="md" fontWeight="bold" color="text.1" textAlign="center">
                                {performance.ic.valeur.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                              </Text>
                            </VStack>
                          </SimpleGrid>
                        ) : (
                          <VStack align="start" spacing={2}>
                            <HStack>
                              <Text fontSize="xs" color="text.3">Indice de consommation</Text>
                              <Badge bg="surface.3" color="warning.1" borderRadius="full" px={2}>
                                Non calculable
                              </Badge>
                            </HStack>
                            <Text fontSize="lg" fontWeight="bold" color="text.3">—</Text>
                            <VStack align="start" spacing={1}>
                              {performance.ic.manques.map((m) => (
                                <HStack key={m} spacing={2}>
                                  <Icon as={FiAlertTriangle} color="warning.1" boxSize={3.5} />
                                  <Text fontSize="sm" color="text.2">{m}</Text>
                                </HStack>
                              ))}
                            </VStack>
                          </VStack>
                        )}
                      </CardBody>
                    </Card>

                    <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
                      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                        <CardBody py={3} px={4}>
                          <Text fontSize="xs" color="text.3">Aliment consommé</Text>
                          <Text fontSize="lg" fontWeight="bold" color="text.1">
                            {performance.aliment_consomme_kg.toLocaleString('fr-FR')} kg
                          </Text>
                        </CardBody>
                      </Card>
                      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                        <CardBody py={3} px={4}>
                          <HStack justify="space-between" align="center">
                            <Text fontSize="xs" color="text.3">Poids moyen initial</Text>
                            <Badge
                              bg="surface.3"
                              color={performance.poids_initial_source === 'pesee' ? 'accent.1' : 'text.3'}
                              borderRadius="full"
                              px={2}
                              fontSize="xs"
                            >
                              {performance.poids_initial_source === 'pesee' ? 'Pesée' : 'Défaut'}
                            </Badge>
                          </HStack>
                          <Text fontSize="lg" fontWeight="bold" color="text.1">
                            {performance.poids_initial_g.toLocaleString('fr-FR')} g
                          </Text>
                        </CardBody>
                      </Card>
                      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                        <CardBody py={3} px={4}>
                          <HStack justify="space-between" align="center">
                            <Text fontSize="xs" color="text.3">Poids moyen final</Text>
                            {performance.poids_moyen_final_kg !== null ? (
                              <Badge bg="surface.3" color="accent.1" borderRadius="full" px={2} fontSize="xs">
                                Pesée
                              </Badge>
                            ) : (
                              <Badge bg="surface.3" color="warning.1" borderRadius="full" px={2} fontSize="xs">
                                Non mesuré
                              </Badge>
                            )}
                          </HStack>
                          <Text fontSize="lg" fontWeight="bold" color={performance.poids_moyen_final_kg !== null ? 'text.1' : 'text.3'}>
                            {performance.poids_moyen_final_kg !== null
                              ? `${performance.poids_moyen_final_kg.toLocaleString('fr-FR')} kg`
                              : '—'}
                          </Text>
                        </CardBody>
                      </Card>
                      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                        <CardBody py={3} px={4}>
                          <Text fontSize="xs" color="text.3">Gain de poids</Text>
                          <Text fontSize="lg" fontWeight="bold" color={performance.gain_poids_kg !== null ? 'text.1' : 'text.3'}>
                            {performance.gain_poids_kg !== null
                              ? `${performance.gain_poids_kg.toLocaleString('fr-FR')} kg`
                              : '—'}
                          </Text>
                        </CardBody>
                      </Card>
                      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                        <CardBody py={3} px={4}>
                          <Text fontSize="xs" color="text.3">GMQ</Text>
                          <Text fontSize="lg" fontWeight="bold" color={performance.gmq_g_jour !== null ? 'text.1' : 'text.3'}>
                            {performance.gmq_g_jour !== null
                              ? `${performance.gmq_g_jour.toLocaleString('fr-FR')} g/jour`
                              : '—'}
                          </Text>
                        </CardBody>
                      </Card>
                      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                        <CardBody py={3} px={4}>
                          <Text fontSize="xs" color="text.3">Taux de survie</Text>
                          <Text fontSize="lg" fontWeight="bold" color={performance.taux_survie_pct >= 95 ? 'success.1' : 'text.1'}>
                            {performance.taux_survie_pct.toLocaleString('fr-FR')} %
                          </Text>
                        </CardBody>
                      </Card>
                    </SimpleGrid>
                  </VStack>
                ) : (
                  <TableLoading label="Chargement des données de performance…" py={6} />
                )}
              </Box>

              {/* --- Pesées hebdomadaires --- */}
              <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                <CardBody>
                  <Heading size="sm" color="text.1" mb={3}>Pesées hebdomadaires</Heading>
                  <Text fontSize="xs" color="text.3" mb={4}>
                    Saisissez le poids moyen mesuré chaque semaine pour calculer l&apos;IC hebdomadaire.
                  </Text>
                  <Box overflowX="auto">
                    <Table size="sm" variant="simple">
                      <Thead>
                        <Tr>
                          <Th color="text.3" w="60px">Semaine</Th>
                          <Th color="text.3">Poids moyen (kg)</Th>
                          <Th color="text.3" w="130px">Date</Th>
                          <Th color="text.3" isNumeric>Aliment distribué</Th>
                          <Th color="text.3" isNumeric>IC hebdo</Th>
                          <Th color="text.3" w="80px">Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {peseeForm.map((row) => {
                          const existing = pesees.find((p) => p.semaine === row.semaine);
                          const hasData = existing !== undefined;
                          const icEntry = performance?.evolution_hebdo.find((e) => e.semaine === row.semaine);
                          return (
                            <Tr key={row.semaine} bg={hasData ? 'rgba(56,161,105,0.05)' : undefined}>
                              <Td>
                                <Text fontSize="sm" fontWeight="bold" color="text.1">S{row.semaine}</Text>
                              </Td>
                              <Td>
                                <Input
                                  type="number"
                                  step="0.001"
                                  min="0"
                                  placeholder="Ex: 0.250"
                                  value={row.poids_moyen_kg}
                                  onChange={(e) =>
                                    setPeseeForm((prev) =>
                                      prev.map((r) =>
                                        r.semaine === row.semaine
                                          ? { ...r, poids_moyen_kg: e.target.value }
                                          : r,
                                      ),
                                    )
                                  }
                                  bg="surface.2"
                                  borderColor="border.1"
                                  borderRadius="md"
                                  size="xs"
                                  maxW="120px"
                                  isDisabled={peseeLoading}
                                />
                              </Td>
                              <Td>
                                <Input
                                  type="date"
                                  value={row.date_pesee}
                                  onChange={(e) =>
                                    setPeseeForm((prev) =>
                                      prev.map((r) =>
                                        r.semaine === row.semaine
                                          ? { ...r, date_pesee: e.target.value }
                                          : r,
                                      ),
                                    )
                                  }
                                  bg="surface.2"
                                  borderColor="border.1"
                                  borderRadius="md"
                                  size="xs"
                                  isDisabled={peseeLoading}
                                />
                              </Td>
                              <Td isNumeric>
                                {icEntry && icEntry.aliment_kg != null
                                  ? <Text fontSize="sm" color="text.2">{icEntry.aliment_kg.toLocaleString('fr-FR')} kg</Text>
                                  : <Text fontSize="sm" color="text.3">—</Text>
                                }
                              </Td>
                              <Td isNumeric>
                                {icEntry && icEntry.ic != null
                                  ? icEntry.ic < 0.8 || icEntry.ic > 5.0
                                    ? <Badge
                                        bg={icEntry.ic < 0.8 ? 'rgba(229,62,62,0.2)' : 'rgba(229,62,62,0.15)'}
                                        color="danger.1"
                                        borderRadius="full"
                                        px={2}
                                        fontSize="xs"
                                        title={icEntry.ic < 0.8 ? 'IC anormalement bas — données incomplètes ou erronées' : 'IC anormalement élevé — vérifiez les données'}
                                      >
                                        ⚠ {icEntry.ic.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                                      </Badge>
                                    : <Badge
                                        bg="rgba(56,161,105,0.15)"
                                        color="success.1"
                                        borderRadius="full"
                                        px={2}
                                        fontSize="xs"
                                      >
                                        {icEntry.ic.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                                      </Badge>
                                  : <Text fontSize="sm" color="text.3">—</Text>
                                }
                              </Td>
                              <Td>
                                <HStack spacing={1}>
                                  {row.poids_moyen_kg && (
                                    <Tooltip label="Enregistrer">
                                      <IconButton
                                        aria-label="Enregistrer"
                                        icon={<FiCheck />}
                                        size="xs"
                                        colorScheme="green"
                                        variant="ghost"
                                        onClick={() => handleSavePesee(row.semaine)}
                                        isLoading={peseeLoading}
                                      />
                                    </Tooltip>
                                  )}
                                  {hasData && (
                                    <Tooltip label="Supprimer">
                                      <IconButton
                                        aria-label="Supprimer"
                                        icon={<FiTrash2 />}
                                        size="xs"
                                        colorScheme="red"
                                        variant="ghost"
                                        onClick={() => handleDeletePesee(row.semaine)}
                                        isLoading={peseeLoading}
                                      />
                                    </Tooltip>
                                  )}
                                </HStack>
                              </Td>
                            </Tr>
                          );
                        })}
                      </Tbody>
                    </Table>
                  </Box>
                </CardBody>
              </Card>

              {/* --- Évolution de l'IC --- */}
              <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
                <CardBody>
                  <Heading size="sm" color="text.1" mb={3}>Évolution de l&apos;IC</Heading>
                  {!performance || performance.evolution_hebdo.filter((e) => e.ic !== null).length === 0 ? (
                    <VStack py={6} spacing={2}>
                      <Text fontSize="sm" color="text.2" textAlign="center">
                        Aucune donnée hebdomadaire pour l&apos;instant.
                      </Text>
                      <Text fontSize="xs" color="text.3" textAlign="center">
                        L&apos;évolution de l&apos;IC apparaîtra ici dès que des pesées hebdomadaires seront enregistrées.
                      </Text>
                    </VStack>
                  ) : (
                    <Box h={{ base: '220px', md: '260px' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={performance.evolution_hebdo.map((e) => ({ semaine: `S${e.semaine}`, ic: e.ic }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--chakra-colors-border-1)" />
                          <XAxis dataKey="semaine" tick={{ fill: 'var(--chakra-colors-text-3)', fontSize: 12 }} />
                          <YAxis tick={{ fill: 'var(--chakra-colors-text-3)', fontSize: 12 }} domain={['auto', 'auto']} />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: 'var(--chakra-colors-surface-2)',
                              border: '1px solid var(--chakra-colors-border-1)',
                              borderRadius: 8,
                              fontSize: 12,
                              color: 'var(--chakra-colors-text-1)',
                            }}
                            formatter={(value) => [`${value}`, 'IC']}
                          />
                          <Line type="monotone" dataKey="ic" stroke="#38B2AC" strokeWidth={2} dot={{ r: 4 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </Box>
                  )}
                </CardBody>
              </Card>

              {/* --- Bilan économique --- */}
              <Box>
                <Heading size="sm" color="text.1" mb={3}>Bilan économique</Heading>
                {finances ? (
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
                        <HStack spacing={2} align="baseline">
                          <Text fontSize="lg" fontWeight="bold" color={finances.marge >= 0 ? 'success.1' : 'danger.1'}>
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
                ) : (
                  <TableLoading label="Chargement des données financières…" py={6} />
                )}
                <Button
                  mt={4}
                  size="sm"
                  variant="link"
                  color="primary.1"
                  rightIcon={<FiExternalLink />}
                  onClick={() => navigate(`/rapports`)}
                >
                  Voir le rapport complet
                </Button>
              </Box>
            </VStack>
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
              {cycle?.statut === 'cloture' ? (
                <Text fontSize="sm" color="text.3">
                  Cycle clôturé : seuls les poids du lot peuvent être corrigés.
                </Text>
              ) : (
                <>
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
                </>
              )}
              <Box w="full">
                <HStack justify="space-between" mb={1}>
                  <Text fontSize="sm" color="text.3">Poids moyen initial par poussin (g)</Text>
                  <Badge
                    bg="surface.3"
                    color={editForm.poids_initial_source === 'pesee' ? 'accent.1' : 'text.3'}
                    borderRadius="full"
                    px={2}
                    fontSize="xs"
                  >
                    {editForm.poids_initial_source === 'pesee' ? 'Pesée' : 'Défaut'}
                  </Badge>
                </HStack>
                <Input
                  type="number"
                  value={editForm.poids_initial_g || ''}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      poids_initial_g: Number(e.target.value),
                      poids_initial_source: 'pesee',
                    })
                  }
                  bg="surface.2"
                  borderColor="border.1"
                  borderRadius="md"
                  size="sm"
                  min={1}
                />
              </Box>
              <Box w="full">
                <Text fontSize="sm" color="text.3" mb={1}>Poids moyen final par poulet (kg)</Text>
                <Input
                  type="number"
                  value={editForm.poids_moyen_final_kg}
                  onChange={(e) => setEditForm({ ...editForm, poids_moyen_final_kg: e.target.value })}
                  bg="surface.2"
                  borderColor="border.1"
                  borderRadius="md"
                  size="sm"
                  placeholder="Résultat de la pesée finale du lot"
                  step="0.001"
                  min={0}
                />
                <Text mt={1} fontSize="xs" color="text.3">
                  Facultatif — requis pour calculer l&apos;IC. Videz le champ pour effacer la mesure.
                </Text>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <HStack spacing={2}>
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
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
