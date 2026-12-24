// Run with Node.js after changing the engine, interface or translations.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';

const VERSION='v15';
const bundle=(entry,...args)=>execFileSync('npx',['--yes','esbuild@0.28.2',entry,'--bundle','--format=esm','--minify','--legal-comments=inline',...args],{maxBuffer:32*1024*1024});

const engineBundle=bundle('engine/BL5ICTOK.js');
const packed=gzipSync(engineBundle,{level:9});
writeFileSync('scenery.bin',packed);

const buildHash=createHash('sha256')
  .update(packed)
  .update(readFileSync('boarding.js'))
  .update(readFileSync('cockpit.js'))
  .update(readFileSync('wand.js'))
  .update(readFileSync('spells.js'))
  .update(readFileSync('language.js'))
  .update(readFileSync('quality.js'))
  .digest('hex')
  .slice(0,8);

const buildTag=`${VERSION}-${buildHash}`;
const rideBundle=bundle(
  'boarding.js',
  '--define:PACK_SIZE='+packed.length,
  '--define:BUILD_VERSION='+JSON.stringify(VERSION),
  '--define:BUILD_HASH='+JSON.stringify(buildHash),
);
writeFileSync('ride.js',rideBundle);

// Keep index.html script query string and visible home version badge in sync.
let html=readFileSync('index.html','utf8');
html=html.replace(/import\('\.\/ride\.js\?v=[^']+'\)/,`import('./ride.js?v=${buildTag}')`);
html=html.replace(/(<span id="buildVersion">)[^<]*(<\/span>)/,`$1${VERSION} · ${buildHash}$2`);
writeFileSync('index.html',html);

console.log('Compressed scenery',packed.length,'bytes · build',buildTag);
