import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardBody,
  Heading,
  HStack,
  Icon,
  Input,
  SimpleGrid,
  Text,
  VStack,
  Badge,
} from '@chakra-ui/react';
import PageLoading from '../components/PageLoading';
import {
  FiArrowLeft,
  FiCheckCircle,
  FiAlertTriangle,
  FiArrowRight,
  FiLock,
} from 'react-icons/fi';
import {
  cyclesService,
  VerificationCloture,
  ResiduStock,
} from '../services/cycles.service';
import { SOUS_TYPE_LABELS } from '../services/stocks.service';
import { useAuth } from '../contexts/AuthContext';
import { useConnectivity } from '../contexts/ConnectivityContext';
import { responsiveText } from '../theme/designTokens';
import { useAppToast } from '../components/AppToast';

const TYPE_STOCK_LABELS: Record<string, string> = {
  aliment: 'Aliment',
  litiere: 'Litière',
  vaccin: 'Vaccin',
};

function perimeResidu(r: ResiduStock): boolean {
  return (
    !!r.date_peremption &&
    r.date_peremption < new Date().toISOString().slice(0, 10)
  );
}

function CheckRow({
  label,
  sublabel,
  ok,
  linkLabel,
  linkPath,
  linkState,
  onLink,
}: {
  label: string;
  sublabel: string;
  ok: boolean;
  linkLabel?: string;
  linkPath?: string;
  linkState?: unknown;
  onLink?: (path: string, state?: unknown) => void;
}) {
  return (
    <HStack spacing={3} align="flex-start" w="full">
      <Icon
        as={ok ? FiCheckCircle : FiAlertTriangle}
        color={ok ? 'success.1' : 'danger.1'}
        boxSize={4}
        mt={0.5}
        flexShrink={0}
      />
      <VStack align="stretch" spacing={0} flex="1">
        <Text fontSize={responsiveText.sm} color="text.1" fontWeight="bold">{label}</Text>
        <Text fontSize={responsiveText.sm} color={ok ? 'text.3' : 'danger.1'}>{sublabel}</Text>
      </VStack>
      {!ok && linkLabel && linkPath && onLink && (
        <Button
          size="xs"
          variant="ghost"
          color="accent.1"
          rightIcon={<FiArrowRight />}
          onClick={() => onLink(linkPath, linkState)}
          flexShrink={0}
        >
          {linkLabel}
        </Button>
      )}
    </HStack>
  );
}

