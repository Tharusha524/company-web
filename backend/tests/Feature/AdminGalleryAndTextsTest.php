<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminGalleryAndTextsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->seed(DatabaseSeeder::class);
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    private function upload(string $name = 'shot.jpg'): int
    {
        $file = UploadedFile::fake()->image($name, 1600, 900);

        return $this->post('/api/v1/admin/media', ['file' => $file])->assertCreated()->json('data.id');
    }

    /* ---------------- Product screenshots ---------------- */

    public function test_gallery_is_saved_in_order_with_plain_captions_and_shown_publicly(): void
    {
        $this->actingAsRole('content_manager');
        $product = Product::where('slug', 'erp')->firstOrFail();
        $product->forceFill(['status' => 'published', 'published_at' => now()->subMinute()])->saveQuietly();
        $a = $this->upload('a.jpg');
        $b = $this->upload('b.jpg');

        $this->putJson("/api/v1/admin/products/{$product->id}/gallery", ['items' => [
            ['media_id' => $b, 'caption' => '<b>Sales</b> report'],
            ['media_id' => $a, 'caption' => ''],
        ]])->assertOk()
            ->assertJsonPath('data.0.media_id', $b)
            ->assertJsonPath('data.0.caption', 'Sales report')
            ->assertJsonPath('data.1.caption', null);

        $this->getJson("/api/v1/admin/products/{$product->id}/gallery")->assertOk()->assertJsonCount(2, 'data');

        $public = $this->getJson('/api/v1/products/erp')->assertOk()->json('data.gallery');
        $this->assertCount(2, $public);
        $this->assertSame('Sales report', $public[0]['image_caption']);

        // Media used by the gallery cannot be deleted.
        $this->deleteJson("/api/v1/admin/media/{$a}")->assertStatus(409);

        // Saving an empty list clears it.
        $this->putJson("/api/v1/admin/products/{$product->id}/gallery", ['items' => []])->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_gallery_rejects_documents_duplicates_and_unknown_files(): void
    {
        $this->actingAsRole('content_manager');
        $product = Product::firstOrFail();
        $img = $this->upload();
        $pdf = Media::create(['disk' => 'public', 'directory' => 'docs', 'filename' => 'x.pdf', 'original_name' => 'x.pdf', 'mime_type' => 'application/pdf', 'extension' => 'pdf', 'size' => 10]);

        $this->putJson("/api/v1/admin/products/{$product->id}/gallery", ['items' => [['media_id' => $pdf->id]]])->assertStatus(422);
        $this->putJson("/api/v1/admin/products/{$product->id}/gallery", ['items' => [['media_id' => $img], ['media_id' => $img]]])->assertStatus(422);
        $this->putJson("/api/v1/admin/products/{$product->id}/gallery", ['items' => [['media_id' => 999999]]])->assertStatus(422);
    }

    public function test_gallery_needs_product_permission(): void
    {
        $this->actingAsRole('hr_manager');
        $product = Product::firstOrFail();
        $this->getJson("/api/v1/admin/products/{$product->id}/gallery")->assertForbidden();
        $this->putJson("/api/v1/admin/products/{$product->id}/gallery", ['items' => []])->assertForbidden();
    }

    /* ---------------- Website texts ---------------- */

    public function test_texts_are_cleaned_stored_and_public(): void
    {
        $this->actingAsRole('content_manager');

        $this->putJson('/api/v1/admin/site-texts', ['texts' => [
            'products.hero.title' => '  <script>x</script>Our <b>systems</b> ',
            'contact.globe.title' => '',            // empty = use default, not stored
            'Bad Key!' => 'ignored',
            'nodots' => 'ignored',
        ]])->assertOk()
            ->assertJsonPath('data', ['products.hero.title' => 'xOur systems']);

        $this->assertSame('xOur systems', $this->getJson('/api/v1/admin/site-texts')->assertOk()->json('data')['products.hero.title']);
        $this->assertSame('xOur systems', $this->getJson('/api/v1/settings')->assertOk()->json('data')['site.texts']['products.hero.title']);
    }

    public function test_texts_need_pages_permission(): void
    {
        $this->actingAsRole('hr_manager');
        $this->getJson('/api/v1/admin/site-texts')->assertForbidden();
        $this->putJson('/api/v1/admin/site-texts', ['texts' => []])->assertForbidden();
    }
}
