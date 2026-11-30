<?php

namespace App\Services\Payments;

use App\Models\Customer;
use App\Models\Invoice;

/**
 * PayHere (Sri Lanka) hosted checkout. Card details are entered on PayHere's own page;
 * this site never sees them. Keys are in .env; sandbox until PAYHERE_SANDBOX=false.
 */
final class PayHere
{
    public static function isConfigured(): bool
    {
        return filled(config('services.payhere.merchant_id')) && filled(config('services.payhere.merchant_secret'));
    }

    public static function checkoutUrl(): string
    {
        return config('services.payhere.sandbox') ? 'https://sandbox.payhere.lk/pay/checkout' : 'https://www.payhere.lk/pay/checkout';
    }

    private static function secretHash(): string
    {
        return strtoupper(md5((string) config('services.payhere.merchant_secret')));
    }

    public static function amount(Invoice $invoice): string
    {
        return number_format((float) $invoice->amount, 2, '.', '');
    }

    /** @return array<string, string> fields for the form that is posted to PayHere */
    public static function checkoutFields(Invoice $invoice, Customer $customer): array
    {
        $merchant = (string) config('services.payhere.merchant_id');
        $front = rtrim((string) config('app.frontend_url'), '/');
        [$first, $last] = array_pad(explode(' ', trim($customer->name), 2), 2, '-');

        return [
            'merchant_id' => $merchant,
            'return_url' => "{$front}/portal/invoices?paid={$invoice->number}",
            'cancel_url' => "{$front}/portal/invoices",
            'notify_url' => rtrim((string) config('app.url'), '/').'/api/v1/payments/payhere/notify',
            'order_id' => $invoice->number,
            'items' => mb_substr($invoice->title, 0, 100),
            'currency' => $invoice->currency,
            'amount' => self::amount($invoice),
            'first_name' => $first,
            'last_name' => $last,
            'email' => $customer->email,
            'phone' => $customer->phone ?: '0000000000',
            'address' => $customer->company,
            'city' => 'Colombo',
            'country' => 'Sri Lanka',
            'hash' => strtoupper(md5($merchant.$invoice->number.self::amount($invoice).$invoice->currency.self::secretHash())),
        ];
    }

    /** Checks the signature PayHere sends with its server-to-server notification. */
    public static function verify(array $n): bool
    {
        $expected = strtoupper(md5(
            ($n['merchant_id'] ?? '').($n['order_id'] ?? '').($n['payhere_amount'] ?? '').($n['payhere_currency'] ?? '').($n['status_code'] ?? '').self::secretHash()
        ));

        return self::isConfigured()
            && hash_equals((string) config('services.payhere.merchant_id'), (string) ($n['merchant_id'] ?? ''))
            && hash_equals($expected, strtoupper((string) ($n['md5sig'] ?? '')));
    }
}
