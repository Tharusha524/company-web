<?php

namespace Tests\Feature;

use App\Mail\PortalNotice;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\User;
use App\Notifications\CustomerSetPassword;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Customer portal, support tickets, invoices with PayHere, training booking and the help centre. */
class Stage3PortalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        Storage::fake('local');
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/portal']);
        $this->travelTo(CarbonImmutable::parse('2026-12-07 08:00', config('app.timezone')));
    }

    private function staff(string $role = 'support_manager'): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        // Staff and customers sign in with different guards; reset the cached request guard between them.
        $this->app['auth']->forgetGuards();
        $this->flushSession();
        $this->actingAs($user = $user->fresh(), 'web');

        return $user;
    }

    private function customer(string $email = 'owner@silva.lk'): Customer
    {
        return Customer::create(['company' => 'Silva Stores', 'name' => 'Kamal Silva', 'email' => $email, 'phone' => '0771234567', 'password' => 'Portal-pass-123', 'is_active' => true]);
    }

    private function asCustomer(Customer $c): void
    {
        $this->app['auth']->forgetGuards();
        $this->flushSession();
        $this->actingAs($c->fresh(), 'customer');
    }

    public function test_staff_invite_customer_who_sets_a_password_and_signs_in(): void
    {
        Notification::fake();
        $this->staff('hr_manager');
        $this->postJson('/api/v1/admin/customers', [])->assertForbidden();

        $this->staff();
        $id = $this->postJson('/api/v1/admin/customers', ['company' => 'Perera Mart', 'name' => 'Nimal Perera', 'email' => 'NIMAL@perera.lk', 'phone' => '0712345678', 'is_active' => true])
            ->assertCreated()->assertJsonPath('data.has_password', false)->json('data.id');
        $customer = Customer::find($id);
        $this->assertSame('nimal@perera.lk', $customer->email);

        $token = null;
        Notification::assertSentTo($customer, CustomerSetPassword::class, function ($n) use (&$token) {
            $token = $n->token;

            return $n->invitation === true;
        });

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/portal/reset-password', ['token' => $token, 'email' => 'nimal@perera.lk', 'password' => 'short', 'password_confirmation' => 'short'])->assertUnprocessable();
        $this->postJson('/api/v1/portal/reset-password', ['token' => $token, 'email' => 'nimal@perera.lk', 'password' => 'Better-pass-2026', 'password_confirmation' => 'Better-pass-2026'])->assertOk();

        $this->postJson('/api/v1/portal/login', ['email' => 'nimal@perera.lk', 'password' => 'wrong-password'])->assertUnprocessable();
        $this->postJson('/api/v1/portal/login', ['email' => 'nimal@perera.lk', 'password' => 'Better-pass-2026'])->assertOk()->assertJsonPath('data.company', 'Perera Mart');
        $this->getJson('/api/v1/portal/me')->assertOk();
        // A customer is not staff: the admin stays closed.
        $this->getJson('/api/v1/admin/me')->assertUnauthorized();
    }

    public function test_switched_off_customers_cannot_sign_in_and_forgot_password_reveals_nothing(): void
    {
        $c = $this->customer();
        $c->update(['is_active' => false]);
        $this->postJson('/api/v1/portal/login', ['email' => $c->email, 'password' => 'Portal-pass-123'])->assertUnprocessable();
        $this->postJson('/api/v1/portal/forgot-password', ['email' => 'nobody@x.lk'])->assertOk()->assertJsonPath('message', fn ($m) => str_contains($m, 'If this email'));

        $this->actingAs($c->fresh(), 'customer');
        $this->getJson('/api/v1/portal/dashboard')->assertForbidden();
    }

    public function test_customers_only_ever_see_their_own_things(): void
    {
        $mine = $this->customer();
        $other = $this->customer('other@x.lk');
        $this->staff();
        $this->postJson("/api/v1/admin/customers/{$other->id}/systems", ['name' => 'Payroll — HQ', 'status' => 'active', 'product_id' => Product::where('slug', 'payroll')->value('id')])->assertOk();
        $this->postJson("/api/v1/admin/customers/{$other->id}/invoices", ['title' => 'Annual support', 'items' => [['description' => 'Support 2027', 'quantity' => 1, 'unit_price' => 50000]]])->assertCreated();
        $this->post("/api/v1/admin/customers/{$other->id}/documents", ['title' => 'Agreement', 'file' => UploadedFile::fake()->createWithContent('a.pdf', "%PDF-1.4\n%%EOF")])->assertCreated();
        $docId = $other->documents()->value('id');
        $invoiceId = $other->invoices()->value('id');

        $this->asCustomer($mine);
        $this->getJson('/api/v1/portal/systems')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/portal/invoices')->assertOk()->assertJsonCount(0, 'data');
        $this->get("/api/v1/portal/documents/{$docId}/download")->assertNotFound();
        $this->postJson("/api/v1/portal/invoices/{$invoiceId}/pay")->assertNotFound();

        $this->asCustomer($other);
        $this->getJson('/api/v1/portal/dashboard')->assertOk()->assertJsonPath('data.unpaid.total', 50000)->assertJsonPath('data.systems.0.name', 'Payroll — HQ');
        $this->get("/api/v1/portal/documents/{$docId}/download")->assertOk();
    }

    public function test_support_ticket_conversation_with_internal_notes(): void
    {
        $c = $this->customer();
        $this->asCustomer($c);
        $ticketId = $this->post('/api/v1/portal/tickets', [
            'subject' => 'Printer not printing bills', 'priority' => 'high', 'product' => 'supermarket-pos',
            'body' => 'Since this morning the receipt printer does not print.', 'attachment' => UploadedFile::fake()->image('photo.jpg'),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('data.status', 'open')->json('data.id');
        Mail::assertQueued(PortalNotice::class, fn ($m) => str_contains($m->subjectLine, 'New support ticket'));
        $this->post('/api/v1/portal/tickets', ['subject' => 'Bad file', 'priority' => 'low', 'body' => 'Here is a program file.', 'attachment' => UploadedFile::fake()->create('virus.exe', 10)], ['Accept' => 'application/json'])
            ->assertUnprocessable();

        $staff = $this->staff();
        $this->getJson('/api/v1/admin/tickets')->assertOk()->assertJsonPath('data.0.id', $ticketId);
        $this->postJson("/api/v1/admin/tickets/{$ticketId}/reply", ['body' => 'Customer sounds upset — call first', 'internal' => true])->assertOk()->assertJsonPath('status', null);
        $this->postJson("/api/v1/admin/tickets/{$ticketId}/reply", ['body' => 'Please restart the printer and check the cable.'])
            ->assertOk()->assertJsonPath('data.status', 'answered')->assertJsonPath('data.assigned_to', $staff->id);
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo($c->email) && str_contains($m->subjectLine, 'Reply to your support request'));

        $this->asCustomer($c);
        $messages = $this->getJson("/api/v1/portal/tickets/{$ticketId}")->assertOk()->json('data.messages');
        $this->assertCount(2, $messages); // the internal note is never shown to the customer
        $this->assertSame('dio', $messages[1]['from']);
        $this->postJson("/api/v1/portal/tickets/{$ticketId}/reply", ['body' => 'It works now, thank you!'])->assertOk()->assertJsonPath('data.status', 'open');
        $this->postJson("/api/v1/portal/tickets/{$ticketId}/close")->assertOk()->assertJsonPath('data.status', 'closed');
        $this->get("/api/v1/portal/tickets/{$ticketId}/messages/".$messages[0]['id'].'/attachment')->assertOk();

        $this->asCustomer($this->customer('other@x.lk'));
        $this->getJson("/api/v1/portal/tickets/{$ticketId}")->assertNotFound();
    }

    public function test_invoice_paid_online_with_payhere_only_when_the_signature_is_right(): void
    {
        $c = $this->customer();
        $this->staff();
        $this->postJson("/api/v1/admin/customers/{$c->id}/invoices", ['title' => 'POS licence', 'due_on' => '2026-12-31', 'items' => [
            ['description' => 'Licence', 'quantity' => 2, 'unit_price' => 25000], ['description' => 'Setup', 'quantity' => 1, 'unit_price' => 5000.5],
        ]])->assertCreated()->assertJsonPath('data.invoices.0.amount', 55000.5)->assertJsonPath('data.invoices.0.number', 'INV-2026-0001');
        $invoice = Invoice::first();

        $this->asCustomer($c);
        $this->postJson("/api/v1/portal/invoices/{$invoice->id}/pay")->assertUnprocessable(); // not set up yet

        config(['services.payhere.merchant_id' => '1211149', 'services.payhere.merchant_secret' => 'secret-xyz']);
        $fields = $this->postJson("/api/v1/portal/invoices/{$invoice->id}/pay")->assertOk()->json('data.fields');
        $this->assertSame('55000.50', $fields['amount']);
        $this->assertSame(strtoupper(md5('1211149INV-2026-000155000.50LKR'.strtoupper(md5('secret-xyz')))), $fields['hash']);

        $notify = fn (string $amount, string $code, ?string $sig = null) => ['merchant_id' => '1211149', 'order_id' => 'INV-2026-0001', 'payment_id' => '320025071278', 'payhere_amount' => $amount, 'payhere_currency' => 'LKR', 'status_code' => $code,
            'md5sig' => $sig ?? strtoupper(md5('1211149INV-2026-0001'.$amount.'LKR'.$code.strtoupper(md5('secret-xyz'))))];

        $this->post('/api/v1/payments/payhere/notify', $notify('55000.50', '2', 'FORGED'))->assertStatus(400);
        $this->post('/api/v1/payments/payhere/notify', $notify('1.00', '2'))->assertOk();
        $this->assertSame('unpaid', $invoice->fresh()->status); // wrong amount
        $this->post('/api/v1/payments/payhere/notify', $notify('55000.50', '2'))->assertOk();
        $this->post('/api/v1/payments/payhere/notify', $notify('55000.50', '2'))->assertOk(); // sent twice
        $this->assertSame('paid', $invoice->fresh()->status);
        $this->assertSame(1, $invoice->payments()->count());
        Mail::assertQueued(PortalNotice::class, fn ($m) => str_contains($m->subjectLine, 'Payment received'));
    }

    public function test_customer_books_and_cancels_training_on_the_shared_calendar(): void
    {
        $c = $this->customer();
        $this->asCustomer($c);
        $slots = $this->getJson('/api/v1/portal/trainings')->assertOk()->json('slots.days');
        $this->assertSame('2026-12-08', $slots[0]['date']);

        $id = $this->postJson('/api/v1/portal/trainings', ['date' => '2026-12-08', 'time' => '10:00', 'mode' => 'onsite', 'product' => 'erp'])->assertCreated()->json('data.id');
        $this->postJson('/api/v1/portal/trainings', ['date' => '2026-12-08', 'time' => '10:00', 'mode' => 'online'])->assertUnprocessable();
        // The same time is no longer offered for demos either.
        $this->assertNotContains('10:00', $this->getJson('/api/v1/booking/slots')->json('data.days.0.slots'));

        $this->staff('administrator');
        $this->getJson('/api/v1/admin/bookings')->assertOk()->assertJsonPath('data.0.type', 'training');

        $this->asCustomer($c);
        $this->postJson("/api/v1/portal/trainings/{$id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');
    }

    public function test_help_articles_are_edited_in_the_admin_and_found_on_the_website(): void
    {
        $this->staff('content_manager');
        $this->postJson('/api/v1/admin/content/help', [
            'title' => ['en' => 'How to print the daily sales report'], 'slug' => 'print-daily-sales-report', 'summary' => ['en' => 'Step-by-step guide.'],
            'body' => ['en' => '<p>Open <strong>Reports</strong><script>alert(1)</script></p>'], 'product_id' => Product::where('slug', 'supermarket-pos')->value('id'),
            'status' => 'published',
        ])->assertCreated();
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);

        $this->getJson('/api/v1/help')->assertOk()->assertJsonPath('data.0.slug', 'print-daily-sales-report')->assertJsonPath('products.0.slug', 'supermarket-pos');
        $body = $this->getJson('/api/v1/help/print-daily-sales-report')->assertOk()->json('data.body');
        $this->assertStringNotContainsString('<script', $body);
        $this->getJson('/api/v1/help?search=daily sales')->assertJsonCount(1, 'data');
        $this->assertNotEmpty($this->getJson('/api/v1/search?q=daily sales')->json('data.help'));
    }
}
