import { useEffect, useRef, useState } from 'react';
import {
  Drawer,
  DrawerBody,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  Box,
  HStack,
  VStack,
  Text,
  Badge,
  Spinner,
  Progress,
  IconButton,
  Tooltip,
  Button,
} from '@chakra-ui/react';
import { FiCloud, FiCloudOff, FiRefreshCw, FiClock, FiAlertTriangle } from 'react-icons/fi';
import { useConnectivity } from '../contexts/ConnectivityContext';

function formatDate(iso: string | null): string {
  if (!iso) return 'jamais';
  try {
    return new Date(iso).toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'jamais';
  }
}

export default function OfflineBanner() {
  const { isOnline, lastSyncAt, hydrating, pendingCount, replaying, syncProgress, syncError, sync } = useConnectivity();
  const [isOpen, setIsOpen] = useState(false);
  const [flashOnline, setFlashOnline] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const offline = !isOnline;
  const syncing = hydrating || replaying;

  useEffect(() => {
    if (syncing) {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setFlashOnline(true);
      return;
    }
    if (!flashOnline) return;
    hideTimerRef.current = window.setTimeout(() => {
      setFlashOnline(false);
      hideTimerRef.current = null;
    }, 5000);
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [syncing, flashOnline]);

  const showWifi = offline || flashOnline;

  const statusMessage = syncing
    ? 'Synchronisation en cours…'
    : offline
      ? `Mode hors-ligne — données affichées au ${formatDate(lastSyncAt)}.`
      : 'Connexion établie, les données sont à jour.';

  return (
    <>
      {showWifi && (
      <Tooltip
        label={offline ? 'Hors-ligne' : syncing ? 'Synchronisation en cours…' : 'En ligne'}
        placement="bottom"
      >
        <Box
          position="relative"
          cursor="pointer"
          p={1}
          borderRadius="md"
          _hover={{ bg: 'surface.2' }}
          onClick={() => setIsOpen(true)}
        >
          <IconButton
            aria-label="Statut de connexion"
            icon={offline ? <FiCloudOff size={18} /> : <FiCloud size={18} />}
            size="sm"
            variant="ghost"
            color={offline ? 'text.3' : 'text.2'}
            pointerEvents="none"
          />
          {offline && (
            <Badge
              position="absolute"
              top={0}
              right={0}
              bg="danger.1"
              color="white"
              borderRadius="full"
              fontSize="10px"
              minW="18px"
              h="18px"
              px={1}
              display="flex"
              alignItems="center"
              justifyContent="center"
              border="2px solid"
              borderColor="surface.1"
            >
              {pendingCount > 0 ? pendingCount : '!'}
            </Badge>
          )}
          {syncing && !offline && (
            <Spinner
              position="absolute"
              top={0}
              right={0}
              size="xs"
              color="accent.1"
              borderWidth="2px"
            />
          )}
        </Box>
      </Tooltip>
      )}

      <Drawer isOpen={isOpen} placement="right" onClose={() => setIsOpen(false)} size="md">
        <DrawerOverlay />
        <DrawerContent bg="surface.1">
          <DrawerCloseButton />
          <DrawerHeader borderBottom="1px solid" borderColor="border.1">
            <HStack spacing={2}>
              <Box p={1.5} borderRadius="md" bg={offline ? 'danger.1' : 'accent.1'} color="white">
                {offline ? <FiCloudOff size={14} /> : <FiCloud size={14} />}
              </Box>
              <Text fontSize="md" fontWeight="bold" color="text.1">
                Statut de connexion
              </Text>
              <Badge
                bg={offline ? 'danger.1' : 'success.1'}
                color="white"
                borderRadius="full"
                fontSize="11px"
                px={2}
              >
                {offline ? 'Hors-ligne' : 'En ligne'}
              </Badge>
            </HStack>
          </DrawerHeader>

          <DrawerBody p={4}>
            <VStack spacing={3} align="stretch">
              <Box
                bg={offline ? 'danger.1' : 'accent.bg'}
                color={offline ? 'white' : 'text.1'}
                p={4}
                borderRadius="md"
              >
                <VStack spacing={2} align="stretch">
                  <HStack spacing={2} align="flex-start">
                    {syncing && <Spinner size="xs" mt={0.5} flexShrink={0} />}
                    {offline && !syncing && (
                      <Box mt={0.5} flexShrink={0}>
                        <FiAlertTriangle size={13} />
                      </Box>
                    )}
                    <Text fontSize="sm">{statusMessage}</Text>
                  </HStack>
                  {syncing && (
                    <>
                      <Progress
                        value={syncProgress}
                        size="xs"
                        borderRadius="full"
                        sx={{ '> div': { bg: 'accent.1' } }}
                      />
                      <Text fontSize="xs" alignSelf="flex-end">
                        {syncProgress}%
                      </Text>
                    </>
                  )}
                </VStack>
              </Box>

              {syncError && (
                <Box bg="danger.1" color="white" p={4} borderRadius="md">
                  <HStack spacing={2} align="flex-start">
                    <Box mt={0.5} flexShrink={0}>
                      <FiAlertTriangle size={13} />
                    </Box>
                    <Text fontSize="sm">{syncError}</Text>
                  </HStack>
                </Box>
              )}

              <HStack spacing={3}>
                <Box p={1.5} borderRadius="md" bg="surface.2" color="text.3">
                  <FiClock size={14} />
                </Box>
                <VStack spacing={0} align="flex-start">
                  <Text fontSize="xs" color="text.3">Dernière synchronisation</Text>
                  <Text fontSize="sm" color="text.1">{formatDate(lastSyncAt)}</Text>
                </VStack>
              </HStack>

              {pendingCount > 0 && (
                <Box>
                  <HStack spacing={3} mb={syncing ? 2 : 0}>
                    <Box p={1.5} borderRadius="md" bg="warning.1" color="white">
                      <FiAlertTriangle size={14} />
                    </Box>
                    <VStack spacing={0} align="flex-start">
                      <Text fontSize="xs" color="text.3">En attente</Text>
                      <Text fontSize="sm" color="text.1">
                        {pendingCount} action{pendingCount > 1 ? 's' : ''} à synchroniser
                      </Text>
                    </VStack>
                  </HStack>
                  <Box bg="warning.1" color="white" p={3} borderRadius="md" mt={2}>
                    <Text fontSize="xs">
                      Ces actions sont enregistrées uniquement sur cet appareil. Elles ne
                      seront visibles par le comptable et l'admin qu'après synchronisation —
                      et la clôture d'un cycle reste bloquée tant qu'un appareil de l'équipe
                      n'a pas synchronisé.
                    </Text>
                  </Box>
                  {syncing && (
                    <HStack spacing={2}>
                      <Progress
                        value={syncProgress}
                        size="xs"
                        flex={1}
                        borderRadius="full"
                        sx={{ '> div': { bg: 'accent.1' } }}
                      />
                      <Text fontSize="xs" color="text.3">{syncProgress}%</Text>
                    </HStack>
                  )}
                </Box>
              )}
            </VStack>
          </DrawerBody>

          <DrawerFooter borderTop="1px solid" borderColor="border.1">
            <Button
              size="sm"
              colorScheme="blue"
              leftIcon={replaying ? <Spinner size="xs" /> : <FiRefreshCw />}
              onClick={sync}
              isDisabled={replaying}
            >
              Synchroniser
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
