<?php

namespace Tests\Feature;

use App\Models\MenuItem;
use App\Models\Page;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Sinhala / Tamil: translations workspace, fallback to English, per-language website texts. */
class Stage2LanguagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        Page::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    private function entry(array $entries, string $startsWith, string $label): array
    {
        foreach ($entries as $e) {
            if (str_starts_with($e['key'], $startsWith) && $e['label'] === $label) {
                return $e;
            }
        }
        $this->fail("No entry {$startsWith} / {$label}");
    }

    public function test_product_text_is_translated_and_untranslated_parts_stay_english(): void
    {
        $this->actingAsRole('hr_manager');
        $this->getJson('/api/v1/admin/translations?area=products&locale=si')->assertForbidden();

        $this->actingAsRole('content_manager');
        $erp = Product::where('slug', 'erp')->first();
        $erp->setTranslation('benefits', 'en', ['Faster billing', 'Live stock'])->save();

        $entries = $this->getJson('/api/v1/admin/translations?area=products&locale=si')->assertOk()->json('data');
        $name = $this->entry($entries, "c|products|{$erp->id}|name", 'Name');
        $benefit = $this->entry($entries, "c|products|{$erp->id}|benefits", 'Benefit #2');
        $this->assertSame('', $name['value']);

        $this->putJson('/api/v1/admin/translations', ['locale' => 'si', 'values' => [
            $name['key'] => 'ERP පද්ධතිය',
            $benefit['key'] => 'සජීවී තොග',
        ]])->assertOk()->assertJsonPath('data.saved', 2);

        $si = $this->getJson('/api/v1/products/erp?lang=si')->assertOk();
        $si->assertJsonPath('data.name', 'ERP පද්ධතිය');
        $si->assertJsonPath('data.benefits', ['Faster billing', 'සජීවී තොග']);
        $this->getJson('/api/v1/products/erp?lang=ta')->assertJsonPath('data.name', 'ERP System');
        $this->getJson('/api/v1/products/erp')->assertJsonPath('data.name', 'ERP System');

        // Progress counter, and an empty value removes the translation again.
        $this->getJson('/api/v1/admin/translations?area=products&locale=si')->assertJsonPath('meta.done', 2);
        $this->putJson('/api/v1/admin/translations', ['locale' => 'si', 'values' => [$name['key'] => '']])->assertOk();
        $this->getJson('/api/v1/products/erp?lang=si')->assertJsonPath('data.name', 'ERP System');
    }

    public function test_page_sections_menus_and_quiz_are_translated(): void
    {
        $this->actingAsRole('content_manager');
        $faq = Page::where('slug', 'faq')->first();
        $question = 'Do you visit our business before starting?';
        $tamil = 'தொடங்குவதற்கு முன் எங்கள் வணிகத்திற்கு வருவீர்களா?';

        $pageEntries = $this->getJson('/api/v1/admin/translations?area=pages&locale=ta')->json('data');
        $entry = collect($pageEntries)->first(fn ($e) => str_starts_with($e['key'], 's|') && $e['en'] === $question);
        $this->putJson('/api/v1/admin/translations', ['locale' => 'ta', 'values' => [$entry['key'] => $tamil]])->assertOk();

        $items = $this->getJson('/api/v1/pages/faq?lang=ta')->assertOk()->json('data.sections.0.data.items');
        $this->assertSame($tamil, $items[0]['question']);
        $this->assertNotSame($tamil, $items[1]['question']);
        $this->assertSame($question, $this->getJson('/api/v1/pages/faq')->json('data.sections.0.data.items.0.question'));

        // Saving the page in the editor keeps the translation.
        $page = $this->getJson("/api/v1/admin/pages/{$faq->id}")->assertOk()->json('data');
        $this->putJson("/api/v1/admin/pages/{$faq->id}", $page)->assertOk();
        $this->assertSame($tamil, $this->getJson('/api/v1/pages/faq?lang=ta')->json('data.sections.0.data.items.0.question'));

        $menu = MenuItem::first();
        $this->putJson('/api/v1/admin/translations', ['locale' => 'si', 'values' => ["m|{$menu->id}" => 'නිෂ්පාදන']])->assertOk();
        $this->assertSame('නිෂ්පාදන', $menu->fresh()->getTranslation('label', 'si'));

        $settings = $this->getJson('/api/v1/admin/translations?area=settings&locale=si')->json('data');
        $q = $this->entry($settings, 'q|0.question', 'Question');
        $this->putJson('/api/v1/admin/translations', ['locale' => 'si', 'values' => [$q['key'] => 'ඔබේ ව්‍යාපාරය කුමක්ද?']])->assertOk();
        $quiz = $this->getJson('/api/v1/settings?lang=si')->json('data')['quiz.questions'];
        $this->assertSame('ඔබේ ව්‍යාපාරය කුමක්ද?', $quiz[0]['question']);
        $this->assertSame('What do you need most right now?', $quiz[1]['question']);
    }

    public function test_website_texts_are_kept_per_language_and_fall_back_to_english(): void
    {
        $this->actingAsRole('content_manager');
        $this->putJson('/api/v1/admin/site-texts', ['texts' => ['products.hero.title' => 'Our systems', 'nav.careers' => 'Jobs']])->assertOk();
        $this->putJson('/api/v1/admin/site-texts', ['locale' => 'si', 'texts' => ['products.hero.title' => 'අපගේ පද්ධති']])->assertOk();
        $this->getJson('/api/v1/admin/site-texts?locale=si')->assertJsonPath('data', ['products.hero.title' => 'අපගේ පද්ධති']);

        $si = $this->getJson('/api/v1/settings?lang=si')->json('data')['site.texts'];
        $this->assertSame('අපගේ පද්ධති', $si['products.hero.title']);
        $this->assertSame('Jobs', $si['nav.careers']);
        $this->assertSame('Our systems', $this->getJson('/api/v1/settings')->json('data')['site.texts']['products.hero.title']);
    }

    public function test_languages_are_switched_on_in_settings(): void
    {
        $this->actingAsRole('administrator');
        $current = $this->getJson('/api/v1/admin/settings')->json('data');
        $body = [];
        foreach ($current as $key => $value) {
            [$g, $n] = explode('.', $key, 2);
            $body[$g][$n] = $value;
        }
        $body['general']['locales'] = ['en', 'fr'];
        $this->putJson('/api/v1/admin/settings', $body)->assertUnprocessable()->assertJsonValidationErrors('general.locales.1');
        $body['general']['locales'] = ['en', 'si', 'ta'];
        $this->putJson('/api/v1/admin/settings', $body)->assertOk();
        $this->assertSame(['en', 'si', 'ta'], SiteSetting::where('key', 'general.locales')->first()->value);
        $this->assertSame(['en', 'si', 'ta'], $this->getJson('/api/v1/settings')->json('data')['general.locales']);
    }
}
