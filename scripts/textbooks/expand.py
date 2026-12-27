"""Look up examples in the Leipzig HSK cards, Tatoeba and TED2020."""
import argparse
import bz2
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / '.scratchpad/textbooks'
CACHE = WORK / 'extra'
LEIPZIG = 'https://www.konfuziusinstitut-leipzig.de/fileadmin/user_upload/HSK/Vokabelkarten/HSK{}_A7.pdf'
TED = 'https://object.pouta.csc.fi/OPUS-TED2020/v1/moses/es-zh_cn.txt.zip'
TATOEBA = 'https://downloads.tatoeba.org/exports/'
ENTRIES = json.loads(Path(__file__).with_name('entries.json').read_text())
MOE = 'https://dict.concised.moe.edu.tw/dictView.jsp?ID='
HEADING = ['HSK', 'Ficha', 'Chino', 'Español', 'Sin referencia previa', 'Relación', 'Fuente',
           'Localizador', 'Enlace', 'Referencia léxica', 'Responsable del chino', 'Otra revisión positiva',
           'Ejemplo de referencia', 'Español de la fuente', 'Enlace ES', 'Responsable del español']
HASHES = {
    'leipzig-1.pdf': '2fa5c8372d90b28b4a97f8e88be970fc8cb519ea59912a9d2f77070e242d54ce',
    'leipzig-2.pdf': '3d1e72d7af915583f733a558d5094c8faa62cce7d876dbe47c2888fa3bb30d5e',
    'leipzig-3.pdf': '74024fec3bb343d672557534714d21c597c164ca4ef441e9c882f52d7c126d5f',
    'es-zh_cn.zip': 'afe8d0397ce0a618ba865fde4f6a2efc671d1d634d2d8ff97d38945ac8c877d1',
}


def download(offline):
    CACHE.mkdir(parents=True, exist_ok=True)
    urls = {f'leipzig-{n}.pdf': LEIPZIG.format(n) for n in range(1, 4)}
    urls.update({'es-zh_cn.zip': TED, 'users_sentences.csv': TATOEBA + 'users_sentences.csv'})
    for lang in ['cmn', 'spa']:
        for name in ['_sentences_detailed', '_tags', '_user_languages'] + (['-spa_links'] if lang == 'cmn' else []):
            file = lang + name + '.tsv.bz2'
            urls[file] = TATOEBA + 'per_language/' + lang + '/' + file
    manifest = CACHE / 'sources.json'
    previous = json.loads(manifest.read_text()) if manifest.exists() else {}
    records = {}
    for file, url in urls.items():
        path = CACHE / file
        if not path.exists():
            if offline:
                raise FileNotFoundError(path)
            temp = path.with_suffix('.part')
            subprocess.run(['curl', '--proto', '=https', '-fsSL', '--retry', '2', '--max-time', '180',
                            '--max-filesize', '200000000', '-o', str(temp), url], check=True)
            temp.replace(path)
        with path.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        expected = HASHES.get(file) or previous.get(file, {}).get('sha256')
        if expected and digest != expected:
            raise ValueError(f'Comprueba la edición de {file}.')
        records[file] = dict(url=url, sha256=digest)
    manifest.write_text(json.dumps(records, indent=2) + '\n')


def cards():
    for level in range(1, 4):
        for x in ('0', '298'):
            data = subprocess.check_output(['pdftotext', '-layout', '-r', '72', '-x', x, '-y', '0',
                                            '-W', '297', '-H', '842', str(CACHE / f'leipzig-{level}.pdf'), '-'])
            for index, page in enumerate(data.decode().split('\f')[::2]):
                for card in page.split('HSK' + str(level))[1:]:
                    lines = [line.strip() for line in card.splitlines() if re.search('[一-鿿]', line)]
                    if len(lines) < 2:
                        raise ValueError(f'Ficha incompleta en HSK {level}, página {2*index+1}')
                    words = re.findall('[一-鿿]+', lines[0])
                    link = LEIPZIG.format(level) + '#page=' + str(2 * index + 1)
                    yield level, words, lines[1:], link


def tsv(name):
    with bz2.open(CACHE / (name + '.tsv.bz2'), 'rt', encoding='utf8') as stream:
        for line in stream:
            yield line.rstrip('\r\n').split('\t')


def community():
    native, records = {}, {}
    links = list(tsv('cmn-spa_links'))
    targets = {row[1] for row in links}
    for lang in ('cmn', 'spa'):
        native[lang] = {r[2] for r in tsv(lang + '_user_languages')
                        if len(r) >= 3 and r[:2] == [lang, '5'] and r[2] not in ('', r'\N')}
        flagged = {r[0] for r in tsv(lang + '_tags') if len(r) >= 2 and r[1].startswith('@')}
        for row in tsv(lang + '_sentences_detailed'):
            if len(row) != 6 or (lang == 'spa' and row[0] not in targets):
                continue
            sid, code, sentence, owner, created, modified = row
            if (code == lang and owner in native[lang] and sid not in flagged
                    and '2000' < created < '2022' and '2000' < modified < '2022'):
                records[sid] = (sentence, owner, lang)
    good, bad = set(), set()
    with (CACHE / 'users_sentences.csv').open(encoding='utf8') as stream:
        for line in stream:
            user, sid, rating, *_ = line.split('\t')
            if sid not in records:
                continue
            _, owner, lang = records[sid]
            if rating == '-1':
                bad.add(sid)
            elif rating == '1' and user != owner and user in native[lang]:
                good.add(sid)
    spanish = {}
    for zh, es in links:
        if es in records and es not in bad and (zh not in spanish or es in good):
            spanish[zh] = es
    for sid, (sentence, owner, lang) in records.items():
        if lang == 'cmn' and sid not in bad:
            es = spanish.get(sid, '')
            translation, translator, _ = records.get(es, ('', '', ''))
            url = 'https://tatoeba.org/es/sentences/show/'
            yield sentence, ['Tatoeba', sid, url + sid, owner, 'Sí' if sid in good else 'Sin constancia',
                             sentence, translation, url + es if es else '', translator]


