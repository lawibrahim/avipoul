import { useEffect, useRef, useState } from 'react';
import { useDownload } from '../contexts/DownloadContext';
import {
  Box,
  Button,
  Card,
  CardBody,
  Heading,
  Input,
  Text,
  VStack,
  HStack,
  Flex,
  SimpleGrid,
  Badge,
  RadioGroup,
  Radio,
  Stack,
  Divider,
  Icon,
} from '@chakra-ui/react';
import PageLoading from '../components/PageLoading';
import TableLoading from '../components/TableLoading';
import {
  FiDownload,
  FiDollarSign,
  FiAlertTriangle,
  FiClock,
  FiPercent,
  FiUser,
  FiLock,
  FiDatabase,
} from 'react-icons/fi';
import { parametragesService } from '../services/parametrages.service';
import type { Parametrage } from '../services/parametrages.service';
import { remisesService, RemiseTypeClient, RemiseVolume } from '../services/remises.service';
import { exportService } from '../services/export.service';
import { responsiveText } from '../theme/designTokens';
import { useAppToast } from '../components/AppToast';
import { useAuth } from '../contexts/AuthContext';
import { ConflitRowDot } from '../components/ConflitCell';
import { authService } from '../services/auth.service';
import { utilisateursService } from '../services/utilisateurs.service';

const DEFAULTS = {
  cout_standard_poussin: 0,
  prix_vente_standard: 0,
  seuil_mortalite_critique_pct: 5,
  seuil_stock_bas_jours: 3,
  duree_phase_preparation: 2,
  duree_phase_demarrage: 7,
  duree_phase_croissance: 21,
  duree_phase_finition: 7,
  duree_phase_commercialisation: 7,
  duree_phase_nettoyage: 2,
};

const FIELDS = [
  { key: 'cout_standard_poussin' as const, label: 'Coût standard poussin (KMF)', desc: 'Coût d\'achat unitaire des poussins' },
  { key: 'prix_vente_standard' as const, label: 'Prix de vente standard (KMF)', desc: 'Prix de vente unitaire recommandé' },
  { key: 'seuil_mortalite_critique_pct' as const, label: 'Seuil mortalité critique (%)', desc: 'Pourcentage déclenchant une alerte criticité' },
  { key: 'seuil_stock_bas_jours' as const, label: 'Seuil stock bas (jours)', desc: 'Nombre de jours de stock restant déclenchant une alerte' },
  { key: 'duree_phase_preparation' as const, label: 'Durée préparation (jours)', desc: 'Nettoyage et préparation du poulailler avant réception' },
  { key: 'duree_phase_demarrage' as const, label: 'Durée démarrage (jours)', desc: 'Chauffage et soins des poussins après réception' },
  { key: 'duree_phase_croissance' as const, label: 'Durée croissance (jours)', desc: 'Alimentation et vaccination pendant la croissance' },
  { key: 'duree_phase_finition' as const, label: 'Durée finition (jours)', desc: 'Aliment finition et prise de poids avant vente' },
  { key: 'duree_phase_commercialisation' as const, label: 'Durée commercialisation (jours)', desc: 'Vente des poulets aux clients' },
  { key: 'duree_phase_nettoyage' as const, label: 'Durée nettoyage (jours)', desc: 'Désinfection après clôture du cycle' },
];

// Regroupement des champs par thématique, pour une lecture plus claire que la grille unique d'origine
const FIELD_GROUPS = [
  {
    title: 'Tarification',
    icon: FiDollarSign,
    keys: ['cout_standard_poussin', 'prix_vente_standard'] as const,
  },
  {
    title: "Seuils d'alerte",
    icon: FiAlertTriangle,
    keys: ['seuil_mortalite_critique_pct', 'seuil_stock_bas_jours'] as const,
  },
  {
    title: 'Durées des phases du cycle',
    icon: FiClock,
    keys: [
      'duree_phase_preparation',
      'duree_phase_demarrage',
      'duree_phase_croissance',
      'duree_phase_finition',
      'duree_phase_commercialisation',
      'duree_phase_nettoyage',
    ] as const,
  },
];

