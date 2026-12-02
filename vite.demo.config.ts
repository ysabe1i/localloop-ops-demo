import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds the demo as ONE html file (sample data only, saved in the visitor's browser).
// The demo flag is set here (not on the command line) so it works the same on Windows, Mac and Linux.
// The two database keys are forced to empty so a demo build can never contain real keys,
// even if a .env.local file with real keys exists on this computer.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  define: {
    'import.meta.env.VITE_DEMO': JSON.stringify('true'),
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(''),
  },
  build: { outDir: 'dist-demo' },
});
