import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Text,
  Input,
  VStack,
  HStack,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Badge,
} from '@chakra-ui/react';
import { FiChevronDown } from 'react-icons/fi';
import { CreateStockPayload, SOUS_TYPES, SOUS_TYPE_LABELS, Stock } from '../services/stocks.service';
import { responsiveText } from '../theme/designTokens';

const TYPE_LABELS: Record<string, string> = {
  aliment: 'Aliment',
  litiere: 'Litière',
};

interface StockFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateStockPayload) => Promise<void>;
  stockDisponible: (typeStock: string, sousType?: string) => number;
  stocks: Stock[];
  initialSens?: 'entree' | 'sortie';
}

function trouverSousTypeAvecStock(stocks: Stock[], typeStock: string): string {
  const sousTypes = SOUS_TYPES[typeStock] || [];
  for (const st of sousTypes) {
    const solde = stocks
      .filter((s) => s.type_stock === typeStock && s.sous_type === st.value)
      .reduce((sum, s) => sum + (s.sens === 'entree' ? Number(s.quantite) : -Number(s.quantite)), 0);
    if (solde > 0) return st.value;
  }
  return sousTypes[0]?.value || '';
}

export default function StockFormModal({
  isOpen,
  onClose,
  onSubmit,
  stockDisponible,
  stocks,
  initialSens = 'entree',
}: StockFormModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [sens, setSens] = useState<'entree' | 'sortie'>(initialSens);
  const [typeStock, setTypeStock] = useState<string>('aliment');
  const [sousType, setSousType] = useState<string>('demarrage');
  const [quantite, setQuantite] = useState<number>(0);
  const [cout, setCout] = useState<number>(0);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [fournisseur, setFournisseur] = useState('');
  const [fournisseurErreur, setFournisseurErreur] = useState(false);

  const sousTypesDisponibles = useMemo(
    () => (typeStock ? SOUS_TYPES[typeStock] || [] : []),
    [typeStock]
  );

  const stock = useMemo(
    () => stockDisponible(typeStock, sousType),
    [stockDisponible, typeStock, sousType]
  );

  const [prevResetKey, setPrevResetKey] = useState({ isOpen, initialSens, stocks });
  if (prevResetKey.isOpen !== isOpen || prevResetKey.initialSens !== initialSens || prevResetKey.stocks !== stocks) {
    setPrevResetKey({ isOpen, initialSens, stocks });
    if (isOpen) {
      setSens(initialSens);
      setQuantite(0);
      setCout(0);
      setDate(new Date().toISOString().slice(0, 10));
      setFournisseur('');
      setFournisseurErreur(false);
      setTypeStock('aliment');
      setSousType(initialSens === 'sortie' ? trouverSousTypeAvecStock(stocks, 'aliment') : 'demarrage');
    }
  }

  const stockError = sens === 'sortie' && quantite > stock ? `Stock insuffisant. Disponible : ${stock}` : null;

  const [prevAdjustKey, setPrevAdjustKey] = useState({ typeStock, sens, stocks });
  if (prevAdjustKey.typeStock !== typeStock || prevAdjustKey.sens !== sens || prevAdjustKey.stocks !== stocks) {
    setPrevAdjustKey({ typeStock, sens, stocks });
    if (sens === 'sortie') {
      const st = trouverSousTypeAvecStock(stocks, typeStock);
      if (st && st !== sousType) setSousType(st);
    } else {
      const first = sousTypesDisponibles[0];
      if (first && !sousTypesDisponibles.find((s) => s.value === sousType)) {
        setSousType(first.value);
      }
    }
  }

  const canSubmit = quantite > 0 && !(sens === 'sortie' && quantite > stock);
  const fournisseurInvalide = sens === 'entree' && fournisseur.trim() === '';

  const handleSubmit = async () => {
    if (!canSubmit) return;
    if (sens === 'entree' && fournisseur.trim() === '') {
      setFournisseurErreur(true);
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        type_stock: typeStock as 'aliment' | 'litiere',
        sous_type: sousType || undefined,
        sens,
        quantite,
        cout: sens === 'entree' ? cout : 0,
        date,
        fournisseur: sens === 'entree' ? (fournisseur || '') : '',
      });
      onClose();
    } catch {
      // error handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
      <ModalOverlay />
      <ModalContent mx={{ base: 4, md: 0 }} bg="surface.1" borderColor="border.1" borderWidth="1px">
        <ModalHeader color="text.1" fontSize={{ base: "md", md: "lg" }}>
          {sens === 'entree' ? 'Nouvel achat' : 'Enregistrer une distribution'}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          <VStack spacing={4} align="stretch">
            <HStack spacing={3} flexWrap="wrap">
              <Menu>
                <MenuButton
                  as={Button}
                  w="100%"
                  h={{ base: 10, md: 8 }}
                  size={{ base: "md", md: "sm" }}
                  bg={sens === 'entree' ? 'rgba(56,161,105,0.15)' : 'rgba(229,62,62,0.15)'}
                  color={sens === 'entree' ? 'success.1' : 'danger.1'}
                  borderColor="border.1"
                  borderWidth="1px"
                  borderRadius="md"
                  rightIcon={<FiChevronDown />}
                  minW="160px"
                >
                  {sens === 'entree' ? 'Achat (Entrée)' : 'Distribution (Sortie)'}
                </MenuButton>
                <MenuList bg="surface.1" borderColor="border.1">
                  <MenuItem onClick={() => setSens('entree')} bg="surface.1" _hover={{ bg: 'surface.2' }} color="text.1" fontSize={{ base: "md", md: "sm" }}>
                    Achat (Entrée)
                  </MenuItem>
                  <MenuItem onClick={() => { setSens('sortie'); setCout(0); }} bg="surface.1" _hover={{ bg: 'surface.2' }} color="text.1" fontSize={{ base: "md", md: "sm" }}>
                    Distribution (Sortie)
                  </MenuItem>
                </MenuList>
              </Menu>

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
                  minW="140px"
                >
                  {TYPE_LABELS[typeStock] || typeStock}
                </MenuButton>
                <MenuList bg="surface.1" borderColor="border.1">
                  {Object.entries(TYPE_LABELS).map(([value, label]) => (
                    <MenuItem
                      key={value}
                      onClick={() => setTypeStock(value)}
                      bg="surface.1"
                      _hover={{ bg: 'surface.2' }}
                      color="text.1"
                      fontSize={{ base: "md", md: "sm" }}
                    >
                      {label}
                    </MenuItem>
                  ))}
                </MenuList>
              </Menu>

              {sousTypesDisponibles.length > 0 && (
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
                    minW="160px"
                  >
                    {SOUS_TYPE_LABELS[sousType] || 'Sous-type'}
                  </MenuButton>
                  <MenuList bg="surface.1" borderColor="border.1">
                    {sousTypesDisponibles.map((st) => {
                      const solde = stocks
                        .filter((s) => s.type_stock === typeStock && s.sous_type === st.value)
                        .reduce((sum, s) => sum + (s.sens === 'entree' ? Number(s.quantite) : -Number(s.quantite)), 0);
                      return (
                        <MenuItem
                          key={st.value}
                          onClick={() => setSousType(st.value)}
                          bg="surface.1"
                          _hover={{ bg: 'surface.2' }}
                          color="text.1"
                          fontSize={{ base: "md", md: "sm" }}
                          justifyContent="space-between"
                        >
                          <span>{st.label}</span>
                          {sens === 'sortie' && (
                            <Badge
                              bg={solde > 0 ? 'rgba(56,161,105,0.15)' : 'rgba(128,128,128,0.15)'}
                              color={solde > 0 ? 'success.1' : 'text.3'}
                              fontSize="xs"
                              ml={2}
                            >
                              {solde}
                            </Badge>
                          )}
                        </MenuItem>
                      );
                    })}
                  </MenuList>
                </Menu>
              )}
            </HStack>

            {sens === 'sortie' && (
              <HStack bg="surface.2" p={3} borderRadius="md" borderWidth="1px" borderColor="border.1">
                <Text fontSize={{ base: "sm", md: "ms" }} color="text.2">Stock disponible :</Text>
                <Badge
                  bg={stock > 0 ? 'rgba(56,161,105,0.15)' : 'rgba(229,62,62,0.15)'}
                  color={stock > 0 ? 'success.1' : 'danger.1'}
                  fontSize={{ base: "sm", md: "xs" }}
                  px={2}
                  borderRadius="full"
                >
                  {stock} {typeStock === 'litiere' ? 'sacs' : 'kg'}
                </Badge>
              </HStack>
            )}

            <Box w="100%">
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2">
                {sens === 'entree' ? 'Quantité' : 'Quantité distribuée'}
              </Text>
              <Input
                type="number"
                placeholder={sens === 'entree' ? 'Quantité' : 'Quantité distribuée'}
                value={quantite || ''}
                onChange={(e) => setQuantite(Number(e.target.value))}
                bg="surface.2"
                borderColor={stockError ? 'danger.1' : 'border.1'}
                size={{ base: "md", md: "sm" }}
                borderRadius="md"
                min={0}
              />
            </Box>

            {sens === 'entree' && (
              <Box w="100%">
                <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2">Coût total (KMF)</Text>
                <Input
                  type="number"
                  placeholder="Coût total (KMF)"
                  value={cout || ''}
                  onChange={(e) => setCout(Number(e.target.value))}
                  bg="surface.2"
                  borderColor="border.1"
                  size={{ base: "md", md: "sm" }}
                  borderRadius="md"
                  min={0}
                />
              </Box>
            )}

            <HStack spacing={3} w="100%">
              <Box flex={1}>
                <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2">Date</Text>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  bg="surface.2"
                  borderColor="border.1"
                  size={{ base: "md", md: "sm" }}
                  borderRadius="md"
                />
              </Box>
              {sens === 'entree' && (
                <Box flex={1}>
                  <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2">
                    Fournisseur <Text as="span" color="danger.1">*</Text>
                  </Text>
                  <Input
                    placeholder="Fournisseur"
                    value={fournisseur}
                    onChange={(e) => {
                      setFournisseur(e.target.value);
                      if (fournisseurErreur) setFournisseurErreur(false);
                    }}
                    bg="surface.2"
                    borderColor={fournisseurErreur && fournisseurInvalide ? 'danger.1' : 'border.1'}
                    size={{ base: "md", md: "sm" }}
                    borderRadius="md"
                  />
                </Box>
              )}
            </HStack>

            {fournisseurErreur && fournisseurInvalide && (
              <Text color="danger.1" fontSize="xs">Le fournisseur est obligatoire pour un achat.</Text>
            )}

            {stockError && (
              <Text color="danger.1" fontSize="xs">{stockError}</Text>
            )}
          </VStack>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" fontSize={responsiveText.sm} size={{ base: "md", md: "sm" }} color="text.2" mr={3} onClick={onClose}>
            Annuler
          </Button>
          <Button
            bg="accent.1"
            fontSize={responsiveText.sm}
            size={{ base: "md", md: "sm" }}
            color="gray.900"
            _hover={{ bg: 'accent.2' }}
            onClick={handleSubmit}
            isLoading={submitting}
            isDisabled={!canSubmit}
            fontWeight="bold"
          >
            {sens === 'entree' ? 'Enregistrer l\'achat' : 'Enregistrer la distribution'}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
