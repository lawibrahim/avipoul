import { useEffect, useState } from 'react';
import { Box, Heading, IconButton, Text, VStack } from '@chakra-ui/react';
import { FiMoon, FiSun } from 'react-icons/fi';
import { useThemeMode } from '../../theme/ThemeMode';

export interface WelcomeMessage {
  title: string;
  description: string;
}

interface StoredVariant {
  variant: number;
  since: number;
}

interface ResolvedVariant {
  index: number;
  toStore: StoredVariant;
}

function storageKeyOf(variantKey: string): string {
  return `avipoul_welcome_variant_${variantKey}`;
}

function readStored(storageKey: string): StoredVariant | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredVariant> | null;
    if (
      !parsed ||
      typeof parsed.variant !== 'number' ||
      !Number.isInteger(parsed.variant) ||
      parsed.variant < 0
    ) {
      return null;
    }
    return {
      variant: parsed.variant,
      since: typeof parsed.since === 'number' ? parsed.since : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Choisit le message à afficher.
 * - sans `durationMs` : alternance à chaque ouverture de la page ;
 * - avec `durationMs` : le message reste affiché pendant cette durée, puis
 *   le suivant prend sa place à la première ouverture qui la dépasse.
 */
function resolveVariant(
  storageKey: string,
  count: number,
  durationMs?: number,
): ResolvedVariant {
  const now = Date.now();
  if (count <= 1) return { index: 0, toStore: { variant: 0, since: now } };

  const stored = readStored(storageKey);
  if (!stored) {
    return { index: 0, toStore: { variant: durationMs ? 0 : 1, since: now } };
  }

  if (durationMs) {
    if (now - stored.since >= durationMs) {
      const index = (stored.variant + 1) % count;
      return { index, toStore: { variant: index, since: now } };
    }
    const index = stored.variant % count;
    return { index, toStore: { variant: index, since: stored.since } };
  }

  const index = stored.variant % count;
  return { index, toStore: { variant: (index + 1) % count, since: now } };
}

/**
 * Panneau de bienvenue des pages publiques (/login, /inscription).
 * Structure de /login : voile sur le fond, message centré, bouton de thème
 * en bas à gauche.
 */
export default function AuthWelcomePanel({
  messages,
  variantKey,
  variantDurationMs,
}: {
  messages: WelcomeMessage[];
  variantKey: string;
  variantDurationMs?: number;
}) {
  const { colorMode, toggleThemeMode } = useThemeMode();
  const storageKey = storageKeyOf(variantKey);
  const [resolved] = useState(() =>
    resolveVariant(storageKey, messages.length, variantDurationMs),
  );

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(resolved.toStore));
    } catch {
      // Stockage indisponible : le premier message reste affiché.
    }
  }, [storageKey, resolved.toStore]);

  const message = messages[resolved.index] ?? messages[0];

  return (
    <Box
      position="relative"
      flex={1}
      bg={colorMode === 'light' ? 'rgba(0, 0, 0, 0.1)' : 'rgba(0, 0, 0, 0.2)'}
      display={{ base: 'none', md: 'block' }}
    >
      <Box
        h="100%"
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        textAlign="center"
        px={8}
      >
        {message && (
          <VStack spacing={4}>
            <Heading size="lg" color="text.1">
              {message.title}
            </Heading>
            <Text color="text.1" fontSize="sm" maxW="320px">
              {message.description}
            </Text>
          </VStack>
        )}
      </Box>

      <IconButton
        position="absolute"
        bottom={4}
        left={4}
        aria-label="Changer de thème"
        icon={colorMode === 'light' ? <FiMoon size={18} /> : <FiSun size={18} />}
        variant="ghost"
        size="sm"
        color="text.1"
        onClick={toggleThemeMode}
      />
    </Box>
  );
}

/** Bascule de thème visible sur mobile, quand le panneau de bienvenue est masqué. */
export function MobileThemeToggle() {
  const { colorMode, toggleThemeMode } = useThemeMode();
  return (
    <IconButton
      display={{ base: 'flex', md: 'none' }}
      position="absolute"
      top={4}
      right={4}
      zIndex={2}
      aria-label="Changer de thème"
      icon={colorMode === 'light' ? <FiMoon size={18} /> : <FiSun size={18} />}
      variant="ghost"
      size="sm"
      color="text.2"
      onClick={toggleThemeMode}
    />
  );
}
