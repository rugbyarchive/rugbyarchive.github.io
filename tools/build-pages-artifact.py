"""Stage only tracked public runtime files for GitHub Pages; never delete output."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess

PUBLIC_DIRS = {'assets', 'data', 'team', 'rivalry'}
PUBLIC_ROOT = {'.nojekyll', 'robots.txt', 'sitemap.xml', 'CNAME'}
REQUIRED = {'index.html', 'rankings.html', 'head-to-head.html', 'scoring.html', 'about.html', 'report.html', 'discover.html', '404.html', 'robots.txt', 'sitemap.xml', 'google21750ad7fbd75984.html', 'data/archive-data.js', 'data/archive-data-web.js', 'data/rankings-core.js', 'data/rankings-official.js'}

def stage(root, output):
    root, output = root.resolve(), output.resolve()
    if output == root or root.is_relative_to(output):
        raise ValueError('Output must not be the source directory or its ancestor')
    if output.exists() and any(output.iterdir()):
        raise ValueError('Output must be empty; staging never deletes existing files')
    tracked = subprocess.check_output(['git', '-C', str(root), 'ls-files', '-z']).decode('utf-8').split('\0')
    chosen = []
    for name in filter(None, tracked):
        path = PurePosixPath(name)
        if path.is_absolute() or '..' in path.parts:
            raise ValueError('Unsafe tracked path')
        public = path.parts[0] in PUBLIC_DIRS or len(path.parts) == 1 and (name in PUBLIC_ROOT or path.suffix == '.html')
        if not public:
            continue
        source = root / name
        if source.is_symlink() or not source.resolve().is_relative_to(root) or any(parent.is_symlink() for parent in source.parents if parent != root and parent.is_relative_to(root)):
            raise ValueError('Public artifact must not contain symbolic links: ' + name)
        if not source.is_file():
            raise ValueError('Tracked public file missing: ' + name)
        chosen.append(name)
    if not REQUIRED.issubset(chosen):
        raise ValueError('Missing required public files: ' + ', '.join(sorted(REQUIRED - set(chosen))))
    output.mkdir(parents=True, exist_ok=True)
    for name in chosen:
        target = output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(root / name, target)
        if hashlib.sha256(target.read_bytes()).digest() != hashlib.sha256((root / name).read_bytes()).digest():
            raise ValueError('Copy differs from source: ' + name)
    return {'files': len(chosen), 'bytes': sum((output / name).stat().st_size for name in chosen)}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(stage(Path(__file__).resolve().parents[1], args.output)))
