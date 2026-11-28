import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import InSandBox from './sandbox';

const path = require('path');
const { fileURLToPath } = require('url');
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const Sandbox = new InSandBox()

export default Sandbox.require('knex', __dirname);