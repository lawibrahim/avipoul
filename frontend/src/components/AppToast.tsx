import { useCallback, useMemo } from 'react';
import { Box, CloseButton, HStack, Icon, Text, useToast } from '@chakra-ui/react';
import { FiCheckCircle, FiAlertCircle, FiInfo, FiXCircle } from 'react-icons/fi';
import type { IconType } from 'react-icons';
import { responsiveText } from '../theme/designTokens';

export type ToastStatus = 'success' | 'error' | 'info' | 'warning';

const STATUS_ICON: Record<ToastStatus, IconType> = {
  success: FiCheckCircle,
  error: FiXCircle,
  info: FiInfo,
  warning: FiAlertCircle,
};

const STATUS_COLOR: Record<ToastStatus, string> = {
  success: 'success.1',
  error: 'danger.1',
  info: 'accent.1',
  warning: 'warning.1',
};

export function AppToast({
  status,
  title,
  onClose,
}: {
  status: ToastStatus;
  title: string;
  onClose?: () => void;
}) {
  const IconComponent = STATUS_ICON[status];
  return (
    <Box
      bg="surface.1"
      color="text.1"
      fontSize={responsiveText.sm}
      w="100%"
      px={{ base: 3, md: 4 }}
      py={{ base: 2.5, md: 3 }}
      borderRadius="md"
      borderWidth="1px"
      borderColor="border.1"
      borderLeftWidth="4px"
      borderLeftColor={STATUS_COLOR[status]}
      boxShadow="lg"
      maxWidth="420px"
      role="status"
      aria-atomic="true"
    >
      <HStack spacing={3} align="flex-start">
        <Icon as={IconComponent} color={STATUS_COLOR[status]} boxSize={4} mt={0.5} flexShrink={0} />
        <Text flex="1">{title}</Text>
        {onClose && <CloseButton size="sm" onClick={onClose} />}
      </HStack>
    </Box>
  );
}

export function useAppToast() {
  const toast = useToast();

  const show = useCallback(
    (status: ToastStatus, title: string) =>
      toast({
        position: 'top-right',
        duration: 3000,
        isClosable: true,
        containerStyle: {
          minWidth: { base: 0, md: 300 },
          maxWidth: { base: 'calc(100vw - 16px)', md: 560 },
        },
        render: ({ onClose }) => <AppToast status={status} title={title} onClose={onClose} />,
      }),
    [toast],
  );

  return useMemo(
    () => ({
      success: (title: string) => show('success', title),
      error: (title: string) => show('error', title),
      info: (title: string) => show('info', title),
      warning: (title: string) => show('warning', title),
    }),
    [show],
  );
}
