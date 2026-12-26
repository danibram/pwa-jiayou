"""Extrae las frases del volcado de Ardia con pdftotext -layout."""
import base64
import csv
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

WORK = Path('.scratchpad/chinoesfera')
# Primera línea de cada bloque chino, pinyin y español. Se cuentan las líneas con texto desde 1.
BLOCKS = {
    1: [2, 5, 8], 2: range(2, 15, 3), 6: [2, 5, 9, 12, 15, 20, 23, 26],
    9: [11, 14], 10: [2, 8, 11, 14], 11: range(2, 18, 3), 13: [2, 5, 8, 11],
    14: [2, 5, 9], 15: range(2, 21, 3), 16: [2, 6, 9, 12, 15, 18],
    17: [2, 8, 16], 18: [2, 7, 15], 19: [2, 8, 16, 30], 21: [2, 8, 14, 19, 25],
    22: [19, 22, 25], 24: [2, 7, 10], 25: [2, 7, 11], 28: [2, 5, 8],
    30: [2, 5, 8, 11], 31: range(2, 18, 3), 32: [2, 5, 8, 11], 33: [2, 6, 10, 13],
    41: [2, 5, 10], 45: [2, 6, 9], 53: range(2, 33, 3), 54: range(2, 33, 3),
    55: [3, 9, 12, 15, 18, 21, 24, 27, 33, 36, 39, 42, 45],
    56: [9, 15, 21, 24, 27, 33, 36, 39, 45, 48, 54, 57, 61, 64, 67, 70, 76,
         88, 91, 94, 97, 100, 103, 106, 109, 115, 121, 130, 134],
    58: [2, 5, 8, 11], 59: [2, 5, 8, 11], 60: [2, 8, 11, 20, 24, 33, 36],
    63: [2, 6, 9], 64: [2, 5, 8, 11, 42, 48, 51, 54], 65: [2, 5, 8, 11],
}
# Para los bloques con saltos o notas, indicar las líneas de cada campo.
WRAPPED = {
    (6, 5): ([5], [6], [8]), (6, 15): ([15], [16], [17, 19]), (6, 26): ([26], [27], [29]),
    (10, 2): ([2], [3], [6, 7]), (14, 5): ([5], [6], [7, 8]), (16, 2): ([2], [3], [4, 5]),
    (18, 15): ([15], [16], [17, 18]), (19, 16): ([16, 17], [18, 19], [20, 21]),
    (24, 2): ([2], [3], [6]), (24, 10): ([10], [11], [14, 15]), (30, 11): ([11], [12], [14]),
    (33, 2): ([2], [3], [4, 5]), (33, 6): ([6], [7], [8, 9]), (41, 5): ([5], [6], [7, 8]),
    (45, 2): ([2], [3], [4, 5]), (45, 9): ([9], [10], [11, 12]),
    (55, 45): ([45], [46], [47, 48]), (56, 57): ([57], [58], [59, 60]),
    (56, 130): ([130], [131], [132, 133]), (60, 2): ([2, 3], [4, 5], [6, 7]),
    (60, 11): ([11, 12, 13], [14, 15, 16], [17, 18, 19]), (60, 20): ([20], [21], [22, 23]),
    (60, 24): ([24, 25, 26], [27, 28, 29], [30, 31, 32]),
    (60, 36): ([36, 37, 38, 39], [40, 41, 42], [43, 44, 45]),
    (63, 2): ([2], [3, 4], [5]),
}

# Los glifos del PDF 55 no coinciden con la capa de texto.
VISIBLE_55 = dict(zip(BLOCKS[55], [
    '你叫什么名字？', '我给你介绍我的一个朋友', '他给我介绍他的爸爸', '很高兴认识你', '我不认识他',
    '我给你介绍一下', '大家好', '我给你介绍我的女朋友', '你的电话号码是多少？', '你从哪里来？',
    '你是哪里的人？', '我们是秘鲁人', '你多大？',
]))

