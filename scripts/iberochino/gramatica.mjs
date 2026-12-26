import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// Índices desde cero en los párrafos de cada lección, en orden de lectura.
const selection = {
  4: [4,11],
  5: [2,4,9,14],
  6: [3,8,11,16,19,24],
  7: [13,17,21,27,30,34],
  8: [3,8,14,19,24,27,33,36,41,43],
  9: [3,9,12,17,18,21],
  10: [5,10,17,33,36],
  11: [4,8,18,21,27,35,40,45,50,56,61],
  12: [14,15,16,19,20,21,24,25,26,29,30],
  13: [10,13,21,22,26,27,29,31,38,39,40],
  14: [13,14,15,16,17,18,19,20,21,22,23,24,31,33,39,41],
  15: [8,10,16,18],
  16: [4,6,8],
  17: [29,31,33,35,37,40,42,46,48],
  18: [21,23,25,28,31,34,41,43,45,48,51,54,56],
  19: [6,7,47,48,52,53,56,57],
  20: [6,7,8,11,12,13,19,20,21,22,23,24,25,30,31,32,33,34,35]
};

export function checkLayout(lessons) {
  const digest = createHash('sha256').update(JSON.stringify(lessons.map(l=>l.grammar))).digest('hex');
  assert.equal(digest, 'cc9a09db17eec44cda622d4ad660a7144ffbb58480c6effbe168ef3f428fb9b3',
    'Las notas cambiaron. Revisa las posiciones de los ejemplos antes de emparejar traducciones.');
}

export function extractNotes({lesson:l,grammar}) {
  const lines = grammar.flat(), out = [];
  function add(i,zh,py,es,kind='ejemplo') {
    assert.ok(zh ? /[一-鿿]/.test(zh) : py);
    const block=grammar.findIndex((_,b)=>grammar.slice(0,b+1).flat().length>i)+1;
    out.push({n:i+1,block,kind,zh,py,es});
  }
  if (l<=3) {
    for (const i of ({1:[3,4,5,9,12,15,19],2:[2,130],3:[6,7,13,15]})[l]) {
      const row = lines[i].replace(/^Ejemplo\s*:\.?\s*/,'').replace('/strong>','');
      if (l===3 && i>=13) add(i,'',row,lines[i+1],'solo pinyin');
      else if (i===130) add(i,'',...row.split(' : '),'solo pinyin');
      else for(const pair of row.split(' , ')) {
        const [,py,es] = pair.match(/^(.+?)\s*\((.+)\)\.?$/);
        add(i,'',py,es.trim(),l===1&&i<=5?'fragmento en pinyin':'solo pinyin');
      }
    }
  }
  for(const i of selection[l]||[]) {
    let zh=lines[i], py='', es='', kind='ejemplo';
    if(l===4 || (l===6 || l===7 || l===8) && i<41 || l===9 && i<=12 || l===10 || l===11) {
      py=lines[i+1];
      if (({4:[4,11],6:[3,11,16,19,24],7:[21,30,34],8:[3,8,14,19,24,27,33,36],
        9:[3,12],10:[5,10,17],11:[4,27,35,40,45,50,56,61]})[l].includes(i)) es=lines[i+2];
    }
    if(l===5) {
      if(i<5) [,py,zh]=zh.match(/:\s*(.+?)\s+([一-鿿]+)$/);
      else py=lines[i-1];
    }
    if(l===7 && i===34 || l===8 && i<41 || l===16 && i===4) kind='fragmento';
    if(l===8 && i>=41) es=lines[i+1];
    if(l===9 && (i===17 || i===18)) {
      zh=zh.replace(/^Respuesta /,'');
      py=lines[i+2];
    }
    if(l===9 && i===21) [,zh,py]=zh.match(/([一-鿿 ]+\?) (shì ma\?)/).map(s=>s.trim());
    if(l===11 && i===18) kind='contraejemplo';
    if(l===13) {
      if([10,31].includes(i)) es=lines[i+1];
      if([13,26,27,29].includes(i)) [,zh,es]=zh.match(/^(.+?。|[一-鿿]+(?=\())…?\s*(.+)$/);
    }
    if(l===14 && i<=33) {
      es=lines[i<25?11:30].match(/“(.+)”/)[1];
      kind='variante';
    }
    if(l===15) es=lines[i-1];
    if(l===16 || l===17 || l===18) es=lines[i+1];
    assert.ok(!/[一-鿿]/.test(es+py) || (l===7 && i===21));
    add(i,zh,py,es,kind);
  }
  if (l===2 || l===10) {
    for(const i of l===2?[22,23,24,25,26,28,29,30,31,32,34,35,36,37,38,40]:[25,26]) {
      const line=lines[i].replace(/^.*?:\s*/,'');
      for(const zh of line.split(/，|(?<=\?)(?=[一-鿿])/)) add(i,zh.trim(),'','',l===2?'clasificador':'reduplicación');
    }
  }
  if(l===17) for(const i of [8,11,14,19]) add(i,lines[i],'',lines[i-1],'fracción');
  if(l===19) for(const i of [13,16,19,22,28,30,32,34,36,38,40,42,44]) add(i,lines[i],'',lines[i+1],'direccional');
  if(l===18) for(const i of [5,7,9,11,13,15]) add(i,lines[i],'',lines[i+1],'estructura');
  return out.sort((a,b)=>a.n-b.n);
}
