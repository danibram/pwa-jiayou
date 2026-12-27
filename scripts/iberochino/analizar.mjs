import { readSeed } from '../seed-catalog.mjs';
import assert from 'node:assert/strict';
import { existsSync,readFileSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { csv,identify } from '../textbooks/compare.mjs';
import { checkLayout,extractNotes } from './gramatica.mjs';

process.umask(0o077);
const work='.scratchpad/iberochino/segunda';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(name,data)=>writeFileSync(join(work,name),data);
const {lessons,phonetics}=read(join(work,'completo.json'));
const baseline=join(work,'../referencia.json');
const old=existsSync(baseline)?read(baseline):lessons;
const cards=readSeed().vocabulary;
const key=s=>s.normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu,'');
const split=s=>s.replace(/\s*\(打电话的时候\)$/,'').split(/(?<=[。？！?!.])\s*-?\s*(?=[一-鿿])/u);
const known=new Set(old.flatMap(x=>x.rows.map(r=>key(r.zh))));
const parts=new Set(old.flatMap(x=>x.rows.flatMap(r=>split(r.zh).map(key))));
const jiayou=new Map();
for(const card of cards) for(const ex of card.examples ?? []) {
  const k=key(ex.chinese);
  if(!jiayou.has(k)) jiayou.set(k,new Set());
  jiayou.get(k).add(card.simplified);
}
checkLayout(lessons);
assert.deepEqual(lessons.map(l=>l.lesson),Array.from({length:20},(_,i)=>i+1));
assert.equal(phonetics.length,15);
const seen=new Set(), phrases=[], notes=[], words=[], segments=[], summary=[], exercises=[], paragraphs=[];
const formulas=new Set('你好 谢谢 不客气 再见 怎么样 为什么 当然 不对 不错 马马虎虎 没关系 对不起 抱歉 不好意思 欢迎 放心 干杯'.split(' '));
const flags={
  '7.17':'Revisar el pinyin de 来',
  '9.12':'Revisar la lectura de 都',
  '11.18':'El curso lo usa como contraejemplo',
  '17.42':'Revisar la combinación de 一 y 才',
  '17.48':'Revisar el orden del predicado',
  '19.44':'Revisar el complemento de dirección',
  '20.20':'Contiene una dirección web'
};
function annotate(r) {
  const k=key(r.zh);
  return {...r, patterns:identify(r.zh.replace(/\s+/g,'').replaceAll('?','？')).join(' · '),
    matches:[...jiayou.get(k)||[]].join(' · ')};
}
for(const {lesson,level,sources,rows,grammar,otherLinks,testWords,testPhrases,...rest} of lessons) {
  assert.equal(otherLinks.length,0);
  const local={level,lesson};
  let multiple=0,units=0;
  for(const [test,list,url] of [[testWords,rest.words,sources.testWords],[testPhrases,rows,sources.testPhrases]]) {
    assert.ok(list.length && list.every(r=>r.zh&&r.py&&r.es));
    assert.ok(test.sameAudio && test.audio===list.length*2);
    assert.deepEqual(test.modes[0],['Preguntas en','Respuestas en']);
    for(const mode of test.modes.slice(1)) exercises.push([level,lesson,url,list.length,test.audio,...mode]);
  }
  for(const row of rows) {
    const kind=row.zh.includes('。。。')?'inicio abierto':'entrada';
    const entry=annotate({...local,...row,kind,source:sources.phrases});
    phrases.push(entry);
    const list=split(row.zh);
    if(list.length>1) multiple++;
    if(kind==='inicio abierto') continue;
    units+=list.length;
    for(const [i,zh] of list.entries()) {
      segments.push(annotate({...local,n:row.n,zh,order:i+1,context:row.zh,originalPy:row.py,originalEs:row.es,source:sources.phrases}));
    }
  }
  for(const row of rest.words) words.push(annotate({...local,...row,kind:formulas.has(row.zh)?'expresión breve':'vocabulario',source:sources.words}));
  const current=extractNotes({lesson,grammar}).map(row=>{
    const k=key(row.zh);
    let status='';
    if(['ejemplo','variante'].includes(row.kind)) {
      status=known.has(k)?'entrada previa':parts.has(k)?'parte de entrada previa':seen.has(k)?'repetida en notas':'nueva';
      seen.add(k);
    }
    const warning=flags[lesson+'.'+(row.n-1)]||'';
    return annotate({...local,...row,source:sources.notes,status,warning});
  });
  notes.push(...current);
  let n=0;
  for(const [i,block] of grammar.entries()) for(const s of block) paragraphs.push([level,lesson,i+1,++n,s,sources.notes]);
  summary.push({level,lesson,rows:rows.length,multiple,units,blocks:grammar.length,
    examples:current.filter(x=>x.status).length,added:current.filter(x=>x.status==='nueva').length,
    pinyin:current.filter(x=>!x.zh).length,words:rest.words.length});
}
const added=notes.filter(x=>x.status==='nueva');
const fields=['Nivel','Lección','N.º de fila o párrafo','Bloque','Tipo','Chino','Pinyin','Español','Comparación','Patrones posibles','Coincide en Jiayou','Aviso','Fuente'];
function table(name,list){
  save(name+'.csv',csv([fields,...list.map(x=>[x.level,x.lesson,x.n,x.block,x.kind,x.zh,x.py,x.es,x.status,x.patterns,x.matches,x.warning,x.source])]));
}
table('frases',phrases);
table('nuevas',added);
table('gramatica',notes);
table('vocabulario',words);
save('ejercicios.csv',csv([['Nivel','Lección','Fuente','Filas de referencia','Audios','Pregunta','Respuesta'],...exercises]));
save('parrafos.csv',csv([['Nivel','Lección','Bloque','Párrafo','Texto','Fuente'],...paragraphs]));
save('segmentos.csv',csv([['Nivel','Lección','Fila','Orden','Segmento','Fila completa','Pinyin de la fila','Español de la fila','Patrones posibles','Coincide en Jiayou','Fuente'],
  ...segments.map(r=>[r.level,r.lesson,r.n,r.order,r.zh,r.context,r.originalPy,r.originalEs,r.patterns,r.matches,r.source])]));
