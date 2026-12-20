import { useCallback, useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  HStack,
  Heading,
  Select,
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
import { FiRefreshCw } from 'react-icons/fi';
import { useAsyncData } from '../../hooks/useAsyncData';
import { superAdminService, SUPPORT_SECTIONS } from '../../services/superadmin.service';
import { EmptyState, ErrorState } from '../../components/superadmin/PageState';
import TableLoading from '../../components/TableLoading';
import Pagination from '../../components/Pagination';
import { formatDateTime } from '../../utils/dates';

const PAGE_SIZE = 15;

function sectionLabel(value: string): string {
  return SUPPORT_SECTIONS.find((item) => item.value === value)?.label ?? value;
}

export default function JournalSupport() {
  const loader = useCallback(() => superAdminService.getSupportAudit(), []);
  const { data, loading, error, reload } = useAsyncData(
    loader,
    'Impossible de charger le journal support.',
  );

  const [fermeFilter, setFermeFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [page, setPage] = useState(1);

  const entries = useMemo(
    () =>
      [...(data ?? [])].sort((a, b) =>
        (b.created_at ?? '').localeCompare(a.created_at ?? ''),
      ),
    [data],
  );

  const fermeOptions = useMemo(() => {
    const map = new Map<string, string>();
    entries.forEach((entry) => {
      map.set(entry.ferme_id, entry.ferme_nom ?? entry.ferme_id);
    });
    return Array.from(map.entries()).map(([id, nom]) => ({ id, nom }));
  }, [entries]);

  const filtered = entries.filter((entry) => {
    const matchesFerme = fermeFilter === 'all' || entry.ferme_id === fermeFilter;
    const matchesSection = sectionFilter === 'all' || entry.section === sectionFilter;
    return matchesFerme && matchesSection;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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
            Support
          </Text>
          <Heading as="h1" size={{ base: 'md', md: 'lg' }} color="text.1">
            Journal support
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
          isLoading={loading && entries.length > 0}
        >
          Actualiser
        </Button>
      </HStack>

      <Box bg="surface.1" borderWidth="1px" borderColor="border.1" borderRadius="md" overflow="hidden">
        <HStack px={4} py={3} spacing={3} borderBottomWidth="1px" borderColor="border.1" flexWrap="wrap">
          <Select
            aria-label="Filtrer par ferme" borderRadius="md"
            value={fermeFilter}
            onChange={(event) => {
              setFermeFilter(event.target.value);
              setPage(1);
            }}
            size="sm"
            bg="surface.2"
            borderColor="border.1"
            maxW={{ base: '100%', sm: '240px' }}
          >
            <option value="all">Toutes les fermes</option>
            {fermeOptions.map((ferme) => (
              <option key={ferme.id} value={ferme.id}>
                {ferme.nom}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filtrer par section" borderRadius="md"
            value={sectionFilter}
            onChange={(event) => {
              setSectionFilter(event.target.value);
              setPage(1);
            }}
            size="sm"
            bg="surface.2"
            borderColor="border.1"
            maxW={{ base: '100%', sm: '200px' }}
          >
            <option value="all">Toutes les sections</option>
            {SUPPORT_SECTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
          <Text fontSize="xs" color="text.3" ml={{ base: 0, md: 'auto' }}>
            {filtered.length} entrée(s)
          </Text>
        </HStack>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableLoading label="Chargement du journal…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={entries.length === 0 ? 'Aucune consultation support' : 'Aucune entrée ne correspond'}
            description={
              entries.length === 0
                ? 'Les accès support accordés apparaîtront ici, avec leur motif.'
                : 'Ajustez les filtres de ferme ou de section.'
            }
          />
        ) : (
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <Th color="text.3">Date</Th>
                  <Th color="text.3">Superadmin</Th>
                  <Th color="text.3" display={{ base: 'none', md: 'table-cell' }}>
                    Ferme
                  </Th>
                  <Th color="text.3">Section</Th>
                  <Th color="text.3" display={{ base: 'none', lg: 'table-cell' }}>
                    Motif
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {paged.map((entry) => (
                  <Tr key={entry.id}>
                    <Td color="text.2" whiteSpace="nowrap">
                      {formatDateTime(entry.created_at)}
                    </Td>
                    <Td color="text.2">
                      <Text noOfLines={1} maxW="180px">
                        {entry.superadmin_nom ?? entry.superadmin_email ?? entry.superadmin_id}
                      </Text>
                    </Td>
                    <Td color="text.2" display={{ base: 'none', md: 'table-cell' }}>
                      {entry.ferme_nom ?? entry.ferme_id}
                    </Td>
                    <Td>
                      <Badge colorScheme="purple" variant="subtle">
                        {sectionLabel(entry.section)}
                      </Badge>
                    </Td>
                    <Td color="text.2" display={{ base: 'none', lg: 'table-cell' }} maxW="320px">
                      <Tooltip label={entry.motif} hasArrow>
                        <Text noOfLines={2} fontSize="sm">
                          {entry.motif}
                        </Text>
                      </Tooltip>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        )}

        {filtered.length > PAGE_SIZE && (
          <Box px={4} py={3} borderTopWidth="1px" borderColor="border.1">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </Box>
        )}
      </Box>
    </VStack>
  );
}
