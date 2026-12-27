"""Cross-check Jiayou's advanced examples against teaching and editorial sources."""
import argparse
import csv
import gzip
import hashlib
import io
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from itertools import chain
from pathlib import Path
from urllib.parse import quote
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / '.scratchpad/textbooks'
CACHE = WORK / 'advanced'
SOURCES = json.loads(Path(__file__).with_suffix('.json').read_text())
MOE = 'https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/'
DICTIONARIES = {
    'moe.zip': ('國語辭典簡編本', 'J', 'N', MOE + 'dict_concised_download.html'),
    'revised.zip': ('重編國語辭典修訂本', 'L', 'P', MOE + 'dict_reviseddict_download.html'),
}
CORPORA = {
    'GlobalVoices-es-zhs.zip': ('GlobalVoices', 'v2018q4', 'zhs'),
    'News-Commentary-es-zh.zip': ('News-Commentary', 'v16', 'zh'),
    'es-zh_cn.zip': ('TED2020', 'v1', 'zh_cn'),
}
HAN = re.compile('[一-鿿]')
HEADER = ['HSK', 'ID', 'Ficha', 'Ejemplo', 'Español', 'Relación', 'Secuencia', 'Fuente',
          'Localizador', 'Enlace', 'Chino de la fuente', 'Español de la fuente', 'Diccionario',
          'Fila del XLSX', 'Entrada tradicional', 'Pinyin del diccionario', 'Enlace al diccionario',
          'CC-CEDICT', 'Segunda entrada', 'Ficha de Leipzig', 'Ejemplos del diccionario']


def fetch(offline):
    CACHE.mkdir(parents=True, exist_ok=True)
    records = {}
    manifest = CACHE / 'sources.json'
    previous = json.loads(manifest.read_text()) if manifest.exists() else {}
    for name, spec in SOURCES.items():
        path = CACHE / name
        if not path.exists():
            if offline:
                raise FileNotFoundError(path)
            temp = path.with_suffix('.part')
            subprocess.run(['curl', '--proto', '=https', '--proto-redir', '=https', '-fsSL',
                            '--max-time', '180', '--retry', '2', '--max-filesize', '80000000',
                            '-o', str(temp), spec['url']], check=True)
            temp.replace(path)
        with path.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        expected = previous.get(name, spec)['sha256'] if spec.get('rolling') else spec['sha256']
        if expected != digest:
            if not spec.get('rolling') or name in previous:
                raise ValueError(f'Comprueba la edición de {name}.')
            print('La versión de CC-CEDICT difiere de la usada en v17. Se registrará su huella local.')
        records[name] = dict(spec, sha256=digest)
    manifest.write_text(json.dumps(records, indent=2) + '\n')


def dictionary_rows(name, wanted):
    title, pronunciation, definition, url = DICTIONARIES[name]
    with ZipFile(CACHE / name) as archive:
        main = max(archive.infolist(), key=lambda entry: entry.file_size)
        book = io.BytesIO(archive.read(main))
    with ZipFile(book) as xlsx:
        strings = [''.join(cell.itertext()) for cell in ET.fromstring(xlsx.read('xl/sharedStrings.xml'))]
        with xlsx.open('xl/worksheets/sheet1.xml') as sheet:
            for _, row in ET.iterparse(sheet):
                if not row.tag.endswith('}row'):
                    continue
                if len(row) and row[0].get('t') == 's' and strings[int(row[0][0].text)] in wanted:
                    cells = {re.sub('[0-9]', '', c.get('r')): strings[int(c[0].text)]
                             for c in row if len(c) and c.get('t') == 's'}
                    if all(k in cells for k in ('A', pronunciation, definition)):
                        yield (title, row.get('r'), cells['A'], cells[pronunciation], url), cells[definition]
                row.clear()


def cedict():
    entries = defaultdict(list)
    with gzip.open(CACHE / 'cedict.gz', 'rt', encoding='utf8') as file:
        for line in file:
            entry = re.match(r'(\S+) (\S+) \[(.*?)\] /', line)
            if entry:
                entries[entry[2]].append(entry[1])
    return entries


def illustrations(entry):
    examples = []
    for line in entry.replace('_x000D_', '\n').splitlines():
        if '[例]' in line:
            sample = line.partition('[例]')[2].strip(' ◎　')
            if sample:
                examples.append(sample)
    return ' · '.join(examples)


def cedict_links(word, entries):
    parts = [word]
    if not entries.get(word):
        if word.endswith('儿') and entries.get(word[:-1]):
            parts = [word[:-1]]
        elif word == '系领带':
            parts = ['系', '领带']
    return ['https://www.mdbg.net/chinese/dictionary?page=worddict&wdrst=0&wdqb=' + quote(part)
            for part in parts if entries.get(part)]


def pdf(name, *args):
    raw = subprocess.check_output(['pdftotext', '-layout', *args, str(CACHE / name), '-'])
    return raw.decode().split('\f')


def reading(page, grade):
    marker = r'^\s*\d{2}(?:-\d{2})?[．.]' if grade == 4 else r'^\s*\d{2}-\d{2,3}[．.]'
    for block in re.split(marker, page, flags=re.MULTILINE)[1:]:
        body = re.split(r'★|^\s*\d{2,3}[．.]|^\s*[A-D]\s', block, maxsplit=1, flags=re.MULTILINE)[0]
        for sentence in re.findall('[^。！？]+[。！？]', re.sub(r'\s', '', body)):
            if HAN.search(sentence) and '√' not in sentence:
                yield sentence