NOTES = {
    (1, 5): 'El apellido 孙 se lee Sūn.', (2, 14): '们 suele llevar tono neutro.',
    (4, 10): '两点半 son las dos y media.', (4, 18): '差 se lee chà al dar la hora.',
    (6, 23): 'Para arroz frito se escribe 炒饭.', (10, 8): 'En contexto, no hice los deberes.',
    (16, 2): 'El comienzo en chino no coincide con la lectura ni con el español.',
    (16, 9): 'Aquí 得 se lee děi.', (18, 2): '宝宝 se lee bǎobao.',
    (21, 8): '关系 se lee guānxi.',
    (25, 2): 'El texto dice 想 y la lectura dice yào.',
    (25, 7): 'El título habla de lluvia, el diálogo trata de comprar huevos.',
    (27, 24): 'La partícula 吗 lleva tono neutro.', (31, 5): 'Falta zh en zhè.',
    (31, 8): 'Repite la traducción anterior. El sentido es que se lo diré con orgullo.',
    (37, 38): 'El PDF imprime 卖 donde corresponde 猫.',
    (49, 12): 'El PDF imprime 本 donde corresponde 杯.',
    (49, 21): 'El PDF imprime 身日 donde corresponde 生日.',
    (50, 35): '棵 se lee kē, no ge.', (54, 32): '考虑 se lee kǎolǜ.',
    (57, 50): 'El original combina chino y español.',
    (60, 11): 'El pinyin invierte este y oeste respecto al chino.',
    (60, 33): 'El profesor corrige esta respuesta en el siguiente turno.',
    (60, 36): '材 se lee cái.',
}


def extract(n, lines):
    def cols(i):
        return re.split(r' {2,}', lines[i])

    def join(indices):
        return ' '.join(lines[i] for i in indices)

    for i in BLOCKS.get(n, []):
        layout = WRAPPED.get((n, i), ([i], [i+1], [i+2]))
        zh, py, es = map(join, layout)
        if n == 6:
            zh = re.sub('[123]', '', zh)
            es = re.split(' El “ah| Literalmente:', es)[0].replace('1ah', 'ah')
        if n == 19:
            zh = re.sub(r'买 +买', '买东', zh).replace('问 问', '问题')
        if n == 30:
            py, es = py.replace('*', ''), es.replace('monté1', 'monté')
        if n == 55:
            zh = VISIBLE_55[i]
        if n == 56:
            py = re.sub(r'([īēǎāěō]) (n|ng|o|i)(?=\b|[gx])', r'\1\2', py)
            py = py.replace('ō ng', 'ōng').replace('ǎ inai', 'ǎinai').replace('ǎ id', 'ǎid')
            py = py.replace('hǎ okàn', 'hǎokàn').replace('dō u', 'dōu')
        if n == 59:
            es = es.replace('\x1a', 'N')
        if n == 60:
            es = es.replace('!o', 'No').replace('!iños', 'Niños')
        yield i, zh, py, es

    for i in {7: [29, 31, 33], 8: [24, 26, 31], 9: [3, 5, 7, 9, 18, 20, 23, 25],
              50: range(25, 40, 2)}.get(n, []):
        zh, es = lines[i].split(maxsplit=1)
        py, *tail = cols(i+1)
        if n == 50:
            es = ' '.join([es, *tail])
            if i == 39:
                py += ' ' + lines[41]
        yield i, zh, py.split(' (lit.')[0], es

    for i in {27: [24], 37: [19, 22], 38: [18], 43: [16], 48: [20, 22, 26, 28, 29],
              49: range(11, 17), 50: [12], 52: [12, 13, 15]}.get(n, []):
        zh, py, es = cols(i)
        if n == 48:
            if i == 26:
                py += ' ' + lines[27]
            es = es.split(' (')[0]
        if n == 52 and i == 13:
            z, p, s = cols(14)
            zh, py, es = zh + z, py + ' ' + p, es + ' ' + s
        yield i, zh, py, es

    if n == 4:
        for i in [2, 5, 8, 10, 13, 16, 18]:
            zh, rest = lines[i].split(maxsplit=1)
            py, es = re.split(r' +(?=[¿(])', rest, maxsplit=1)
            yield i, zh, py, es
    if n in (37, 38):
        for i in ([29, 30, 37, 38, 39] if n == 37 else [33, 34, 39]):
            yield i, *lines[i].split(' / ', 2)
    if n == 49:
        yield 18, cols(18)[0], lines[17] + ' ' + cols(18)[1], lines[19]
        yield 21, cols(21)[0], cols(20)[0] + ' ' + cols(21)[1], cols(20)[1]
    if n == 51:
        for i in [15, 18, 26, 32, 35]:
            zh, py = cols(i)
            yield i, zh, lines[i-1] + ' ' + py, lines[i+1]
        yield 20, cols(20)[0] + cols(23)[0], ' '.join([cols(20)[1], lines[22], cols(23)[1]]), join([21, 24])
        zh, py, es = zip(cols(29), cols(30))
        yield 29, ''.join(zh), lines[28] + ' ' + ' '.join(py), ' '.join(es)
    if n == 57:
        for i in range(44, 51, 2):
            yield i, lines[i], '', lines[i+1]
    if n == 60:
        for i in range(48, 52):
            yield i, *lines[i].split(maxsplit=1), lines[i+4]
    if n == 61:
        yield 3, lines[3], '', join([5, 6])
        yield 4, lines[4], '', join([7, 8])


