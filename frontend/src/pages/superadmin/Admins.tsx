import { useCallback, useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  HStack,
  Heading,
  Input,
  Select,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  VStack,
} from '@chakra-ui/react';
import { FiRefreshCw, FiSearch } from 'react-icons/fi';
import { useAsyncData } from '../../hooks/useAsyncData';
import { superAdminService, type FermeAdmin } from '../../services/superadmin.service';
import { EmptyState, ErrorState } from '../../components/superadmin/PageState';
import TableLoading from '../../components/TableLoading';
import { formatDate } from '../../utils/dates';

interface AdminRow extends FermeAdmin {
  ferme_nom: string;
}

interface AdminsData {
  admins: AdminRow[];
  failedFermes: number;
  totalFermes: number;
}

type ActifFilter = 'tous' | 'actif' | 'inactif';

export default function Admins() {
  const loader = useCallback(async (): Promise<AdminsData> => {
    const fermes = await superAdminService.getFermes();
    const settled = await Promise.allSettled(
      fermes.map(async (ferme) => {
        const admins = await superAdminService.getFermeAdmins(ferme.id);
        return admins.map((admin) => ({ ...admin, ferme_nom: ferme.nom }));
      }),
    );
    const admins = settled.flatMap((result) =>
      result.status === 'fulfilled' ? result.value : [],
    );
    admins.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    return {
      admins,
      failedFermes: settled.filter((result) => result.status === 'rejected').length,
      totalFermes: fermes.length,
    };
  }, []);

  const { data, loading, error, reload } = useAsyncData(
    loader,
    'Impossible de charger les admins des fermes.',
  );
  const [search, setSearch] = useState('');
  const [actifFilter, setActifFilter] = useState<ActifFilter>('tous');

  const admins = data?.admins ?? [];
  const term = search.trim().toLowerCase();
  const filtered = admins.filter((admin) => {
    const matchesTerm =
      !term ||
      admin.email.toLowerCase().includes(term) ||
      admin.ferme_nom.toLowerCase().includes(term) ||
      `${admin.nom ?? ''} ${admin.prenom ?? ''}`.toLowerCase().includes(term);
    const matchesActif =
      actifFilter === 'tous' ||
      (actifFilter === 'actif' ? admin.actif !== false : admin.actif === false);
    return matchesTerm && matchesActif;
  });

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
            Admins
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
          isLoading={loading && admins.length > 0}
        >
          Actualiser
        </Button>
      </HStack>

      {data && data.failedFermes > 0 && (
        <Alert status="warning" borderRadius="md" bg="surface.1" borderWidth="1px" borderColor="border.1">
          <AlertIcon color="warning.1" />
          <AlertDescription fontSize="sm" color="text.2">
            {data.failedFermes} ferme(s) sur {data.totalFermes} n’ont pas pu être chargées. La liste
            est partielle.
          </AlertDescription>
        </Alert>
      )}

      <Box bg="surface.1" borderWidth="1px" borderColor="border.1" borderRadius="md" overflow="hidden">
        <HStack px={4} py={3} spacing={3} borderBottomWidth="1px" borderColor="border.1" flexWrap="wrap">
          <Box position="relative" flex={1} minW={{ base: '100%', md: '260px' }} maxW={{ md: '360px' }}>
            <Input
              aria-label="Rechercher un admin" borderRadius="md"
              placeholder="Rechercher par nom, email ou ferme…"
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
          <Select
            aria-label="Filtrer par statut" borderRadius="md"
            value={actifFilter}
            onChange={(event) => setActifFilter(event.target.value as ActifFilter)}
            size="sm"
            bg="surface.2"
            borderColor="border.1"
            maxW={{ base: '100%', sm: '180px' }}
          >
            <option value="tous">Tous les statuts</option>
            <option value="actif">Actifs</option>
            <option value="inactif">Inactifs</option>
          </Select>
        </HStack>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableLoading label="Chargement des admins…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={admins.length === 0 ? 'Aucun admin enregistré' : 'Aucun admin ne correspond'}
            description={
              admins.length === 0
                ? 'Les admins rattachés aux fermes apparaîtront ici.'
                : 'Ajustez la recherche ou le filtre de statut.'
            }
          />
        ) : (
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <Th color="text.3">Nom</Th>
                  <Th color="text.3">Email</Th>
                  <Th color="text.3">Ferme</Th>
                  <Th color="text.3">Actif</Th>
                  <Th color="text.3" display={{ base: 'none', md: 'table-cell' }}>
                    Créé le
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {filtered.map((admin) => (
                  <Tr key={`${admin.ferme_nom}-${admin.id}`}>
                    <Td color="text.1" fontWeight="medium">
                      {`${admin.nom ?? ''} ${admin.prenom ?? ''}`.trim() || '—'}
                    </Td>
                    <Td color="text.2">{admin.email}</Td>
                    <Td color="text.2">{admin.ferme_nom}</Td>
                    <Td>
                      <Badge colorScheme={admin.actif === false ? 'red' : 'green'} variant="subtle">
                        {admin.actif === false ? 'Inactif' : 'Actif'}
                      </Badge>
                    </Td>
                    <Td color="text.2" display={{ base: 'none', md: 'table-cell' }}>
                      {formatDate(admin.created_at)}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}
      </Box>
    </VStack>
  );
}
