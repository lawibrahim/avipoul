import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Drawer,
  DrawerBody,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  Button,
  Text,
  VStack,
  HStack,
  Box,
  IconButton,
  SimpleGrid,
  Tooltip,
  Spinner,
  Center,
} from '@chakra-ui/react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiCheck,
  FiCalendar,
} from 'react-icons/fi';
import { cyclesService } from '../services/cycles.service';
import { stocksService, SOUS_TYPE_LABELS, Stock } from '../services/stocks.service';

interface DrawerCalendarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface JourDistribution {
  totalKg: number;
  entrees: { sous_type: string | null; quantite: number }[];
}

const MOIS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const fmtKg = (v: number) =>
  v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

export function DrawerCalendar({ isOpen, onClose }: DrawerCalendarProps) {
  const today = new Date();
  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [loading, setLoading] = useState(false);
  const [cycleNumero, setCycleNumero] = useState<number | null>(null);
  const [distributions, setDistributions] = useState<Record<string, JourDistribution>>({});

  const todayKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const loadData = useCallback(() => {
    return cyclesService
      .getAll()
      .then((cycles) => {
        const enCours = cycles.find((c) => c.statut === 'en_cours');
        if (!enCours) {
          setCycleNumero(null);
          setDistributions({});
          return undefined;
        }
        setCycleNumero(Number(enCours.numero_cycle));
        return stocksService.getByCycle(enCours.id).then((stocks: Stock[]) => {
          const sortiesAliment = stocks.filter(
            (s) => s.sens === 'sortie' && s.type_stock === 'aliment'
          );
          const map: Record<string, JourDistribution> = {};
          for (const s of sortiesAliment) {
            const key = String(s.date).slice(0, 10);
            const qte = Number(s.quantite);
            const existing = map[key];
            if (existing) {
              existing.totalKg += qte;
              existing.entrees.push({ sous_type: s.sous_type, quantite: qte });
            } else {
              map[key] = { totalKg: qte, entrees: [{ sous_type: s.sous_type, quantite: qte }] };
            }
          }
          setDistributions(map);
        });
      })
      .catch(() => {
        setCycleNumero(null);
        setDistributions({});
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      const d = new Date();
      setView({ year: d.getFullYear(), month: d.getMonth() });
    }
  }

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  const cells = useMemo(() => {
    const firstDay = new Date(view.year, view.month, 1);
    const nbDays = new Date(view.year, view.month + 1, 0).getDate();
    const offset = (firstDay.getDay() + 6) % 7;
    const list: (string | null)[] = [];
    for (let i = 0; i < offset; i++) list.push(null);
    for (let d = 1; d <= nbDays; d++) {
      list.push(`${view.year}-${String(view.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return list;
  }, [view]);

  const resumeMois = useMemo(() => {
    let jours = 0;
    let kg = 0;
    for (const key of Object.keys(distributions)) {
      const jour = distributions[key];
      if (jour && key.startsWith(`${view.year}-${String(view.month + 1).padStart(2, '0')}`)) {
        jours++;
        kg += jour.totalKg;
      }
    }
    return { jours, kg };
  }, [distributions, view]);

  const prevMonth = () =>
    setView((v) => (v.month === 0 ? { year: v.year - 1, month: 11 } : { ...v, month: v.month - 1 }));
  const nextMonth = () =>
    setView((v) => (v.month === 11 ? { year: v.year + 1, month: 0 } : { ...v, month: v.month + 1 }));

  return (
    <Drawer isOpen={isOpen} placement="right" onClose={onClose} size="md">
      <DrawerOverlay />
      <DrawerContent bg="surface.1">
        <DrawerCloseButton />
        <DrawerHeader borderBottom="1px solid" borderColor="border.1">
          <HStack spacing={2}>
            <FiCalendar size={18} color="text.2" />
            <Text fontSize="md" fontWeight="bold" color="text.1">Calendrier de suivi — Cycle #{cycleNumero}</Text>
          </HStack>
          {/* <Text fontSize="xs" color="text.3" fontWeight="normal" mt={1}>
            {cycleNumero !== null
              ? `Distributions d'aliment — Cycle #${cycleNumero}`
              : "Distributions d'aliment"}
          </Text> */}
        </DrawerHeader>

        <DrawerBody p={4}>
          {loading ? (
            <Center py={16}>
              <Spinner size="lg" color="accent.1" />
            </Center>
          ) : cycleNumero === null ? (
            <VStack spacing={3} py={16}>
              <FiCalendar size={36} color="text.3" />
              <Text color="text.3" fontSize="sm" textAlign="center">
                Aucun cycle en cours à suivre.
              </Text>
            </VStack>
          ) : (
            <VStack spacing={4} align="stretch">
              {/* Navigation mois */}
              <HStack justify="space-between">
                <IconButton
                  aria-label="Mois précédent"
                  icon={<FiChevronLeft />}
                  size="sm"
                  variant="ghost"
                  color="text.2"
                  onClick={prevMonth}
                />
                <Text fontSize="sm" fontWeight="bold" color="text.1">
                  {MOIS[view.month]} {view.year}
                </Text>
                <IconButton
                  aria-label="Mois suivant"
                  icon={<FiChevronRight />}
                  size="sm"
                  variant="ghost"
                  color="text.2"
                  onClick={nextMonth}
                />
              </HStack>

              {/* Jours de la semaine */}
              <SimpleGrid columns={7} spacing={1}>
                {JOURS.map((j) => (
                  <Box key={j} textAlign="center" py={1}>
                    <Text fontSize="10px" color="text.3" fontWeight="medium">{j}</Text>
                  </Box>
                ))}
                {cells.map((key, i) => {
                  if (!key) return <Box key={`empty-${i}`} />;
                  const dayNum = Number(key.slice(8, 10));
                  const dist = distributions[key];
                  const isToday = key === todayKey;
                  return (
                    <Tooltip
                      key={key}
                      label={
                        dist ? (
                          <VStack spacing={0} align="start">
                            <Text fontWeight="bold">{fmtKg(dist.totalKg)} kg distribués</Text>
                            {dist.entrees.map((e, idx) => (
                              <Text key={idx} fontSize="11px">
                                {e.sous_type
                                  ? `${SOUS_TYPE_LABELS[e.sous_type] || e.sous_type} : ${fmtKg(e.quantite)} kg`
                                  : `${fmtKg(e.quantite)} kg`}
                              </Text>
                            ))}
                          </VStack>
                        ) : (
                          'Aucune distribution'
                        )
                      }
                      placement="top"
                      hasArrow
                    >
                      <Box
                        h={{ base: '38px', md: '44px' }}
                        borderRadius="md"
                        border="1px solid"
                        borderColor={
                          dist ? 'accent.1' : isToday ? 'accent.1' : 'border.1'
                        }
                        borderWidth={isToday && !dist ? 2 : 1}
                        bg={dist ? 'rgba(49,130,206,0.15)' : 'surface.2'}
                        display="flex"
                        flexDirection="column"
                        alignItems="center"
                        justifyContent="center"
                        cursor={dist ? 'pointer' : 'default'}
                      >
                        <Text
                          fontSize="xs"
                          fontWeight={isToday || dist ? 'bold' : 'normal'}
                          color={dist ? 'blue.300' : 'text.2'}
                          lineHeight={1}
                        >
                          {dayNum}
                        </Text>
                        {dist && <FiCheck size={11} color="accent.1" style={{ marginTop: 1 }} />}
                      </Box>
                    </Tooltip>
                  );
                })}
              </SimpleGrid>

              {/* Légende */}
              <HStack spacing={4} flexWrap="wrap">
                <HStack spacing={1}>
                  <Box w="12px" h="12px" borderRadius="sm" bg="rgba(49,130,206,0.15)" border="1px solid" borderColor="accent.1" />
                  <Text fontSize="11px" color="text.3">Distribution faite</Text>
                </HStack>
                <HStack spacing={1}>
                  <Box w="12px" h="12px" borderRadius="sm" border="2px solid" borderColor="accent.1" bg="surface.2" />
                  <Text fontSize="11px" color="text.3">Aujourd'hui</Text>
                </HStack>
              </HStack>

              {/* Résumé du mois */}
              <Box pt={2} borderTop="1px solid" borderColor="border.1">
                <HStack justify="space-between">
                  <Text fontSize="xs" color="text.3">Ce mois-ci</Text>
                  <Text fontSize="xs" color="text.2" fontFamily="Geist Mono, monospace">
                    {resumeMois.jours} jour{resumeMois.jours > 1 ? 's' : ''} de distribution ·{' '}
                    {fmtKg(resumeMois.kg)} kg
                  </Text>
                </HStack>
              </Box>
            </VStack>
          )}
        </DrawerBody>

        <DrawerFooter borderTop="1px solid" borderColor="border.1">
          <Button
            variant="ghost"
            size="sm"
            color="text.3"
            leftIcon={<FiCalendar />}
            onClick={() => {
              const d = new Date();
              setView({ year: d.getFullYear(), month: d.getMonth() });
            }}
          >
            Aujourd'hui
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
