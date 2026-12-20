import { useCallback, useState } from 'react';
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
  Heading,
  Select,
  Text,
  Textarea,
  VStack,
} from '@chakra-ui/react';
import { FiLifeBuoy, FiLock, FiSend } from 'react-icons/fi';
import { Link as RouterLink } from 'react-router-dom';
import { useAsyncData } from '../../hooks/useAsyncData';
import {
  superAdminService,
  SUPPORT_SECTIONS,
  type SupportAccessResponse,
  type SupportSection,
} from '../../services/superadmin.service';
import { EmptyState } from '../../components/superadmin/PageState';
import SupportDataViewer from '../../components/superadmin/SupportDataViewer';
import { formatDateTime } from '../../utils/dates';

const MOTIF_MIN = 10;
const MOTIF_MAX = 500;

type SubmitError = {
  kind: 'forbidden' | 'validation' | 'notfound' | 'generic';
  message: string;
};

interface SupportResult {
  response: SupportAccessResponse;
  consultedAt: string;
}

export default function Support() {
  const fermesLoader = useCallback(() => superAdminService.getFermes(), []);
  const { data: fermes, loading: fermesLoading } = useAsyncData(
    fermesLoader,
    'Impossible de charger la liste des fermes.',
  );

  const [fermeId, setFermeId] = useState('');
  const [section, setSection] = useState<SupportSection>('utilisateurs');
  const [motif, setMotif] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  const [result, setResult] = useState<SupportResult | null>(null);

  const motifTrimmed = motif.trim();
  const motifInvalid = motifTrimmed.length < MOTIF_MIN || motifTrimmed.length > MOTIF_MAX;
  const fermeMissing = fermeId === '';
  const canSubmit = !motifInvalid && !fermeMissing && !submitting;

  // Libellé dérivé de la réponse réellement reçue, jamais de l'état courant du formulaire.
  const resultSectionLabel = result
    ? SUPPORT_SECTIONS.find((item) => item.value === result.response.section)?.label ??
      result.response.section
    : '';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (motifInvalid || fermeMissing) return;

    setSubmitting(true);
    setSubmitError(null);
    setResult(null);
    try {
      const response = await superAdminService.requestSupportAccess(fermeId, {
        motif: motifTrimmed,
        section,
      });
      setResult({ response, consultedAt: new Date().toISOString() });
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 403) {
        setSubmitError({
          kind: 'forbidden',
          message: 'Accès refusé : ce compte n’a pas les droits support.',
        });
      } else if (status === 400) {
        setSubmitError({
          kind: 'validation',
          message: 'Demande invalide : vérifiez la ferme, la section et le motif saisis.',
        });
      } else if (status === 404) {
        setSubmitError({ kind: 'notfound', message: 'Ferme introuvable ou supprimée.' });
      } else {
        setSubmitError({
          kind: 'generic',
          message: 'La demande support a échoué. Vérifiez votre connexion puis réessayez.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fermesList = fermes ?? [];

  return (
    <VStack spacing={6} align="stretch">
      <Box>
        <Text
          fontSize="xs"
          fontWeight="semibold"
          letterSpacing="wider"
          color="admin.1"
          textTransform="uppercase"
        >
          Support
        </Text>
        <Heading as="h1" size={{ base: 'md', md: 'lg' }} color="text.1">
          Accès support à une ferme
        </Heading>
      </Box>

      <Alert status="info" borderRadius="md" bg="surface.1" borderWidth="1px" borderColor="border.1">
        <AlertIcon color="admin.1" />
        <AlertDescription fontSize="sm" color="text.2">
          Toute consultation est en lecture seule, masque les champs sensibles et est journalisée
          avec votre identité, la ferme, la section et le motif.
        </AlertDescription>
      </Alert>

      <Box
        as="form"
        onSubmit={handleSubmit}
        bg="surface.1"
        borderWidth="1px"
        borderColor="border.1"
        borderRadius="md"
        p={{ base: 4, md: 6 }}
        maxW="720px"
        w="full"
        noValidate
      >
        <VStack spacing={4} align="stretch">
          <FormControl isRequired isInvalid={touched && fermeMissing}>
            <FormLabel htmlFor="support-ferme" fontSize="sm" color="text.2">
              Ferme
            </FormLabel>
            <Select
              id="support-ferme" borderRadius="md"
              placeholder={
                fermesLoading
                  ? 'Chargement des fermes…'
                  : fermesList.length === 0
                    ? 'Aucune ferme disponible'
                    : 'Sélectionner une ferme'
              }
              value={fermeId}
              onChange={(event) => setFermeId(event.target.value)}
              bg="surface.2"
              borderColor="border.1"
              size="sm"
              isDisabled={fermesLoading || fermesList.length === 0}
            >
              {fermesList.map((ferme) => (
                <option key={ferme.id} value={ferme.id}>
                  {ferme.nom}
                </option>
              ))}
            </Select>
            <FormErrorMessage>La ferme est obligatoire.</FormErrorMessage>
          </FormControl>

          <FormControl isRequired>
            <FormLabel htmlFor="support-section" fontSize="sm" color="text.2">
              Section à consulter
            </FormLabel>
            <Select
              id="support-section" borderRadius="md"
              value={section}
              onChange={(event) => setSection(event.target.value as SupportSection)}
              bg="surface.2"
              borderColor="border.1"
              size="sm"
            >
              {SUPPORT_SECTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </FormControl>

          <FormControl isRequired isInvalid={touched && motifInvalid}>
            <FormLabel htmlFor="support-motif" fontSize="sm" color="text.2">
              Motif de la consultation
            </FormLabel>
            <Textarea
              id="support-motif" borderRadius="md"
              value={motif}
              onChange={(event) => setMotif(event.target.value)}
              placeholder="Ex : demande du client concernant une vente manquante…"
              bg="surface.2"
              borderColor="border.1"
              size="sm"
              rows={3}
              maxLength={MOTIF_MAX}
            />
            <FormHelperText fontSize="xs" color="text.3">
              {MOTIF_MIN} caractères minimum. Ce motif est conservé dans le journal support.
              {motif.length > 0 ? ` (${motifTrimmed.length}/${MOTIF_MAX})` : ''}
            </FormHelperText>
            <FormErrorMessage>
              Le motif doit contenir au moins {MOTIF_MIN} caractères.
            </FormErrorMessage>
          </FormControl>

          <HStack justify="flex-end">
            <Button
              type="submit"
              size="sm"
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              fontWeight="bold"
              leftIcon={<FiSend />}
              isLoading={submitting}
              isDisabled={!canSubmit && touched}
            >
              Demander l’accès support
            </Button>
          </HStack>
        </VStack>
      </Box>

      {submitError && (
        <Alert
          status={submitError.kind === 'validation' ? 'warning' : 'error'}
          borderRadius="md"
          bg="surface.1"
          borderWidth="1px"
          borderColor="border.1"
          maxW="720px"
        >
          <AlertIcon
            color={submitError.kind === 'validation' ? 'warning.1' : 'danger.1'}
          />
          <AlertDescription fontSize="sm" color="text.2">
            {submitError.message}
          </AlertDescription>
        </Alert>
      )}

      {result && (
        <VStack spacing={4} align="stretch" maxW="960px">
          <Alert
            status="success"
            borderRadius="md"
            bg="surface.1"
            borderWidth="1px"
            borderColor="border.1"
          >
            <AlertIcon color="success.1" />
            <AlertDescription fontSize="sm" color="text.2">
              Accès support accordé le {formatDateTime(result.consultedAt)} pour la section
              «&nbsp;{resultSectionLabel}&nbsp;». Cette consultation est journalisée.
            </AlertDescription>
          </Alert>

          <SupportDataViewer data={result.response.data} sectionLabel={resultSectionLabel} />

          <HStack justify="space-between" flexWrap="wrap" gap={2}>
            <HStack spacing={2} color="text.3">
              <FiLock aria-hidden />
              <Text fontSize="xs">
                Champs sensibles masqués par le serveur ; aucune modification possible.
              </Text>
            </HStack>
            <Button
              as={RouterLink}
              to="/superadmin/support/journal"
              size="sm"
              variant="outline"
              borderColor="border.1"
              color="text.2"
              _hover={{ bg: 'surface.2' }}
              leftIcon={<FiLifeBuoy />}
            >
              Voir le journal support
            </Button>
          </HStack>
        </VStack>
      )}

      {!result && !submitError && fermes && fermesList.length === 0 && (
        <EmptyState
          title="Aucune ferme à consulter"
          description="Créez ou rattachez une ferme avant d’ouvrir un accès support."
        />
      )}
    </VStack>
  );
}
