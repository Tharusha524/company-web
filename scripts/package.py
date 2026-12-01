"""
Builds the upload package for the live server (CyberPanel, no terminal needed).

First installation:
    python scripts/package.py
    -> deploy/dio-website-YYYY-MM-DD.zip: the Laravel back end with production packages, the
       built website, uploaded photos, a content-only database file and a ready .env with fresh
       secret keys. KEEP THE ZIP PRIVATE (the .env inside holds secrets).

Later updates:
    python scripts/package.py --update
    -> deploy/dio-website-update-YYYY-MM-DD.zip: code and website only. It contains NO .env,
       no uploads and no database file, so extracting it over the live folder keeps everything
       the company has entered. Then open the setup page and press "Update database".
"""
import base64
import datetime
import os
import secrets
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / 'backend'
FRONTEND = ROOT / 'frontend'
DEPLOY = ROOT / 'deploy'
STAGE = DEPLOY / 'dio-website'
PHP = os.environ.get('PHP', r'E:\dev-tools\php84\php.exe')
COMPOSER = os.environ.get('COMPOSER_PHAR', r'E:\dev-tools\composer\composer.phar')

# Never shipped: dev packages, tests, local secrets, logs, caches, private uploads (CVs etc.).
SKIP_DIRS = {'vendor', 'node_modules', 'tests', '.git', '.idea', '.vscode'}
SKIP_PATHS = {
    'storage/logs', 'storage/app/private', 'storage/framework/cache', 'storage/framework/sessions',
    'storage/framework/views', 'storage/framework/testing', 'public/storage', 'bootstrap/cache',
}
SKIP_FILES = {'.env', '.phpunit.result.cache', 'phpunit.xml', '.editorconfig'}


def run(cmd, cwd):
    print('>', ' '.join(str(c) for c in cmd))
    subprocess.run(cmd, cwd=cwd, check=True, shell=(os.name == 'nt' and cmd[0] == 'npm'))


def copy_backend():
    for src in BACKEND.rglob('*'):
        rel = src.relative_to(BACKEND).as_posix()
        parts = rel.split('/')
        if parts[0] in SKIP_DIRS or any(rel == p or rel.startswith(p + '/') for p in SKIP_PATHS):
            continue
        if src.is_file() and src.name in SKIP_FILES:
            continue
        dst = STAGE / rel
        if src.is_dir():
            dst.mkdir(parents=True, exist_ok=True)
        elif src.is_file():
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
    # Empty folders Laravel needs (with a .gitignore so the zip keeps them).
    for d in SKIP_PATHS - {'public/storage', 'storage/app/private'}:
        (STAGE / d).mkdir(parents=True, exist_ok=True)
        (STAGE / d / '.gitignore').write_text('*\n!.gitignore\n')
    (STAGE / 'storage/app/private').mkdir(parents=True, exist_ok=True)
    (STAGE / 'storage/app/private/.gitignore').write_text('*\n!.gitignore\n')


def copy_frontend():
    dist = FRONTEND / 'dist'
    for item in dist.iterdir():
        if item.name == 'index.html':
            continue
        target = STAGE / 'public' / item.name
        if item.is_dir():
            shutil.copytree(item, target, dirs_exist_ok=True)
        else:
            shutil.copy2(item, target)
    (STAGE / 'resources/spa').mkdir(parents=True, exist_ok=True)
    shutil.copy2(dist / 'index.html', STAGE / 'resources/spa/index.html')


def write_env():
    app_key = 'base64:' + base64.b64encode(secrets.token_bytes(32)).decode()
    deploy_token = secrets.token_hex(24)
    template = (BACKEND / '.env.production.example').read_text(encoding='utf-8')
    env = template.replace('APP_KEY=', f'APP_KEY={app_key}', 1).replace('DEPLOY_TOKEN=', f'DEPLOY_TOKEN={deploy_token}', 1)
    (STAGE / '.env').write_text(env, encoding='utf-8')
    return deploy_token


def make_zip(update):
    stamp = datetime.date.today().isoformat()
    target = DEPLOY / (f'dio-website-update-{stamp}.zip' if update else f'dio-website-{stamp}.zip')
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for f in STAGE.rglob('*'):
            arc = Path('dio-website') / f.relative_to(STAGE)
            if f.is_file():
                z.write(f, arc.as_posix())
            elif f.is_dir() and not any(f.iterdir()):
                z.writestr(arc.as_posix() + '/', '')
    return target


def main():
    update = '--update' in sys.argv
    if STAGE.exists():
        shutil.rmtree(STAGE)
    STAGE.mkdir(parents=True)

    run(['npm', 'run', 'build'], FRONTEND)
    copy_backend()
    copy_frontend()
    run([PHP, COMPOSER, 'install', '--no-dev', '--optimize-autoloader', '--no-interaction', '--no-scripts', '--no-progress'], STAGE)
    run([PHP, 'artisan', 'package:discover'], STAGE)

    if update:
        # Keep the live uploads: an update must never overwrite storage/app/public.
        shutil.rmtree(STAGE / 'storage/app/public', ignore_errors=True)
        target = make_zip(update)
        size = target.stat().st_size / 1024 / 1024
        print(f'\nUpdate package ready: {target} ({size:.1f} MB)')
        print('Extract it over the live dio-website folder, then open the setup page and press "Update database".')
        return 0

    (STAGE / 'database').mkdir(exist_ok=True)
    run([PHP, 'artisan', 'app:export-starter-content', str(STAGE / 'database/starter-content.sql.gz')], BACKEND)
    token = write_env()
    target = make_zip(update)

    size = target.stat().st_size / 1024 / 1024
    print(f'\nPackage ready: {target} ({size:.1f} MB)')
    print('Keep it private: the .env inside contains new secret keys.')
    print(f'Setup page after upload: https://dio.lk/install?token={token}')
    (DEPLOY / 'SETUP-ADDRESS.txt').write_text(f'https://dio.lk/install?token={token}\n', encoding='utf-8')


if __name__ == '__main__':
    sys.exit(main())
