// Run with Node.js after changing the engine, interface or translations.
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const bundle=(entry,...args)=>execFileSync('npx',['--yes','esbuild@0.28.2',entry,'--bundle','--format=esm','--minify','--legal-comments=inline',...args],{maxBuffer:32*1024*1024});
const packed=gzipSync(bundle('engine/BL5ICTOK.js'),{level:9});
writeFileSync('scenery.bin',packed);
writeFileSync('ride.js',bundle('boarding.js','--define:PACK_SIZE='+packed.length));
console.log('Compressed scenery',packed.length,'bytes');
