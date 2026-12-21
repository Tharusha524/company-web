<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // SMS alerts to staff (Admin → Settings → SMS alerts). SMS_DRIVER=log writes to the log instead.
    'sms' => [
        'driver' => env('SMS_DRIVER', 'log'),
        'notifylk' => [
            'user_id' => env('NOTIFYLK_USER_ID'),
            'api_key' => env('NOTIFYLK_API_KEY'),
            'sender_id' => env('NOTIFYLK_SENDER_ID'),
        ],
    ],

    // Online payments (PayHere, Sri Lanka). Sandbox until PAYHERE_SANDBOX=false.
    'payhere' => [
        'merchant_id' => env('PAYHERE_MERCHANT_ID'),
        'merchant_secret' => env('PAYHERE_MERCHANT_SECRET'),
        'sandbox' => env('PAYHERE_SANDBOX', true),
        'currency' => env('PAYHERE_CURRENCY', 'LKR'),
    ],

    // AI chat assistant and admin writing help (Claude API). Off until ANTHROPIC_API_KEY is set.
    // Claude Haiku 5.5 = the lowest-cost Claude model, chosen by DIO to keep costs low.
    // AI for the website chat, the WhatsApp bot and admin writing help.
    // AI_PROVIDER: "claude" or "gemini"; empty = whichever key is filled in (Claude first).
    'ai' => [
        'provider' => env('AI_PROVIDER', ''),
    ],

    'anthropic' => [
        'key' => env('ANTHROPIC_API_KEY'),
        'model' => env('ANTHROPIC_MODEL', 'claude-haiku-5-5'),
    ],

    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_MODEL', 'gemini-flash-lite-latest'),
    ],

    // Google star rating and reviews on the website (Places API). Off until both are filled in.
    'google_places' => [
        'key' => env('GOOGLE_PLACES_API_KEY'),
        'place_id' => env('GOOGLE_PLACE_ID'),
    ],

    // Newsletter emails sent per minute (hosting companies limit this).
    'newsletter' => [
        'per_minute' => (int) env('NEWSLETTER_PER_MINUTE', 20),
    ],

    // WhatsApp Cloud API (Meta). The bot stays off until all four values are filled in.
    'whatsapp' => [
        'token' => env('WHATSAPP_TOKEN'),
        'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'),
        'app_secret' => env('WHATSAPP_APP_SECRET'),
        'verify_token' => env('WHATSAPP_VERIFY_TOKEN'),
        'graph_version' => env('WHATSAPP_GRAPH_VERSION', 'v23.0'),
    ],

];