def talks():
    with ZipFile(CACHE / 'es-zh_cn.zip') as archive:
        with archive.open('TED2020.es-zh_cn.zh_cn') as zh, archive.open('TED2020.es-zh_cn.es') as es:
            for i, (a, b) in enumerate(zip(zh, es, strict=True), 1):
                line = a.decode().strip()
                if len(line) <= 42 and line.endswith(('。', '！', '？')):
                    yield line, ['TED2020', f'OPUS es-zh_cn, línea {i}', 'https://opus.nlpl.eu/datasets/TED2020',
                                 'TED Translators', '', line, b.decode().strip(), '', 'TED Translators']


def chunks(text, word):
    for start in range(len(text)):
        if text.startswith(word, start):
            for low in range(max(start - 2, 0), start + 1):
                end = max(start + len(word), low + 3)
                if end <= len(text):
                    yield text[low:end]


def match(lessons, mapping, references):
    index = defaultdict(set)
    keys, best, cards_by_word = {}, {}, {}
    for zh, (level, word, *_) in lessons.items():
        keys[zh] = key = re.sub('[^一-鿿0-9]', '', zh)
        for token in chunks(key, word):
            index[token].add(zh)
        index[key].add(zh)
    for line, info, grade, words in references:
        text = line.translate(mapping)
        pieces = re.findall('[一-鿿0-9]+', text)
        key = ''.join(pieces)
        candidates = set(index.get(key, ()))
        if words:
            for w in words:
                if w in key:
                    cards_by_word.setdefault((grade, w), info)
        for part in pieces:
            for pos in range(len(part) - 2):
                candidates.update(index.get(part[pos:pos + 3], ()))
        for zh in candidates:
            level, word, *_ = lessons[zh]
            if grade > level or word not in key:
                continue
            source = keys[zh]
            if key == source:
                rank = 3
            elif any(source in p for p in pieces) and len(source) >= 3:
                rank = 2
            else:
                width = max(3, len(word) + 1, (len(source) + 1) // 2)
                if not any(word in source[i:i+width] and source[i:i+width] in zh and any(source[i:i+width] in p for p in pieces)
                           for i in range(len(source) - width + 1)):
                    continue
                rank = 1
            overlap = sum(source[i:i+2] in key for i in range(len(source) - 1))
            score = (rank, 2 * overlap / (len(key) + len(source)), bool(grade), info[4] == 'Sí', bool(info[6]))
            if zh not in best or score > best[zh][0]:
                best[zh] = (score, info)
    for zh, (level, word, es, gap) in lessons.items():
        card = next((cards_by_word[(n, word)] for n in range(level, 0, -1) if (n, word) in cards_by_word), None)
        # Leipzig gives cháng at both levels and only the experience particle for HSK 2 过.
        sense = ENTRIES.get(f'{level}:{word}')
        if word == '过' and zh.startswith('过'):
            sense = ENTRIES[word]
        if sense or (not card and word in ENTRIES):
            card = ['Diccionario del Ministerio de Educación de Taiwán', word, MOE + (sense or ENTRIES[word]),
                    '國語辭典簡編本', '', '', '', '', '']
        score, data = best.get(zh, ((0,), card or [''] * 9))
        relation = ['Solo ficha' if card else 'Sin coincidencia', 'Fragmento', 'Frase dentro de otra', 'Mismos caracteres'][score[0]]
        yield [level, word, zh, es, gap, relation, *data[:3], card[2] if card else '', *data[3:]]


def references():
    for n, words, lines, url in cards():
        for line in lines:
            yield line, ['Leipzig', 'HSK ' + str(n), url, 'Instituto Confucio de Leipzig', '', line, '', '', ''], n, words
    for corpus in [community, talks]:
        for line, info in corpus():
            yield line, info, 0, []


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--input', type=Path, default=WORK / 'contraste.csv')
    parser.add_argument('--output', type=Path, default=WORK / 'ampliacion.csv')
    args = parser.parse_args()
    lessons = {}
    with args.input.open(encoding='utf-8-sig') as file:
        for row in list(csv.reader(file, delimiter=';'))[1:]:
            lessons[row[2]] = (int(row[0]), row[1], row[3], 'Sí' if row[4] == 'Sin referencia' else 'No')
    download(args.offline)
    chars = json.loads(subprocess.check_output(['node', ROOT / 'scripts/seed-catalog.mjs']))['characters']
    mapping = str.maketrans({c['traditional']: c['character'] for c in chars if len(c.get('traditional') or '') == 1})
    result = list(match(lessons, mapping, references()))
    with args.output.open('w', encoding='utf-8-sig', newline='') as file:
        writer = csv.writer(file, delimiter=';', quoting=csv.QUOTE_ALL)
        writer.writerow(HEADING)
        for row in result:
            writer.writerow(["'" + str(v) if re.match(r'^\s*[=+@-]', str(v)) else v for v in row])
    print('Total', Counter(r[5] for r in result))
    print('Sin referencia previa', Counter(r[5] for r in result if r[4] == 'Sí'))


if __name__ == '__main__':
    main()
