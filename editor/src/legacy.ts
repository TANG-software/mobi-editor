/**
 * Legacy language modes — a long tail of languages that CodeMirror 6 ships as
 * StreamParser modes (ruby, lua, swift, powershell, haskell, …). They are not
 * incremental like the Lezer grammars, but they give real highlighting for
 * another ~40 languages, which is what makes the editor feel complete.
 *
 * Each entry is a language id (the same id used in src/lib/languages.ts) and a
 * factory returning the CodeMirror extension.
 */
import { StreamLanguage } from '@codemirror/language';
import type { Extension } from '@codemirror/state';

import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { groovy } from '@codemirror/legacy-modes/mode/groovy';
import { julia } from '@codemirror/legacy-modes/mode/julia';
import { clojure } from '@codemirror/legacy-modes/mode/clojure';
import { pascal } from '@codemirror/legacy-modes/mode/pascal';
import { vb } from '@codemirror/legacy-modes/mode/vb';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { diff } from '@codemirror/legacy-modes/mode/diff';
import { nginx } from '@codemirror/legacy-modes/mode/nginx';
import { protobuf } from '@codemirror/legacy-modes/mode/protobuf';
import { sass } from '@codemirror/legacy-modes/mode/sass';
import { stylus } from '@codemirror/legacy-modes/mode/stylus';
import { wast } from '@codemirror/legacy-modes/mode/wast';
import { verilog } from '@codemirror/legacy-modes/mode/verilog';
import { vhdl } from '@codemirror/legacy-modes/mode/vhdl';
import { fortran } from '@codemirror/legacy-modes/mode/fortran';
import { cobol } from '@codemirror/legacy-modes/mode/cobol';
import { erlang } from '@codemirror/legacy-modes/mode/erlang';
import { haskell } from '@codemirror/legacy-modes/mode/haskell';
import { elm } from '@codemirror/legacy-modes/mode/elm';
import { crystal } from '@codemirror/legacy-modes/mode/crystal';
import { d } from '@codemirror/legacy-modes/mode/d';
import { r } from '@codemirror/legacy-modes/mode/r';
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { scheme } from '@codemirror/legacy-modes/mode/scheme';
import { tcl } from '@codemirror/legacy-modes/mode/tcl';
import { cmake } from '@codemirror/legacy-modes/mode/cmake';
import { coffeeScript } from '@codemirror/legacy-modes/mode/coffeescript';
import { commonLisp } from '@codemirror/legacy-modes/mode/commonlisp';
import { oCaml, fSharp } from '@codemirror/legacy-modes/mode/mllike';
import { smalltalk } from '@codemirror/legacy-modes/mode/smalltalk';
import { octave } from '@codemirror/legacy-modes/mode/octave';
import { mathematica } from '@codemirror/legacy-modes/mode/mathematica';
import { properties } from '@codemirror/legacy-modes/mode/properties';
import { http } from '@codemirror/legacy-modes/mode/http';
import { gherkin } from '@codemirror/legacy-modes/mode/gherkin';
import { vbScript } from '@codemirror/legacy-modes/mode/vbscript';
import { cypher } from '@codemirror/legacy-modes/mode/cypher';
import { sparql } from '@codemirror/legacy-modes/mode/sparql';
import { turtle } from '@codemirror/legacy-modes/mode/turtle';
import { liveScript } from '@codemirror/legacy-modes/mode/livescript';
import { sas } from '@codemirror/legacy-modes/mode/sas';
import { gas } from '@codemirror/legacy-modes/mode/gas';
import { haxe } from '@codemirror/legacy-modes/mode/haxe';
import { pug } from '@codemirror/legacy-modes/mode/pug';
import { puppet } from '@codemirror/legacy-modes/mode/puppet';
import { clike } from '@codemirror/legacy-modes/mode/clike';
import { apl } from '@codemirror/legacy-modes/mode/apl';
import { brainfuck } from '@codemirror/legacy-modes/mode/brainfuck';
import { ebnf } from '@codemirror/legacy-modes/mode/ebnf';
import { dtd } from '@codemirror/legacy-modes/mode/dtd';
import { mbox } from '@codemirror/legacy-modes/mode/mbox';
import { z80 } from '@codemirror/legacy-modes/mode/z80';

const words = (list: string): Record<string, boolean> => {
  const out: Record<string, boolean> = {};
  for (const word of list.split(/\s+/)) if (word) out[word] = true;
  return out;
};

/** Kotlin, Dart and Scala have no CodeMirror grammar; the generic C-like mode
 *  with their keyword sets highlights them well enough to be readable. */
