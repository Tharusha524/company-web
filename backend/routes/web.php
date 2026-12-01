<?php

use App\Http\Controllers\InstallController;
use Illuminate\Support\Facades\Route;

// Setup and updates without a terminal (needs DEPLOY_TOKEN from .env in the address).
// The public website pages are in routes/site.php (no session, no cookies).
Route::get('/install', [InstallController::class, 'show'])->name('install.show');
Route::post('/install', [InstallController::class, 'run'])->name('install.run');
