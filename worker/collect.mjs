// Copies only the files the board itself loads into dist/, which is what gets
// uploaded. The README, the calendar script and this folder stay out.
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const FILES = ['index.html', 'app.js', 'characters.js', 'data.js', 'styles.css', 'sw.js', 'manifest.webmanifest', 'icons', 'photos'];

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const f of FILES) cpSync(f, 'dist/' + f, { recursive: true });