export default function Parametrage() {
  const [data, setData] = useState<Parametrage | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [remisesTypeClient, setRemisesTypeClient] = useState<RemiseTypeClient>({});
  const [remisesVolume, setRemisesVolume] = useState<RemiseVolume[]>([]);
  const [loadingRemises, setLoadingRemises] = useState(true);
  const [savingRemises, setSavingRemises] = useState(false);
  const [remiseMode, setRemiseMode] = useState<'type_client' | 'volume' | 'aucun'>('type_client');
  const [exporting, setExporting] = useState(false);

  const toast = useAppToast();
  // StrictMode rejoue les effets en développement : garde idempotente pour
  // n'afficher qu'une seule fois le message « Aucun paramétrage actif ».
  const aNotifieParametrageAbsent = useRef(false);
  const { user, refreshProfile } = useAuth();
  const [profilForm, setProfilForm] = useState({ 
    nom: user?.nom || '', 
    prenom: user?.prenom || '', 
    email: user?.email || '',
    telephone: user?.telephone || '',
    adresse: user?.adresse || '',
  });
  const [passwordForm, setPasswordForm] = useState({ mot_de_passe_actuel: '', nouveau_mot_de_passe: '', confirmation: '' });
  const [savingProfil, setSavingProfil] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    parametragesService.getCurrent()
      .then((res) => {
        setData(res);
        if (!res && !aNotifieParametrageAbsent.current) {
          aNotifieParametrageAbsent.current = true;
          toast.info('Aucun paramétrage actif. Définissez les valeurs par défaut ci-dessous.');
        }
      })
      .catch(() => toast.error('Erreur lors du chargement du paramétrage'))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    Promise.all([
      remisesService.getRemiseMode(),
      remisesService.getRemisesByTypeClient(),
      remisesService.getRemisesByVolume(),
    ])
      .then(([mode, typeClient, volume]) => {
        setRemiseMode(mode);
        setRemisesTypeClient(typeClient);
        setRemisesVolume(volume);
      })
      .catch(() => {})
      .finally(() => setLoadingRemises(false));
  }, []);

  const handleSave = async () => {
    if (!data) return;
    setSaving(true);
    try {
      const updated = await parametragesService.updateCurrent({
        cout_standard_poussin: data.cout_standard_poussin,
        prix_vente_standard: data.prix_vente_standard,
        seuil_mortalite_critique_pct: data.seuil_mortalite_critique_pct,
        seuil_stock_bas_jours: data.seuil_stock_bas_jours,
        duree_phase_preparation: data.duree_phase_preparation,
        duree_phase_demarrage: data.duree_phase_demarrage,
        duree_phase_croissance: data.duree_phase_croissance,
        duree_phase_finition: data.duree_phase_finition,
        duree_phase_commercialisation: data.duree_phase_commercialisation,
        duree_phase_nettoyage: data.duree_phase_nettoyage,
      });
      setData(updated);
      toast.success('Paramétrage sauvegardé avec succès');
    } catch {
      toast.error('Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const { startDownload } = useDownload();

  const handleExportDonneesBrutes = async () => {
    setExporting(true);
    try {
      await startDownload({
        fileName: 'donnees-brutes-export.csv',
        fetch: (onProgress) =>
          exportService.exportDonneesBrutes(onProgress).then((r) =>
            new Blob([r.data], { type: 'text/csv;charset=utf-8' })
          ),
      });
    } catch {
      toast.error('Erreur lors de l\'export des données brutes');
    } finally {
      setExporting(false);
    }
  };

  const handleSaveProfil = async () => {
    if (!user) return;
    setSavingProfil(true);
    try {
      await utilisateursService.update(user.id, { 
        nom: profilForm.nom,
        prenom: profilForm.prenom,
        email: profilForm.email,
        telephone: profilForm.telephone,
        adresse: profilForm.adresse,
      });
      toast.success('Profil mis à jour avec succès');
      await refreshProfile();
    } catch {
      toast.error('Erreur lors de la mise à jour du profil');
    } finally {
      setSavingProfil(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwordForm.nouveau_mot_de_passe !== passwordForm.confirmation) {
      toast.error('La confirmation ne correspond pas au nouveau mot de passe');
      return;
    }
    if (passwordForm.nouveau_mot_de_passe.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({
        mot_de_passe_actuel: passwordForm.mot_de_passe_actuel,
        nouveau_mot_de_passe: passwordForm.nouveau_mot_de_passe,
      });
      toast.success('Mot de passe modifié avec succès');
      setPasswordForm({ mot_de_passe_actuel: '', nouveau_mot_de_passe: '', confirmation: '' });
    } catch {
      toast.error('Erreur lors du changement de mot de passe');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return <PageLoading fillHeight />;
  }

  const form = data || DEFAULTS;

  return (
    <VStack spacing={6} align="stretch">
      <Flex justify="space-between" align={{ base: "flex-start", sm: "center" }} flexWrap="wrap" gap={3}>
        <Box>
          <Heading size={{ base: "md", md: "lg" }} color="text.1">
            <ConflitRowDot entity="parametrages" recordId={data?.id || ''} />
            Paramétrage
          </Heading>
          <Text mt={1} fontSize={{ base: "sm", md: "ms" }} color="text.3">
            Valeurs par défaut, remises et compte utilisateur
          </Text>
        </Box>
        <Badge bg="accent.1" color="gray.900" borderRadius="full" px={3} py={1} fontSize={responsiveText.xs}>
          Configuration globale
        </Badge>
      </Flex>

      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody>
          <VStack align="stretch" spacing={6}>
            {FIELD_GROUPS.map((group, groupIndex) => (
              <Box key={group.title}>
                <HStack spacing={2} mb={4}>
                  <Icon as={group.icon} color="accent.1" boxSize={4} />
                  <Text fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="bold" textTransform="uppercase" letterSpacing="wide">
                    {group.title}
                  </Text>
                </HStack>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
                  {FIELDS.filter((f) => (group.keys as readonly string[]).includes(f.key)).map(({ key, label, desc }) => (
                    <Box key={key}>
                      <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.1" fontWeight="medium">{label}</Text>
                      <Input
                        type="number"
                        value={form[key]}
                        onChange={(e) => setData({ ...form, [key]: Number(e.target.value) } as Parametrage)}
                        bg="surface.2"
                        borderColor="border.1"
                        borderRadius="md"
                        size={{ base: "md", md: "sm" }}
                        _focus={{ borderColor: 'accent.1', boxShadow: '0 0 0 1px var(--chakra-colors-accent-1)' }}
                      />
                      <Text mt={1} fontSize={{ base: "sm", md: "xs" }} color="text.3">{desc}</Text>
                    </Box>
                  ))}
                </SimpleGrid>
                {groupIndex < FIELD_GROUPS.length - 1 && <Divider borderColor="border.1" mt={6} />}
              </Box>
            ))}
          </VStack>

          <HStack justify="flex-end" mt={6}>
            <Button
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              onClick={handleSave}
              isLoading={saving}
              fontWeight="bold"
              size={{ base: "md", md: "sm" }}
              w={{ base: "100%", md: "auto" }}
            >
              {data ? 'Sauvegarder' : 'Créer le paramétrage'}
            </Button>
          </HStack>
        </CardBody>
      </Card>

      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody>
          <HStack spacing={2} mb={1}>
            <Icon as={FiPercent} color="accent.1" boxSize={4} />
            <Heading size="md" color="text.1" fontSize={{ base: "ms", md: "md" }}>Mode de remise</Heading>
          </HStack>
          <Text mb={4} fontSize={{ base: "sm", md: "ms" }} color="text.3">
            Choisissez le type de remise à appliquer automatiquement lors des ventes.
          </Text>
          <RadioGroup value={remiseMode} onChange={(value) => setRemiseMode(value as 'type_client' | 'volume' | 'aucun')}>
            <Stack direction={{ base: "column", sm: "row" }} spacing={3}>
              {[
                { value: 'type_client', label: 'Par type de client' },
                { value: 'volume', label: 'Par volume' },
                { value: 'aucun', label: 'Aucune remise' },
              ].map(({ value, label }) => (
                <Box
                  key={value}
                  as="label"
                  flex="1"
                  cursor="pointer"
                  bg="surface.2"
                  borderWidth="1px"
                  borderColor={remiseMode === value ? 'accent.1' : 'border.1'}
                  borderRadius="md"
                  px={4}
                  py={3}
                  transition="border-color 0.15s ease"
                >
                  <Radio value={value} colorScheme="green">
                    <Text fontSize={{ base: "sm", md: "ms" }} color="text.1" fontWeight={remiseMode === value ? 'bold' : 'normal'}>
                      {label}
                    </Text>
                  </Radio>
                </Box>
              ))}
            </Stack>
          </RadioGroup>
        </CardBody>
      </Card>

      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody opacity={remiseMode !== 'aucun' ? 1 : 0.5} pointerEvents={remiseMode !== 'aucun' ? 'auto' : 'none'}>
          <HStack spacing={2} mb={4}>
            <Icon as={FiPercent} color="accent.1" boxSize={4} />
            <Heading size="md" color="text.1" fontSize={{ base: "ms", md: "md" }}>Remises par type de client</Heading>
          </HStack>
          {loadingRemises ? (
            <TableLoading label="Chargement des remises…" py={6} minH={80} />
          ) : (
            <>
              <Box opacity={remiseMode === 'type_client' ? 1 : 0.5} pointerEvents={remiseMode === 'type_client' ? 'auto' : 'none'}>
                <SimpleGrid columns={{ base: 2, sm: 2, md: 2 }} spacing={4} mb={6}>
                  {[
                    { type: 'menage', label: 'Ménage' },
                    { type: 'restaurant', label: 'Restaurant' },
                    { type: 'hotel', label: 'Hôtel' },
                    { type: 'boucherie', label: 'Boucherie' },
                    { type: 'revendeur', label: 'Revendeur' },
                  ].map(({ type, label }) => (
                    <Box key={type}>
                      <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">{label}</Text>
                      <HStack>
                        <Input
                          type="number"
                          value={remisesTypeClient[type] ?? 0}
                          onChange={(e) => setRemisesTypeClient({ ...remisesTypeClient, [type]: Number(e.target.value) })}
                          bg="surface.2"
                          borderColor="border.1"
                          borderRadius="md"
                          size={{ base: "md", md: "sm" }}
                          min={0}
                          max={100}
                          width="80px"
                          _focus={{ borderColor: 'accent.1', boxShadow: '0 0 0 1px var(--chakra-colors-accent-1)' }}
                        />
                        <Text fontSize={{ base: "sm", md: "ms" }} color="text.3">%</Text>
                      </HStack>
                    </Box>
                  ))}
                </SimpleGrid>
              </Box>

              <Divider borderColor="border.1" mb={6} />

              <HStack spacing={2} mb={4}>
                <Icon as={FiPercent} color="accent.1" boxSize={4} />
                <Heading size="md" color="text.1" fontSize={{ base: "ms", md: "md" }}>Remises par volume</Heading>
              </HStack>
              <Box opacity={remiseMode === 'volume' ? 1 : 0.5} pointerEvents={remiseMode === 'volume' ? 'auto' : 'none'}>
                <SimpleGrid columns={{ base: 2, sm: 2, md: 3 }} spacing={4} mb={6}>
                  {remisesVolume.map((remise, index) => (
                    <Box key={index}>
                      <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">
                        {remise.seuil_max ? `${remise.seuil_min} - ${remise.seuil_max} poulets` : `${remise.seuil_min}+ poulets`}
                      </Text>
                      <HStack>
                        <Input
                          type="number"
                          value={remise.remise_pct}
                          onChange={(e) => {
                            const updated = remisesVolume.map((r, i) =>
                              i === index ? { ...r, remise_pct: Number(e.target.value) } : r
                            );
                            setRemisesVolume(updated);
                          }}
                          bg="surface.2"
                          borderColor="border.1"
                          borderRadius="md"
                          size={{ base: "md", md: "sm" }}
                          min={0}
                          max={100}
                          width="80px"
                          _focus={{ borderColor: 'accent.1', boxShadow: '0 0 0 1px var(--chakra-colors-accent-1)' }}
                        />
                        <Text fontSize={{ base: "sm", md: "ms" }} color="text.3">%</Text>
                      </HStack>
                    </Box>
                  ))}
                </SimpleGrid>
              </Box>

            </>
          )}
        </CardBody>
      </Card>

      <HStack justify="flex-end">
        <Button
          bg="accent.1"
          color="gray.900"
          _hover={{ bg: 'accent.2' }}
          onClick={async () => {
            setSavingRemises(true);
            try {
              await remisesService.setRemiseMode(remiseMode);
              await Promise.all([
                ...Object.entries(remisesTypeClient).map(([type, pct]) =>
                  remisesService.updateRemiseTypeClient(type, pct)
                ),
                ...remisesVolume.map((r) =>
                  remisesService.updateRemiseVolume(r.seuil_min, r.seuil_max, r.remise_pct)
                ),
              ]);
              toast.success('Remises sauvegardées avec succès');
            } catch {
              toast.error('Erreur lors de la sauvegarde des remises');
            } finally {
              setSavingRemises(false);
            }
          }}
          isLoading={savingRemises}
          fontWeight="bold"
          size={{ base: "md", md: "sm" }}
        >
          Sauvegarder les remises
        </Button>
      </HStack>

      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody>
          <HStack spacing={2} mb={4}>
            <Icon as={FiUser} color="accent.1" boxSize={4} />
            <Heading size="md" color="text.1" fontSize={{ base: "ms", md: "md" }}>Mon profil</Heading>
          </HStack>
          
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Nom</Text>
              <Input
                value={profilForm.nom}
                onChange={(e) => setProfilForm({ ...profilForm, nom: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
            
            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Prénom</Text>
              <Input
                value={profilForm.prenom}
                onChange={(e) => setProfilForm({ ...profilForm, prenom: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
            
            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Email</Text>
              <Input
                type="email"
                value={profilForm.email}
                onChange={(e) => setProfilForm({ ...profilForm, email: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
            
            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Téléphone</Text>
              <Input
                type="tel"
                value={profilForm.telephone}
                onChange={(e) => setProfilForm({ ...profilForm, telephone: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
            
            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Adresse</Text>
              <Input
                value={profilForm.adresse}
                onChange={(e) => setProfilForm({ ...profilForm, adresse: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
          </SimpleGrid>

          <Divider borderColor="border.1" my={5} />

          <Text mb={3} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="bold" textTransform="uppercase" letterSpacing="wide">
            Informations du compte
          </Text>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Rôle</Text>
              <Input
                value={user?.role === 'admin' ? 'Administrateur' : user?.role === 'employe' ? 'Employé' : 'Comptable'}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
                isReadOnly
                color="text.1"
                _disabled={{ opacity: 1, cursor: 'default' }}
              />
            </Box>

            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Créé le</Text>
              <Input
                value={user?.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR') : '—'}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
                isReadOnly
                color="text.1"
                _disabled={{ opacity: 1, cursor: 'default' }}
              />
            </Box>

            <Box>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Mis à jour le</Text>
              <Input
                value={user?.updated_at ? new Date(user.updated_at).toLocaleDateString('fr-FR') : '—'}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
                isReadOnly
                color="text.1"
                _disabled={{ opacity: 1, cursor: 'default' }}
              />
            </Box>
          </SimpleGrid>
          
          <Flex mt={5} justify={{ base: "stretch", md: "flex-end" }}>
            <Button
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              fontWeight="bold"
              onClick={handleSaveProfil}
              isLoading={savingProfil}
              size={{ base: "md", md: "sm" }}
              w={{ base: "100%", md: "auto" }}
            >
              Mettre à jour le profil
            </Button>
          </Flex>
        </CardBody>
      </Card>

      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody>
          <HStack spacing={2} mb={4}>
            <Icon as={FiLock} color="accent.1" boxSize={4} />
            <Heading size="md" color="text.1" fontSize={{ base: "ms", md: "md" }}>Changer le mot de passe</Heading>
          </HStack>
          
          <Flex gap={4} align={{ base: "stretch", md: "flex-end" }} direction={{ base: "column", md: "row" }}>
            <Box flex={{ base: "1 1 100%", md: "1 1 0" }} minW={0}>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Mot de passe actuel</Text>
              <Input
                type="password"
                value={passwordForm.mot_de_passe_actuel}
                onChange={(e) => setPasswordForm({ ...passwordForm, mot_de_passe_actuel: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
            
            <Box flex={{ base: "1 1 100%", md: "1 1 0" }} minW={0}>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Nouveau mot de passe</Text>
              <Input
                type="password"
                value={passwordForm.nouveau_mot_de_passe}
                onChange={(e) => setPasswordForm({ ...passwordForm, nouveau_mot_de_passe: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
            
            <Box flex={{ base: "1 1 100%", md: "1 1 0" }} minW={0}>
              <Text mb={1} fontSize={{ base: "sm", md: "ms" }} color="text.2" fontWeight="medium">Confirmer le mot de passe</Text>
              <Input
                type="password"
                value={passwordForm.confirmation}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmation: e.target.value })}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size={{ base: "md", md: "sm" }}
              />
            </Box>
          </Flex>

          <Flex mt={4} justify={{ base: "stretch", md: "flex-end" }}>
            <Button
              bg="accent.1"
              color="gray.900"
              _hover={{ bg: 'accent.2' }}
              fontWeight="bold"
              onClick={handleChangePassword}
              isLoading={savingPassword}
              size={{ base: "md", md: "sm" }}
              w={{ base: "100%", md: "auto" }}
            >
              Changer le mot de passe
            </Button>
          </Flex>
        </CardBody>
      </Card>

      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody>
          <HStack spacing={2} mb={1}>
            <Icon as={FiDatabase} color="accent.1" boxSize={4} />
            <Heading size="md" color="text.1" fontSize={{ base: "ms", md: "md" }}>Administration</Heading>
          </HStack>
          <Text mb={4} fontSize={{ base: "sm", md: "ms" }} color="text.3">
            Export complet des données de l'application (cycles, mortalités, ventes, dépenses, clients). Réservé aux administrateurs.
          </Text>
          <Button
            size={{ base: "md", md: "sm" }}
            variant="outline"
            borderColor="border.1"
            color="text.2"
            bg="surface.1"
            leftIcon={<FiDownload />}
            onClick={handleExportDonneesBrutes}
            isLoading={exporting}
            loadingText="Export..."
            fontSize={responsiveText.sm}
            borderRadius="md"
          >
            Exporter données brutes
          </Button>
        </CardBody>
      </Card>

    </VStack>
  );
}