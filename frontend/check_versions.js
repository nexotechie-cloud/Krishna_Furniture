import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

console.log('react:', require('./node_modules/react/package.json').version);
console.log('react-dom:', require('./node_modules/react-dom/package.json').version);
console.log('react-router-dom:', require('./node_modules/react-router-dom/package.json').version);