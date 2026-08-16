import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Badge,
  Box,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Text,
  VStack,
  Tr,
  Portal,
  useDisclosure,
  type HTMLChakraProps,
} from '@chakra-ui/react';
import { getConflits, onConflitsChange, type ConflitRecord } from '../db/conflits';
import { useAuth } from '../contexts/AuthContext';

export function useConflits(entity: string, recordId: string): ConflitRecord[] {
  const [rows, setRows] = useState<ConflitRecord[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => {
      getConflits(entity, recordId)
        .then((r) => {
          if (alive) setRows(r);
        })
        .catch(() => undefined);
    };
    load();
    const unsub = onConflitsChange(load);
    return () => {
      alive = false;
      unsub();
    };
  }, [entity, recordId]);
  return rows;
}

/**
 * Marqueur de conflit « last-write-wins » sur une cellule : affiche un point
 * ambré permanent et, au survol **ou au clic**, un popover détaillant les deux
 * modifications en concurrence (auteur / heure / valeur / retenue ou non),
 * adapté au rôle de l'utilisateur connecté. Le marqueur ne disparaît jamais :
 * la ligne reste marquée tant que le conflit est en base.
 */
export function ConflitCell({
  entity,
  recordId,
  field,
  children,
}: {
  entity: string;
  recordId: string;
  field: string;
  children: ReactNode;
}) {
  const conflits = useConflits(entity, recordId).filter((c) => c.field === field);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const closeTimer = useRef<number | undefined>(undefined);
  const canHover = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover)');
    canHover.current = mq ? mq.matches : false;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => onClose();
    document.addEventListener('scroll', close, true);
    return () => document.removeEventListener('scroll', close, true);
  }, [isOpen, onClose]);

  const cancelClose = () => {
    if (closeTimer.current !== undefined) {
      clearTimeout(closeTimer.current);
      closeTimer.current = undefined;
    }
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = undefined;
      onClose();
    }, 200);
  };

  if (conflits.length === 0) return <>{children}</>;

  return (
    <Popover isOpen={isOpen} onClose={onClose} isLazy placement="top">
      <PopoverTrigger>
        <Box
          as="span"
          position="relative"
          display="inline-flex"
          alignItems="center"
          cursor="help"
          px={0.5}
          onMouseEnter={() => {
            if (!canHover.current) return;
            cancelClose();
            onOpen();
          }}
          onMouseLeave={() => {
            if (!canHover.current) return;
            scheduleClose();
          }}
          onClick={() => {
            cancelClose();
            if (isOpen) onClose();
            else onOpen();
          }}
        >
          {children}
          <Box
            position="absolute"
            top="0px"
            right="-7px"
            w="9px"
            h="9px"
            borderRadius="full"
            bg="orange.500"
            boxShadow="0 0 0 2px var(--chakra-colors-surface-1)"
          />
        </Box>
      </PopoverTrigger>
      <Portal>
        <PopoverContent
          bg="surface.1"
          borderColor="orange.400"
          boxShadow="lg"
          fontSize="xs"
          zIndex={1400}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          width="max-content"
          maxW="calc(100vw - 24px)"
        >
          <PopoverArrow bg="surface.1" />
          <PopoverBody>
            <VStack align="stretch" spacing={1}>
              {conflits.map((c) => (
                <Box key={c.id}>
                  <Text fontWeight="bold" color="orange.400" fontSize="xs">
                    Conflit de modification
                  </Text>
                  <ConflitPartyLines conflit={c} />
                </Box>
              ))}
            </VStack>
          </PopoverBody>
        </PopoverContent>
      </Portal>
    </Popover>
  );
}

/**
 * Petit point ambré en tête de ligne quand l'enregistrement porte un conflit.
 */
export function ConflitRowDot({ entity, recordId }: { entity: string; recordId: string }) {
  const conflits = useConflits(entity, recordId);
  if (conflits.length === 0) return null;
  return (
    <Box as="span" display="inline-block" w="8px" h="8px" borderRadius="full" bg="orange.500" mr={2} verticalAlign="middle" />
  );
}

/**
 * Ligne de tableau teintée ambre quand l'enregistrement porte au moins un conflit.
 */
export function ConflitTr({
  entity,
  recordId,
  children,
  ...rest
}: { entity: string; recordId: string; children: ReactNode } & HTMLChakraProps<'tr'>) {
  const conflits = useConflits(entity, recordId);
  const hasConflit = conflits.length > 0;
  return (
    <Tr
      {...rest}
      bg={hasConflit ? 'rgba(237, 137, 54, 0.08)' : undefined}
      _hover={hasConflit ? { bg: 'rgba(237, 137, 54, 0.14)' } : undefined}
    >
      {children}
    </Tr>
  );
}

export function formatConflitValue(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export function formatConflitHeure(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface ConflitSide {
  name: string;
  value: unknown;
  ts: string | null | undefined;
  retained: boolean;
}

function partyName(c: ConflitRecord, side: 'local' | 'server'): string {
  const name = side === 'local' ? c.localUserName : c.serverUserName;
  if (name) return name;
  const id = side === 'local' ? c.localUserId : c.serverUserId;
  if (id) return `Utilisateur ${id.slice(0, 8)}`;
  return 'Appareil inconnu';
}

function ConflitSideLine({ label, side }: { label: string; side: ConflitSide }) {
  return (
    <Text color="text.2">
      {label} ({formatConflitHeure(side.ts)}) :{' '}
      <Text as="b" color="text.1">
        {formatConflitValue(side.value)}
      </Text>
      {side.retained && (
        <Badge ml={1} variant="subtle" colorScheme="green" fontSize="10px">
          Retenue
        </Badge>
      )}
    </Text>
  );
}

/**
 * Détail d'un conflit selon le rôle de l'utilisateur connecté :
 * - un participant (celui dont l'écriture a été remplacée ou retenue) voit
 *   « Votre édition » face à « <autre> a modifié » ;
 * - les autres comptes (admin, employé, ou un comptable non concerné) voient
 *   de façon neutre « <a> a modifié » face à « <b> a modifié ».
 * Le créateur de l'enregistrement n'apparaît jamais : seules les deux
 * modifications en concurrence et celle retenue sont affichées.
 */
function ConflitPartyLines({ conflit }: { conflit: ConflitRecord }) {
  const { user } = useAuth();
  const localSide: ConflitSide = {
    name: partyName(conflit, 'local'),
    value: conflit.localValue,
    ts: conflit.localUpdatedAt,
    retained: false,
  };
  const serverSide: ConflitSide = {
    name: partyName(conflit, 'server'),
    value: conflit.serverValue,
    ts: conflit.serverUpdatedAt,
    retained: true,
  };

  const isLocalParty = Boolean(user && conflit.localUserId && conflit.localUserId === user.id);
  const isServerParty = Boolean(user && conflit.serverUserId && conflit.serverUserId === user.id);

  if (isLocalParty || isServerParty) {
    const mySide = isLocalParty ? localSide : serverSide;
    const otherSide = isLocalParty ? serverSide : localSide;
    return (
      <>
        <ConflitSideLine label="Votre édition" side={mySide} />
        <ConflitSideLine label={`${otherSide.name} a modifié`} side={otherSide} />
      </>
    );
  }

  return (
    <>
      <ConflitSideLine label={`${localSide.name} a modifié`} side={localSide} />
      <ConflitSideLine label={`${serverSide.name} a modifié`} side={serverSide} />
    </>
  );
}
