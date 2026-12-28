import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');
const dist = resolve(root, 'dist');
const bundler = resolve(root, 'node_modules/.bin/openchamber-guest-bundle');

function bundleNode(entry: string, out: string): void {
  execFileSync(bundler, ['--node', entry, out], { cwd: root, stdio: 'inherit' });
}

function bundleBrowser(entry: string, out: string): void {
  execFileSync(bundler, [entry, out], { cwd: root, stdio: 'inherit' });
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(resolve(dist, 'bridge'), { recursive: true });
mkdirSync(resolve(dist, 'service'), { recursive: true });
mkdirSync(resolve(root, 'plugin'), { recursive: true });
mkdirSync(resolve(root, 'panel'), { recursive: true });

bundleNode('src/bridge/main.ts', 'dist/bridge/main.js');
bundleNode('src/service/main.ts', 'dist/service/main.js');
bundleNode('plugin/src/index.ts', 'plugin/index.js');
bundleBrowser('panel/src/main.tsx', 'panel/panel.js');

// Keep a co-located copy of the bridge next to plugin/index.js so the plugin
// stays self-contained even if a host stages the opencodePlugin folder alone.
copyFileSync(resolve(dist, 'bridge/main.js'), resolve(root, 'plugin/bridge.js'));

console.log('Built dist/bridge/main.js, dist/service/main.js, plugin/index.js, plugin/bridge.js, and panel/panel.js');
