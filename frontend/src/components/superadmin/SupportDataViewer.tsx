import { Badge, Box, HStack, Text, VStack } from '@chakra-ui/react';
import type { ReactElement, ReactNode } from 'react';
import { EmptyState } from './PageState';

const SENSITIVE_KEY =
  /(password|mot[_ ]?de[_ ]?passe|token|secret|hash|api[_ ]?key|cle[_ ]?api)/i;

function displayLabel(key: string): string {
  return key.replace(/_/g, ' ');
}

function isMasked(key: string, value: unknown): boolean {
  return (
    SENSITIVE_KEY.test(key) &&
    value !== null &&
    value !== undefined &&
    value !== ''
  );
}

function PrimitiveValue({ value }: { value: unknown }): ReactElement {
  if (value === null || value === undefined || value === '') {
    return (
      <Text as="span" color="text.3">
        —
      </Text>
    );
  }
  if (typeof value === 'boolean') {
    return <Badge colorScheme={value ? 'green' : 'gray'}>{value ? 'oui' : 'non'}</Badge>;
  }
  if (typeof value === 'number') {
    return (
      <Text as="span" fontFamily="mono" fontSize="sm">
        {value.toLocaleString('fr-FR')}
      </Text>
    );
  }
  if (typeof value === 'string') {
    const isDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value);
    return (
      <Text as="span" fontSize="sm">
        {isDate ? new Date(value).toLocaleString('fr-FR') : value}
      </Text>
    );
  }
  return (
    <Text as="span" fontFamily="mono" fontSize="xs">
      {JSON.stringify(value)}
    </Text>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <Text
      fontSize="xs"
      fontWeight="semibold"
      color="text.3"
      textTransform="uppercase"
      letterSpacing="wider"
      mb={1}
    >
      {children}
    </Text>
  );
}

function ValueNode({ label, value }: { label: string; value: unknown }): ReactElement {
  if (isMasked(label, value)) {
    return (
      <HStack spacing={2}>
        <Text fontSize="sm" color="text.3" minW={{ base: '110px', md: '150px' }}>
          {displayLabel(label)}
        </Text>
        <Badge colorScheme="purple" variant="subtle">
          masqué
        </Badge>
      </HStack>
    );
  }

  if (Array.isArray(value)) {
    return (
      <Box>
        <FieldLabel>
          {displayLabel(label)} ({value.length})
        </FieldLabel>
        {value.length === 0 ? (
          <Text fontSize="sm" color="text.3">
            Aucune entrée.
          </Text>
        ) : (
          <VStack align="stretch" spacing={2}>
            {value.map((item, index) => (
              <Box
                key={index}
                borderWidth="1px"
                borderColor="border.1"
                borderRadius="md"
                bg="surface.2"
                p={3}
              >
                <ValueNode label={`#${index + 1}`} value={item} />
              </Box>
            ))}
          </VStack>
        )}
      </Box>
    );
  }

  if (value !== null && typeof value === 'object') {
    return (
      <Box>
        <FieldLabel>{displayLabel(label)}</FieldLabel>
        <VStack align="stretch" spacing={0}>
          {Object.entries(value as Record<string, unknown>).map(([key, child]) => (
            <Box key={key} py={1.5} borderBottomWidth="1px" borderColor="border.1">
              <ValueNode label={key} value={child} />
            </Box>
          ))}
        </VStack>
      </Box>
    );
  }

  return (
    <HStack spacing={2} align="flex-start">
      <Text fontSize="sm" color="text.3" minW={{ base: '110px', md: '150px' }}>
        {displayLabel(label)}
      </Text>
      <Box color="text.1" overflowWrap="anywhere">
        <PrimitiveValue value={value} />
      </Box>
    </HStack>
  );
}

export default function SupportDataViewer({
  data,
  sectionLabel,
}: {
  data: unknown;
  sectionLabel: string;
}) {
  const isEmpty = data === null || data === undefined || (Array.isArray(data) && data.length === 0);

  if (isEmpty) {
    return (
      <EmptyState
        title="Aucune donnée retournée pour cette section"
        description="La ferme sélectionnée n'a peut-être aucune donnée dans cette section, ou l'accès support a été limité."
      />
    );
  }

  return (
    <Box bg="surface.1" borderWidth="1px" borderColor="border.1" borderRadius="md" p={{ base: 3, md: 4 }}>
      <HStack justify="space-between" mb={3} flexWrap="wrap" gap={2}>
        <Text fontWeight="semibold" color="text.1" fontSize="sm">
          Données support — {sectionLabel}
        </Text>
        <Badge colorScheme="purple" variant="subtle">
          Lecture seule
        </Badge>
      </HStack>
      <ValueNode label="data" value={data} />
    </Box>
  );
}
