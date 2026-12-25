"""What the kiosk does with an address: GTK and WebKit are not here, and what stands for them writes down what it is asked."""
import os
import re
import runpy
import sys
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).parent
SITE = 'https://game.example/'


class Policy(unittest.TestCase):
    def setUp(self):
        self.gi = mock.MagicMock()
        fakes = {'gi': self.gi, 'gi.repository': self.gi.repository}
        with mock.patch.dict(sys.modules, fakes), mock.patch.object(sys, 'argv', ['kiosk.py', SITE]), \
                mock.patch.dict(os.environ, {'HOME': '/nowhere'}), mock.patch.object(os, 'getuid', return_value=1000), \
                self.assertRaises(SystemExit) as left:
            runpy.run_path(str(HERE / 'kiosk.py'), run_name='__main__')
        self.assertEqual(left.exception.code, 0)
        self.webkit, self.gtk = self.gi.repository.WebKit2, self.gi.repository.Gtk
        self.policy = dict(c.args for c in self.webkit.WebView.return_value.connect.call_args_list)['decide-policy']

    def go(self, address, kind='NAVIGATION_ACTION'):
        """Whether the page goes there, and whether the game is closed."""
        self.gtk.main_quit.reset_mock()
        decision = mock.MagicMock()
        decision.get_navigation_action.return_value.get_request.return_value.get_uri.return_value = address
        ours = self.policy(None, decision, getattr(self.webkit.PolicyDecisionType, kind))
        self.assertEqual(ours, decision.ignore.called)
        return not ours, self.gtk.main_quit.called

    def test_the_site_and_nothing_else(self):
        self.assertEqual(self.go(SITE + '#seed=1'), (True, False))
        self.assertEqual(self.go('about:blank'), (True, False))
        self.assertEqual(self.go('https://elsewhere.example/'), (False, False))
        self.assertEqual(self.go(SITE, 'NEW_WINDOW_ACTION'), (False, False))

    def test_no_grazie_closes_the_game(self):
        page = (HERE / '../../index.html').read_text()
        address = re.search(r'''location\.href = '([^']+)'">NO GRAZIE<''', page).group(1)
        self.assertEqual(self.go(address), (False, True))


if __name__ == '__main__':
    unittest.main()
