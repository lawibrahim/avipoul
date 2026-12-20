import { useCallback, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  HStack,
  Heading,
  IconButton,
  Input,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tooltip,
  Tr,
  VStack,
} from '@chakra-ui/react';
import { FiEye, FiRefreshCw, FiSearch } from 'react-icons/fi';
import { useAsyncData } from '../../hooks/useAsyncData';
import { superAdminService } from '../../services/superadmin.service';
import { EmptyState, ErrorState } from '../../components/superadmin/PageState';
import FermeDetailDrawer from '../../components/superadmin/FermeDetailDrawer';
import TableLoading from '../../components/TableLoading';
import { formatDate, formatShortId } from '../../utils/dates';

export default function Fermes() {
  const loader = useCallback(() => superAdminService.getFermes(), []);
  const { data, loading, error, reload } = useAsyncData(
    loader,
    'Impossible de charger les fermes.',
  );
  const [search, setSearch] = useState('');
  const [selectedFermeId, setSelectedFermeId] = useState<string | null>(null);

  const fermes = data ?? [];
  const term = search.trim().toLowerCase();
  const filtered = fermes.filter(
    (ferme) => ferme.nom.toLowerCase().includes(term) || ferme.id.toLowerCase().includes(term),
  );

  return (
    <VStack spacing={6} align="stretch">
      <HStack justify="space-between" flexWrap="wrap" gap={2}>
        <Box>
          <Text
            fontSize="xs"
            fontWeight="semibold"
            letterSpacing="wider"
            color="admin.1"
            textTransform="uppercase"
          >
            Plateforme
          </Text>
          <Heading as="h1" size={{ base: 'md', md: 'lg' }} color="text.1">
            Fermes
          </Heading>
        </Box>
        <Button
          size="sm"
          variant="outline"
          borderColor="border.1"
          color="text.2"
          _hover={{ bg: 'surface.2' }}
          leftIcon={<FiRefreshCw />}
          onClick={reload}
          isLoading={loading && fermes.length > 0}
        >
          Actualiser
        </Button>
      </HStack>

      <Box bg="surface.1" borderWidth="1px" borderColor="border.1" borderRadius="md" overflow="hidden">
        <HStack px={4} py={3} spacing={3} borderBottomWidth="1px" borderColor="border.1">
          <Box position="relative" flex={1} maxW={{ base: '100%', md: '360px' }}>
            <Input
              id="recherche-ferme" borderRadius="md"
              aria-label="Rechercher une ferme"
              placeholder="Rechercher par nom ou identifiant…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              bg="surface.2"
              borderColor="border.1"
              size="sm"
              pl={9}
            />
            <Box
              position="absolute"
              left={3}
              top="50%"
              transform="translateY(-50%)"
              color="text.3"
              aria-hidden
            >
              <FiSearch size={14} />
            </Box>
          </Box>
        </HStack>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableLoading label="Chargement des fermes…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={fermes.length === 0 ? 'Aucune ferme enregistrée' : 'Aucune ferme ne correspond'}
            description={
              fermes.length === 0
                ? 'Les fermes créées par inscription ou par le script de rattachement apparaîtront ici.'
                : 'Essayez un autre nom ou identifiant.'
            }
          />
        ) : (
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <Th color="text.3">Nom</Th>
                  <Th color="text.3">ID court</Th>
                  <Th color="text.3">Actif</Th>
                  <Th color="text.3" isNumeric display={{ base: 'none', md: 'table-cell' }}>
                    Admins
                  </Th>
                  <Th color="text.3" isNumeric display={{ base: 'none', md: 'table-cell' }}>
                    Utilisateurs
                  </Th>
                  <Th color="text.3" isNumeric display={{ base: 'none', lg: 'table-cell' }}>
                    Cycles
                  </Th>
                  <Th color="text.3" display={{ base: 'none', md: 'table-cell' }}>
                    Créée le
                  </Th>
                  <Th color="text.3">Action</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filtered.map((ferme) => (
                  <Tr key={ferme.id}>
                    <Td color="text.1" fontWeight="medium" maxW="220px">
                      <Text noOfLines={1}>{ferme.nom}</Text>
                    </Td>
                    <Td color="text.3" fontFamily="mono" fontSize="xs">
                      {formatShortId(ferme.id)}
                    </Td>
                    <Td>
                      <Badge colorScheme={ferme.actif ? 'green' : 'red'} variant="subtle">
                        {ferme.actif ? 'Active' : 'Inactive'}
                      </Badge>
                    </Td>
                    <Td isNumeric color="text.2" display={{ base: 'none', md: 'table-cell' }}>
                      {ferme.admins_count ?? '—'}
                    </Td>
                    <Td isNumeric color="text.2" display={{ base: 'none', md: 'table-cell' }}>
                      {ferme.utilisateurs_count ?? '—'}
                    </Td>
                    <Td isNumeric color="text.2" display={{ base: 'none', lg: 'table-cell' }}>
                      {ferme.cycles_count ?? '—'}
                    </Td>
                    <Td color="text.2" display={{ base: 'none', md: 'table-cell' }}>
                      {formatDate(ferme.created_at)}
                    </Td>
                    <Td>
                      <Tooltip label="Consulter">
                        <IconButton
                          aria-label={`Consulter la ferme ${ferme.nom}`}
                          icon={<FiEye />}
                          size="xs"
                          variant="ghost"
                          color="admin.1"
                          onClick={() => setSelectedFermeId(ferme.id)}
                        />
                      </Tooltip>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Box>

      <FermeDetailDrawer fermeId={selectedFermeId} onClose={() => setSelectedFermeId(null)} />
    </VStack>
  );
}
