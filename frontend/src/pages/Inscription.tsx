import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Box,
  Button,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  HStack,
  IconButton,
  Image,
  Input,
  InputGroup,
  InputRightElement,
  SimpleGrid,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import { useAppToast } from '../components/AppToast';
import PoultryBackground from '../components/PoultryBackground';
import AuthWelcomePanel, {
  MobileThemeToggle,
  type WelcomeMessage,
} from '../components/layout/AuthWelcomePanel';
import logo from '../assets/img/logo.png';

interface InscriptionForm {
  nom_ferme: string;
  nom: string;
  prenom: string;
  email: string;
  mot_de_passe: string;
  telephone: string;
  adresse: string;
}

const EMPTY_FORM: InscriptionForm = {
  nom_ferme: '',
  nom: '',
  prenom: '',
  email: '',
  mot_de_passe: '',
  telephone: '',
  adresse: '',
};

const WELCOME_MESSAGES: WelcomeMessage[] = [
  {
    title: 'Rejoignez Avipoul',
    description:
      'Ouvrez votre ferme en quelques champs. Vous en serez le premier administrateur.',
  },
  {
    title: 'Votre ferme, votre espace',
    description:
      'Chaque ferme garde ses données séparées. Créez la vôtre, puis invitez vos employés et comptables.',
  },
];

