/* Lecture et ecriture des sources .gabc / .tex sans alterer leur format.
 *
 * Port de core/textfile.py (gabc-tools). File.text() decode toujours en
 * UTF-8 avec caracteres de remplacement : un fichier Windows-1252 etait
 * ouvert avec des « � » puis enregistre tel quel (accents perdus). Ici :
 *
 * - UTF-8 (avec ou sans BOM) : relu et reecrit a l'identique, BOM et
 *   fins de ligne (LF ou CRLF) compris ;
 * - autre encodage : decode en Windows-1252, signale par
 *   format.converted, puis enregistre en UTF-8 (seul encodage accepte
 *   par gregorio).
 *
 * Dans l'editeur, le texte est toujours en LF ; le format lu sert a
 * l'ecriture.
 *
 * API : window.GABCTextFile = { decode, readFile, encode, LF_FORMAT }.
 */
(function () {
  'use strict';

  var LF_FORMAT = { encoding: 'utf-8', bom: false, newline: '\n', converted: false };

  // Octets -> { text (fins de ligne en \n), format }.
  function decode(bytes) {
    bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var bom = bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB &&
      bytes[2] === 0xBF;
    var text, encoding = 'utf-8';
    try {
      // ignoreBOM: false (defaut) : le BOM est retire du texte.
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      encoding = 'windows-1252';
      text = new TextDecoder('windows-1252').decode(bytes);
    }
    var newline = text.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
    text = text.replace(/\r\n?/g, '\n');
    return {
      text: text,
      format: {
        encoding: encoding,
        bom: bom && encoding === 'utf-8',
        newline: newline,
        converted: encoding !== 'utf-8'
      }
    };
  }

  // File / Blob -> Promise<{ text, format }>.
  function readFile(file) {
    return file.arrayBuffer().then(decode);
  }

  // Texte de l'editeur (LF) -> chaine a ecrire (ecrite en UTF-8 par
  // createWritable / Blob), avec le BOM et les fins de ligne d'origine.
  function encode(text, format) {
    format = format || LF_FORMAT;
    var out = text.replace(/\r\n?/g, '\n');
    if (format.newline === '\r\n') out = out.replace(/\n/g, '\r\n');
    return (format.bom ? '﻿' : '') + out;
  }

  window.GABCTextFile = {
    decode: decode,
    readFile: readFile,
    encode: encode,
    LF_FORMAT: LF_FORMAT
  };
})();
