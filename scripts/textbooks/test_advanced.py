import unittest
from collections import defaultdict

from scripts.textbooks.advanced import cedict_links, illustrations, reading, safe, select


def source(zh, grade=0, headwords=()):
    return zh, '', 'pdf', 1, 'https://example.org/', grade, headwords


class AdvancedTests(unittest.TestCase):
    def test_examples_end_before_the_next_definition(self):
        entry = '1.定義。[例]我喜歡雨天。　◎_x000D_\n2.定義。\n3.定義。[例]明天會下雨。'
        self.assertEqual(illustrations(entry), '我喜歡雨天。 · 明天會下雨。')

    def test_questions_and_wrong_answers_do_not_supply_examples(self):
        page = '例如：这是例子。\n66．他认真\n听课。\n★ 他在做什么？\nA 他在吃饭。\n67．我喜欢音乐。\n★ 问题。'
        self.assertEqual(list(reading(page, 4)), ['他认真听课。', '我喜欢音乐。'])
        passage = '81-84．\n今天下雨了。我没出门。\n81．他为什么没出门？\nA 头疼。'
        self.assertEqual(list(reading(passage, 6)), ['今天下雨了。', '我没出门。'])

    def test_no_higher_grades_or_fragments_across_clauses(self):
        cases = [(4, '安排', '我来安排会议。')]
        hits, _ = select(cases, [source('我来安排会议！', 5), source('我来，安排。')])
        self.assertFalse(hits)

    def test_multiple_examples_can_share_a_sequence(self):
        cases = [(5, '安排', '由我安排。'), (4, '安排', '让我安排。')]
        hits, _ = select(cases, [source('还是我安排吧。')])
        self.assertEqual([hits[i][1][:2] for i in [0, 1]], [['Fragmento', '我安排']] * 2)

    def test_classifies_terms_separately_and_ranks_whole_matches_first(self):
        examples = [(4, '安全', '注意安全。'), (6, '安全', '保证安全。'), (4, '安全', '确保安全。')]
        hits, links = select(examples, [source('注意安全！'), source('请注意安全。', 4, ['安全']),
                                        source('需要保证安全。')])
        self.assertEqual(hits[0][1][0], 'Mismos caracteres')
        self.assertEqual(hits[1][1][0], 'Secuencia completa')
        self.assertNotIn(2, hits)
        self.assertIn('安全', links)

    def test_missing_headword_requires_verified_parts(self):
        entries = defaultdict(list, {'系': ['繫'], '领带': ['領帶'], '纽扣': ['紐扣']})
        entries['系领带'] = []
        self.assertEqual(len(cedict_links('系领带', entries)), 2)
        self.assertEqual(cedict_links('纽扣儿', entries), cedict_links('纽扣', entries))
        self.assertEqual(cedict_links('未知', entries), [])

    def test_safe_csv_text(self):
        self.assertEqual(safe('  =1'), "'  =1")
        self.assertEqual(safe('确定'), '确定')
