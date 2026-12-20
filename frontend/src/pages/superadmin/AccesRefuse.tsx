import { Box, Button, Center, Icon, Text, VStack } from '@chakra-ui/react';
import { FiArrowLeft, FiShield } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function AccesRefuse() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <Center minH="100vh" bg="surface.0" px={6}>
      <VStack spacing={4} textAlign="center" maxW="480px">
        <Box
          p={4}
          borderRadius="full"
          bg="admin.bg"
          borderWidth="1px"
          borderColor="admin.bdr"
          color="admin.1"
        >
          <Icon as={FiShield} boxSize={10} aria-hidden />
        </Box>
        <Text
          fontSize="sm"
          fontWeight="semibold"
          letterSpacing="wider"
          color="admin.1"
          textTransform="uppercase"
        >
          Erreur 403
        </Text>
        <Text as="h1" fontSize="2xl" fontWeight="bold" color="text.1">
          Accès refusé
        </Text>
        <Text fontSize="sm" color="text.2">
          L’espace plateforme est réservé aux superadmins.
          {user?.email ? ` Le compte ${user.email} n’a pas les droits nécessaires.` : ''}
        </Text>
        <Button
          size="sm"
          bg="accent.1"
          color="gray.900"
          _hover={{ bg: 'accent.2' }}
          fontWeight="bold"
          leftIcon={<FiArrowLeft />}
          onClick={() => navigate('/dashboard')}
        >
          Retour au tableau de bord
        </Button>
      </VStack>
    </Center>
  );
}
