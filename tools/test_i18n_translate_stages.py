import io
import json
import tempfile
import unittest
import urllib.error
import urllib.parse
from pathlib import Path
from unittest.mock import patch

import i18n_catalog


class FakeResponse:
    def __init__(self, raw):
        self.raw = raw

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def read(self):
        return self.raw


class FakeEndpoint:
    """Answers each request by upper-casing the payload, or by failing."""

    def __init__(self, failures=None):
        self.calls = 0
        self.failures = failures or {}

    def __call__(self, request, timeout=None):
        self.calls += 1
        failure = self.failures.get(self.calls)
        if failure is not None:
            raise failure
        query = urllib.parse.urlparse(request.full_url).query
        payload = urllib.parse.parse_qs(query)['q'][0]
        # Markers are upper case already, so they survive unchanged.
        body = [[[payload.upper(), payload]]]
        return FakeResponse(json.dumps(body).encode('utf-8'))


def inventory_of(texts):
    inventory = i18n_catalog.Inventory()
    for index, text in enumerate(texts):
        inventory.entries['ui:key' + str(index)] = {'text': text}
    return inventory


def http_error(code):
    return urllib.error.HTTPError(
        'https://translate.example/', code, 'refused', {}, io.BytesIO(b'')
    )


class StagedTranslationTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.cache_path = Path(directory.name) / 'fr.json'

    def run_stage(self, inventory, endpoint, max_requests=None):
        pacer = i18n_catalog.RequestPacer(max_requests, 0)
        with patch.object(i18n_catalog.urllib.request, 'urlopen', endpoint):
            result = i18n_catalog.translate_inventory(
                inventory, 'fr', self.cache_path, pacer
            )
        return result, pacer

    def test_budget_stops_cleanly_and_the_next_stage_resumes_from_the_cache(self):
        long_text = 'word ' * 800
        texts = [long_text + str(index) for index in range(3)]
        inventory = inventory_of(texts)
        self.assertEqual(
            len(i18n_catalog.translation_batches(
                [(str(index), text) for index, text in enumerate(texts)]
            )),
            3,
        )

        first, first_pacer = self.run_stage(inventory, FakeEndpoint(), max_requests=2)

        self.assertIsNone(first)
        self.assertEqual(first_pacer.sent, 2)
        cache = json.loads(self.cache_path.read_text(encoding='utf-8'))
        self.assertEqual(len(cache), 2)

        endpoint = FakeEndpoint()
        second, _pacer = self.run_stage(inventory, endpoint, max_requests=2)

        self.assertEqual(endpoint.calls, 1)
        self.assertEqual(
            second['ui:key2']['text'], texts[2].upper().strip('\r\n ')
        )
        self.assertEqual(
            len(json.loads(self.cache_path.read_text(encoding='utf-8'))), 3
        )

    def test_throttle_response_stops_without_further_requests(self):
        inventory = inventory_of(['First sentence ' * 300, 'Second sentence ' * 300])
        endpoint = FakeEndpoint({2: http_error(429)})

        result, pacer = self.run_stage(inventory, endpoint)

        self.assertIsNone(result)
        self.assertEqual(endpoint.calls, 2)
        self.assertIn('HTTP 429', pacer.stop_reason)
        self.assertEqual(
            len(json.loads(self.cache_path.read_text(encoding='utf-8'))), 1
        )
        with self.assertRaises(i18n_catalog.TranslationStopped):
            pacer.before_request()
        self.assertEqual(endpoint.calls, 2)

    def test_non_throttle_http_errors_still_fail_loudly(self):
        inventory = inventory_of(['Hello there'])

        with self.assertRaises(urllib.error.HTTPError):
            self.run_stage(inventory, FakeEndpoint({1: http_error(400)}))

    def test_html_block_page_counts_as_a_refusal(self):
        inventory = inventory_of(['Hello there'])

        def block_page(request, timeout=None):
            return FakeResponse(b'<html>unusual traffic</html>')

        result, pacer = self.run_stage(inventory, block_page)

        self.assertIsNone(result)
        self.assertIn('non-JSON', pacer.stop_reason)

    def test_pacer_waits_between_requests_but_not_before_the_first(self):
        waits = []
        pacer = i18n_catalog.RequestPacer(None, 2.5, sleep=waits.append)

        pacer.before_request()
        pacer.before_request()
        pacer.before_request()

        self.assertEqual(waits, [2.5, 2.5])
        self.assertEqual(pacer.sent, 3)

    def test_complete_cache_needs_no_requests_even_after_the_budget_is_spent(self):
        inventory = inventory_of(['Hello there'])
        self.run_stage(inventory, FakeEndpoint())
        pacer = i18n_catalog.RequestPacer(1, 0)
        pacer.before_request()
        endpoint = FakeEndpoint()

        with patch.object(i18n_catalog.urllib.request, 'urlopen', endpoint):
            result = i18n_catalog.translate_inventory(
                inventory, 'fr', self.cache_path, pacer
            )

        self.assertEqual(result['ui:key0']['text'], 'HELLO THERE')
        self.assertEqual(endpoint.calls, 0)


if __name__ == '__main__':
    unittest.main()
