return await withTab('https://www.iberochino.com/aula/nivel1.php', p => p.evaluate(async () => {
  const links = (doc, rule) => [...new Set([...doc.querySelectorAll('a[href]')]
    .map(a => a.getAttribute('href')).filter(url => rule.test(url)))];
  const text = el => el?.textContent.replace(/\s+/g, ' ').trim() || '';
  const address = path => new URL(path, location.href).href;
  const get = async path => {
    const url = new URL(path, location.href);
    if (url.origin !== location.origin || !/^\/aula\/(?:nivel\d+|leccion|gramatica|vocabulario|frases|ejercicios|fonetica|explicacion|introduccion|sonidos|silabas|practicas)\.php$/.test(url.pathname)) throw Error(path);
    const res = await fetch(url, {redirect:'error', credentials:'same-origin'});
    if (!res.ok) throw Error(path + ' HTTP ' + res.status);
    const template = document.createElement('template');
    template.innerHTML = await res.text();
    const doc = template.content;
    if (!doc.querySelector('.tituloleccion,.nivelactual')) throw Error('Sin acceso a ' + path);
    return doc;
  };
  const blocks = doc => [...doc.querySelectorAll('.pizarra,.pizarra2')].map(el => {
    el.querySelectorAll('script,style,audio').forEach(e => e.remove());
    el.querySelectorAll('p,br,h2,h3,h4,h5,li,div,tr').forEach(e => e.after('\n'));
    return el.textContent.split(/\n/).map(s => s.trim().replace(/\s+/g,' ')).filter(Boolean);
  });
  const clips = doc => [...doc.querySelectorAll('audio[src]')].map(a => a.getAttribute('src')).filter(Boolean).sort();
  const readRows = (doc, suffix) => [...doc.querySelectorAll('.hanzi'+suffix)].map((el,i) => ({
    n:i+1, zh:text(el), py:text(el.parentNode.querySelector('.pinyin'+suffix)), es:text(el.parentNode.querySelector('.espanol'+suffix))
  }));
  function exercise(doc, ref) {
    const a = clips(doc), b = clips(ref);
    return {
      modes:[...doc.querySelectorAll('.pregrespiz')].map(el => [text(el),text(el.parentNode.querySelector('.pregrespde'))]),
      audio:a.length, sameAudio:a.length > 0 && JSON.stringify(a) === JSON.stringify(b),
      extraAudio:a.filter(s => !b.includes(s)).length
    };
  }
  const lessons = [], phonetics = [], levels = links(document,/^nivel\d+\.php$/);
  for (const index of levels) {
    const level = Number(index.match(/\d+/)[0]);
    const d = level === 1 ? document : await get(index);
    for (const entry of links(d,/^leccion\.php\?lec=\d+$/)) {
      const lesson = Number(entry.split('=')[1]);
      const menu = await get(entry);
      const urls = links(menu,/\.php\?lec=\d+/);
      const pick = re => urls.find(u => re.test(u));
      const sections = {phrases:pick(/^frases/), words:pick(/^vocabulario/), notes:pick(/^gramatica/),
        testPhrases:pick(/tipo=fra$/), testWords:pick(/tipo=voc$/)};
      if (urls.length !== 5 || !Object.values(sections).every(Boolean)) throw Error(entry);
      const pages = {}, sources = {};
      for (const [k,v] of Object.entries(sections)) {
        if (new URL(address(v)).searchParams.get('lec') !== String(lesson)) throw Error(v);
        pages[k] = await get(v);
        sources[k] = address(v);
      }
      const {phrases, words, notes, testPhrases, testWords} = pages;
      lessons.push({level,lesson,sources,rows:readRows(phrases,'f'),words:readRows(words,''),grammar:blocks(notes),
        testPhrases:exercise(testPhrases,phrases),testWords:exercise(testWords,words),
        otherLinks:[...new Set(Object.values(pages).flatMap(page => links(page,/\.php\?lec=/)))].filter(u=>u!==entry&&!urls.includes(u))});
    }
    for (const entry of links(d,/^fonetica\.php\?fon=\d+$/)) {
      const menu = await get(entry);
      const pages = [];
      const routes = links(menu,/^(?:introduccion|explicacion|sonidos|silabas|practicas)\.php\?fon=/);
      if (routes.length !== links(menu,/\.php\?fon=/).length) throw Error(entry);
      for (const u of routes) {
        const doc = await get(u);
        pages.push({source:address(u), blocks:blocks(doc), audio:clips(doc).length,
          extraHanzi:[...doc.querySelectorAll('p,li,td,span,h5,div')].filter(el=>!el.closest('.pizarra,.pizarra2') && !el.childElementCount && /[一-鿿]{3}/.test(text(el)) && !el.closest('header,nav,footer,.titulo1,.titulo2,.tituloleccion')).map(text),
          links:links(doc,/\.php\?fon=/).filter(x=>!routes.includes(x)&&x!==entry)});
      }
      phonetics.push({unit:Number(entry.split('=')[1]),title:text(menu.querySelector('.tituloleccion')),pages});
    }
  }
  return {levels,lessons,phonetics};
}))
