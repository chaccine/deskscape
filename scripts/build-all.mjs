// DeskScape hub build: assembles dist/ from shell/ + apps/*
// Usage: npm run build   (add --skip-tests to skip per-app unit tests)
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const appsDir = join(root, 'apps');
const shellDir = join(root, 'shell');
const distDir = join(root, 'dist');
const skipTests = process.argv.includes('--skip-tests');

const EXCLUDE = new Set(['.git', 'node_modules', 'dist', 'tests', '.gitignore', 'package-lock.json']);

function log(msg) { console.log('[build-all] ' + msg); }
function fail(msg) { console.error('[build-all] ERROR: ' + msg); process.exit(1); }

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')} failed in ${relative(root, cwd) || '.'}`);
}

function copyStatic(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src)) {
    if (EXCLUDE.has(name)) continue;
    const s = join(src, name);
    const d = join(dest, name);
    if (statSync(s).isDirectory()) copyStatic(s, d);
    else cpSync(s, d);
  }
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// 1. Manifest
const manifestPath = join(shellDir, 'desks.json');
const desks = JSON.parse(readFileSync(manifestPath, 'utf8'));
if (!Array.isArray(desks) || desks.length === 0) fail('shell/desks.json must be a non-empty array');
const ids = new Set();
for (const d of desks) {
  if (!d.id || !/^[a-z0-9-]+$/.test(d.id)) fail('invalid desk id: ' + JSON.stringify(d.id));
  if (ids.has(d.id)) fail('duplicate desk id: ' + d.id);
  ids.add(d.id);
  if (d.path !== `./desks/${d.id}/index.html`) fail(`desk ${d.id} path must be ./desks/${d.id}/index.html`);
  if (!existsSync(join(appsDir, d.id))) fail(`apps/${d.id} not found for desk ${d.id}`);
}

// 2. Clean dist
rmSync(distDir, { recursive: true, force: true });
mkdirSync(join(distDir, 'desks'), { recursive: true });

// 3. Build each desk
for (const d of desks) {
  const appDir = join(appsDir, d.id);
  const outDir = join(distDir, 'desks', d.id);
  const pkgPath = join(appDir, 'package.json');
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf8')) : null;

  if (!skipTests && existsSync(join(appDir, 'tests'))) {
    const testFiles = readdirSync(join(appDir, 'tests')).filter((f) => /\.test\.(m?js)$/.test(f));
    if (testFiles.length) {
      log(`testing ${d.id}`);
      run(process.execPath, ['--test', ...testFiles.map((f) => join('tests', f))], appDir);
    }
  }

  if (pkg && pkg.scripts && pkg.scripts.build) {
    log(`vite build ${d.id}`);
    if (!existsSync(join(root, 'node_modules')) && !existsSync(join(appDir, 'node_modules'))) {
      fail('dependencies missing: run npm install at the repository root first');
    }
    run('npx', ['vite', 'build', '--base', './', '--outDir', outDir, '--emptyOutDir'], appDir);
  } else {
    log(`copy static ${d.id}`);
    copyStatic(appDir, outDir);
  }
  if (!existsSync(join(outDir, 'index.html'))) fail(`${d.id} produced no index.html`);
}

// 4. Shell
cpSync(join(shellDir, 'index.html'), join(distDir, 'index.html'));
cpSync(manifestPath, join(distDir, 'desks.json'));
writeFileSync(join(distDir, '.nojekyll'), '');

// 5. Verify relative paths
const problems = [];
for (const file of walk(distDir)) {
  if (!/\.(html|css)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  const re = /(?:src|href)\s*=\s*["'](\/(?!\/)[^"']*)["']|url\(\s*["']?(\/(?!\/)[^"')]*)["']?\s*\)/g;
  let m;
  while ((m = re.exec(text))) problems.push(`${relative(distDir, file)} -> ${m[1] || m[2]}`);
}
for (const d of desks) {
  if (!existsSync(join(distDir, 'desks', d.id, 'index.html'))) problems.push('missing desks/' + d.id + '/index.html');
}
if (problems.length) fail('absolute or missing paths:\n  ' + problems.join('\n  '));

log('done -> dist/  (' + desks.map((d) => d.id).join(', ') + ')');
