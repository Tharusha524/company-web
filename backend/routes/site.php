<?php

use App\Http\Controllers\SitemapController;
use App\Http\Controllers\SpaController;
use Illuminate\Support\Facades\Route;

/*
| Public website routes without the "web" middleware group: visitors get no session and
| no cookies. Files in public/ (assets, images, uploads) are served directly by the web server.
*/

Route::get('/sitemap.xml', [SitemapController::class, 'sitemap']);
Route::get('/robots.txt', [SitemapController::class, 'robots']);

// Every other address is a website page: the React app, with its Google tags filled in.
Route::get('/{any?}', SpaController::class)->where('any', '^(?!api/|sanctum/|storage/|install|up$).*$');
