import { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  Flex,
  HStack,
  IconButton,
  Image,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Text,
  Tooltip,
  VStack,
} from '@chakra-ui/react';
import {
  FiClipboard,
  FiGrid,
  FiHome,
  FiLifeBuoy,
  FiLogOut,
  FiMenu,
  FiMoon,
  FiShield,
  FiSun,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useThemeMode } from '../../theme/ThemeMode';
import { UserAvatar } from '../../utils/Avatars';
import { responsiveText } from '../../theme/designTokens';
import logo from '../../assets/img/logo.png';
import ConfirmModal from '../ConfirmModal';

const NAV_SECTIONS = [
  {
    label: 'PLATEFORME',
    items: [
      { icon: <FiHome />, label: "Vue d'ensemble", path: '/superadmin' },
      { icon: <FiGrid />, label: 'Fermes', path: '/superadmin/fermes' },
      { icon: <FiUsers />, label: 'Admins', path: '/superadmin/admins' },
    ],
  },
  {
    label: 'SUPPORT',
    items: [
      { icon: <FiLifeBuoy />, label: 'Support', path: '/superadmin/support' },
      { icon: <FiClipboard />, label: 'Journal support', path: '/superadmin/support/journal' },
    ],
  },
];

function NavItem({
  icon,
  label,
  isActive,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <Box
      as="button"
      type="button"
      w="100%"
      display="flex"
      alignItems="center"
      gap={3}
      px={3}
      py={2}
      borderRadius="md"
      fontSize={responsiveText.sm}
      fontWeight={isActive ? 'semibold' : 'normal'}
      color={isActive ? 'admin.1' : 'sidebar.text'}
      bg={isActive ? 'admin.bg' : 'transparent'}
      borderLeft="3px solid"
      borderColor={isActive ? 'admin.1' : 'transparent'}
      transition="all 0.15s ease"
      _hover={{ bg: 'sidebar.bgHover', color: 'sidebar.textHover' }}
      aria-current={isActive ? 'page' : undefined}
      onClick={onClick}
      textAlign="left"
    >
      <Box as="span" display="flex" alignItems="center" fontSize="16px" aria-hidden>
        {icon}
      </Box>
      <Text noOfLines={1}>{label}</Text>
    </Box>
  );
}

function SidebarUser() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  return (
    <HStack px={4} py={3} spacing={3} borderTop="1px solid" borderColor="sidebar.userBorder">
      <UserAvatar
        name={`${user?.nom ?? ''} ${user?.prenom ?? ''}`.trim()}
        size={36}
        src={user?.photo ?? null}
      />
      <VStack spacing={0} align="start" flex={1} minW={0}>
        <Text fontSize={responsiveText.sm} fontWeight="medium" color="text.1" noOfLines={1}>
          {user?.nom || 'Superadmin'}
        </Text>
        <Text fontSize={responsiveText.xs} color="sidebar.text" noOfLines={1}>
          {user?.email || 'superadmin@avipoul.com'}
        </Text>
      </VStack>
      <Tooltip label="Déconnexion" placement="top">
        <IconButton
          aria-label="Déconnexion"
          icon={<FiLogOut />}
          size="sm"
          variant="ghost"
          color="sidebar.text"
          _hover={{ color: 'danger.1', bg: 'sidebar.bgHover' }}
          onClick={() => setShowLogoutConfirm(true)}
        />
      </Tooltip>
      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          logout();
          navigate('/login');
        }}
        title="Déconnexion"
        message="Voulez-vous vraiment vous déconnecter ?"
        confirmLabel="Déconnexion"
      />
    </HStack>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <>
      <HStack
        justify="space-between"
        borderBottom="1px solid"
        borderColor="sidebar.userBorder"
        px={5}
        py="9.5px"
      >
        <Image src={logo} alt="AVIPOUL" h={{ base: '32px', sm: '36px', md: '40px' }} />
      </HStack>

      <VStack
        as="nav"
        aria-label="Navigation plateforme"
        spacing={0}
        align="stretch"
        px={2}
        py={2}
        flex={1}
        overflowY="auto"
      >
        {NAV_SECTIONS.map((section, sectionIndex) => (
          <Box key={section.label}>
            {sectionIndex > 0 && <Divider borderColor="sidebar.divider" my={3} />}
            <Text
              fontSize={responsiveText.xs}
              fontWeight="semibold"
              color="sidebar.section"
              letterSpacing="wider"
              px={3}
              mb={2}
              mt={sectionIndex === 0 ? 0 : 1}
            >
              {section.label}
            </Text>
            <VStack spacing={0.5} align="stretch">
              {section.items.map((item) => (
                <NavItem
                  key={item.path}
                  icon={item.icon}
                  label={item.label}
                  isActive={location.pathname === item.path}
                  onClick={() => {
                    navigate(item.path);
                    onNavigate?.();
                  }}
                />
              ))}
            </VStack>
          </Box>
        ))}
      </VStack>

      <SidebarUser />
    </>
  );
}

