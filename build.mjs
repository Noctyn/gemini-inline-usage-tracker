import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { buildHeader } from './src/meta.js';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const watch = process.argv.includes('--watch');

const cssTemplatePlugin = {
    name: 'css-template-literal',
    setup(build) {
        build.onLoad({ filter: /\.css$/ }, async (args) => {
            const css = await fs.promises.readFile(args.path, 'utf8');
            const escaped = css
                .replace(/\r\n/g, '\n')
                .replace(/\\/g, '\\\\')
                .replace(/`/g, '\\`')
                .replace(/\$\{/g, '\\${');
            return { contents: `export default \`\n${escaped}\n\`;`, loader: 'js' };
        });
    },
};

const options = {
    entryPoints: [path.join(rootDir, 'src', 'index.js')],
    outfile: path.join(rootDir, 'gemini-usage-tracker.user.js'),
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: false,
    charset: 'utf8',
    define: {
        'globalThis.__APP_VERSION__': JSON.stringify(pkg.version),
    },
    banner: {
        js: buildHeader(pkg.version),
    },
    plugins: [cssTemplatePlugin],
    logLevel: 'info',
};

if (watch) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
    console.log(`[watch] rebuilding gemini-usage-tracker.user.js (v${pkg.version}) on change...`);
} else {
    await esbuild.build(options);
}
