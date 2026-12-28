"""Exercise the deploy boundary with a separate tracked fixture repository."""
import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('artifact', Path(__file__).resolve().parents[1] / 'tools/build-pages-artifact.py')
artifact = importlib.util.module_from_spec(spec)
spec.loader.exec_module(artifact)

class ArtifactTests(unittest.TestCase):
    def test_browser_archive_matches_final_data(self):
        # Check the real release in the Pages job, before packaging any files.
        import json
        import runpy
        root = Path(__file__).resolve().parents[1]
        canonical = (root / 'data/archive-data.js').read_text(encoding='utf-8')
        dataset = json.loads(canonical.split('=', 1)[1].strip().removesuffix(';'))
        browser_script = runpy.run_path(str(root / 'tools/build-page-data.py'))['browser_script']
        web = (root / 'data/archive-data-web.js').read_text(encoding='utf-8')
        self.assertTrue(web == browser_script(dataset),
                        'Stale browser data. Rebuild discovery after preparing match notes.')

    def test_runtime_parity_and_exclusions(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'; root.mkdir()
            subprocess.run(['git', 'init', '-q', str(root)], check=True)
            names = artifact.REQUIRED | {'assets/theme.css', 'data/report-shards/1.js', 'team/fiji.html', 'rivalry/japan-fiji.html', 'README.md', 'package.json', 'tests/run.cjs', 'tools/build.py', 'docs/private.md', '.gitignore', '.github/workflows/pages.yml'}
            for name in names:
                p = root / name; p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(('fixture:' + name).encode())
            subprocess.run(['git', '-C', str(root), 'add', '-f', '.'], check=True)
            (root / 'untracked.html').write_text('must not deploy')
            out = Path(tmp) / 'public'; artifact.stage(root, out)
            actual = {p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file()}
            expected = artifact.REQUIRED | {'assets/theme.css', 'data/report-shards/1.js', 'team/fiji.html', 'rivalry/japan-fiji.html'}
            self.assertEqual(actual, expected)
            for name in expected: self.assertEqual((root / name).read_bytes(), (out / name).read_bytes())
            with self.assertRaises(ValueError): artifact.stage(root, out)
            self.assertTrue((out / 'index.html').exists())
            with self.assertRaises(ValueError): artifact.stage(root, root)
            (root / 'index.html').unlink()
            missing = Path(tmp) / 'missing'
            with self.assertRaises(ValueError): artifact.stage(root, missing)
            self.assertFalse(missing.exists())

if __name__ == '__main__':
    unittest.main()
