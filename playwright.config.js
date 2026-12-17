import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests',
  testMatch:'**/*.spec.js',
  workers:2,
  fullyParallel:true,
  retries:0,
  use:{baseURL:'http://127.0.0.1:4173/genesis-web/',trace:'retain-on-failure'},
  webServer:{command:'node scripts/serve-production.mjs',url:'http://127.0.0.1:4173/genesis-web/',reuseExistingServer:!process.env.CI,timeout:20_000},
});
