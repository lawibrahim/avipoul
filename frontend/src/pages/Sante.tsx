import { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Button,
  Card,
  CardBody,
  Heading,
  Input,
  Text,
  Menu,
  MenuButton,
  MenuItem,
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
  Badge,
  Divider,
} from '@chakra-ui/react';
import PageLoading from '../components/PageLoading';
import TableLoading from '../components/TableLoading';
import { FiPlus, FiTrash2, FiCheck, FiChevronDown } from 'react-icons/fi';
import { cyclesService, Cycle } from '../services/cycles.service';
import { santeService, Mortalite, CreateMortalitePayload } from '../services/sante.service';
import { vaccinationsService, Vaccination, CreateVaccinationPayload } from '../services/vaccinations.service';
import { produitsService, ProduitVeterinaire } from '../services/produits.service';
import ConfirmModal from '../components/ConfirmModal';
import { responsiveText } from '../theme/designTokens';
import { creatorLabel } from '../utils/creatorLabel';
import { useAppToast } from '../components/AppToast';
import { ConflitCell, ConflitRowDot } from '../components/ConflitCell';
import ScrollableMenuList from '../components/ScrollableMenuList';

export default function Sante() {
  const toast = useAppToast();
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [selectedCycle, setSelectedCycle] = useState('');
  const [selectedCycleData, setSelectedCycleData] = useState<Cycle | null>(null);
  const [mortalites, setMortalites] = useState<Mortalite[]>([]);
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [loading, setLoading] = useState(true);
  const [mortalitesLoading, setMortalitesLoading] = useState(true);
  const [vaccinationsLoading, setVaccinationsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleteType, setDeleteType] = useState<'mortalite' | 'vaccination'>('mortalite');
  const [produits, setProduits] = useState<ProduitVeterinaire[]>([]);

  const [mortaliteForm, setMortaliteForm] = useState<CreateMortalitePayload>({
    date: new Date().toISOString().slice(0, 10),
    nombre: 0,
    cause: '',
  });

  const [vaccinationForm, setVaccinationForm] = useState<CreateVaccinationPayload>({
    cycle_id: '',
    produit: '',
    produit_id: undefined,
    date_prevue: new Date().toISOString().slice(0, 10),
    quantite_utilisee: undefined,
    rappel: false,
    notes: '',
  });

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

  const loadMortalites = useCallback(() => {
    if (!selectedCycle) {
      // Ferme sans cycle : ne jamais laisser le chargement actif.
      return Promise.resolve().then(() => setMortalitesLoading(false));
    }
    return Promise.resolve()
      .then(() => {
        setMortalitesLoading(true);
        return santeService.getByCycle(selectedCycle);
      })
      .then(setMortalites)
      .catch(() => {
        toast.error('Erreur lors du chargement des mortalités');
      })
      .finally(() => {
        setMortalitesLoading(false);
      });
  }, [selectedCycle, toast]);

  const loadVaccinations = useCallback(() => {
    if (!selectedCycle) {
      // Ferme sans cycle : ne jamais laisser le chargement actif.
      return Promise.resolve().then(() => setVaccinationsLoading(false));
    }
    return Promise.resolve()
      .then(() => {
        setVaccinationsLoading(true);
        return vaccinationsService.getByCycle(selectedCycle);
      })
      .then(setVaccinations)
      .catch(() => {
        toast.error('Erreur lors du chargement des vaccinations');
      })
      .finally(() => {
        setVaccinationsLoading(false);
      });
  }, [selectedCycle, toast]);

  useEffect(() => { loadMortalites(); loadVaccinations(); }, [loadMortalites, loadVaccinations]);

  useEffect(() => {
    if (!selectedCycle) return;
    produitsService.getAll(selectedCycle).then(setProduits).catch(() => setProduits([]));
  }, [selectedCycle]);

  const handleMortaliteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCycle) return;
    setSubmitting(true);
    try {
      await santeService.create(selectedCycle, mortaliteForm);
      toast.success('Mortalité enregistrée');
      setMortaliteForm({ date: new Date().toISOString().slice(0, 10), nombre: 0, cause: '' });
      await loadMortalites();
    } catch {
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVaccinationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCycle) return;
    setSubmitting(true);
    try {
      await vaccinationsService.create({ ...vaccinationForm, cycle_id: selectedCycle });
      toast.success('Vaccination planifiée');
      setVaccinationForm({ cycle_id: '', produit: '', produit_id: undefined, date_prevue: new Date().toISOString().slice(0, 10), quantite_utilisee: undefined, rappel: false, notes: '' });
      await loadVaccinations();
    } catch {
      toast.error('Erreur lors de la planification');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarquerRealisee = async (v: Vaccination, quantite: number) => {
    try {
      await vaccinationsService.update(v.id, {
        date_realisee: new Date().toISOString().slice(0, 10),
        quantite_utilisee: quantite,
        produit_id: v.produit_id || undefined,
      });
      toast.success('Vaccination réalisée — stock décrémenté');
      await loadVaccinations();
      if (selectedCycle) {
        const refreshed = await produitsService.getAll(selectedCycle);
        setProduits(refreshed);
      }
    } catch {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      if (deleteType === 'mortalite') {
        await santeService.remove(deleteTargetId);
        setMortalites((prev) => prev.filter((m) => m.id !== deleteTargetId));
      } else {
        await vaccinationsService.remove(deleteTargetId);
        setVaccinations((prev) => prev.filter((v) => v.id !== deleteTargetId));
      }
      toast.success('Entrée supprimée');
    } catch {
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleteTargetId(null);
    }
  };

  const totalMortalite = mortalites.reduce((sum, m) => sum + Number(m.nombre), 0);
  const effectifInitial = selectedCycleData?.effectif_initial || 0;
  const tauxMortalite = effectifInitial > 0 ? ((totalMortalite / effectifInitial) * 100).toFixed(1) : '0';

  if (loading) {
    return <PageLoading fillHeight />;
  }

  return (
    <VStack spacing={6} align="stretch">
      <Heading size={{ base: "md", md: "lg" }} color="text.1">Santé</Heading>

      <Box>
        <Text mb={1} fontSize={{ base: "md", md: "md" }} color="text.2">Sélectionner un cycle</Text>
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

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
        <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
          <CardBody py={3} px={4}>
            <Text fontSize={{ base: "ms", md: "xs" }} color="text.3">Mortalité cumulée</Text>
            <Text fontSize={responsiveText['2xl']} fontWeight="bold" color={Number(tauxMortalite) > 5 ? 'danger.1' : 'text.1'}>{totalMortalite}</Text>
            <Text fontSize={{ base: "sm", md: "xs" }} color={Number(tauxMortalite) > 5 ? 'danger.1' : 'text.3'}>{tauxMortalite}% de l'effectif initial</Text>
          </CardBody>
        </Card>
        <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
          <CardBody py={3} px={4}>
            <Text fontSize={{ base: "sm", md: "xs" }} color="text.3">Vaccinations</Text>
            <Text fontSize={responsiveText['2xl']} fontWeight="bold" color="text.1">{vaccinations.length}</Text>
            <Text fontSize={{ base: "sm", md: "xs" }} color="text.3">{vaccinations.filter(v => v.date_realisee).length} réalisées / {vaccinations.filter(v => !v.date_realisee).length} en attente</Text>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Section Mortalité */}
      <Box>
        <Heading size="md" color="text.1" mb={3} fontSize={{ base: "ms", md: "md" }}>Mortalité</Heading>
        {selectedCycleData?.statut === 'en_cours' && (
          <Card bg="surface.1" borderColor="border.1" borderWidth="1px" mb={4}>
            <CardBody>
              <Heading size="xs" color="text.2" mb={2} fontSize={{ base: "sm", md: "ms" }}>Enregistrer une mortalité</Heading>
              <Box as="form" onSubmit={handleMortaliteSubmit}>
                <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={3}>
                  <Input type="date" value={mortaliteForm.date} onChange={(e) => setMortaliteForm({ ...mortaliteForm, date: e.target.value })} bg="surface.2" borderColor="border.1" borderRadius="md" size={{ base: "md", md: "sm" }} required />
                  <Input type="number" placeholder="Nombre" value={mortaliteForm.nombre || ''} onChange={(e) => setMortaliteForm({ ...mortaliteForm, nombre: Number(e.target.value) })} bg="surface.2" borderColor="border.1" borderRadius="md" size={{ base: "md", md: "sm" }} min={1} required />
                  <Input placeholder="Cause (optionnel)" value={mortaliteForm.cause || ''} onChange={(e) => setMortaliteForm({ ...mortaliteForm, cause: e.target.value })} bg="surface.2" borderColor="border.1" borderRadius="md" size={{ base: "md", md: "sm" }} />
                  <Button type="submit" size={{ base: "md", md: "sm" }} bg="accent.1" color="gray.900" _hover={{ bg: 'accent.2' }} leftIcon={<FiPlus />} isLoading={submitting} fontWeight="bold">Ajouter</Button>
                </SimpleGrid>
              </Box>
            </CardBody>
          </Card>
        )}
        {mortalitesLoading ? (
          <TableLoading label="Chargement des mortalités…" py={6} minH={80} />
        ) : mortalites.length === 0 ? (
          <Text color="text.3" fontSize="sm" textAlign="center" py={4}>Aucune mortalité enregistrée.</Text>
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
                    <Td color="text.2" fontWeight="bold">{m.nombre}</Td>
                    <Td color="text.2">{m.cause || '—'}</Td>
                    <Td color="text.3" fontSize="xs">{creatorLabel(m.creator)}</Td>
                    <Td>
                      {selectedCycleData?.statut === 'en_cours' && (
                        <Tooltip label="Supprimer">
                          <IconButton aria-label="Supprimer" icon={<FiTrash2 />} size="xs" variant="ghost" color="danger.1" onClick={() => { setDeleteTargetId(m.id); setDeleteType('mortalite'); }} />
                        </Tooltip>
                      )}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Box>

      <Divider />

      {/* Section Vaccinations */}
      <Box>
        <Heading size="md" color="text.1" mb={3} fontSize={{ base: "ms", md: "md" }}>Vaccinations</Heading>
        {selectedCycleData?.statut === 'en_cours' && (
          <Card bg="surface.1" borderColor="border.1" borderWidth="1px" mb={4}>
            <CardBody>
              <Heading size="xs" color="text.2" mb={2} fontSize={{ base: "sm", md: "ms" }}>Planifier une vaccination</Heading>
              <Box as="form" onSubmit={handleVaccinationSubmit}>
                <SimpleGrid columns={{ base: 1, sm: 2, md: 5 }} spacing={3}>
                  <Box>
                    <Menu>
                      <MenuButton
                        as={Button}
                        w="100%"
                        h={{ base: 10, md: 8 }}
                        size={{ base: "md", md: "sm" }}
                        bg="surface.2"
                        borderColor="border.1"
                        borderWidth="1px"
                        borderRadius="md"
                        rightIcon={<FiChevronDown />}
                        textAlign="left"
                        justifyContent="space-between"
                      >
                        {vaccinationForm.produit_id ? (
                          <Tooltip label={produits.find((p) => p.id === vaccinationForm.produit_id)?.nom} placement="top" hasArrow>
                            <Text as="span" noOfLines={1}>
                              {produits.find((p) => p.id === vaccinationForm.produit_id)?.nom || 'Sélectionner un produit'}
                            </Text>
                          </Tooltip>
                        ) : 'Sélectionner un produit'}
                      </MenuButton>
                      <ScrollableMenuList bg="surface.1" borderColor="border.1">
                        {produits.map((p) => (
                          <MenuItem
                            key={p.id}
                            onClick={() => setVaccinationForm({ ...vaccinationForm, produit_id: p.id, produit: p.nom })}
                            bg="surface.1"
                            _hover={{ bg: 'surface.2' }}
                            color="text.1"
                            fontSize={{ base: "md", md: "sm" }}
                          >
                            <Tooltip label={p.nom} placement="left" hasArrow>
                              <Text noOfLines={1}>{p.nom} ({p.quantite_stock} {p.unite} dispo)</Text>
                            </Tooltip>
                          </MenuItem>
                        ))}
          </ScrollableMenuList>
                    </Menu>
                  </Box>
                  {(() => {
                    const p = produits.find((pr) => pr.id === vaccinationForm.produit_id);
                    const stock = p ? p.quantite_stock : 0;
                    const seuil = p ? p.seuil_alerte : 0;
                    const bas = p ? stock <= seuil : false;
                    return (
                      <Badge
                        bg={p ? (bas ? 'rgba(229,62,62,0.15)' : 'rgba(49,130,206,0.15)') : 'rgba(128,128,128,0.15)'}
                        color={p ? (bas ? 'danger.1' : 'blue.300') : 'text.3'}
                        fontSize="xs"
                        px={2}
                        borderRadius="full"
                        display="flex"
                        alignItems="center"
                        h={{ base: 10, md: 8 }}
                      >
                        Stock: {p ? `${stock} ${p.unite}` : ''}
                      </Badge>
                    );
                  })()}
                  <Input
                    type="number"
                    placeholder="Quantité"
                    value={vaccinationForm.quantite_utilisee || ''}
                    onChange={(e) => setVaccinationForm({ ...vaccinationForm, quantite_utilisee: Number(e.target.value) || undefined })}
                    bg="surface.2"
                    borderColor="border.1"
                    borderRadius="md"
                    size={{ base: "md", md: "sm" }}
                    min={1}
                  />
                  <Input type="date" value={vaccinationForm.date_prevue} onChange={(e) => setVaccinationForm({ ...vaccinationForm, date_prevue: e.target.value })} bg="surface.2" borderColor="border.1" borderRadius="md" size={{ base: "md", md: "sm" }} required />
                  <Button type="submit" size={{ base: "md", md: "sm" }} bg="accent.1" color="gray.900" _hover={{ bg: 'accent.2' }} leftIcon={<FiPlus />} isLoading={submitting} fontWeight="bold">Planifier</Button>
                </SimpleGrid>
                <Input placeholder="Notes (optionnel)" value={vaccinationForm.notes || ''} onChange={(e) => setVaccinationForm({ ...vaccinationForm, notes: e.target.value })} bg="surface.2" borderColor="border.1" borderRadius="md" size={{ base: "md", md: "sm" }} mt={3} />
              </Box>
            </CardBody>
          </Card>
        )}
        {vaccinationsLoading ? (
          <TableLoading label="Chargement des vaccinations…" py={6} minH={80} />
        ) : vaccinations.length === 0 ? (
          <Text color="text.3" fontSize={{ base: "sm", md: "ms" }} textAlign="center" py={4}>Aucune vaccination planifiée.</Text>
        ) : (
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <Th color="text.3">Produit</Th>
                  <Th color="text.3">Date prévue</Th>
                  <Th color="text.3">Date réalisée</Th>
                  <Th color="text.3">Quantité</Th>
                  <Th color="text.3">Statut</Th>
                  <Th color="text.3">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {vaccinations.map((v) => (
                  <Tr key={v.id}>
                    <Td color="text.2" fontWeight="medium">
                      <ConflitRowDot entity="vaccinations" recordId={v.id} />
                      <ConflitCell entity="vaccinations" recordId={v.id} field="produit">{v.produit}</ConflitCell>
                    </Td>
                    <Td color="text.2">
                      <ConflitCell entity="vaccinations" recordId={v.id} field="date_prevue">{new Date(v.date_prevue).toLocaleDateString('fr-FR')}</ConflitCell>
                    </Td>
                    <Td color="text.2">
                      <ConflitCell entity="vaccinations" recordId={v.id} field="date_realisee">{v.date_realisee ? new Date(v.date_realisee).toLocaleDateString('fr-FR') : '—'}</ConflitCell>
                    </Td>
                    <Td color="text.2" fontWeight="medium">
                      {v.quantite_utilisee ? `${v.quantite_utilisee}` : '—'}
                    </Td>
                    <Td>
                      <Badge fontSize={responsiveText.xs} colorScheme={v.date_realisee ? 'green' : 'orange'}>
                        {v.date_realisee ? 'Réalisée' : 'En attente'}
                      </Badge>
                    </Td>
                    <Td>
                      <HStack spacing={1}>
                        {!v.date_realisee && selectedCycleData?.statut === 'en_cours' && (
                          <Tooltip label="Réaliser">
                            <IconButton aria-label="Réaliser" icon={<FiCheck />} size="xs" variant="ghost" color="success.1" onClick={() => handleMarquerRealisee(v, v.quantite_utilisee || 1)} />
                          </Tooltip>
                        )}
                        {selectedCycleData?.statut === 'en_cours' && (
                          <Tooltip label="Supprimer">
                            <IconButton aria-label="Supprimer" icon={<FiTrash2 />} size="xs" variant="ghost" color="danger.1" onClick={() => { setDeleteTargetId(v.id); setDeleteType('vaccination'); }} />
                          </Tooltip>
                        )}
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Box>

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDelete}
        title="Supprimer l'entrée"
        message="Êtes-vous sûr de vouloir supprimer cette entrée ?"
      />
    </VStack>
  );
}
