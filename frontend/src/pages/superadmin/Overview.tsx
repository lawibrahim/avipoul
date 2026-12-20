import { useCallback } from 'react';
import {
  Badge,
  Box,
  Button,
  HStack,
  Heading,
  SimpleGrid,
  Text,
  VStack,
} from '@chakra-ui/react';
import {
  FiCheckCircle,
  FiGrid,
  FiLifeBuoy,
  FiSlash,
  FiUsers,
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useAsyncData } from '../../hooks/useAsyncData';
import { superAdminService } from '../../services/superadmin.service';
import StatCard from '../../components/superadmin/StatCard';
import { EmptyState, ErrorState } from '../../components/superadmin/PageState';
import TableLoading from '../../components/TableLoading';
import { formatDate } from '../../utils/dates';

function PanelHeader({ title, action, onAction }: { title: string; action: string; onAction: () => void }) {
  return (
    <HStack justify="space-between" px={4} py={3} borderBottomWidth="1px" borderColor="border.1">
      <Text fontSize="sm" fontWeight="semibold" color="text.1">
        {title}
      </Text>
      <Button size="xs" variant="ghost" color="admin.1" onClick={onAction}>
        {action}
      </Button>
    </HStack>
  );
}

export default function Overview() {
  const navigate = useNavigate();
  const loader = useCallback(() => superAdminService.getOverview(), []);
  const { data, loading, error, reload } = useAsyncData(
    loader,
    'Impossible de charger la vue d’ensemble de la plateforme.',
  );

  const dernieresFermes = data?.dernieres_fermes ?? [];
  const derniersAdmins = data?.derniers_admins ?? [];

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
            Vue d’ensemble
          </Heading>
        </Box>
        <Button
          size="sm"
          variant="outline"
          borderColor="border.1"
          color="text.2"
          _hover={{ bg: 'surface.2' }}
          onClick={reload}
          isLoading={loading && Boolean(data)}
        >
          Actualiser
        </Button>
      </HStack>

      {error && <ErrorState message={error} onRetry={reload} />}

      {!error && loading && !data && <TableLoading label="Chargement de la plateforme…" />}

      {!error && data && (
        <>
          <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={4}>
            <StatCard
              label="Fermes"
              value={data.fermes_total}
              hint={`${data.fermes_actives} active(s)`}
              icon={FiGrid}
              loading={loading}
            />
            <StatCard
              label="Admins"
              value={data.admins_total}
              hint="Toutes fermes"
              icon={FiUsers}
              loading={loading}
            />
            <StatCard
              label="Comptes actifs"
              value={data.comptes_actifs}
              hint="Tous rôles de ferme"
              icon={FiCheckCircle}
              loading={loading}
            />
            <StatCard
              label="Comptes inactifs"
              value={data.comptes_inactifs}
              hint="Accès suspendu"
              icon={FiSlash}
              loading={loading}
            />
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, xl: 2 }} spacing={4}>
            <Box bg="surface.1" borderWidth="1px" borderColor="border.1" borderRadius="md" overflow="hidden">
              <PanelHeader title="Dernières fermes" action="Tout voir" onAction={() => navigate('/superadmin/fermes')} />
              {dernieresFermes.length === 0 ? (
                <EmptyState title="Aucune ferme enregistrée" description="Les fermes créées apparaîtront ici." />
              ) : (
                <VStack align="stretch" spacing={0} px={4}>
                  {dernieresFermes.map((ferme) => (
                    <HStack
                      key={ferme.id}
                      justify="space-between"
                      spacing={3}
                      py={2.5}
                      borderBottomWidth="1px"
                      borderColor="border.1"
                    >
                      <VStack align="start" spacing={0} minW={0}>
                        <Text fontSize="sm" color="text.1" fontWeight="medium" noOfLines={1}>
                          {ferme.nom}
                        </Text>
                        <Text fontSize="xs" color="text.3">
                          Créée le {formatDate(ferme.created_at)}
                        </Text>
                      </VStack>
                      <Badge
                        colorScheme={ferme.actif ? 'green' : 'red'}
                        variant="subtle"
                        flexShrink={0}
                      >
                        {ferme.actif ? 'Active' : 'Inactive'}
                      </Badge>
                    </HStack>
                  ))}
                </VStack>
              )}
            </Box>

            <Box bg="surface.1" borderWidth="1px" borderColor="border.1" borderRadius="md" overflow="hidden">
              <PanelHeader title="Derniers admins" action="Tout voir" onAction={() => navigate('/superadmin/admins')} />
              {derniersAdmins.length === 0 ? (
                <EmptyState title="Aucun admin enregistré" description="Les admins de ferme apparaîtront ici." />
              ) : (
                <VStack align="stretch" spacing={0} px={4}>
                  {derniersAdmins.map((admin) => (
                    <HStack
                      key={admin.id}
                      justify="space-between"
                      spacing={3}
                      py={2.5}
                      borderBottomWidth="1px"
                      borderColor="border.1"
                    >
                      <VStack align="start" spacing={0} minW={0}>
                        <Text fontSize="sm" color="text.1" fontWeight="medium" noOfLines={1}>
                          {`${admin.nom ?? ''} ${admin.prenom ?? ''}`.trim() || admin.email}
                        </Text>
                        <Text fontSize="xs" color="text.3" noOfLines={1}>
                          {admin.email}
                        </Text>
                      </VStack>
                      <Badge
                        colorScheme={admin.actif === false ? 'red' : 'green'}
                        variant="subtle"
                        flexShrink={0}
                      >
                        {admin.actif === false ? 'Inactif' : 'Actif'}
                      </Badge>
                    </HStack>
                  ))}
                </VStack>
              )}
            </Box>
          </SimpleGrid>

          <Box bg="admin.bg" borderWidth="1px" borderColor="admin.bdr" borderRadius="md" p={4}>
            <HStack justify="space-between" flexWrap="wrap" gap={3}>
              <HStack spacing={3} align="flex-start">
                <Box as="span" color="admin.1" display="flex" mt={0.5} aria-hidden>
                  <FiLifeBuoy size={20} />
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="semibold" color="text.1">
                    Accès support journalisé
                  </Text>
                  <Text fontSize="sm" color="text.2">
                    Une consultation de données de ferme exige un motif et laisse une trace dans le journal support.
                  </Text>
                </Box>
              </HStack>
              <Button
                size="sm"
                bg="accent.1"
                color="gray.900"
                _hover={{ bg: 'accent.2' }}
                fontWeight="bold"
                onClick={() => navigate('/superadmin/support')}
              >
                Ouvrir le support
              </Button>
            </HStack>
          </Box>
        </>
      )}
    </VStack>
  );
}
