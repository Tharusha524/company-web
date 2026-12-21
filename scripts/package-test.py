"""
Builds a TEST version of the website for shared hosting with PHP 8.3, inside a folder of an
address that also holds other projects:  https://anjalee.edusl.net/dio

    python scripts/package-test.py            -> deploy/test-site/ with the files to upload

The real package for dio.lk (scripts/package.py, PHP 8.4) is not affected. Everything happens on
copies in deploy/ (git-ignored, the files contain secret keys):
    1-private-dio-website.zip   extract in /home/<domain>            (settings, code: not public)
    2-public-dio.zip            extract in /home/<domain>/public_html
    3-database.sql.gz           import into a NEW, empty database
"""
import base64
import importlib.util
import os
import secrets
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

DOMAIN, FOLDER = 'anjalee.edusl.net', '/dio'
SITE = f'https://{DOMAIN}{FOLDER}'
PHP = os.environ.get('PHP83', r'E:\dev-tools\php83\php.exe')

spec = importlib.util.spec_from_file_location('package', Path(__file__).with_name('package.py'))
package = importlib.util.module_from_spec(spec)
spec.loader.exec_module(package)
OUT = package.DEPLOY / 'test-site'
HOME = OUT / 'home'                       # the same folders as on the server
PRIVATE, PUBLIC = HOME / 'dio-website', HOME / 'public_html' / 'dio'

HTACCESS = f"""<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteBase {FOLDER}/

    RewriteCond %{{HTTPS}} !=on
    RewriteCond %{{HTTP_HOST}} !^(localhost|127\\.0\\.0\\.1)
    RewriteRule ^ https://%{{HTTP_HOST}}%{{REQUEST_URI}} [L,R=301]

    # Never serve hidden files.
    RewriteRule (^|/)\\. - [F,L]
    # Uploaded files are only files: never run them.
    RewriteRule ^storage/.*\\.(php|phtml|phar|phps?\\d*)$ - [F,L,NC]

    RewriteCond %{{HTTP:Authorization}} .
    RewriteRule .* - [E=HTTP_AUTHORIZATION:%{{HTTP:Authorization}}]

    RewriteCond %{{REQUEST_FILENAME}} !-d
    RewriteCond %{{REQUEST_URI}} (.+)/$
    RewriteRule ^ %1 [L,R=301]

    RewriteCond %{{REQUEST_FILENAME}} !-d
    RewriteCond %{{REQUEST_FILENAME}} !-f
    RewriteRule ^ index.php [L]
</IfModule>
"""


def edit(file, *changes):
    """Changes the copy; stops when the original text is no longer there."""
    p = PRIVATE / file
    s = p.read_text(encoding='utf-8')
    for old, new in changes:
        if s.count(old) != 1:
            sys.exit(f'{file}: expected once, found {s.count(old)} times: {old}')
        s = s.replace(old, new)
    p.write_text(s, encoding='utf-8', newline='\n')


def fit_backend():
    # The public files live in public_html/dio, the rest outside public_html.
    edit('bootstrap/app.php',
         ('return Application::configure', '$app = Application::configure'),
         ('    })->create();', "    })->create();\n\nif (is_dir($public = dirname(__DIR__, 2).'/public_html/dio')) {\n    $app->usePublicPath($public);\n}\n\nreturn $app;"))
    # Uploads are saved in the public folder itself (no shortcut link needed on shared hosting).
    edit('config/filesystems.php', ("'root' => storage_path('app/public')", "'root' => public_path('storage')"),
         ("public_path('storage') => storage_path('app/public'),", ''))
    edit('app/Http/Controllers/Api/V1/Admin/BackupController.php', ("storage_path('app/public')", "public_path('storage')"))
    edit('app/Http/Controllers/InstallController.php',
         ("'PHP version 8.4 or newer'", "'PHP version 8.3 or newer'"), ("PHP_VERSION, '8.4.0'", "PHP_VERSION, '8.3.0'"),
         ("                ['storage:link', []],\n", ''), ("'Public files link (/storage)'", "'Uploads folder (/storage)'"))
    # Hidden from Google; and no browser rules that would also touch the other projects' addresses.
    edit('app/Http/Middleware/SecurityHeaders.php',
         ("$h->set('X-Content-Type-Options', 'nosniff');", "$h->set('X-Content-Type-Options', 'nosniff');\n        $h->set('X-Robots-Tag', 'noindex, nofollow');"),
         ('if ($request->isSecure() && app()->isProduction()) {', 'if (false) { // test site: shared address'))