function TopBar({ onMenuOpen }: { onMenuOpen: () => void }) {
  const { colorMode, toggleThemeMode } = useThemeMode();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  return (
    <Flex
      as="header"
      h="60px"
      bg="surface.1"
      borderBottom="1px solid"
      borderColor="border.1"
      px={{ base: 3, lg: 6 }}
      align="center"
      justify="space-between"
      flexShrink={0}
    >
      <HStack spacing={2}>
        <IconButton
          display={{ base: 'flex', lg: 'none' }}
          aria-label="Ouvrir le menu"
          icon={<FiMenu />}
          onClick={onMenuOpen}
          variant="ghost"
          size="sm"
          color="text.2"
        />
        <HStack spacing={2} color="text.2">
          <Box as="span" display="flex" aria-hidden>
            <FiShield />
          </Box>
          <Text fontSize="sm" fontWeight="medium">
            Espace plateforme
          </Text>
        </HStack>
      </HStack>

      <HStack spacing={2}>
        <Tooltip label="Changer de thème" placement="bottom">
          <IconButton
            aria-label="Changer de thème"
            icon={colorMode === 'light' ? <FiMoon size={18} /> : <FiSun size={18} />}
            size="sm"
            variant="ghost"
            color="text.2"
            onClick={toggleThemeMode}
          />
        </Tooltip>
        <Menu>
          <MenuButton
            as={Button}
            variant="ghost"
            size="sm"
            px={1}
            minW={0}
            aria-label="Menu utilisateur"
          >
            <UserAvatar
              name={`${user?.nom ?? ''} ${user?.prenom ?? ''}`.trim()}
              size={28}
              src={user?.photo ?? null}
            />
          </MenuButton>
          <MenuList bg="surface.1" borderColor="border.1">
            <MenuItem
              bg="transparent"
              icon={<FiShield />}
              fontSize="sm"
              isDisabled
              _disabled={{ opacity: 1, cursor: 'default' }}
            >
              <VStack align="start" spacing={0}>
                <Text fontSize="sm" color="text.1" fontWeight="medium">
                  {user?.email ?? 'Superadmin'}
                </Text>
                <Text fontSize="xs" color="text.3">
                  Superadmin plateforme
                </Text>
              </VStack>
            </MenuItem>
            <MenuItem
              bg="transparent"
              _hover={{ bg: 'surface.2' }}
              icon={colorMode === 'light' ? <FiMoon /> : <FiSun />}
              onClick={toggleThemeMode}
              display={{ base: 'flex', lg: 'none' }}
              fontSize="sm"
            >
              {colorMode === 'light' ? 'Mode sombre' : 'Mode clair'}
            </MenuItem>
            <MenuItem
              bg="transparent"
              _hover={{ bg: 'surface.2' }}
              icon={<FiLogOut />}
              color="danger.1"
              onClick={() => setShowLogoutConfirm(true)}
              fontSize="sm"
            >
              Déconnexion
            </MenuItem>
          </MenuList>
        </Menu>
      </HStack>

      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          logout();
          navigate('/login');
        }}
        title="Déconnexion"
        message="Voulez-vous vraiment vous déconnecter ?"
        confirmLabel="Déconnexion"
      />
    </Flex>
  );
}

export default function SuperAdminLayout() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <Flex h="100vh" overflow="hidden">
      <Flex
        display={{ base: 'none', lg: 'flex' }}
        w="250px"
        minW="250px"
        h="100vh"
        bg="sidebar.bg"
        borderRight="1px solid"
        borderColor="sidebar.border"
        boxShadow="sidebar.shadow"
        flexDirection="column"
      >
        <SidebarContent />
      </Flex>

      {isMobileOpen && (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          bg="rgba(0, 0, 0, 0.5)"
          zIndex={200}
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <Box
        position="fixed"
        top={0}
        left={0}
        h="100vh"
        w="250px"
        bg="sidebar.bg"
        borderRight="1px solid"
        borderColor="sidebar.border"
        boxShadow="sidebar.shadow"
        zIndex={201}
        transform={isMobileOpen ? 'translateX(0)' : 'translateX(-100%)'}
        visibility={isMobileOpen ? 'visible' : 'hidden'}
        transition="transform 0.3s ease-in-out, visibility 0.3s"
        display={{ base: 'block', lg: 'none' }}
      >
        <Flex h="100vh" flexDirection="column">
          <IconButton
            position="absolute"
            top={2}
            right={2}
            zIndex={10}
            aria-label="Fermer le menu"
            icon={<FiX />}
            variant="ghost"
            size="sm"
            color="sidebar.text"
            onClick={() => setIsMobileOpen(false)}
          />
          <SidebarContent onNavigate={() => setIsMobileOpen(false)} />
        </Flex>
      </Box>

      <Flex flex={1} flexDirection="column" minW={0}>
        <TopBar onMenuOpen={() => setIsMobileOpen(true)} />
        <Box flex={1} minH={0} overflow="auto" bg="surface.0" p={{ base: 3, lg: 6 }}>
          <Outlet />
        </Box>
      </Flex>
    </Flex>
  );
}
