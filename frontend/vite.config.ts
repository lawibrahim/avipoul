import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('recharts') || id.includes('chart.js') || id.includes('chartjs')) return 'vendor-charts';
            if (id.includes('@emotion')) return 'vendor-emotion';
            if (id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('@chakra-ui')) return 'vendor-ui';
            if (id.includes('react-icons')) return 'vendor-icons';
            if (
              id.includes('node_modules/react-dom') ||
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-router') ||
              id.includes('node_modules/scheduler')
            )
              return 'vendor-react';
          }
        },
      },
    },
  },
});