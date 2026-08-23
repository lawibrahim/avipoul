import { useRef, type ReactNode } from 'react';
import { Box, MenuList, type MenuListProps } from '@chakra-ui/react';
import ScrollBar from '../utils/Scrollbar';

interface ScrollableMenuListProps extends MenuListProps {
  children: ReactNode;
  maxH?: string | number;
}

export default function ScrollableMenuList({ children, maxH = '300px', ...props }: ScrollableMenuListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <MenuList {...props} p={0} maxH={maxH}>
      <Box position="relative">
        <Box
          ref={scrollRef}
          maxH={maxH}
          overflowY="auto"
          px={2}
          py={1}
          sx={{
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {children}
        </Box>
        <ScrollBar
          scrollRef={scrollRef}
          orientation="y"
          top="1.5"
          bottom={1}
          right={0}
          thumbCrossSize={4}
          thumbColor="accent.1"
        />
      </Box>
    </MenuList>
  );
}
