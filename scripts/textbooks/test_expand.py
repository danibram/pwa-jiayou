import unittest

from scripts.textbooks.expand import match


def reference(zh, level=0, headwords=()):
    info = ['Serie', '1', 'https://example.org/', 'Autor', '', zh, '', '', '']
    return zh, info, level, headwords


def lookup(zh, word, sources, level=1):
    rows = match({zh: (level, word, 'Texto', 'Sí')}, {}, sources)
    return next(rows)


class ReferenceTests(unittest.TestCase):
    def test_exact_beats_fragment(self):
        row = lookup('我喜欢看书。', '看', [reference('他喜欢看书。'), reference('我喜欢看书！')])
        self.assertEqual(row[5], 'Mismos caracteres')
        self.assertEqual(row[12], '我喜欢看书！')

    def test_partial_is_not_identical(self):
        self.assertEqual(lookup('我喜欢看书。', '看', [reference('我喜欢看书和画画。')])[5], 'Frase dentro de otra')
        self.assertEqual(lookup('我喜欢看书。', '看', [reference('我喜欢看电视。')])[5], 'Fragmento')

    def test_requires_target_in_contiguous_span(self):
        for other in ['我喜欢喝茶。', '我喜欢，看看吧。', '她在看书。']:
            self.assertEqual(lookup('我喜欢看书。', '看', [reference(other)])[5], 'Sin coincidencia')

    def test_higher_level_does_not_count(self):
        source = reference('她喜欢看书。', 2, ['看'])
        self.assertEqual(lookup('她喜欢看书。', '看', [source])[5], 'Sin coincidencia')
        self.assertEqual(lookup('她喜欢看书。', '看', [source], 2)[5], 'Mismos caracteres')

    def test_headword_and_dictionary_only_support_vocabulary(self):
        card = lookup('我喜欢看书。', '看', [reference('看一下。', 1, ['看'])])
        self.assertEqual(card[5], 'Solo ficha')
        self.assertEqual(card[8], card[9])
        dictionary = lookup('我想吃葡萄。', '葡萄', [], 3)
        self.assertEqual(dictionary[5], 'Solo ficha')
        self.assertTrue(dictionary[8].startswith('https://dict.concised.moe.edu.tw/'))
        self.assertEqual(dictionary[12], '')


if __name__ == '__main__':
    unittest.main()
