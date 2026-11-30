<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Mail\PortalNotice;
use App\Models\Customer;
use App\Models\CustomerDocument;
use App\Models\CustomerSystem;
use App\Models\Invoice;
use App\Models\Payment;
use App\Services\Payments\PayHere;
use App\Services\Submissions\PrivateFileStore;
use App\Services\Support\TicketService;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Customer accounts for the portal, with their systems, documents and invoices. */
class CustomersController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('customers.manage');
        $search = trim((string) $request->query('search', ''));
        $items = Customer::query()
            ->withCount(['systems', 'tickets as open_tickets_count' => fn ($q) => $q->where('status', '!=', 'closed'), 'invoices as unpaid_count' => fn ($q) => $q->where('status', 'unpaid')])
            ->when($search !== '', function ($q) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $q->where(fn ($w) => $w->where('company', 'like', $like)->orWhere('name', 'like', $like)->orWhere('email', 'like', $like));
            })
            ->orderBy('company')
            ->limit(500)
            ->get();

        return response()->json(['data' => $items->map(fn (Customer $c) => $this->summary($c) + [
            'systems_count' => $c->systems_count, 'open_tickets' => $c->open_tickets_count, 'unpaid_invoices' => $c->unpaid_count,
        ])]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('customers.manage');
        $data = $this->validated($request);
        $customer = Customer::create($data);
        Password::broker('customers')->sendResetLink(['email' => $customer->email]);
        ActivityLogger::log('customer_created', $customer, "Customer added: {$customer->company} (invitation emailed)");

        return response()->json(['data' => $this->detail($customer)], 201);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('customers.manage');

        return response()->json(['data' => $this->detail(Customer::findOrFail($id))]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('customers.manage');
        $customer = Customer::findOrFail($id);
        $data = $this->validated($request, $customer);
        $customer->update($data);
        ActivityLogger::log('customer_updated', $customer, "Customer updated: {$customer->company}");

        return response()->json(['data' => $this->detail($customer)]);
    }

    public function invite(int $id): JsonResponse
    {
        Gate::authorize('customers.manage');
        $customer = Customer::findOrFail($id);
        abort_unless($customer->is_active, 422, 'Switch the account on first.');
        Password::broker('customers')->sendResetLink(['email' => $customer->email]);

        return response()->json(['message' => 'A link to set the password was emailed.']);
    }

    /* ---------------- Systems ---------------- */

    public function saveSystem(Request $request, int $id, ?int $systemId = null): JsonResponse
    {
        Gate::authorize('customers.manage');
        $customer = Customer::findOrFail($id);
        $data = $request->validate([
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'name' => ['required', 'string', 'max:150'],
            'plan' => ['nullable', 'string', 'max:100'],
            'starts_on' => ['nullable', 'date_format:Y-m-d'],
            'renews_on' => ['nullable', 'date_format:Y-m-d'],
            'status' => ['required', Rule::in(['active', 'expired', 'suspended'])],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);
        $data = array_map(fn ($v) => is_string($v) ? strip_tags($v) : $v, $data);
        $systemId
            ? CustomerSystem::where('customer_id', $customer->id)->findOrFail($systemId)->update($data)
            : $customer->systems()->create($data);

        return response()->json(['data' => $this->detail($customer)]);
    }

    public function deleteSystem(int $id, int $systemId): JsonResponse
    {
        Gate::authorize('customers.manage');
        CustomerSystem::where('customer_id', $id)->findOrFail($systemId)->delete();

        return response()->json(['data' => $this->detail(Customer::findOrFail($id))]);
    }

    /* ---------------- Documents ---------------- */

    public function uploadDocument(Request $request, int $id): JsonResponse
    {
        Gate::authorize('customers.manage');
        $customer = Customer::findOrFail($id);
        $data = $request->validate(['title' => ['required', 'string', 'max:191'], 'file' => ['required', 'file', 'max:20480']]);
        try {
            $file = PrivateFileStore::store($request->file('file'), 'customer-documents', PrivateFileStore::ATTACHMENTS);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => ['file' => [$e->getMessage()]]], 422);
        }
        $customer->documents()->create([
            'title' => strip_tags($data['title']), 'path' => $file['path'], 'original_name' => $file['original_name'],
            'mime' => $file['mime'], 'size' => $file['size'], 'uploaded_by' => $request->user()->id,
        ]);
        ActivityLogger::log('customer_document_added', $customer, "Document shared with {$customer->company}: {$data['title']}");

        return response()->json(['data' => $this->detail($customer)], 201);
    }

    public function deleteDocument(int $id, int $docId): JsonResponse
    {
        Gate::authorize('customers.manage');
        $doc = CustomerDocument::where('customer_id', $id)->findOrFail($docId);
        PrivateFileStore::delete($doc->path);
        $doc->delete();

        return response()->json(['data' => $this->detail(Customer::findOrFail($id))]);
    }

    public function downloadDocument(int $id, int $docId): StreamedResponse
    {
        Gate::authorize('customers.manage');
        $doc = CustomerDocument::where('customer_id', $id)->findOrFail($docId);
        abort_unless(Storage::disk('local')->exists($doc->path), 404);

        return Storage::disk('local')->download($doc->path, $doc->original_name, ['Cache-Control' => 'no-store, private']);
    }

    /* ---------------- Invoices ---------------- */

    public function createInvoice(Request $request, int $id): JsonResponse
    {
        Gate::authorize('customers.manage');
        $customer = Customer::findOrFail($id);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:191'],
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.description' => ['required', 'string', 'max:300'],
            'items.*.quantity' => ['required', 'numeric', 'min:0.01', 'max:100000'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0', 'max:1000000000'],
            'due_on' => ['nullable', 'date_format:Y-m-d'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'notify' => ['boolean'],
        ]);
        $items = array_map(fn ($i) => ['description' => strip_tags($i['description']), 'quantity' => (float) $i['quantity'], 'unit_price' => round((float) $i['unit_price'], 2)], $data['items']);
        $amount = round(array_sum(array_map(fn ($i) => $i['quantity'] * $i['unit_price'], $items)), 2);

        $invoice = DB::transaction(fn () => $customer->invoices()->create([
            'number' => Invoice::nextNumber(), 'title' => strip_tags($data['title']), 'items' => $items, 'amount' => $amount,
            'currency' => (string) config('services.payhere.currency', 'LKR'), 'due_on' => $data['due_on'] ?? null,
            'status' => 'unpaid', 'notes' => isset($data['notes']) ? strip_tags($data['notes']) : null,
        ]));
        ActivityLogger::log('invoice_created', $invoice, "Invoice {$invoice->number} for {$customer->company}");

        if ($data['notify'] ?? true) {
            try {
                Mail::to($customer->email)->queue(new PortalNotice(
                    "New invoice {$invoice->number} — DIO Solutions", 'You have a new invoice',
                    array_values(array_filter(["**{$invoice->title}**", 'Amount: '.$invoice->currency.' '.number_format($amount, 2), $invoice->due_on ? 'Please pay by '.$invoice->due_on->format('j F Y').'.' : '', PayHere::isConfigured() ? 'You can pay online by card in the customer portal.' : ''])),
                    'View the invoice', TicketService::front('/portal/invoices'),
                ));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return response()->json(['data' => $this->detail($customer)], 201);
    }

    public function updateInvoice(Request $request, int $id, int $invoiceId): JsonResponse
    {
        Gate::authorize('customers.manage');
        $invoice = Invoice::where('customer_id', $id)->findOrFail($invoiceId);
        $data = $request->validate(['status' => ['required', Rule::in(['unpaid', 'paid', 'cancelled'])], 'reference' => ['nullable', 'string', 'max:100']]);

        if ($data['status'] === 'paid' && $invoice->status !== 'paid') {
            // Paid by bank transfer or cash: recorded by staff.
            Payment::create(['invoice_id' => $invoice->id, 'gateway' => 'manual', 'reference' => $data['reference'] ?? null, 'amount' => $invoice->amount, 'currency' => $invoice->currency, 'status' => 'success', 'payload' => ['recorded_by' => $request->user()->id]]);
            $invoice->update(['status' => 'paid', 'paid_at' => now()]);
        } else {
            $invoice->update(['status' => $data['status'], 'paid_at' => $data['status'] === 'paid' ? $invoice->paid_at : null]);
        }
        ActivityLogger::log('invoice_'.$data['status'], $invoice, "Invoice {$invoice->number} marked {$data['status']}");

        return response()->json(['data' => $this->detail(Customer::findOrFail($id))]);
    }

    /* ---------------------------------------------------------------- */

    private function validated(Request $request, ?Customer $customer = null): array
    {
        $data = $request->validate([
            'company' => ['required', 'string', 'max:191'],
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email:rfc', 'max:191', Rule::unique('customers', 'email')->ignore($customer?->id)],
            'phone' => ['nullable', 'string', 'regex:/^\+?[0-9()\-\s]{7,20}$/'],
            'is_active' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ]);
        $data['email'] = mb_strtolower($data['email']);

        return array_map(fn ($v) => is_string($v) ? strip_tags($v) : $v, $data);
    }

    /** @return array<string, mixed> */
    private function summary(Customer $c): array
    {
        return [
            'id' => $c->id, 'company' => $c->company, 'name' => $c->name, 'email' => $c->email, 'phone' => $c->phone,
            'is_active' => $c->is_active, 'has_password' => $c->password !== null, 'last_login_at' => $c->last_login_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(Customer $c): array
    {
        $c->load(['systems.product:id,name', 'documents', 'invoices', 'tickets' => fn ($q) => $q->limit(20), 'bookings' => fn ($q) => $q->where('type', 'training')->limit(20)]);

        return $this->summary($c) + [
            'notes' => $c->notes,
            'systems' => $c->systems->map(fn ($s) => ['id' => $s->id, 'product_id' => $s->product_id, 'product' => $s->product?->name, 'name' => $s->name, 'plan' => $s->plan, 'starts_on' => $s->starts_on?->toDateString(), 'renews_on' => $s->renews_on?->toDateString(), 'status' => $s->status, 'notes' => $s->notes]),
            'documents' => $c->documents->map(fn ($d) => ['id' => $d->id, 'title' => $d->title, 'original_name' => $d->original_name, 'size' => $d->size, 'created_at' => $d->created_at->toIso8601String()]),
            'invoices' => $c->invoices->map(fn ($i) => ['id' => $i->id, 'number' => $i->number, 'title' => $i->title, 'amount' => (float) $i->amount, 'currency' => $i->currency, 'due_on' => $i->due_on?->toDateString(), 'status' => $i->status, 'paid_at' => $i->paid_at?->toIso8601String()]),
            'tickets' => $c->tickets->map(fn ($t) => ['id' => $t->id, 'subject' => $t->subject, 'status' => $t->status, 'priority' => $t->priority, 'last_reply_at' => $t->last_reply_at?->toIso8601String()]),
            'trainings' => $c->bookings->map(fn ($b) => ['id' => $b->id, 'starts_at' => $b->starts_at->toIso8601String(), 'status' => $b->status, 'mode' => $b->mode]),
        ];
    }
}
