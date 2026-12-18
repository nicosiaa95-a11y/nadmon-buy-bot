import type { NextConfig } from 'next';

// NEXT_DIST_DIR separa la build dei test E2E (con l'RPC del validatore di prova) da quella normale.
const config: NextConfig = { distDir: process.env.NEXT_DIST_DIR ?? '.next' };

export default config;