def move_public():
    PUBLIC.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(PRIVATE / 'public', PUBLIC)
    index = (PUBLIC / 'index.php').read_text(encoding='utf-8')
    if index.count("__DIR__.'/../") != 3:
        sys.exit('public/index.php changed: check package-test.py')
    (PUBLIC / 'index.php').write_text(index.replace("__DIR__.'/../", "__DIR__.'/../../dio-website/"), encoding='utf-8', newline='\n')
    (PUBLIC / '.htaccess').write_text(HTACCESS, encoding='utf-8', newline='\n')
    uploads = PRIVATE / 'storage/app/public'
    shutil.copytree(uploads, PUBLIC / 'storage', dirs_exist_ok=True)
    shutil.rmtree(uploads)


def write_env():
    token = secrets.token_hex(24)
    lines = (package.BACKEND / '.env.production.example').read_text(encoding='utf-8').splitlines()
    values = {
        'APP_KEY': 'base64:' + base64.b64encode(secrets.token_bytes(32)).decode(), 'DEPLOY_TOKEN': token,
        'APP_NAME': '"DIO Solutions (test)"', 'APP_URL': SITE, 'FRONTEND_URL': SITE, 'SANCTUM_STATEFUL_DOMAINS': DOMAIN,
        # Own cookie, only inside the folder: signing in here never touches the other projects.
        'SESSION_ENCRYPT': 'true\nSESSION_COOKIE=dio_test_session\nSESSION_PATH=' + FOLDER,
        # No real emails from the test site. Change to smtp and fill in the MAIL_ lines to try emails.
        'MAIL_MAILER': 'log', 'MAIL_FROM_ADDRESS': 'test@example.com',
        'DB_DATABASE': '', 'DB_USERNAME': '', 'DB_PASSWORD': '""',
    }
    out = []
    for line in lines:
        key = line.split('=', 1)[0]
        if key in values and not line.startswith('#'):
            line = f'{key}={values.pop(key)}'
        elif not line.startswith('#') and '=' in line:
            line = line.split('  #', 1)[0].rstrip()
        out.append(line.replace('https://dio.lk', SITE).replace('LIVE server (dio.lk)', f'TEST site ({SITE})'))
    if values:
        sys.exit(f'.env.production.example misses: {list(values)}')
    (PRIVATE / '.env').write_text('\n'.join(out) + '\n', encoding='utf-8', newline='\n')
    return token


def make_zip(folder, target):
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for f in sorted(folder.rglob('*')):
            arc = (Path(folder.name) / f.relative_to(folder)).as_posix()
            if f.is_file():
                z.write(f, arc)
            elif not any(f.iterdir()):
                z.writestr(arc + '/', '')
    print(f'{target.name}: {target.stat().st_size / 1024 / 1024:.1f} MB')


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    PRIVATE.mkdir(parents=True)
    dist = OUT / 'dist'
    env = {**os.environ, 'SITE_FOLDER': FOLDER, 'SITE_OUT': str(dist)}
    subprocess.run('npx tsc -b && npx vite build --config vite.test-site.config.ts --logLevel warn', cwd=package.FRONTEND, check=True, shell=True, env=env)

    package.STAGE = PRIVATE
    package.copy_backend()
    fit_backend()
    # Same packages as the real website, except those that need PHP 8.4: their newest PHP 8.3 version.
    composer = [PHP, package.COMPOSER]
    edit('composer.json', ('"spatie/laravel-translatable": "^6.15"', '"spatie/laravel-translatable": "^6.11"'))
    package.run([*composer, 'config', 'platform.php', '8.3.0'], PRIVATE)
    package.run([*composer, 'update', 'spatie/laravel-translatable', 'symfony/*', '-W', '--no-install', '--no-scripts', '--no-interaction', '--no-progress'], PRIVATE)
    package.run([*composer, 'install', '--no-dev', '--optimize-autoloader', '--no-interaction', '--no-scripts', '--no-progress'], PRIVATE)
    package.run([PHP, 'artisan', 'package:discover'], PRIVATE)

    shutil.copytree(dist, PRIVATE / 'public', dirs_exist_ok=True, ignore=shutil.ignore_patterns('index.html'))
    (PRIVATE / 'resources/spa').mkdir(parents=True, exist_ok=True)
    shutil.copy2(dist / 'index.html', PRIVATE / 'resources/spa/index.html')
    shutil.rmtree(dist)
    move_public()
    package.run([package.PHP, 'artisan', 'app:export-starter-content', str(OUT / '3-database.sql.gz')], package.BACKEND)
    token = write_env()
    make_zip(PRIVATE, OUT / '1-private-dio-website.zip')
    make_zip(PUBLIC, OUT / '2-public-dio.zip')
    (OUT / 'SETUP-ADDRESS.txt').write_text(f'{SITE}/install?token={token}\n', encoding='utf-8')
    print(f'Ready: {OUT}  (keep private: the .env inside zip 1 has secret keys)')


if __name__ == '__main__':
    main()