def lessons():
    for name, spec in SOURCES.items():
        if 'pages' not in spec:
            continue
        first, last = spec['pages']
        pages = pdf(name)
        for page in range(first, last + 1):
            sentences = list(reading(pages[page-1], spec['level']))
            if not sentences:
                raise ValueError((name, page))
            for sentence in sentences:
                yield sentence, '', name, page, spec['url'] + '#page=' + str(page), spec['level'], []
    name = 'leipzig-4.pdf'
    for x in ('0', '298'):
        pages = pdf(name, '-r', '72', '-x', x, '-y', '0', '-W', '297', '-H', '842')
        for index, page in enumerate(pages[::2]):
            pos = 2 * index + 1
            for card in page.split('HSK4')[1:]:
                lines = [line.strip() for line in card.splitlines() if HAN.search(line)]
                if len(lines) < 2:
                    continue
                for sentence in lines[1:]:
                    yield sentence, '', name, pos, SOURCES[name]['url'] + '#page=' + str(pos), 4, re.findall('[一-鿿]+', lines[0])


def parallel():
    for name, (title, version, lang) in CORPORA.items():
        stem = f'{title}.es-{lang}.'
        url = 'https://opus.nlpl.eu/datasets/' + title
        with ZipFile(CACHE / name) as archive:
            with archive.open(stem + lang) as zh, archive.open(stem + 'es') as es:
                for i, (a, b) in enumerate(zip(zh, es, strict=True), 1):
                    line = a.decode().strip()
                    if 3 <= len(line) <= 135 and b.strip() and HAN.search(line):
                        yield line, b.decode().strip(), title, f'{version} es-{lang} · {i}', url, 0, []


def spans(sentence, word):
    for clause in re.findall('[一-鿿]+', sentence):
        for i in range(len(clause)):
            if clause.startswith(word, i):
                for left in range(max(0, i-4), i+1):
                    for right in range(max(i+len(word), left+3), min(i+len(word)+4, len(clause))+1):
                        if right-left > len(word):
                            yield clause[left:right]


def select(examples, references):
    exact, index, addresses = defaultdict(set), defaultdict(list), {}
    best = {}
    for i, (level, word, sentence) in enumerate(examples):
        exact[''.join(HAN.findall(sentence))].add(i)
        for span in set(spans(sentence, word)):
            index[span[:3]].append((span, i))
    for line, es, source, loc, link, grade, words in references:
        if words:
            for w in words:
                if w in line:
                    addresses.setdefault(w, link)
        key = ''.join(HAN.findall(line))
        hits = {i: key for i in exact.get(key, ())}
        for part in re.findall('[一-鿿]+', line):
            for start in range(len(part)-2):
                prefix = part[start:start+3]
                if prefix in index:
                    for span, i in index[prefix]:
                        if len(span) > len(hits.get(i, '')) and part.startswith(span, start):
                            hits[i] = span
        for i, shared in hits.items():
            level, word, sentence = examples[i]
            if grade > level or word not in shared:
                continue
            relation = 3 if i in exact.get(key, ()) else 2 if shared == ''.join(HAN.findall(sentence)) else 1
            score = (relation, len(shared), bool(grade), -len(key))
            if i not in best or score > best[i][0]:
                best[i] = score, [('', 'Fragmento', 'Secuencia completa', 'Mismos caracteres')[relation],
                                  shared, source, loc, link, line, es]
    return best, addresses


def safe(value):
    return "'" + str(value) if re.match(r'^\s*[=+@-]', str(value)) else value


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--snapshot', type=Path)
    parser.add_argument('--output', type=Path, default=WORK / 'avanzado.csv')
    args = parser.parse_args()
    fetch(args.offline)
    data = json.loads(args.snapshot.read_text() if args.snapshot else
                      subprocess.check_output(['node', ROOT / 'scripts/seed-catalog.mjs']))
    cards = [w for level in (4, 5, 6) for w in data['vocabulary'] if w.get('level') == level]
    rows = [(w, e) for w in cards for e in w['examples']]
    entries = cedict()
    variants = {w['id']: list(dict.fromkeys([w['traditional'], *entries.get(w['simplified'], [])])) for w in cards}
    wanted = {v for values in variants.values() for v in values}
    dictionary = defaultdict(list)
    for name in DICTIONARIES:
        for record, definition in dictionary_rows(name, wanted):
            dictionary[record[2]].append((*record, illustrations(definition)))
    examples = [(w['level'], w['simplified'], e['chinese']) for w, e in rows]
    teaching = list(lessons())
    print('Pasajes docentes', Counter(r[2] for r in teaching))
    best, pages = select(examples, chain(teaching, parallel()))
    counts = Counter()
    with args.output.open('w', encoding='utf-8-sig', newline='') as file:
        writer = csv.writer(file, delimiter=';', quoting=csv.QUOTE_ALL)
        writer.writerow(HEADER)
        for i, (w, e) in enumerate(rows):
            word = w['simplified']
            options = [item for form in variants[w['id']] for item in dictionary[form]]
            entry = next((item for item in options if item[3].lower() == w['pinyin'].lower()), options[0] if options else [''] * 6)
            links = cedict_links(word, entries)
            if not (links or options or word in pages or i in best):
                raise ValueError(f'Falta una referencia para {word}')
            ref = best[i][1] if i in best else ['Solo referencia léxica'] + [''] * 6
            counts[ref[0]] += 1
            row = [w['level'], w['id'], word, e['chinese'], e['spanish'], *ref, *entry[:5],
                   *(links + ['', ''])[:2], pages.get(word, ''), entry[5]]
            writer.writerow(map(safe, row))
    print(counts)


if __name__ == '__main__':
    main()