export default function Cloture() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isOnline } = useConnectivity();

  const [summary, setSummary] = useState<VerificationCloture | null>(null);
  const [loading, setLoading] = useState(true);
  const [cloturing, setCloturing] = useState(false);
  const [poidsFinalInput, setPoidsFinalInput] = useState('');
  const [poidsSaving, setPoidsSaving] = useState(false);

  const toast = useAppToast();
  const toastStatutAfficheRef = useRef(false);

  const loadData = useCallback(() => {
    if (!id) return Promise.resolve();
    return Promise.all([
      cyclesService.verificationCloture(id),
      cyclesService.getById(id).catch(() => null),
    ])
      .then(([s, cycle]) => {
        setSummary(s);
        if (cycle?.poids_moyen_final_kg != null) {
          setPoidsFinalInput(String(cycle.poids_moyen_final_kg));
        }
        if (toastStatutAfficheRef.current) return;
        if (s.statut === 'cloture') {
          toastStatutAfficheRef.current = true;
          toast.info('Ce cycle est déjà clôturé. Consultez son bilan dans la page Bilans.');
        } else if (s.cloturable) {
          toastStatutAfficheRef.current = true;
          toast.info('Tout est en ordre — ce cycle peut être clôturé.');
        }
      })
      .catch(() => {
        toast.error('Erreur lors du chargement du résumé du cycle');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id, toast]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSavePoidsFinal = async () => {
    if (!id) return;
    setPoidsSaving(true);
    try {
      const poids = Number(poidsFinalInput);
      await cyclesService.update(id, {
        poids_moyen_final_kg: poidsFinalInput !== '' && poids > 0 ? poids : null,
        poids_final_source: poidsFinalInput !== '' && poids > 0 ? 'pesee' : null,
      });
      toast.success('Poids moyen final enregistré');
    } catch {
      toast.error('Erreur lors de l\'enregistrement du poids');
    } finally {
      setPoidsSaving(false);
    }
  };

  const handleCloture = async () => {
    if (!id) return;
    if (!isOnline) {
      toast.error(
        'La clôture nécessite une connexion en ligne pour vérifier la synchronisation de l\'équipe.',
      );
      return;
    }
    setCloturing(true);
    try {
      await cyclesService.cloture(id);
      toast.success('Cycle clôturé avec succès');
      navigate('/rapports');
    } catch (err) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      toast.error(axiosErr.response?.data?.message || 'Erreur lors de la clôture du cycle');
    } finally {
      setCloturing(false);
    }
  };

  const goTo = (path: string, state?: unknown) => navigate(path, { state });

  if (loading) {
    return <PageLoading fillHeight />;
  }

  if (user?.role !== 'admin') {
    return (
      <VStack spacing={4} align="center" py={16}>
        <Icon as={FiLock} color="danger.1" boxSize={10} />
        <Text color="text.2" fontSize={responsiveText.sm}>
          Cette action est réservée à l'administrateur.
        </Text>
        <Button size="sm" variant="ghost" color="text.2" onClick={() => goTo('/rapports')}>
          Retour aux rapports
        </Button>
      </VStack>
    );
  }

  if (!summary) {
    return (
      <VStack spacing={4} align="center" py={16}>
        <Text color="text.2" fontSize={responsiveText.sm}>Cycle introuvable.</Text>
        <Button size="sm" variant="ghost" color="text.2" onClick={() => goTo('/rapports')}>
          Retour aux rapports
        </Button>
      </VStack>
    );
  }

  const v = summary.ventes;
  const s = summary.sorties_stock;
  const m = summary.mortalites;
  const f = summary.finances;

  const residus = summary.residus ?? [];
  const autresRecommandations = summary.recommandations.filter(
    (r) => r.code !== 'stock_restant',
  );

  const ventesOk = v.non_validees === 0 && v.impayees === 0;
  const sortiesOk = s.non_validees === 0;
  const mortalitesOk = m.non_validees === 0;

  const ventesSub = ventesOk
    ? `${v.validees}/${v.total} ventes validées`
    : [
        v.non_validees > 0 ? `${v.non_validees} non validée(s)` : '',
        v.impayees > 0 ? `${v.impayees} impayée(s)` : '',
      ]
        .filter(Boolean)
        .join(' · ');

  const sortiesSub = sortiesOk
    ? `${s.validees}/${s.total} sorties de stock validées`
    : `${s.non_validees} sortie(s) non validée(s)`;

  const mortalitesSub = mortalitesOk
    ? `${m.validees}/${m.total} enregistrements validés`
    : `${m.non_validees} enregistrement(s) non validé(s)`;

  const appareils = summary.appareils_en_retard ?? [];
  const syncOk = appareils.length === 0;
  const syncSub = syncOk
    ? "Tous les appareils de l'équipe sont synchronisés."
    : `${appareils.length} appareil(s) non synchronisé(s) : ${appareils
        .map((a) => `${a.nom} ${a.prenom ?? ''}`.trim())
        .join(', ')}. Ils doivent synchroniser avant la clôture.`;

  return (
    <VStack spacing={5} align="stretch" maxW={{ base: '100%', md: '900px' }} mx="auto" px={{ base: 4, md: 0 }}>
      <HStack justify="space-between" flexWrap="wrap" gap={2}>
        <HStack>
          <Button
            variant="ghost"
            leftIcon={<FiArrowLeft />}
            color="text.2"
            onClick={() => goTo(`/cycles/${summary.cycle_id}`)}
            pl={0}
            h={8}
          >
            Retour
          </Button>
          <Heading size={{ base: 'md', md: 'lg' }} color="text.1">
            Clôture du cycle #{summary.numero_cycle}
          </Heading>
        </HStack>
        <Badge colorScheme={summary.statut === 'cloture' ? 'green' : 'orange'} fontSize={responsiveText.xs} px={3} py={1}>
          {summary.statut === 'cloture' ? 'Clôturé' : 'En cours'}
        </Badge>
      </HStack>

      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        {[
          { label: 'Effectif initial', value: summary.effectif.initial.toString(), color: 'text.1' },
          {
            label: 'Mortalité',
            value: `${summary.effectif.morts} morts (${summary.effectif.taux_mortalite_pct}%)`,
            color: summary.effectif.taux_mortalite_pct > 5 ? 'danger.1' : 'text.1',
          },
          { label: 'Effectif vivant', value: summary.effectif.vivant.toString(), color: 'text.1' },
          { label: 'Coût total', value: `${Number(f.cout_total).toLocaleString('fr-FR')} KMF`, color: 'danger.1' },
          { label: 'Recettes', value: `${Number(f.total_ventes).toLocaleString('fr-FR')} KMF`, color: 'success.1' },
          { label: 'Marge', value: `${Number(f.marge).toLocaleString('fr-FR')} KMF`, color: Number(f.marge) >= 0 ? 'success.1' : 'danger.1' },
          { label: 'Coût revient / poulet', value: `${Number(f.cout_revient_par_poulet).toLocaleString('fr-FR')} KMF`, color: 'text.1' },
          { label: 'Seuil de rentabilité', value: `${Number(f.seuil_rentabilite).toLocaleString('fr-FR')} poulets`, color: 'text.1' },
        ].map(({ label, value, color }) => (
          <Card key={label} bg="surface.1" borderColor="border.1" borderWidth="1px">
            <CardBody py={3} px={4}>
              <Text fontSize={responsiveText.xs} color="text.3">{label}</Text>
              <Text fontSize={responsiveText.lg} fontWeight="bold" color={color}>{value}</Text>
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>

      <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
        <CardBody>
          <Heading size="sm" color="text.1" mb={3}>
            Ce qui est fait / ce qui manque
          </Heading>
          <VStack spacing={4} align="stretch">
            <CheckRow
              label="Ventes"
              sublabel={ventesSub}
              ok={ventesOk}
              linkLabel="Régler"
              linkPath="/a-valider"
              linkState={{ focus: 'ventes', cycleId: summary.cycle_id }}
              onLink={goTo}
            />
            <CheckRow
              label="Sorties de stock"
              sublabel={sortiesSub}
              ok={sortiesOk}
              linkLabel="Régler"
              linkPath="/a-valider"
              linkState={{ focus: 'stocks', cycleId: summary.cycle_id }}
              onLink={goTo}
            />
            <CheckRow
              label="Mortalités"
              sublabel={mortalitesSub}
              ok={mortalitesOk}
              linkLabel="Régler"
              linkPath="/a-valider"
              linkState={{ focus: 'mortalites', cycleId: summary.cycle_id }}
              onLink={goTo}
            />
            <CheckRow
              label="Synchronisation de l'équipe"
              sublabel={syncSub}
              ok={syncOk}
            />
          </VStack>
        </CardBody>
      </Card>

      {(autresRecommandations.length > 0 || residus.length > 0) &&
        summary.statut === 'en_cours' && (
        <Card bg="surface.1" borderColor="warning.1" borderWidth="1px">
          <CardBody>
            <Heading size="sm" color="text.1" mb={2}>
              Idéal avant clôture
            </Heading>
            <Text fontSize={responsiveText.sm} color="text.2" mb={3}>
              Non bloquant, mais idéalement tout doit être à zéro avant de clôturer et de démarrer le cycle suivant.
            </Text>
            <VStack spacing={2} align="stretch">
              {autresRecommandations.map((r) => (
                <HStack key={r.code} spacing={3}>
                  <Icon as={FiAlertTriangle} color="warning.1" boxSize={5} flexShrink={0} />
                  <Text fontSize={responsiveText.sm} color="text.1">
                    {r.count} {r.label}
                  </Text>
                </HStack>
              ))}
              {residus.length > 0 && (
                <Text fontSize={responsiveText.xs} color="text.3" pt={1}>
                  Stock résiduel — sera transféré automatiquement au prochain
                  cycle créé ; les produits périmés seront rejetés
                </Text>
              )}
              {residus.map((r) => {
                const perime = perimeResidu(r);
                const secondaire =
                  r.nom ??
                  (r.sous_type ? SOUS_TYPE_LABELS[r.sous_type] ?? r.sous_type : '');
                return (
                  <HStack
                    key={`${r.type_stock}-${r.produit_id ?? r.sous_type ?? ''}-${r.unite}`}
                    spacing={3}
                  >
                    <Icon as={FiAlertTriangle} color="warning.1" boxSize={5} flexShrink={0} />
                    <Text fontSize={responsiveText.sm} color="text.1" flex="1">
                      {TYPE_STOCK_LABELS[r.type_stock] ?? r.type_stock}
                      {secondaire ? ` · ${secondaire}` : ''} :{' '}
                      {Number(r.quantite).toLocaleString('fr-FR')} {r.unite}{' '}
                      restant{Number(r.quantite) > 1 ? 's' : ''}
                      {r.date_peremption
                        ? ` — expire le ${new Date(r.date_peremption).toLocaleDateString('fr-FR')}`
                        : ''}
                    </Text>
                    {perime ? (
                      <Text fontSize={responsiveText.xs} color="danger.1" flexShrink={0}>
                        Sera rejeté (périmé)
                      </Text>
                    ) : (
                      <Text fontSize={responsiveText.xs} color="accent.1" flexShrink={0}>
                        Sera transféré
                      </Text>
                    )}
                  </HStack>
                );
              })}
            </VStack>
          </CardBody>
        </Card>
      )}

      {summary.statut === 'en_cours' && (
        <Card bg="surface.1" borderColor="border.1" borderWidth="1px">
          <CardBody>
            <Heading size="sm" color="text.1" mb={1}>
              Poids moyen final du lot (kg)
            </Heading>
            <Text fontSize={responsiveText.sm} color="text.3" mb={3}>
              Facultatif mais recommandé : saisissez le poids moyen mesuré lors de la pesée finale. Il permet de calculer l&apos;indice de consommation du cycle.
            </Text>
            <HStack spacing={2}>
              <Input
                type="number"
                value={poidsFinalInput}
                onChange={(e) => setPoidsFinalInput(e.target.value)}
                bg="surface.2"
                borderColor="border.1"
                borderRadius="md"
                size="sm"
                placeholder="Ex : 1,72"
                step="0.001"
                min={0}
                maxW={{ base: '100%', md: '220px' }}
              />
              <Button
                size="sm"
                variant="outline"
                borderColor="border.1"
                color="text.2"
                onClick={handleSavePoidsFinal}
                isLoading={poidsSaving}
                flexShrink={0}
              >
                Enregistrer
              </Button>
            </HStack>
          </CardBody>
        </Card>
      )}

      {summary.statut === 'en_cours' && !summary.cloturable && (
        <Box bg="danger.1" color="white" borderRadius="md" p={3}>
          <Text fontSize={responsiveText.sm} fontWeight="bold">Clôture impossible</Text>
          {summary.en_attente.map((item) => (
            <Text key={item.code} fontSize={responsiveText.sm}>
              • {item.count} {item.label}
            </Text>
          ))}
        </Box>
      )}

      {summary.statut === 'en_cours' && (
        <VStack spacing={3} align="stretch">
          {!isOnline && (
            <Box bg="warning.1" color="white" borderRadius="md" p={3}>
              <Text fontSize="sm" fontWeight="bold">Connexion requise</Text>
              <Text fontSize="sm">
                La clôture se fait uniquement en ligne : reconnectez-vous et
                synchronisez avant de clôturer le cycle.
              </Text>
            </Box>
          )}
          <HStack justify="flex-end">
            {summary.cloturable && isOnline ? (
              <Button
                size="sm"
                bg="danger.1"
                color="white"
                _hover={{ opacity: 0.8 }}
                onClick={handleCloture}
                isLoading={cloturing}
                fontWeight="bold"
              >
                Clôturer le cycle
              </Button>
            ) : syncOk ? (
              <Button
                size="sm"
                variant="ghost"
                color="accent.1"
                rightIcon={<FiArrowRight />}
                onClick={() => goTo('/a-valider', { focus: 'all', cycleId: summary.cycle_id })}
              >
                Voir les validations
              </Button>
            ) : (
              <Text fontSize="sm" color="text.3">
                Demandez aux membres concernés de synchroniser leur appareil.
              </Text>
            )}
          </HStack>
        </VStack>
      )}
    </VStack>
  );
}
