#!/usr/bin/env node
'use strict';
// npm test: every test suite, with node:test running at least two files at
// a time. Its default (cores - 1) is one file at a time on a 2-core machine,
// where the C++ compiles and the M4's Python run would wait on each other.
// Extra arguments pass through (npm test -- --test-name-pattern=...).

const os = require('os');
const { spawnSync } = require('child_process');

const SUITES = ['server/*.test.js', 'server/board/**/*.test.js', 'firmware/tests/*.test.js', 'firmware-s3/tests/*.test.js', 'firmware-frame/tests/*.test.js'];
const jobs = Math.max(2, os.availableParallelism() - 1);
const r = spawnSync(process.execPath, ['--test', `--test-concurrency=${jobs}`, ...process.argv.slice(2), ...SUITES], { stdio: 'inherit', cwd: `${__dirname}/..` });
process.exit(r.status ?? 1);
