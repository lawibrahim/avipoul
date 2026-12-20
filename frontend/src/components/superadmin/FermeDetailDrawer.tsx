import { useCallback } from 'react';
import {
  Badge,
  Box,
  Divider,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  HStack,
  Text,
  VStack,
} from '@chakra-ui/react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { superAdminService, type FermeAdmin } from '../../services/superadmin.service';
import TableLoading from '../TableLoading';
import { EmptyState, ErrorState } from './PageState';
import { formatDate, formatShortId } from '../../utils/dates';

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <HStack justify="space-between" spacing={4} py={1.5} borderBottomWidth="1px" borderColor="border.1">
      <Text fontSize="sm" color="text.3">
        {label}
      </Text>
      <Text fontSize="sm" color="text.1" fontWeight="medium" textAlign="right">
        {value}
      </Text>
    </HStack>
  );
}

function AdminRow({ admin }: { admin: FermeAdmin }) {
  return (
    <HStack
      justify="space-between"
      spacing={3}
      py={2}
      borderBottomWidth="1px"
      borderColor="border.1"
      align="flex-start"
    >
      <VStack align="start" spacing={0} minW={0}>
        <Text fontSize="sm" color="text.1" fontWeight="medium" noOfLines={1}>
          {`${admin.nom ?? ''} ${admin.prenom ?? ''}`.trim() || admin.email}
        </Text>
        <Text fontSize="xs" color="text.3" noOfLines={1}>
          {admin.email}
        </Text>
        <Text fontSize="xs" color="text.3">
          Créé le {formatDate(admin.created_at)}
        </Text>
      </VStack>
      <Badge colorScheme={admin.actif === false ? 'red' : 'green'} variant="subtle" flexShrink={0}>
        {admin.actif === false ? 'Inactif' : 'Actif'}
      </Badge>
    </HStack>
  );
}

function FermeDetailContent({ fermeId }: { fermeId: string }) {
  const loader = useCallback(
    () =>
      Promise.all([
        superAdminService.getFerme(fermeId),
        superAdminService.getFermeAdmins(fermeId),
      ]),
    [fermeId],
  );
  const { data, loading, error, reload } = useAsyncData(
    loader,
    'Impossible de charger le détail de cette ferme.',
  );

  if (loading && !data) return <TableLoading label="Chargement de la ferme…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const ferme = data?.[0] ?? null;
  const admins: FermeAdmin[] = data?.[1] ?? [];

  if (!ferme) return <EmptyState title="Ferme introuvable" />;

  return (
    <VStack align="stretch" spacing={4}>
      <HStack justify="space-between" flexWrap="wrap" gap={2}>
        <Text fontSize="lg" fontWeight="bold" color="text.1">
          {ferme.nom}
        </Text>
        <Badge colorScheme={ferme.actif ? 'green' : 'red'} variant="subtle">
          {ferme.actif ? 'Active' : 'Inactive'}
        </Badge>
      </HStack>

      <VStack align="stretch" spacing={0}>
        <InfoRow label="Identifiant" value={formatShortId(ferme.id)} />
        <InfoRow label="Créée le" value={formatDate(ferme.created_at)} />
        <InfoRow label="Admins" value={ferme.admins_count ?? admins.length} />
        <InfoRow label="Utilisateurs" value={ferme.utilisateurs_count ?? '—'} />
        <InfoRow label="Cycles" value={ferme.cycles_count ?? '—'} />
      </VStack>

      <Divider borderColor="border.1" />

      <Box>
        <Text fontSize="sm" fontWeight="semibold" color="text.2" mb={2}>
          Admins de la ferme
        </Text>
        {admins.length === 0 ? (
          <EmptyState
            title="Aucun admin rattaché"
            description="Cette ferme n'a pas encore d'administrateur."
          />
        ) : (
          <VStack align="stretch" spacing={0}>
            {admins.map((admin) => (
              <AdminRow key={admin.id} admin={admin} />
            ))}
          </VStack>
        )}
      </Box>
    </VStack>
  );
}

export default function FermeDetailDrawer({
  fermeId,
  onClose,
}: {
  fermeId: string | null;
  onClose: () => void;
}) {
  return (
    <Drawer
      isOpen={fermeId !== null}
      onClose={onClose}
      size={{ base: 'full', md: 'md' }}
      placement="right"
    >
      <DrawerOverlay />
      <DrawerContent bg="surface.1">
        <DrawerCloseButton aria-label="Fermer le détail" />
        <DrawerHeader color="text.1" fontSize="md" borderBottomWidth="1px" borderColor="border.1">
          Détail de la ferme
        </DrawerHeader>
        <DrawerBody>{fermeId && <FermeDetailContent fermeId={fermeId} />}</DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
