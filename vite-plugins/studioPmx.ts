import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

// Use the installed parser's coordinate conversion and binary layout. Generate
// a cooperative PMX reader for the studio without changing node_modules or VMD.
export function studioPmx(): Plugin {
  const virtual = '\0studio-pmx';
  return {
    name: 'studio-pmx',
    resolveId(id) { if (id === 'three-stdlib-mmdparser') return virtual; },
    load(id) {
      if (id !== virtual) return;
      const filename = resolve('node_modules/three-stdlib/libs/mmdparser.js');
      this.addWatchFile(filename);
      let code = readFileSync(filename, 'utf8').replace(/\r\n/g, '\n');
      function edit(from: string, to: string) {
        if (!code.includes(from)) throw new Error('Review three-stdlib PMX adapter at ' + from);
        code = code.replace(from, to);
      }
      edit('parsePmx(buffer, leftToRight) {',
        'async parsePmx(buffer, leftToRight, pause, limits) {');
      edit('metadata.version !== 2.1', 'metadata.version !== Math.fround(2.1)');
      edit('metadata.encoding = dv.getUint8();',
        'metadata.encoding = dv.getUint8(); dv.text = new TextDecoder(metadata.encoding ? "utf-8" : "utf-16le");');
      edit('return this.getUnicodeStrings(size);', [
        'if (!this.text) return this.getUnicodeStrings(size);',
        'const bytes = new Uint8Array(this.dv.buffer, this.offset, size);',
        'this.offset += size; return this.text.decode(bytes).replace(/\\0+$/, "");',
      ].join('\n'));
      // QDEF stores the same four weights as BDEF4. The WebGL preview uses LBS.
      edit('p.type === 2) {\n          p.skinIndices = dv.getIndexArray(indexSize, 4);',
        'p.type === 2 || p.type === 4) {\n          p.skinIndices = dv.getIndexArray(indexSize, 4);');
      edit('p.type === 3) {\n            var m = {};\n            m.index = dv.getIndex(pmx.metadata.vertexIndexSize, true);',
        'p.type >= 3 && p.type <= 7) {\n            var m = {};\n            m.index = dv.getIndex(pmx.metadata.vertexIndexSize, true);');
      const skip = code.indexOf('} else if (p.type === 4)\n            ;', code.indexOf('async parsePmx'));
      const material = code.indexOf('else if (p.type === 8) {', skip);
      if (skip < 0 || material < 0) throw new Error('Review PMX morph types');
      // Preserve indices even for non-vertex morphs the renderer doesn't animate.
      edit(code.slice(skip, material), [
        '} else if (p.type === 9) {',
        '  p.elements.push({index: dv.getIndex(pmx.metadata.morphIndexSize), ratio: dv.getFloat32()});',
        '} else if (p.type === 10) {',
        '  p.elements.push({index: dv.getIndex(pmx.metadata.rigidBodyIndexSize), local: dv.getUint8(), velocity: dv.getFloat32Array(3), torque: dv.getFloat32Array(3)});',
        '} else if (p.type > 10) throw new Error("Invalid PMX morph"); ',
      ].join('\n'));
      const at = code.indexOf('async parsePmx');
      const end = code.indexOf('  parseVmd(', at);
      const before = code.slice(0, at), after = code.slice(end);
      code = code.slice(at, end);
      for (const section of ['Vertices', 'Faces', 'Morphs']) {
        edit('var parse' + section + ' = function()', 'var parse' + section + ' = async function()');
        edit('    parse' + section + '();', '    await parse' + section + '();');
        const word = section === 'Vertices' ? 'vertex' : section === 'Faces' ? 'face' : 'morph';
        const loop = 'for (var i = 0; i < metadata.' + word + 'Count; i++) {';
        edit(loop, 'if (metadata.' + word + 'Count > limits.' + word +
          ') throw new Error("PMX exceeds preview budget (' + word + ')");\n' +
          loop + '\n if ((i & 8191) === 0) await pause();');
      }
      edit('p.elementCount = dv.getUint32();', 'p.elementCount = dv.getUint32(); if (p.elementCount > 2000000) throw new Error("Invalid PMX morph size");');
      return before + code + after;
    },
  };
}