def write_table(name, rows):
    with (WORK / name).open('w', encoding='utf-8-sig', newline='') as output:
        csv.writer(output, delimiter='\t', lineterminator='\n').writerows(rows)


def main():
    files = json.loads((WORK / 'pdfs.json').read_text())
    if [f['n'] for f in files] != list(range(1, 66)):
        raise ValueError('Faltan PDF o están desordenados')
    rows = [['pdf', 'página', 'orden', 'tipo', 'hablante', 'chino', 'pinyin', 'español', 'observación', 'fuente']]
    index = [['pdf', 'título', 'páginas', 'filas', 'fuente']]
    counts = Counter()
    for f in files:
        n, url = f['n'], f['url']
        if url != f'https://www.chinoesfera.com/pdfs/{n}.pdf' or 'data' not in f:
            raise ValueError(f'No se descargó el PDF {n}')
        data = base64.b64decode(f['data'], validate=True)
        text = subprocess.run(['pdftotext', '-layout', '-', '-'], input=data, capture_output=True, check=True).stdout.decode()
        pages, lines = {}, ['']
        for page, body in enumerate(text.split('\f'), 1):
            for line in body.split('\n'):
                if line.strip():
                    pages[len(lines)] = page
                    lines.append(line.strip())
        entries = sorted(extract(n, lines))
        title = ' '.join(lines[2 if n in (55, 56, 57) else 1].split())
        index.append([n, title, max(pages.values()), len(entries), url])
        for order, (i, zh, py, es) in enumerate(entries, 1):
            speaker = re.match(r'^([AB])[.:]', zh)
            kind = 'diálogo' if speaker or n in (52, 59) else 'ejemplo'
            if n in (11, 31, 65):
                kind = 'canción'
            if n == 61 or (n == 60 and i >= 48):
                kind = 'poema'
            if (n, i) == (57, 50):
                zh = zh[2:].strip()
            else:
                zh = re.sub(r'^[AB][.:]|\s+', '', zh)
            py, es = ' '.join(py.split()), ' '.join(es.split())
            if not re.search('[一-鿿]', zh) or re.search('[一-鿿]', py + es) or not es or (not py and n not in (57, 61)):
                raise ValueError((n, i, zh, py, es))
            counts[kind] += 1
            rows.append([n, pages[i], order, kind, speaker[1] if speaker else '', zh, py, es,
                         NOTES.get((n, i), ''), f'{url}#page={pages[i]}'])
    if counts != {'ejemplo': 133, 'diálogo': 114, 'canción': 16, 'poema': 6}:
        raise ValueError(f'La extracción difiere del recuento revisado: {counts}')
    write_table('frases.tsv', rows)
    write_table('indice.tsv', index)
    print(len(rows)-1, counts)


if __name__ == '__main__':
    main()
