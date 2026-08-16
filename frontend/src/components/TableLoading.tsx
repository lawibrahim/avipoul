import { Box, Spinner, Text } from '@chakra-ui/react';

interface TableLoadingProps {
  label?: string;
  py?: number | string;
  minH?: number | string;
}

export default function TableLoading({
  label = 'Chargement…',
  py = 10,
  minH = 120,
}: TableLoadingProps) {
  return (
    <Box
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      py={py}
      minH={minH}
      w="100%"
    >
      <Spinner size="md" color="accent.1" />
      {label && (
        <Text mt={3} color="text.3" fontSize="sm" textAlign="center">
          {label}
        </Text>
      )}
    </Box>
  );
}