export default function Inscription() {
  const [form, setForm] = useState<InscriptionForm>(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const { register } = useAuth();
  const toast = useAppToast();
  const navigate = useNavigate();

  const setField = (field: keyof InscriptionForm, value: string) =>
    setForm((previous) => ({ ...previous, [field]: value }));

  const nomFermeInvalid = form.nom_ferme.trim() === '';
  const nomInvalid = form.nom.trim() === '';
  const prenomInvalid = form.prenom.trim() === '';
  const emailInvalid = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const passwordInvalid = form.mot_de_passe.length < 6;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    setError(null);
    if (nomFermeInvalid || nomInvalid || prenomInvalid || emailInvalid || passwordInvalid) return;

    setSubmitting(true);
    try {
      const { ferme } = await register({
        nom_ferme: form.nom_ferme.trim(),
        nom: form.nom.trim(),
        email: form.email.trim(),
        mot_de_passe: form.mot_de_passe,
        ...(form.prenom.trim() ? { prenom: form.prenom.trim() } : {}),
        ...(form.telephone.trim() ? { telephone: form.telephone.trim() } : {}),
        ...(form.adresse.trim() ? { adresse: form.adresse.trim() } : {}),
      });
      toast.success(
        ferme?.nom
          ? `Ferme « ${ferme.nom} » créée. Bienvenue !`
          : 'Ferme créée. Bienvenue !',
      );
      navigate('/dashboard');
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 409) {
        setError('Un compte avec cet email existe déjà. Connectez-vous ou utilisez un autre email.');
      } else if (status === 400) {
        // Une requête hors UI peut contourner la validation client : on affiche
        // le message serveur s'il est textuel, sinon un rappel des champs requis.
        const serverMessage = (err as { response?: { data?: { message?: unknown } } })
          .response?.data?.message;
        setError(
          typeof serverMessage === 'string' && serverMessage.trim()
            ? serverMessage
            : 'Champs invalides : vérifiez le nom de la ferme, le nom, le prénom, l’email et le mot de passe (6 caractères minimum).',
        );
      } else {
        setError('L’inscription a échoué. Vérifiez votre connexion puis réessayez.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box h="100vh" bg="surface.0" position="relative" overflow="hidden" display="flex">
      <PoultryBackground />

      <AuthWelcomePanel messages={WELCOME_MESSAGES} variantKey="inscription" />

      <Box
        position="relative"
        flex={2}
        display="flex"
        overflowY="auto"
        px={{ base: 4, sm: 6, md: 4 }}
        py={{ base: 8, md: 10 }}
      >
        <MobileThemeToggle />
        <Box
          as="form"
          onSubmit={handleSubmit}
          noValidate
          m="auto"
          w="full"
          maxW="580px"
        >
          <VStack spacing={5} align="stretch">
            <VStack spacing={2} align="center">
              <Image src={logo} alt="AVIPOUL" h="40px" />
              <Text fontSize="xl" fontWeight="bold" color="text.1">
                Créer votre ferme
              </Text>
              <Text fontSize="sm" color="text.3">
                Votre ferme et votre compte administrateur sont créés ensemble. Vous pourrez
                ensuite ajouter vos employés et comptables.
              </Text>
            </VStack>

            {error && (
              <Alert status="error" borderRadius="md" bg="surface.2" role="alert">
                <AlertIcon color="danger.1" />
                <AlertDescription fontSize="sm" color="text.2">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            <FormControl isRequired isInvalid={touched && nomFermeInvalid}>
              <FormLabel htmlFor="inscription-nom-ferme" fontSize="sm" color="text.2">
                Nom de la ferme
              </FormLabel>
              <Input
                id="inscription-nom-ferme" borderRadius="md"
                value={form.nom_ferme}
                onChange={(event) => setField('nom_ferme', event.target.value)}
                placeholder="Ex : AVIPOUL"
                bg="surface.2"
                borderColor="border.1"
                size="sm"
                autoComplete="organization"
              />
              <FormErrorMessage>Le nom de la ferme est obligatoire.</FormErrorMessage>
            </FormControl>

            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              <FormControl isRequired isInvalid={touched && nomInvalid}>
                <FormLabel htmlFor="inscription-nom" fontSize="sm" color="text.2">
                  Nom
                </FormLabel>
                <Input
                  id="inscription-nom" borderRadius="md"
                  value={form.nom}
                  onChange={(event) => setField('nom', event.target.value)}
                  placeholder="Ex : Soilihi"
                  bg="surface.2"
                  borderColor="border.1"
                  size="sm"
                  autoComplete="family-name"
                />
                <FormErrorMessage>Le nom est obligatoire.</FormErrorMessage>
              </FormControl>

              <FormControl isRequired isInvalid={touched && prenomInvalid}>
                <FormLabel htmlFor="inscription-prenom" fontSize="sm" color="text.2">
                  Prénom
                </FormLabel>
                <Input
                  id="inscription-prenom" borderRadius="md"
                  value={form.prenom}
                  onChange={(event) => setField('prenom', event.target.value)}
                  placeholder="Ex : Awa"
                  bg="surface.2"
                  borderColor="border.1"
                  size="sm"
                  autoComplete="given-name"
                />
              </FormControl>
            </SimpleGrid>

            <FormControl isRequired isInvalid={touched && emailInvalid}>
              <FormLabel htmlFor="inscription-email" fontSize="sm" color="text.2">
                Email
              </FormLabel>
              <Input
                id="inscription-email" borderRadius="md"
                type="email"
                value={form.email}
                onChange={(event) => setField('email', event.target.value)}
                placeholder="adresse@email.com"
                bg="surface.2"
                borderColor="border.1"
                size="sm"
                autoComplete="email"
              />
              <FormErrorMessage>Une adresse email valide est obligatoire.</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={touched && passwordInvalid}>
              <FormLabel htmlFor="inscription-mot-de-passe" fontSize="sm" color="text.2">
                Mot de passe
              </FormLabel>
              <InputGroup size="sm">
                <Input
                  id="inscription-mot-de-passe" borderRadius="md"
                  type={showPassword ? 'text' : 'password'}
                  value={form.mot_de_passe}
                  onChange={(event) => setField('mot_de_passe', event.target.value)}
                  placeholder="••••••••"
                  bg="surface.2"
                  borderColor="border.1"
                  pr="2.5rem"
                  autoComplete="new-password"
                />
                <InputRightElement h="full" w="2.5rem">
                  <IconButton
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    icon={showPassword ? <FiEyeOff /> : <FiEye />}
                    size="xs"
                    variant="ghost"
                    color="text.3"
                    onClick={() => setShowPassword((value) => !value)}
                  />
                </InputRightElement>
              </InputGroup>
              <FormHelperText fontSize="xs" color="text.3">
                6 caractères minimum.
              </FormHelperText>
              <FormErrorMessage>Le mot de passe doit contenir au moins 6 caractères.</FormErrorMessage>
            </FormControl>

            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              <FormControl>
                <FormLabel htmlFor="inscription-telephone" fontSize="sm" color="text.2">
                  Téléphone
                </FormLabel>
                <Input
                  id="inscription-telephone" borderRadius="md"
                  value={form.telephone}
                  onChange={(event) => setField('telephone', event.target.value)}
                  placeholder="Ex : +269 434 00 04"
                  bg="surface.2"
                  borderColor="border.1"
                  size="sm"
                  autoComplete="tel"
                />
              </FormControl>

              <FormControl>
                <FormLabel htmlFor="inscription-adresse" fontSize="sm" color="text.2">
                  Adresse
                </FormLabel>
                <Input
                  id="inscription-adresse" borderRadius="md"
                  value={form.adresse}
                  onChange={(event) => setField('adresse', event.target.value)}
                  placeholder="Ex : Médina rue 13x18"
                  bg="surface.2"
                  borderColor="border.1"
                  size="sm"
                  autoComplete="street-address"
                />
              </FormControl>
            </SimpleGrid>

            <Button
              type="submit"
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              w="full"
              fontWeight="bold"
              fontSize="sm"
              size="sm"
              isLoading={submitting}
            >
              Créer ma ferme
            </Button>

            <HStack justify="center" spacing={1} fontSize="sm" color="text.3">
              <Text>Déjà un compte ?</Text>
              <Button
                as={RouterLink}
                to="/login"
                variant="link"
                size="sm"
                color="accent.1"
                fontWeight="semibold"
              >
                Se connecter
              </Button>
            </HStack>
          </VStack>
        </Box>
      </Box>
    </Box>
  );
}
