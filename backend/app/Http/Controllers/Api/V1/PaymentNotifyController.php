<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Mail\PortalNotice;
use App\Models\Invoice;
use App\Models\Payment;
use App\Services\Payments\PayHere;
use App\Services\Support\TicketService;
use App\Support\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/** PayHere's server-to-server payment notification. Only a correctly signed message changes anything. */
class PaymentNotifyController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $n = $request->only(['merchant_id', 'order_id', 'payment_id', 'payhere_amount', 'payhere_currency', 'status_code', 'md5sig', 'method', 'status_message']);
        if (! PayHere::verify($n)) {
            Log::warning('PayHere notification with a bad signature was ignored', ['order_id' => $n['order_id'] ?? null]);

            return response('', 400);
        }

        $invoice = Invoice::where('number', $n['order_id'])->with('customer')->first();
        if (! $invoice) {
            return response('', 404);
        }

        $status = match ((string) $n['status_code']) {
            '2' => 'success', '0' => 'pending', '-1' => 'cancelled', default => 'failed',
        };
        $amountOk = $n['payhere_amount'] === PayHere::amount($invoice) && $n['payhere_currency'] === $invoice->currency;

        $paidNow = DB::transaction(function () use ($invoice, $n, $status, $amountOk) {
            // The same notification can arrive twice: record it once.
            $payment = Payment::firstOrCreate(
                ['gateway' => 'payhere', 'reference' => (string) ($n['payment_id'] ?? '')],
                ['invoice_id' => $invoice->id, 'amount' => $n['payhere_amount'], 'currency' => $n['payhere_currency'], 'status' => $status,
                    'payload' => collect($n)->except('md5sig')->all()],
            );
            $payment->update(['status' => $status]);

            if ($status === 'success' && $amountOk && $invoice->status === 'unpaid') {
                $invoice->update(['status' => 'paid', 'paid_at' => now()]);

                return true;
            }

            return false;
        });

        if ($paidNow) {
            ActivityLogger::log('invoice_paid', $invoice, "Invoice {$invoice->number} paid online", ['payment_id' => $n['payment_id'] ?? null]);
            try {
                $lines = ["Invoice **{$invoice->number}** — {$invoice->title}", 'Amount: '.$invoice->currency.' '.number_format((float) $invoice->amount, 2), 'PayHere reference: '.($n['payment_id'] ?? '')];
                Mail::to($invoice->customer->email)->queue(new PortalNotice("Payment received — {$invoice->number}", 'Thank you for your payment', $lines, 'View invoices', TicketService::front('/portal/invoices')));
                if ($staff = TicketService::staffEmails()) {
                    Mail::to($staff)->queue(new PortalNotice("Online payment: {$invoice->number}", "{$invoice->customer->company} paid online", $lines));
                }
            } catch (\Throwable $e) {
                report($e);
            }
        } elseif ($status === 'success' && ! $amountOk) {
            Log::warning('PayHere amount did not match the invoice', ['invoice' => $invoice->number, 'paid' => $n['payhere_amount']]);
        }

        return response('', 200);
    }
}
