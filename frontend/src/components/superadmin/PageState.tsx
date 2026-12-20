import { Button, Icon, Text, VStack } from '@chakra-ui/react';
import type { IconType } from 'react-icons';
import { FiAlertCircle, FiInbox } from 'react-icons/fi';

export function EmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description?: string;
  icon?: IconType;
}) {
  return (
    <VStack spacing={3} py={10} px={4} textAlign="center">
      <Icon as={icon ?? FiInbox} boxSize={8} color="text.3" aria-hidden />
      <Text fontWeight="medium" color="text.2">
        {title}
      </Text>
      {description && (
        <Text fontSize="sm" color="text.3" maxW="440px">
          {description}
        </Text>
      )}
    </VStack>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <VStack spacing={3} py={10} px={4} textAlign="center" role="alert">
      <Icon as={FiAlertCircle} boxSize={8} color="danger.1" aria-hidden />
      <Text fontWeight="medium" color="text.2">
        {message ?? 'Une erreur est survenue.'}
      </Text>
      {onRetry && (
        <Button
          size="sm"
          variant="outline"
          borderColor="border.1"
          color="text.2"
          _hover={{ bg: 'surface.2' }}
          onClick={onRetry}
        >
          Réessayer
        </Button>
      )}
    </VStack>
  );
}