const kotlin = clike({
  name: 'kotlin',
  keywords: words(
    'abstract actual annotation as break by catch class companion const constructor continue crossinline data do dynamic else enum expect external final finally for fun get if import in infix init inline inner interface internal is lateinit noinline object open operator out override package private protected public reified return sealed set super suspend tailrec this throw try typealias typeof val var vararg when where while'
  ),
  types: words('Int Long Short Byte Float Double Boolean Char String Unit Any Nothing List Map Set Array'),
  atoms: words('true false null'),
});

const dart = clike({
  name: 'dart',
  keywords: words(
    'abstract as assert async await break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory final finally for Function get hide if implements import in interface is late library mixin new on operator part required rethrow return set show static super switch sync this throw try typedef var void while with yield'
  ),
  types: words('int double num bool String List Map Set Object Future Stream Iterable'),
  atoms: words('true false null'),
});

const scala = clike({
  name: 'scala',
  keywords: words(
    'abstract case catch class def do else extends final finally for forSome if implicit import lazy match new object override package private protected return sealed super this throw trait try type val var while with yield'
  ),
  types: words('Int Long Double Float Boolean Char String Unit Any Nothing List Map Set Option Some None'),
  atoms: words('true false null'),
});

const LEGACY_LANGUAGES: Record<string, () => Extension> = {
  ruby: () => StreamLanguage.define(ruby),
  lua: () => StreamLanguage.define(lua),
  swift: () => StreamLanguage.define(swift),
  powershell: () => StreamLanguage.define(powerShell),
  groovy: () => StreamLanguage.define(groovy),
  julia: () => StreamLanguage.define(julia),
  clojure: () => StreamLanguage.define(clojure),
  pascal: () => StreamLanguage.define(pascal),
  vb: () => StreamLanguage.define(vb),
  dockerfile: () => StreamLanguage.define(dockerFile),
  diff: () => StreamLanguage.define(diff),
  nginx: () => StreamLanguage.define(nginx),
  protobuf: () => StreamLanguage.define(protobuf),
  sass: () => StreamLanguage.define(sass),
  stylus: () => StreamLanguage.define(stylus),
  wasm: () => StreamLanguage.define(wast),
  verilog: () => StreamLanguage.define(verilog),
  vhdl: () => StreamLanguage.define(vhdl),
  fortran: () => StreamLanguage.define(fortran),
  cobol: () => StreamLanguage.define(cobol),
  erlang: () => StreamLanguage.define(erlang),
  haskell: () => StreamLanguage.define(haskell),
  elm: () => StreamLanguage.define(elm),
  crystal: () => StreamLanguage.define(crystal),
  d: () => StreamLanguage.define(d),
  r: () => StreamLanguage.define(r),
  perl: () => StreamLanguage.define(perl),
  scheme: () => StreamLanguage.define(scheme),
  tcl: () => StreamLanguage.define(tcl),
  cmake: () => StreamLanguage.define(cmake),
  coffeescript: () => StreamLanguage.define(coffeeScript),
  commonlisp: () => StreamLanguage.define(commonLisp),
  ocaml: () => StreamLanguage.define(oCaml),
  fsharp: () => StreamLanguage.define(fSharp),
  smalltalk: () => StreamLanguage.define(smalltalk),
  matlab: () => StreamLanguage.define(octave),
  mathematica: () => StreamLanguage.define(mathematica),
  properties: () => StreamLanguage.define(properties),
  http: () => StreamLanguage.define(http),
  gherkin: () => StreamLanguage.define(gherkin),
  vbscript: () => StreamLanguage.define(vbScript),
  cypher: () => StreamLanguage.define(cypher),
  sparql: () => StreamLanguage.define(sparql),
  turtle: () => StreamLanguage.define(turtle),
  livescript: () => StreamLanguage.define(liveScript),
  sas: () => StreamLanguage.define(sas),
  gas: () => StreamLanguage.define(gas),
  haxe: () => StreamLanguage.define(haxe),
  pug: () => StreamLanguage.define(pug),
  puppet: () => StreamLanguage.define(puppet),
  apl: () => StreamLanguage.define(apl),
  brainfuck: () => StreamLanguage.define(brainfuck),
  ebnf: () => StreamLanguage.define(ebnf),
  dtd: () => StreamLanguage.define(dtd),
  mbox: () => StreamLanguage.define(mbox),
  z80: () => StreamLanguage.define(z80),
  kotlin: () => StreamLanguage.define(kotlin),
  dart: () => StreamLanguage.define(dart),
  scala: () => StreamLanguage.define(scala),
};

/** Null when the id is not a legacy language (the Lezer grammars handle it). */
export function legacyLanguage(id: string): Extension | null {
  const make = LEGACY_LANGUAGES[id];
  if (!make) return null;
  try {
    return make();
  } catch {
    return null;
  }
}

export const LEGACY_IDS = Object.keys(LEGACY_LANGUAGES);
