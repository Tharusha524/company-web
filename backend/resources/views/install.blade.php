<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>DIO website — setup</title>
    <style>
        body { font-family: system-ui, Segoe UI, Arial, sans-serif; background: #f4f7f9; color: #1c2733; margin: 0; padding: 32px 16px; }
        main { max-width: 760px; margin: 0 auto; }
        h1 { color: #1A3857; margin: 0 0 4px; } h2 { color: #1A3857; font-size: 18px; margin: 0 0 12px; }
        .card { background: #fff; border: 1px solid #dbe2e8; border-radius: 14px; padding: 20px; margin: 16px 0; }
        table { width: 100%; border-collapse: collapse; font-size: 14px; } td { padding: 7px 4px; border-bottom: 1px solid #eef2f5; vertical-align: top; }
        .ok { color: #0f8a5f; font-weight: 700; } .no { color: #c0392b; font-weight: 700; } .muted { color: #5b6875; font-size: 13px; }
        button { background: #28A2A2; color: #fff; border: 0; border-radius: 999px; padding: 10px 20px; font-weight: 700; font-size: 15px; cursor: pointer; }
        input { width: 100%; box-sizing: border-box; padding: 10px; border: 1px solid #dbe2e8; border-radius: 8px; margin: 4px 0 12px; font-size: 15px; }
        pre { white-space: pre-wrap; word-break: break-all; background: #0f2236; color: #e3f4f4; padding: 14px; border-radius: 10px; font-size: 13px; }
        .warn { background: #fdf3e1; border-color: #ecd3a5; }
    </style>
</head>
<body>
<main>
    <h1>DIO website — setup &amp; updates</h1>
    <p class="muted">Keep this address private. When everything is green, remove DEPLOY_TOKEN from .env to switch this page off (add it back for the next update).</p>

    @if ($result)
        <div class="card"><h2>Result</h2><pre>{{ implode("\n", $result) }}</pre></div>
    @endif

    <div class="card">
        <h2>Health check</h2>
        <table>
            @foreach ($checks as $c)
                <tr><td>{{ $c['label'] }}</td><td class="{{ $c['ok'] ? 'ok' : 'no' }}">{{ $c['ok'] ? '✔' : '✘' }}</td><td class="muted">{{ $c['detail'] }}</td></tr>
            @endforeach
        </table>
    </div>

    <div class="card">
        <h2>1. Update the database</h2>
        <p class="muted">Run this after the first upload and after every update. It adds new tables and settings; nothing you edited is overwritten. Take a backup first (Admin → Backups).</p>
        <form method="post" action="{{ route('install.run') }}">
            @csrf
            <input type="hidden" name="token" value="{{ $token }}">
            <input type="hidden" name="action" value="update">
            <button type="submit">Update database</button>
        </form>
    </div>

    <div class="card">
        <h2>2. Create the first admin (only once)</h2>
        <p class="muted">Creates the owner account (super admin) and sends a link to set the password. Two-step sign-in is set up on first login.</p>
        <form method="post" action="{{ route('install.run') }}">
            @csrf
            <input type="hidden" name="token" value="{{ $token }}">
            <input type="hidden" name="action" value="admin">
            <label>Full name<input name="name" required maxlength="150"></label>
            <label>Email<input name="email" type="email" required maxlength="191"></label>
            <button type="submit">Create admin</button>
        </form>
    </div>
</main>
</body>
</html>
