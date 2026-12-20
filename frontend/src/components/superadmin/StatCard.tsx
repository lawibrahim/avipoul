import { Box, HStack, Icon, Skeleton, Text, VStack } from '@chakra-ui/react';
import type { IconType } from 'react-icons';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: IconType;
  loading?: boolean;
}

export default function StatCard({ label, value, hint, icon, loading }: StatCardProps) {
  return (
    <Box bg="surface.1" borderWidth="1px" borderColor="border.1" borderRadius="md" p={4}>
      <HStack justify="space-between" align="flex-start" spacing={3}>
        <VStack align="start" spacing={1} minW={0}>
          <Text
            fontSize="xs"
            color="text.3"
            fontWeight="medium"
            letterSpacing="wide"
            textTransform="uppercase"
            noOfLines={1}
          >
            {label}
          </Text>
          <Skeleton isLoaded={!loading} borderRadius="md">
            <Text fontSize="2xl" fontWeight="bold" color="text.1" lineHeight="1.2">
              {value}
            </Text>
          </Skeleton>
          {hint && (
            <Text fontSize="xs" color="text.3" noOfLines={1}>
              {hint}
            </Text>
          )}
        </VStack>
        <Box
          p={2}
          borderRadius="md"
          bg="admin.bg"
          borderWidth="1px"
          borderColor="admin.bdr"
          color="admin.1"
          flexShrink={0}
        >
          <Icon as={icon} boxSize={5} aria-hidden />
        </Box>
      </HStack>
    </Box>
  );
}
