import { useCallback, useEffect, useState, useMemo } from 'react';
import {
  Box,
  Button,
  Card,
  CardBody,
  Heading,
  Input,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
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
  Badge,
  IconButton,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
} from '@chakra-ui/react';
import PageLoading from '../components/PageLoading';
import { FiPlus, FiTrash2, FiEdit2, FiAlertTriangle, FiChevronDown } from 'react-icons/fi';
import { produitsService, ProduitVeterinaire, CreateProduitPayload } from '../services/produits.service';
import { cyclesService, Cycle } from '../services/cycles.service';
import ConfirmModal from '../components/ConfirmModal';
import { useAppToast } from '../components/AppToast';
import { creatorLabel } from '../utils/creatorLabel';

const TYPE_LABELS: Record<string, string> = {
  vaccin: 'Vaccin',
  antibiotique: 'Antibiotique',
  vitamine: 'Vitamine',
  autre: 'Autre',
};

const ITEMS_PER_PAGE = 10;

export default function ProduitsVeterinaires() {
  const toast = useAppToast();
  const [produits, setProduits] = useState<ProduitVeterinaire[]>([]);
  const [activeCycle, setActiveCycle] = useState<Cycle | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState('tous');
  const [currentPage, setCurrentPage] = useState(1);
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [form, setForm] = useState<CreateProduitPayload>({
    nom: '',
    type_produit: 'vaccin',
    quantite_stock: 0,
    unite: 'dose',
    seuil_alerte: 0,
    prix_unitaire: 0,
    fournisseur: '',
    date_peremption: '',
  });
  const [fournisseurErreur, setFournisseurErreur] = useState(false);

  const loadProduits = useCallback(() => {
    produitsService.getAll()
      .then(setProduits)
      .catch(() => toast.error('Erreur lors du chargement des produits'))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    cyclesService.getAll()
      .then((c) => {
        const actif = c.find((cy) => cy.statut === 'en_cours');
        if (actif) setActiveCycle(actif);
      })
      .finally(() => loadProduits());
  }, [loadProduits]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ nom: '', type_produit: 'vaccin', quantite_stock: 0, unite: 'dose', seuil_alerte: 0, prix_unitaire: 0, fournisseur: '', date_peremption: '' });
    setFournisseurErreur(false);
    onOpen();
  };

  const openEdit = (p: ProduitVeterinaire) => {
    setEditingId(p.id);
    setForm({
      nom: p.nom,
      type_produit: p.type_produit,
      quantite_stock: p.quantite_stock,
      unite: p.unite,
      seuil_alerte: p.seuil_alerte,
      prix_unitaire: p.prix_unitaire,
      fournisseur: p.fournisseur || '',
      date_peremption: p.date_peremption || '',
    });
    setFournisseurErreur(false);
    onOpen();
  };

  const handleSave = async () => {
    if (!form.nom || !form.fournisseur?.trim()) {
      setFournisseurErreur(!form.fournisseur?.trim());
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await produitsService.update(editingId, form);
        toast.success('Produit modifié');
      } else {
        await produitsService.create({ ...form, cycle_id: activeCycle?.id });
        toast.success('Produit ajouté');
      }
      onClose();
      loadProduits();
    } catch {
      toast.error(editingId ? 'Erreur lors de la modification' : "Erreur lors de l'ajout");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await produitsService.remove(deleteTargetId);
      setProduits((prev) => prev.filter((p) => p.id !== deleteTargetId));
      toast.success('Produit supprimé');
    } catch {
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleteTargetId(null);
    }
  };

  const filteredProduits = useMemo(() => {
    if (filterType === 'tous') return produits;
    return produits.filter((p) => p.type_produit === filterType);
  }, [produits, filterType]);

  const paginatedProduits = filteredProduits.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const [prevFilterType, setPrevFilterType] = useState(filterType);
  if (prevFilterType !== filterType) {
    setPrevFilterType(filterType);
    setCurrentPage(1);
  }

  const nowMs = new Date().getTime();

  if (loading) {
    return <PageLoading fillHeight />;
  }

  return (
    <VStack spacing={6} align="stretch">
      <HStack justify="space-between" flexWrap="wrap" gap={2}>
        <HStack spacing={3} align="center">
          <Heading size="lg" color="text.1">Produits vétérinaires</Heading>
          {activeCycle && (
            <Badge fontSize="xs" colorScheme="teal" px={2} borderRadius="full">
              Cycle actif: C#{activeCycle.numero_cycle}
            </Badge>
          )}
        </HStack>
        <Button
          leftIcon={<FiPlus />}
          bg="accent.1"
          color="gray.900"
          _hover={{ bg: 'accent.2' }}
          fontWeight="bold"
          size="sm"
          onClick={openCreate}
        >
          Nouveau produit
        </Button>
      </HStack>

      <HStack spacing={2} flexWrap="wrap">
        <Button size="xs" variant={filterType === 'tous' ? 'solid' : 'ghost'} bg={filterType === 'tous' ? 'accent.1' : 'transparent'} color={filterType === 'tous' ? 'gray.900' : 'text.2'} onClick={() => setFilterType('tous')}>Tous</Button>
        {Object.entries(TYPE_LABELS).map(([key, label]) => (
          <Button key={key} size="xs" variant={filterType === key ? 'solid' : 'ghost'} bg={filterType === key ? 'accent.1' : 'transparent'} color={filterType === key ? 'gray.900' : 'text.2'} onClick={() => setFilterType(key)}>{label}</Button>
        ))}
      </HStack>

      {filteredProduits.length === 0 ? (
        <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
          <CardBody>
            <Text color="text.3" fontSize="sm" textAlign="center" py={6}>Aucun produit enregistré.</Text>
          </CardBody>
        </Card>
      ) : (
        <Box overflowX="auto">
          <Table size="sm" variant="simple">
            <Thead>
              <Tr>
                <Th fontSize="10px" color="text.3">Nom</Th>
                <Th fontSize="10px" color="text.3" display={{ base: "none", md: "table-cell" }}>Type</Th>
                <Th fontSize="10px" color="text.3">Stock</Th>
                <Th fontSize="10px" color="text.3" display={{ base: "none", md: "table-cell" }}>Prix unit.</Th>
                <Th fontSize="10px" color="text.3" display={{ base: "none", lg: "table-cell" }}>Fournisseur</Th>
                <Th fontSize="10px" color="text.3" display={{ base: "none", md: "table-cell" }}>Seuil alerte</Th>
                <Th fontSize="10px" color="text.3" display={{ base: "none", md: "table-cell" }}>Péremption</Th>
                <Th fontSize="10px" color="text.3" display={{ base: "none", md: "table-cell" }}>Cycle</Th>
                <Th fontSize="10px" color="text.3" display={{ base: "none", lg: "table-cell" }}>Enregistré par</Th>
                <Th fontSize="10px" color="text.3">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {paginatedProduits.map((p) => {
                const stockBas = Number(p.quantite_stock) <= Number(p.seuil_alerte) && Number(p.seuil_alerte) > 0;
                const peremptionSoon = p.date_peremption && (new Date(p.date_peremption).getTime() - nowMs) < 30 * 24 * 60 * 60 * 1000 && (new Date(p.date_peremption).getTime() - nowMs) > 0;
                const expire = p.date_peremption && new Date(p.date_peremption).getTime() < nowMs;
                return (
                  <Tr key={p.id}>
                    <Td color="text.1" fontWeight="medium" maxW={{ base: "120px", md: "200px" }}>
                      <HStack spacing={1}>
                        {stockBas && <FiAlertTriangle color="var(--chakra-colors-orange-400)" size={14} />}
                        {p.nom.length > 24 ? (
                          <Tooltip label={p.nom} placement="top" hasArrow>
                            <Text as="span" noOfLines={1} cursor="default">{p.nom}</Text>
                          </Tooltip>
                        ) : (
                          <Text as="span">{p.nom}</Text>
                        )}
                      </HStack>
                    </Td>
                    <Td display={{ base: "none", md: "table-cell" }}>
                      <Badge fontSize="xs" colorScheme={p.type_produit === 'vaccin' ? 'blue' : p.type_produit === 'antibiotique' ? 'red' : p.type_produit === 'vitamine' ? 'green' : 'gray'}>
                        {TYPE_LABELS[p.type_produit] || p.type_produit}
                      </Badge>
                    </Td>
                    <Td color={stockBas ? 'danger.1' : 'text.2'} fontWeight={stockBas ? 'bold' : 'normal'}>
                      {Number(p.quantite_stock).toLocaleString('fr-FR')} {p.unite}
                    </Td>
                    <Td color="text.2" display={{ base: "none", md: "table-cell" }}>{Number(p.prix_unitaire).toLocaleString('fr-FR')} KMF</Td>
                    <Td color="text.2" display={{ base: "none", lg: "table-cell" }}>{p.fournisseur || '—'}</Td>
                    <Td color="text.2" display={{ base: "none", md: "table-cell" }}>{Number(p.seuil_alerte).toLocaleString('fr-FR')} {p.unite}</Td>
                    <Td display={{ base: "none", md: "table-cell" }}>
                      {p.date_peremption ? (
                        <Text fontSize="sm" color={expire ? 'danger.1' : peremptionSoon ? 'orange.400' : 'text.2'}>
                          {new Date(p.date_peremption).toLocaleDateString('fr-FR')}
                          {expire && ' (expiré)'}
                          {peremptionSoon && ' (bientôt)'}
                        </Text>
                      ) : (
                        <Text color="text.3">—</Text>
                      )}
                    </Td>
                    <Td display={{ base: "none", md: "table-cell" }}>
                      {(() => {
                        const cycleAchat = p.cycle_achat ?? p.cycle;
                        return cycleAchat ? (
                          <Badge fontSize="xs" colorScheme="teal">
                            C#{cycleAchat.numero_cycle}
                          </Badge>
                        ) : (
                          <Badge fontSize="xs" colorScheme="gray">—</Badge>
                        );
                      })()}
                    </Td>
                    <Td display={{ base: "none", lg: "table-cell" }}>
                      <Text fontSize="xs" color="text.3">{creatorLabel(p.creator)}</Text>
                    </Td>
                    <Td>
                      <HStack spacing={1}>
                        <Tooltip label="Modifier">
                          <IconButton aria-label="Modifier" icon={<FiEdit2 />} size="xs" variant="ghost" color="accent.1" onClick={() => openEdit(p)} />
                        </Tooltip>
                        <Tooltip label="Supprimer">
                          <IconButton aria-label="Supprimer" icon={<FiTrash2 />} size="xs" variant="ghost" color="danger.1" onClick={() => setDeleteTargetId(p.id)} />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      )}

      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent bg="surface.1" mx={{ base: 4, md: 0 }}>
          <ModalHeader color="text.1">{editingId ? 'Modifier le produit' : 'Nouveau produit'}</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <VStack spacing={4}>
              <Box w="100%">
                <Text mb={1} fontSize="sm" color="text.2">Nom</Text>
                <Input value={form.nom} borderRadius="md" onChange={(e) => setForm({ ...form, nom: e.target.value })} bg="surface.2" borderColor="border.1" size="sm" />
              </Box>
              <SimpleGrid columns={2} w="100%" spacing={4}>
                <Box>
                  <Text mb={1} fontSize="sm" color="text.2">Type</Text>
                  <Menu>
                    <MenuButton as={Button} w="100%" h={{ base: 10, md: 8 }} size={{ base: "md", md: "sm" }} bg="surface.2" borderColor="border.1" borderWidth="1px" borderRadius="md" rightIcon={<FiChevronDown />} textAlign="left" justifyContent="space-between">
                      {form.type_produit === 'vaccin' ? 'Vaccin' : form.type_produit === 'antibiotique' ? 'Antibiotique' : form.type_produit === 'vitamine' ? 'Vitamine' : 'Autre'}
                    </MenuButton>
                    <MenuList bg="surface.1" borderColor="border.1">
                      <MenuItem onClick={() => setForm({ ...form, type_produit: 'vaccin' })} bg="surface.1" _hover={{ bg: 'surface.2' }} color="text.1" fontSize={{ base: "md", md: "sm" }}>Vaccin</MenuItem>
                      <MenuItem onClick={() => setForm({ ...form, type_produit: 'antibiotique' })} bg="surface.1" _hover={{ bg: 'surface.2' }} color="text.1" fontSize={{ base: "md", md: "sm" }}>Antibiotique</MenuItem>
                      <MenuItem onClick={() => setForm({ ...form, type_produit: 'vitamine' })} bg="surface.1" _hover={{ bg: 'surface.2' }} color="text.1" fontSize={{ base: "md", md: "sm" }}>Vitamine</MenuItem>
                      <MenuItem onClick={() => setForm({ ...form, type_produit: 'autre' })} bg="surface.1" _hover={{ bg: 'surface.2' }} color="text.1" fontSize={{ base: "md", md: "sm" }}>Autre</MenuItem>
                    </MenuList>
                  </Menu>
                </Box>
                <Box>
                  <Text mb={1} fontSize="sm" color="text.2">Unité</Text>
                  <Input value={form.unite} borderRadius="md" onChange={(e) => setForm({ ...form, unite: e.target.value })} bg="surface.2" borderColor="border.1" size="sm" />
                </Box>
              </SimpleGrid>
              <SimpleGrid columns={2} w="100%" spacing={4}>
                <Box>
                  <Text mb={1} fontSize="sm" color="text.2">Quantité en stock</Text>
                  <Input type="number" borderRadius="md" value={form.quantite_stock || ''} onChange={(e) => setForm({ ...form, quantite_stock: Number(e.target.value) })} bg="surface.2" borderColor="border.1" size="sm" min={0} />
                </Box>
                <Box>
                  <Text mb={1} fontSize="sm" color="text.2">Seuil d'alerte</Text>
                  <Input type="number" borderRadius="md" value={form.seuil_alerte || ''} onChange={(e) => setForm({ ...form, seuil_alerte: Number(e.target.value) })} bg="surface.2" borderColor="border.1" size="sm" min={0} />
                </Box>
              </SimpleGrid>
              <SimpleGrid columns={2} w="100%" spacing={4}>
                <Box>
                  <Text mb={1} fontSize="sm" color="text.2">Prix unitaire (KMF)</Text>
                  <Input type="number" borderRadius="md" value={form.prix_unitaire || ''} onChange={(e) => setForm({ ...form, prix_unitaire: Number(e.target.value) })} bg="surface.2" borderColor="border.1" size="sm" min={0} />
                </Box>
                <Box>
                  <Text mb={1} fontSize="sm" color="text.2">Fournisseur <span style={{ color: 'red' }}>*</span></Text>
                  <Input
                    borderRadius="md"
                    value={form.fournisseur || ''}
                    onChange={(e) => { setForm({ ...form, fournisseur: e.target.value }); setFournisseurErreur(false); }}
                    bg="surface.2"
                    borderColor={fournisseurErreur ? 'danger.1' : 'border.1'}
                    size="sm"
                    placeholder="Nom du fournisseur"
                    isInvalid={fournisseurErreur}
                  />
                  {fournisseurErreur && <Text fontSize="xs" color="danger.1" mt={1}>Le fournisseur est obligatoire.</Text>}
                </Box>
              </SimpleGrid>
              <Box w="100%">
                <Text mb={1} fontSize="sm" color="text.2">Date de péremption</Text>
                <Input type="date" borderRadius="md" value={form.date_peremption || ''} onChange={(e) => setForm({ ...form, date_peremption: e.target.value })} bg="surface.2" borderColor="border.1" size="sm" />
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button fontSize="sm" size="sm" variant="outline" color="text.2" mr={3} onClick={onClose}>Annuler</Button>
            <Button fontSize="sm" size="sm" bg="accent.1" color="gray.900" _hover={{ bg: 'accent.2' }} fontWeight="bold" onClick={handleSave} isLoading={submitting} isDisabled={!form.nom || !form.fournisseur?.trim()}>{editingId ? 'Modifier' : 'Créer'}</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDelete}
        title="Supprimer le produit"
        message="Êtes-vous sûr de vouloir supprimer ce produit ?"
      />
    </VStack>
  );
}
