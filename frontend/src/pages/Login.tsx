import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  HStack,
  Input,
  InputGroup,
  Image,
  InputRightElement,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import logo from '../assets/img/logo.png';
import PoultryBackground from '../components/PoultryBackground';
import AuthWelcomePanel, {
  MobileThemeToggle,
  type WelcomeMessage,
} from '../components/layout/AuthWelcomePanel';
import { useAppToast } from '../components/AppToast';

const WELCOME_MESSAGES: WelcomeMessage[] = [
  {
    title: 'Votre ferme vous attend',
    description:
      'Connectez-vous pour reprendre vos cycles, vos ventes et vos stocks là où vous les avez laissés.',
  },
  {
    title: 'Content de vous revoir',
    description: 'Retrouvez vos données d’élevage et votre équipe au même endroit.',
  },
];

// Un message reste affiché 24 h avant de laisser la place à l'autre.
// Passer à 48 h : WELCOME_MESSAGE_DURATION_MS = 48 * 60 * 60 * 1000.
const WELCOME_MESSAGE_DURATION_MS = 24 * 60 * 60 * 1000;

export default function Login() {
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const toast = useAppToast();
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const connectedUser = await login(email, motDePasse);
      navigate(connectedUser.role === 'superadmin' ? '/superadmin' : '/dashboard');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      toast.error(axiosErr.response?.data?.message || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box minH="100vh" bg="surface.0" display="flex" position="relative" overflow="hidden">
      <PoultryBackground />

      {/* Partie gauche : voile noir transparent, message de bienvenue et thème */}
      <AuthWelcomePanel
        messages={WELCOME_MESSAGES}
        variantKey="login"
        variantDurationMs={WELCOME_MESSAGE_DURATION_MS}
      />

      {/* Partie droite : contenu de connexion */}
      <Box
        position="relative"
        flex={2}
        display="flex"
        alignItems="center"
        justifyContent="center"
        px={{ base: 14, md: 4 }}
        py={10}
      >
        <MobileThemeToggle />
        <VStack spacing={6} as="form" onSubmit={handleSubmit} w="full" maxW="420px">
          <VStack spacing={1}>
            <HStack spacing={2}>
              <Image src={logo} alt="AVIPOUL" h="40px" />
            </HStack>
            <Text color="text.3" fontSize="sm">Gestion avipoul — Connexion</Text>
          </VStack>

          <VStack spacing={4} w="full">
            <FormControl isRequired>
              <FormLabel htmlFor="login-email" mb={1} fontSize="sm" color="text.2">
                Email
              </FormLabel>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                bg="surface.2"
                borderColor="border.1"
                _focus={{ borderColor: 'accent.1', boxShadow: '0 0 0 1px var(--chakra-colors-accent-1)' }}
                placeholder="adresse@email.com"
                fontSize="sm"
                h={8}
                autoComplete="username"
                required
              />
            </FormControl>

            <FormControl isRequired>
              <FormLabel htmlFor="login-mot-de-passe" mb={1} fontSize="sm" color="text.2">
                Mot de passe
              </FormLabel>
              <InputGroup size="sm"> {/* Ajout de size="sm" pour harmoniser le groupe */}
                <Input
                  id="login-mot-de-passe"
                  type={showPassword ? 'text' : 'password'}
                  value={motDePasse}
                  onChange={(e) => setMotDePasse(e.target.value)}
                  bg="surface.2"
                  borderColor="border.1"
                  _focus={{
                    borderColor: 'accent.1',
                    boxShadow: '0 0 0 1px var(--chakra-colors-accent-1)',
                  }}
                  placeholder="••••••••"
                  fontSize="sm"
                  h={8}
                  pr="2.5rem"
                  required
                  borderRadius="md"
                  autoComplete="current-password"
                />
                {/* Contrainte de hauteur h={8} pour s'aligner parfaitement sur l'input */}
                <InputRightElement h={8} w="2.5rem">
                  <Button
                    variant="ghost"
                    size="sm"
                    h="1.5rem"
                    w="1.5rem"
                    minW="auto"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    onClick={() => setShowPassword(!showPassword)}
                    color="text.3"
                    p={0}
                    borderRadius="md"
                  >
                    {showPassword ? <Box as={FiEyeOff} size={16} /> : <Box as={FiEye} size={16} />}
                  </Button>
                </InputRightElement>
              </InputGroup>
            </FormControl>
          </VStack>

          <Button
            type="submit"
            bg="accent.1"
            color="gray.900"
            _hover={{ bg: 'accent.2' }}
            w="full"
            isLoading={loading}
            fontWeight="bold"
            fontSize="sm"
            size="sm"
          >
            Se connecter
          </Button>

          <HStack justify="center" spacing={1} fontSize="sm" color="text.3">
            <Text>Pas encore de compte ?</Text>
            <Button
              as={RouterLink}
              to="/inscription"
              variant="link"
              size="sm"
              color="accent.1"
              fontWeight="semibold"
            >
              Créer une ferme
            </Button>
          </HStack>
        </VStack>
      </Box>
    </Box>
  );
}