const headers=['Nivel','Lección','Entradas','Con varios segmentos','Segmentos sin inicio abierto','Bloques','Ejemplos y variantes','Nuevas','Solo pinyin incl. fragmentos','Vocabulario'];
save('lecciones.csv',csv([headers,...summary.map(r=>Object.values(r))]));
const countBy=(a,property)=>Object.fromEntries(Object.entries(Object.groupBy(a,x=>x[property])).map(([k,v])=>[k,v.length]));
const stat={
  sameRows:existsSync(baseline) && JSON.stringify(lessons.map(x=>x.rows))===JSON.stringify(old.map(x=>x.rows)),
  levels:countBy(added,'level'),current:phrases.length,grammar:countBy(notes,'kind'),status:countBy(notes,'status'),
  multiple:summary.reduce((a,r)=>a+r.multiple,0),segments:segments.length,distinctSegments:new Set(segments.map(x=>key(x.zh))).size,
  added:added.length,translated:added.filter(x=>x.es).length,newToJiayou:added.filter(x=>!x.matches).length,
  words:words.length,short:words.filter(x=>x.kind==='expresión breve').length,exercises:exercises.length,
  phoneticPages:phonetics.flatMap(x=>x.pages).length,paragraphs:paragraphs.length
};
save('resumen.json',JSON.stringify({stat,summary},null,2));
console.log(stat);
const template = readFileSync(new URL('./visor.html',import.meta.url),'utf8');
const data = {summary,phrases,notes,words,segments};
save('index.html',template.replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')));
